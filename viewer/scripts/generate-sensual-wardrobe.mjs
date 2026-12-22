#!/usr/bin/env node
import { nap, pleatedSilk, suiting } from "./lib/textiles.mjs";
import { patterns, cutEdge, collectionCut, retainNeckline } from "./lib/garment-cuts.mjs";
import { fashionLook } from "./lib/fashion.mjs";
import { refreshMaterial } from "./uv-texture.mjs";
/**
 * Generate high-detail fabric textures (Base Color RGBA PNG + tangent-space Normal Map RGB PNG),
 * repair failing legacy wardrobe maps, and register coordinated Collections A-E in wardrobe.json
 * across all 9 VRM models and the 4 custom 3D garments on Sylvia.vrm.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const ROOT = path.resolve(import.meta.dirname, "../..");
const MASK_ROOT = path.join(ROOT, "viewer/out/uv-mask");
const TEX_ROOT = path.join(ROOT, "textures");
const WARDROBE_OUT = path.join(TEX_ROOT, "wardrobe");
const WARDROBE_JSON = path.join(ROOT, "wardrobe.json");

const SWATCH_PATHS = {
  leather: path.join(ROOT, "src/assets/images/fabric_calfskin_leather_1797345603053.jpg"),
  terry: path.join(ROOT, "src/assets/images/fabric_cashmere.jpg"),
  rib: path.join(ROOT, "src/assets/images/fabric_cashmere.jpg"),
  satin: path.join(ROOT, "src/assets/images/fabric_silk_crepe.jpg"),
  denim: path.join(ROOT, "src/assets/images/fabric_washed_denim_1797345604539.jpg"),
  wool: path.join(ROOT, "src/assets/images/fabric_fine_wool.jpg"),
  velvet: path.join(ROOT, "src/assets/images/fabric_crushed_velvet.jpg"),
  lace: path.join(ROOT, "src/assets/images/fabric_pearl_lace.jpg"),
  embroidery: path.join(ROOT, "src/assets/images/fabric_gothic_embroidery.jpg"),
  latex: path.join(ROOT, "src/assets/images/fabric_latex_gloss.jpg"),
  cotton: path.join(ROOT, "src/assets/images/fabric_cashmere.jpg"),
};

const SYLTOON_PROFILES = {
  velvet: {
    sylSpecStrength: 0.14,
    sylSpecSmoothness: 0.25,
    sylRimStrength: 1.35,
    sylRimFresnel: 2.3,
    sylRimBlur: 0.72,
    sylRimBaseColorInfluence: 0.85,
    sylShadeNormalStrength: 1.15,
  },
  satin: {
    sylSpecStrength: 0.82,
    sylSpecSmoothness: 0.65,
    sylSpecThreshold: 0.42,
    sylSpecSoftness: 0.20,
    sylSpecBaseColorInfluence: 0.55,
    sylRimStrength: 0.95,
    sylShadeNormalStrength: 1.0,
  },
  latex: {
    sylSpecStrength: 1.50,
    sylSpecSmoothness: 0.90,
    sylSpecThreshold: 0.52,
    sylSpecSoftness: 0.06,
    sylSpecBaseColorInfluence: 0.15,
    sylRimStrength: 1.45,
    sylRimFresnel: 4.5,
    sylRimColor: [1.3, 1.35, 1.5],
    sylShadeNormalStrength: 1.1,
  },
  leather: {
    sylSpecStrength: 0.60,
    sylSpecSmoothness: 0.48,
    sylSpecThreshold: 0.45,
    sylSpecSoftness: 0.18,
    sylSpecBaseColorInfluence: 0.35,
    sylShadeNormalStrength: 1.2,
  },
  lace: {
    sylSpecStrength: 0.32,
    sylSpecSmoothness: 0.35,
    sylRimStrength: 0.90,
    sylShadeNormalStrength: 1.35,
  },
  embroidery: {
    sylSpecStrength: 0.65,
    sylSpecSmoothness: 0.55,
    sylRimStrength: 0.95,
    sylShadeNormalStrength: 1.40,
  },
  knit: {
    sylSpecStrength: 0.18,
    sylSpecSmoothness: 0.22,
    sylRimStrength: 0.80,
    sylShadeNormalStrength: 1.15,
  },
  denim: {
    sylSpecStrength: 0.22,
    sylSpecSmoothness: 0.24,
    sylShadeNormalStrength: 1.1,
  },
};

const PAL = {
  obsidian: [20, 19, 24],
  noir: [30, 29, 35],
  charcoal: [48, 48, 56],
  bordeaux: [98, 18, 34],
  burgundy: [116, 24, 42],
  crimson: [138, 24, 40],
  plum: [62, 24, 58],
  emerald: [18, 66, 52],
  champagne: [224, 206, 188],
  rosewood: [176, 114, 122],
  blush: [216, 178, 184],
  ivory: [236, 230, 220],
  skinWarm: [236, 196, 174],
  silver: [214, 220, 230],
  gunmetal: [138, 144, 156],
  gold: [212, 180, 118],
  brass: [188, 154, 92],
  stitchLight: [168, 162, 158],
  stitchDark: [62, 60, 68],
};

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mulRgb = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const edgeFn = (ax, ay, bx, by, px, py) => (px - ax) * (by - ay) - (py - ay) * (bx - ax);

// =========================================================================
// FABRIC SWATCHES + HEIGHTFIELDS + PROCEDURAL WEAVES
// =========================================================================

const swatches = {};

async function loadFabricSwatches() {
  for (const [key, filePath] of Object.entries(SWATCH_PATHS)) {
    const size = 1024;
    const raw = await sharp(filePath).resize(size, size).greyscale().raw().toBuffer();
    const blurred = await sharp(filePath).resize(size, size).greyscale().blur(24).raw().toBuffer();
    const detail = new Float32Array(size * size);
    const height = new Float32Array(size * size);
    const strength =
      key === "embroidery" ? 1.35 :
      key === "lace" ? 1.25 :
      key === "leather" ? 1.25 :
      key === "velvet" ? 1.15 :
      key === "latex" ? 0.75 :
      key === "rib" ? 0.95 : 1.05;
    for (let i = 0; i < size * size; i++) {
      const ratio = raw[i] / Math.max(24, blurred[i]);
      detail[i] = clamp(1.0 + (ratio - 1.0) * strength, 0.48, 1.55);
      height[i] = clamp(0.5 + (ratio - 1.0) * 0.9, 0, 1);
    }
    swatches[key] = { size, detail, height };
  }
}

function sampleSwatchBilinear(key, u, v, repeat = 4.0) {
  const s = swatches[key];
  const N = s.size;
  let fx = ((u * repeat) % 2 + 2) % 2;
  let fy = ((v * repeat) % 2 + 2) % 2;
  if (fx > 1) fx = 2 - fx;
  if (fy > 1) fy = 2 - fy;
  const gx = fx * (N - 1), gy = fy * (N - 1);
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const x1 = Math.min(N - 1, x0 + 1), y1 = Math.min(N - 1, y0 + 1);
  const tx = gx - x0, ty = gy - y0;
  const i00 = y0 * N + x0, i10 = y0 * N + x1, i01 = y1 * N + x0, i11 = y1 * N + x1;
  const d = lerp(lerp(s.detail[i00], s.detail[i10], tx), lerp(s.detail[i01], s.detail[i11], tx), ty);
  const h = lerp(lerp(s.height[i00], s.height[i10], tx), lerp(s.height[i01], s.height[i11], tx), ty);
  return { d, h };
}

/** Procedural geometric diamond fishnet pattern: returns { strand: 0..1, height: 0..1 } */
function sampleFishnet(u, v, scale = 42) {
  const a = (u + v) * scale * Math.PI;
  const b = (u - v) * scale * Math.PI;
  const d1 = Math.abs(Math.sin(a));
  const d2 = Math.abs(Math.sin(b));
  const line = Math.max(smoothstep(0.19, 0.05, d1), smoothstep(0.19, 0.05, d2));
  const knot = smoothstep(0.24, 0.05, Math.hypot(Math.sin(a), Math.sin(b)));
  const strand = clamp(line + knot * 0.4, 0, 1);
  return { strand, height: strand * 0.85 };
}

/** Procedural sheer honeycomb mesh: returns { strand: 0..1, height: 0..1 } */
function sampleSheerMesh(u, v, scale = 88) {
  const gx = (u * scale) % 1;
  const gy = (v * scale) % 1;
  const d = Math.min(Math.abs(gx - 0.5), Math.abs(gy - 0.5));
  const strand = smoothstep(0.18, 0.05, d);
  return { strand, height: strand * 0.45 };
}

/** Procedural Chantilly floral + scallop trim helper combining swatch + scallop */
function sampleLace(u, v, repeat = 4.5) {
  const s = sampleSwatchBilinear("lace", u, v, repeat);
  const motif = clamp((s.d - 0.62) / 0.65, 0, 1);
  return { motif, detail: s.d, height: clamp(0.25 + motif * 0.75, 0, 1) };
}

function applyStitch(col, hVal, distPx, alongPx, threadCol = PAL.stitchLight, pitch = 6.0) {
  const inLine = Math.abs(distPx) < 0.9;
  const inTwin = Math.abs(Math.abs(distPx) - 3.2) < 0.85;
  if (!inLine && !inTwin) return { col, h: hVal };
  const phase = ((alongPx % pitch) + pitch) % pitch;
  if (phase < pitch * 0.58) return { col: mixRgb(col, threadCol, 0.82), h: clamp(hVal + 0.35, 0, 1) };
  return { col: mulRgb(col, 0.78), h: clamp(hVal - 0.15, 0, 1) };
}

// =========================================================================
// VRM & MASK HELPERS
// =========================================================================

function loadVrm(relPath) {
  const file = path.resolve(ROOT, relPath);
  const buf = fs.readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const bin = buf.subarray(20 + jsonLen + 8);
  return { gltf, bin };
}

function readAccessor(gltf, bin, idx) {
  const acc = gltf.accessors[idx];
  const bv = gltf.bufferViews[acc.bufferView];
  const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const compSizes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  const numComps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
  const cs = compSizes[acc.componentType];
  const stride = bv.byteStride || cs * numComps;
  const out = new Float32Array(acc.count * numComps);
  for (let i = 0; i < acc.count; i++) {
    const off = byteOffset + i * stride;
    for (let c = 0; c < numComps; c++) {
      if (acc.componentType === 5126) out[i * numComps + c] = bin.readFloatLE(off + c * 4);
      else if (acc.componentType === 5123) out[i * numComps + c] = bin.readUInt16LE(off + c * 2);
      else if (acc.componentType === 5125) out[i * numComps + c] = bin.readUInt32LE(off + c * 4);
      else if (acc.componentType === 5121) out[i * numComps + c] = bin.readUInt8(off + c);
    }
  }
  return out;
}

function getPrimitive(gltf, bin, matName) {
  for (const mesh of gltf.meshes) {
    for (const prim of mesh.primitives) {
      const name = gltf.materials[prim.material].name.replace(/\s*\(Instance\)\s*$/i, "");
      if (name === matName) {
        return {
          pos: readAccessor(gltf, bin, prim.attributes.POSITION),
          nrm: readAccessor(gltf, bin, prim.attributes.NORMAL),
          uv: readAccessor(gltf, bin, prim.attributes.TEXCOORD_0),
          idx: readAccessor(gltf, bin, prim.indices),
        };
      }
    }
  }
  return null;
}

function buildMeshCoordField(W, H, prim) {
  if (!prim) return null;
  const wxArr = new Float32Array(W * H);
  const wyArr = new Float32Array(W * H);
  const wzArr = new Float32Array(W * H);
  const nyArr = new Float32Array(W * H);
  const nzArr = new Float32Array(W * H);
  const hitArr = new Uint8Array(W * H);
  const covered = new Uint8Array(W * H);
  const { pos, nrm, uv, idx } = prim;

  for (let t = 0; t < idx.length; t += 3) {
    const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
    const u0 = uv[i0 * 2] * W, v0 = uv[i0 * 2 + 1] * H;
    const u1 = uv[i1 * 2] * W, v1 = uv[i1 * 2 + 1] * H;
    const u2 = uv[i2 * 2] * W, v2 = uv[i2 * 2 + 1] * H;
    const area = edgeFn(u0, v0, u1, v1, u2, v2);
    if (Math.abs(area) < 1e-5) continue;

    const x0 = Math.max(0, Math.floor(Math.min(u0, u1, u2)) - 1);
    const x1 = Math.min(W - 1, Math.ceil(Math.max(u0, u1, u2)) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(v0, v1, v2)) - 1);
    const y1 = Math.min(H - 1, Math.ceil(Math.max(v0, v1, v2)) + 1);

    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const w0 = edgeFn(u1, v1, u2, v2, px + 0.5, py + 0.5) / area;
        const w1 = edgeFn(u2, v2, u0, v0, px + 0.5, py + 0.5) / area;
        const w2 = edgeFn(u0, v0, u1, v1, px + 0.5, py + 0.5) / area;
        if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) {
          const p = py * W + px;
          const strict = w0 >= 0 && w1 >= 0 && w2 >= 0;
          if (covered[p] && !strict) continue;
          const cw0 = clamp(w0, 0, 1), cw1 = clamp(w1, 0, 1), cw2 = clamp(w2, 0, 1);
          const ws = cw0 + cw1 + cw2 || 1;
          const b0 = cw0 / ws, b1 = cw1 / ws, b2 = cw2 / ws;
          wxArr[p] = b0 * pos[i0 * 3] + b1 * pos[i1 * 3] + b2 * pos[i2 * 3];
          wyArr[p] = b0 * pos[i0 * 3 + 1] + b1 * pos[i1 * 3 + 1] + b2 * pos[i2 * 3 + 1];
          wzArr[p] = b0 * pos[i0 * 3 + 2] + b1 * pos[i1 * 3 + 2] + b2 * pos[i2 * 3 + 2];
          nyArr[p] = b0 * nrm[i0 * 3 + 1] + b1 * nrm[i1 * 3 + 1] + b2 * nrm[i2 * 3 + 1];
          nzArr[p] = b0 * nrm[i0 * 3 + 2] + b1 * nrm[i1 * 3 + 2] + b2 * nrm[i2 * 3 + 2];
          hitArr[p] = 1;
          if (strict) covered[p] = 1;
        }
      }
    }
  }
  return { wxArr, wyArr, wzArr, nyArr, nzArr, hitArr };
}

async function loadMaskAndSource(modelBase, matName) {
  const maskPath = path.join(MASK_ROOT, modelBase, `${matName}.mask.png`);
  const sourcePath = path.join(MASK_ROOT, modelBase, `${matName}.source.png`);
  const meta = await sharp(maskPath).metadata();
  const W = meta.width, H = meta.height;
  const maskRaw = await sharp(maskPath).ensureAlpha().raw().toBuffer();
  const source = await sharp(sourcePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (source.info.width !== W || source.info.height !== H) throw Error("UV/source size mismatch for " + matName);
  const sourceRaw = source.data;
  let solidSourcePx = 0;
  for (let i = 3; i < sourceRaw.length; i += 4) if (sourceRaw[i] > 128) solidSourcePx++;
  return { W, H, maskRaw, sourceRaw, sourceHasContent: solidSourcePx > W * H * 0.004 };
}

function sourceLumaStats(sourceRaw, maskRaw, W, H) {
  const vals = [];
  for (let i = 0; i < W * H; i++) {
    if (maskRaw[i * 4 + 3] > 128 && sourceRaw[i * 4 + 3] > 128) {
      const l = (0.299 * sourceRaw[i * 4] + 0.587 * sourceRaw[i * 4 + 1] + 0.114 * sourceRaw[i * 4 + 2]) / 255;
      vals.push(l);
    }
  }
  if (!vals.length) return { lo: 0, hi: 1 };
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.05)] ?? 0;
  const hi = vals[Math.floor(vals.length * 0.95)] ?? 1;
  return { lo, hi: Math.max(hi, lo + 0.05) };
}

function dilateColor(buf, W, H, passes = 1) {
  let mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (buf[i * 4 + 3] > 24) mask[i] = 1;
  for (let pass = 0; pass < passes; pass++) {
    const nextMask = new Uint8Array(mask);
    const snap = Buffer.from(buf);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const idx = y * W + x;
        if (mask[idx]) continue;
        let r = 0, g = 0, b = 0, cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= H) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= W) continue;
            const nIdx = ny * W + nx;
            if (mask[nIdx]) {
              r += snap[nIdx * 4]; g += snap[nIdx * 4 + 1]; b += snap[nIdx * 4 + 2]; cnt++;
            }
          }
        }
        if (cnt > 0) {
          buf[idx * 4] = Math.round(r / cnt);
          buf[idx * 4 + 1] = Math.round(g / cnt);
          buf[idx * 4 + 2] = Math.round(b / cnt);
          nextMask[idx] = 1;
        }
      }
    }
    mask = nextMask;
  }
}

async function saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, preserveSourceAlpha, outRelPath, normalStrength = 2.6) {
  dilateColor(buf, W, H, 1);
  for (let i = 0; i < W * H; i++) {
    const mA = maskRaw[i * 4 + 3];
    const sA = preserveSourceAlpha ? sourceRaw[i * 4 + 3] : 255;
    const customA = buf[i * 4 + 3];
    const a = Math.round((mA * sA * customA) / (255 * 255));
    buf[i * 4 + 3] = a;
    if (a === 0 && preserveSourceAlpha) {
      buf[i * 4] = sourceRaw[i * 4];
      buf[i * 4 + 1] = sourceRaw[i * 4 + 1];
      buf[i * 4 + 2] = sourceRaw[i * 4 + 2];
    }
  }

  const outFull = path.join(TEX_ROOT, outRelPath);
  fs.mkdirSync(path.dirname(outFull), { recursive: true });
  await sharp(buf, { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(outFull);

  // Sobel tangent-space Normal Map from heightArr
  const nrmRel = outRelPath.replace(/\.png$/i, "_nrm.png");
  const nrmFull = path.join(TEX_ROOT, nrmRel);
  const nrmBuf = Buffer.alloc(W * H * 3);
  const sampleH = (x, y) => heightArr[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const tl = sampleH(x - 1, y - 1), t = sampleH(x, y - 1), tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y), r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1), b = sampleH(x, y + 1), br = sampleH(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength;
      let nx = -dx, ny = -dy, nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      nrmBuf[i * 3] = Math.round(clamp((nx * 0.5 + 0.5) * 255, 0, 255));
      nrmBuf[i * 3 + 1] = Math.round(clamp((ny * 0.5 + 0.5) * 255, 0, 255));
      nrmBuf[i * 3 + 2] = Math.round(clamp((nz * 0.5 + 0.5) * 255, 0, 255));
    }
  }
  await sharp(nrmBuf, { raw: { width: W, height: H, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toFile(nrmFull);

  console.log("  saved", outRelPath, "+", path.basename(nrmRel), `${W}x${H}`);
  return { map: outRelPath, normalMap: nrmRel };
}

function paintShader(W, H, maskRaw, sourceRaw, field, shaderFn) {
  const buf = Buffer.alloc(W * H * 4, 0);
  const heightArr = new Float32Array(W * H).fill(0.5);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (maskRaw[i * 4 + 3] < 8) continue;
      const sr = sourceRaw[i * 4], sg = sourceRaw[i * 4 + 1], sb = sourceRaw[i * 4 + 2], sa = sourceRaw[i * 4 + 3];
      const lum = (0.299 * sr + 0.587 * sg + 0.114 * sb) / 255;
      const res = shaderFn({
        i, px: x, py: y, u: (x + 0.5) / W, v: (y + 0.5) / H,
        sr, sg, sb, sa, lum,
        hit: field ? field.hitArr[i] === 1 : false,
        x: field ? field.wxArr[i] : 0,
        y: field ? field.wyArr[i] : 0,
        z: field ? field.wzArr[i] : 0,
        ny: field ? field.nyArr[i] : 0,
        nz: field ? field.nzArr[i] : 0,
      });
      const col = res.col ?? res;
      const a = res.alpha ?? 255;
      const h = res.h ?? 0.5;
      buf[i * 4] = Math.round(clamp(col[0], 0, 255));
      buf[i * 4 + 1] = Math.round(clamp(col[1], 0, 255));
      buf[i * 4 + 2] = Math.round(clamp(col[2], 0, 255));
      buf[i * 4 + 3] = Math.round(clamp(a, 0, 255));
      heightArr[i] = h;
    }
  }
  return { buf, heightArr };
}

// =========================================================================
// REUSABLE HIGH-DETAIL FABRIC SHADER
// =========================================================================

function evalFabricSurface(fabric, baseCol, u, v, shade, nz = 0.5, { repeat = 5.0, accentCol = PAL.silver } = {}) {
  if (fabric === "velvet") {
    const sw = sampleSwatchBilinear("velvet", u, v, repeat);
    const grazing = Math.pow(1 - clamp(Math.abs(nz)), 1.4);
    const sheen = mixRgb(baseCol, mulRgb(baseCol, 1.55).map((c) => Math.min(255, c + 18)), grazing * 0.65);
    return { col: mulRgb(sheen, sw.d * shade), h: sw.h * 0.7 };
  }
  if (fabric === "satin" || fabric === "silk") {
    const sw = sampleSwatchBilinear("satin", u, v, repeat);
    const ribbonHighlight = Math.pow(clamp(0.5 + 0.5 * Math.sin(u * 14 + v * 6 + sw.h * 2)), 3) * 0.22;
    const c = mixRgb(mulRgb(baseCol, sw.d * shade), [250, 240, 232], ribbonHighlight * 0.35);
    return { col: c, h: 0.45 + sw.h * 0.35 };
  }
  if (fabric === "latex") {
    const sw = sampleSwatchBilinear("latex", u, v, repeat * 0.8);
    const streak = Math.pow(clamp(0.5 + 0.5 * Math.sin(u * 10 - v * 4)), 8) * 0.45;
    const c = mixRgb(mulRgb(baseCol, sw.d * lerp(0.85, 1.15, shade)), [220, 226, 242], streak);
    return { col: c, h: 0.5 + (sw.h - 0.5) * 0.35 };
  }
  if (fabric === "leather") {
    const sw = sampleSwatchBilinear("leather", u, v, repeat * 1.2);
    return { col: mulRgb(baseCol, sw.d * lerp(0.76, 1.14, shade)), h: sw.h };
  }
  if (fabric === "lace") {
    const l = sampleLace(u, v, repeat * 1.1);
    const ground = mulRgb(baseCol, 0.55 * shade);
    const thread = mixRgb(mulRgb(baseCol, 1.35 * shade), accentCol, 0.22);
    return { col: mixRgb(ground, thread, l.motif), h: l.height };
  }
  if (fabric === "embroidery") {
    const sw = sampleSwatchBilinear("embroidery", u, v, repeat * 0.75);
    const raised = smoothstep(0.96, 1.32, sw.d);
    const ground = mulRgb(baseCol, 0.92 * shade);
    const thread = mulRgb(accentCol, lerp(0.82, 1.18, shade));
    return { col: mixRgb(ground, thread, raised * 0.88), h: lerp(0.35, 1.0, raised) };
  }
  if (fabric === "fishnet") {
    const fn = sampleFishnet(u, v, 36);
    const under = mulRgb(mixRgb(baseCol, PAL.skinWarm, 0.45), shade * 0.88);
    const net = mulRgb(baseCol, 0.85 * shade);
    return { col: mixRgb(under, net, fn.strand), h: fn.height };
  }
  if (fabric === "mesh") {
    const ms = sampleSheerMesh(u, v, 72);
    const under = mulRgb(mixRgb(baseCol, PAL.skinWarm, 0.55), shade * 0.92);
    return { col: mixRgb(under, mulRgb(baseCol, shade), 0.35 + 0.65 * ms.strand), h: ms.height };
  }
  const sw = sampleSwatchBilinear(swatches[fabric] ? fabric : "cotton", u, v, repeat);
  return { col: mulRgb(baseCol, sw.d * shade), h: sw.h };
}

// =========================================================================
// LEGACY REPAIR PASS (FIXES ALL 32 FAILING ENTRIES IN wardrobe.json)
// =========================================================================

async function repairLegacyMap({ modelBase, material, relMap, tintRgb = null, fabric = "wool", isSkirt1024x512 = false, isBodysuit = false }) {
  const fullPath = path.join(TEX_ROOT, relMap);
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, material);
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);

  if (isSkirt1024x512 && fs.existsSync(fullPath)) {
    // Resize stretched 1254x1254 skirt to exact 1024x512 UV and mask cleanly
    const artRaw = await sharp(fullPath).resize(W, H, { fit: "fill" }).ensureAlpha().raw().toBuffer();
    for (let i = 0; i < W * H; i++) {
      const mA = maskRaw[i * 4 + 3];
      const sA = sourceRaw[i * 4 + 3];
      artRaw[i * 4 + 3] = Math.round((mA * sA) / 255);
    }
    await sharp(artRaw, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(fullPath);
    console.log("  repaired aspect+mask:", relMap, `${W}x${H}`);
    return;
  }

  // Layout-preserving recolor from source.png + fabric swatch + mask alpha
  const swKey = swatches[fabric] ? fabric : "leather";
  const { buf } = paintShader(W, H, maskRaw, sourceRaw, null, ({ u, v, lum, sr, sg, sb }) => {
    const shade = lerp(0.55, 1.25, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const sw = sampleSwatchBilinear(swKey, u, v, 5.0);
    if (isBodysuit) {
      // Preserve source silhouette & piping gradients so layoutSimilarity >= 0.75
      const base = tintRgb ?? [190, 178, 186];
      const col = mulRgb(base, sw.d * lerp(0.62, 1.28, shade));
      return { col, h: sw.h };
    }
    // Shoes / boots / sweaters: recolor while preserving white laces/soles & structural contrast
    const maxC = Math.max(sr, sg, sb), minC = Math.min(sr, sg, sb);
    const isNeutralBright = lum > 0.72 && (maxC - minC) < 28;
    if (isNeutralBright) {
      return { col: mulRgb(PAL.ivory, lerp(0.88, 1.06, lum)), h: 0.6 };
    }
    const base = tintRgb ?? [sr, sg, sb];
    return { col: mulRgb(base, sw.d * shade), h: sw.h };
  });

  dilateColor(buf, W, H, 1);
  for (let i = 0; i < W * H; i++) {
    const mA = maskRaw[i * 4 + 3];
    const sA = sourceRaw[i * 4 + 3];
    buf[i * 4 + 3] = Math.round((mA * sA) / 255);
  }
  await sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(fullPath);
  console.log("  repaired layout+alpha:", relMap, `${W}x${H}`);
}

// =========================================================================
// CUSTOM 3D GARMENT GENERATORS (Sylvia.vrm N00_901 .. N00_904)
// =========================================================================

async function genCustomCorset(name, { fabric, baseCol, trimCol = PAL.silver, lacePanel = false, profile = "velvet" }) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia", "N00_901_01_Tops_01_CLOTH");
  const { gltf, bin } = loadVrm("model/Sylvia.vrm");
  const field = buildMeshCoordField(W, H, getPrimitive(gltf, bin, "N00_901_01_Tops_01_CLOTH"));

  const { buf, heightArr } = paintShader(W, H, maskRaw, sourceRaw, field, ({ u, v, px, py, nz }) => {
    const shade = 0.88 + 0.14 * clamp(nz * 0.5 + 0.5);
    let { col, h } = evalFabricSurface(fabric, baseCol, u, v, shade, nz, { repeat: 5.5, accentCol: trimCol });

    // Optional center Chantilly lace panel
    const centerFront = Math.abs(u - 0.5) < 0.085;
    if (lacePanel && centerFront && v > 0.14 && v < 0.86) {
      const l = evalFabricSurface("lace", baseCol, u, v, shade, nz, { repeat: 6.5, accentCol: trimCol });
      col = mixRgb(col, l.col, 0.85);
      h = lerp(h, l.h, 0.85);
    }

    // 8 structural boning channels + twin stitching + top/bottom sweetheart piping
    const boningFrac = [0.22, 0.34, 0.42, 0.58, 0.66, 0.78];
    for (const bf of boningFrac) {
      const d = (u - bf) * W;
      const ridge = smoothstep(5.5, 0.0, Math.abs(d));
      col = mulRgb(col, 1 - 0.18 * ridge);
      h = clamp(h + 0.25 * ridge, 0, 1);
      const st = applyStitch(col, h, d, py, mixRgb(trimCol, PAL.stitchDark, 0.45), 6.0);
      col = st.col; h = st.h;
    }

    // Back center lace-up grommets & ribbon lacing at u ~ 0.06 and u ~ 0.94
    const backEdgeDist = Math.min(Math.abs(u - 0.075), Math.abs(u - 0.925)) * W;
    if (backEdgeDist < 10 && v > 0.16 && v < 0.84) {
      const gromStep = ((v * 14) % 1);
      const dRing = Math.hypot(backEdgeDist - 4, (gromStep - 0.5) * (H / 14));
      if (dRing < 3.6 && dRing > 1.5) {
        col = trimCol; h = 0.95;
      }
    }

    // Top & bottom piping
    if (v < 0.115 || v > 0.885) {
      col = mixRgb(col, mulRgb(baseCol, 0.65), 0.55);
      h = clamp(h + 0.2, 0, 1);
    }
    return { col, h };
  });

  const maps = await saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, false, `wardrobe/Sylvia/${name}.png`);
  return { ...maps, sylToon: SYLTOON_PROFILES[profile] };
}

async function genCustomEveningGown(name, { fabric, baseCol, accentCol = PAL.gold, embroidery = false, laceOverlay = false, profile = "satin" }) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia", "N00_902_01_EveningGown_01_CLOTH");
  const { gltf, bin } = loadVrm("model/Sylvia.vrm");
  const field = buildMeshCoordField(W, H, getPrimitive(gltf, bin, "N00_902_01_EveningGown_01_CLOTH"));

  const { buf, heightArr } = paintShader(W, H, maskRaw, sourceRaw, field, ({ u, v, px, py, y, nz }) => {
    const drape = 0.86 + 0.14 * Math.sin((u - 0.5) * Math.PI * 12) * smoothstep(1.15, 0.45, y);
    const shade = clamp((0.88 + 0.14 * (nz * 0.5 + 0.5)) * drape, 0.62, 1.24);
    let { col, h } = evalFabricSurface(fabric, baseCol, u, v, shade, nz, { repeat: 6.0, accentCol });

    if (laceOverlay) {
      const l = sampleLace(u, v, 5.5);
      const underChampagne = mulRgb(PAL.champagne, shade * 0.82);
      col = mixRgb(underChampagne, mulRgb(PAL.obsidian, shade), smoothstep(0.18, 0.65, l.motif));
      h = l.height;
    }

    if (embroidery) {
      const em = sampleSwatchBilinear("embroidery", u, v, 4.0);
      const bodiceMask = smoothstep(0.45, 0.18, v) + smoothstep(0.78, 0.94, v);
      const raised = smoothstep(1.02, 1.36, em.d) * clamp(bodiceMask, 0, 1);
      col = mixRgb(col, mulRgb(accentCol, shade), raised * 0.85);
      h = lerp(h, 0.95, raised);
    }

    // Princess bodice seams & slit piping
    const princess = Math.min(Math.abs(u - 0.41), Math.abs(u - 0.59)) * W;
    if (v < 0.42) {
      const st = applyStitch(col, h, princess, py, mixRgb(baseCol, accentCol, 0.35), 6.0);
      col = st.col; h = st.h;
    }
    // High thigh slit edge trim
    const slitU = 0.04 + 0.92 * (0.5 + 0.62 / (Math.PI * 2));
    if (v > 0.48 && Math.abs(u - slitU) * W < 5) {
      col = mixRgb(col, accentCol, 0.45);
      h = clamp(h + 0.25, 0, 1);
    }
    return { col, h };
  });

  const maps = await saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, false, `wardrobe/Sylvia/${name}.png`);
  return { ...maps, sylToon: SYLTOON_PROFILES[profile] };
}

async function genCustomStockings(name, { style = "sheer_lace", baseCol = PAL.obsidian, cuffCol = PAL.obsidian, sheerAlpha = 115, profile = "lace" }) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia", "N00_903_01_Bottoms_01_CLOTH");

  const { buf, heightArr } = paintShader(W, H, maskRaw, sourceRaw, null, ({ u, v }) => {
    const isCuff = v < 0.145;
    const isGarterStripe = v > 0.145 && v < 0.175;
    if (isCuff) {
      const l = sampleLace(u, v, 8.0);
      const wave = 0.014 * Math.sin(u * 48 * Math.PI);
      const solid = v < 0.128 + wave ? 240 : 0;
      const col = mixRgb(mulRgb(cuffCol, 0.85), mulRgb(cuffCol, 1.35), l.motif);
      return { col, alpha: solid * clamp(0.45 + l.motif * 0.65, 0, 1), h: l.height };
    }
    if (isGarterStripe) {
      return { col: mulRgb(cuffCol, 1.05), alpha: 225, h: 0.72 };
    }
    if (style === "fishnet") {
      const fn = sampleFishnet(u, v, 28);
      const a = fn.strand > 0.25 ? Math.round(235 * fn.strand) : 18;
      return { col: baseCol, alpha: a, h: fn.height };
    }
    if (style === "velvet_cuff") {
      const sw = sampleSwatchBilinear("velvet", u, v, 6.0);
      return { col: mulRgb(baseCol, sw.d), alpha: sheerAlpha + 35, h: sw.h * 0.5 };
    }
    // Sheer nylon + back seam line
    const ms = sampleSheerMesh(u, v, 64);
    const seamU = Math.min(Math.abs(u - 0.155), Math.abs(u - 0.845));
    const isBackSeam = seamU < 0.005;
    const a = isBackSeam ? 215 : Math.round(sheerAlpha + ms.strand * 22);
    return { col: mulRgb(baseCol, isBackSeam ? 0.8 : 1.0), alpha: a, h: isBackSeam ? 0.75 : ms.height * 0.4 };
  });

  const maps = await saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, false, `wardrobe/Sylvia/${name}.png`, 1.8);
  return { ...maps, sylToon: SYLTOON_PROFILES[profile] };
}

async function genCustomChokerHarness(name, { fabric = "leather", baseCol = PAL.obsidian, metalCol = PAL.silver, profile = "leather" }) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia", "N00_904_01_Accessory_01_CLOTH");

  const { buf, heightArr } = paintShader(W, H, maskRaw, sourceRaw, null, ({ u, v, px, py }) => {
    let { col, h } = evalFabricSurface(fabric, baseCol, u, v, 1.0, 0.7, { repeat: 6.0, accentCol: metalCol });
    // Center front O-ring / buckle on choker (v ~ 0.21, u ~ 0.50) & harness chest ring (v ~ 0.65, u ~ 0.50)
    const dChokerRing = Math.hypot((u - 0.5) * W, (v - 0.21) * H);
    const dChestRing = Math.hypot((u - 0.5) * W, (v - 0.65) * H);
    if ((dChokerRing > 7 && dChokerRing < 12) || (dChestRing > 8 && dChestRing < 13)) {
      return { col: metalCol, h: 1.0 };
    }
    // Edge stitching along straps
    const st = applyStitch(col, h, Math.sin(u * 40) * 6, py, mixRgb(metalCol, PAL.stitchDark, 0.4), 5.0);
    return { col: st.col, h: st.h };
  });

  const maps = await saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, false, `wardrobe/Sylvia/${name}.png`);
  return { ...maps, sylToon: SYLTOON_PROFILES[profile] };
}

// =========================================================================
// EXISTING MESH GARMENT GENERATORS (ALL 9 VRMS)
// =========================================================================

async function genTopOrBodysuit(modelBase, material, outName, {
  fabric, baseCol, trimCol = PAL.silver, laceAccent = false, harnessStraps = false,
  preserveSource = false, profile = "velvet",
}) {
  const { W, H, maskRaw, sourceRaw, sourceHasContent } = await loadMaskAndSource(modelBase, material);
  const { gltf, bin } = loadVrm(`model/${modelBase}.vrm`);
  const field = buildMeshCoordField(W, H, getPrimitive(gltf, bin, material));
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const useSourceAlpha = preserveSource && sourceHasContent;

  const { buf, heightArr } = paintShader(W, H, maskRaw, sourceRaw, field, ({ u, v, px, py, lum, sr, sg, sb, nz, y }) => {
    const shade = sourceHasContent
      ? lerp(0.68, 1.24, clamp((lum - stats.lo) / (stats.hi - stats.lo)))
      : 0.88 + 0.12 * clamp(nz * 0.5 + 0.5);
    let { col, h } = evalFabricSurface(fabric, baseCol, u, v, shade, nz, { repeat: 5.5, accentCol: trimCol });

    if (laceAccent) {
      const band = v < 0.28 || v > 0.82;
      if (band) {
        const l = evalFabricSurface("lace", baseCol, u, v, shade, nz, { repeat: 6.5, accentCol: trimCol });
        col = mixRgb(col, l.col, 0.88);
        h = lerp(h, l.h, 0.88);
      }
    }
    if (harnessStraps && v > 0.25 && v < 0.78) {
      const isStrap = Math.abs(u - 0.5) < 0.015 || Math.abs(v - 0.48) < 0.015;
      if (isStrap) {
        col = mixRgb(PAL.obsidian, trimCol, 0.15);
        h = 0.85;
      }
    }

    // Center & princess seam stitching
    const d1 = (u - 0.36) * W, d2 = (u - 0.64) * W;
    let st = applyStitch(col, h, d1, py, mixRgb(trimCol, PAL.stitchDark, 0.5), 6.0);
    st = applyStitch(st.col, st.h, d2, py, mixRgb(trimCol, PAL.stitchDark, 0.5), 6.0);
    col = st.col; h = st.h;

    if (sourceHasContent && /Onepiece/i.test(material) && lum > 0.78) {
      col = mixRgb(col, trimCol, 0.65);
    }
    return { col, h };
  });

  const maps = await saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, useSourceAlpha, `wardrobe/${modelBase}/${outName}.png`);
  return { ...maps, sylToon: SYLTOON_PROFILES[profile] };
}

async function genBottomGarment(modelBase, material, outName, {
  fabric, baseCol, trimCol = PAL.silver, laceHem = false, belt = true, fishnetPanel = false,
  preserveSource = true, profile = "velvet",
}) {
  const { W, H, maskRaw, sourceRaw, sourceHasContent } = await loadMaskAndSource(modelBase, material);
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const useSourceAlpha = preserveSource && sourceHasContent;

  const { buf, heightArr } = paintShader(W, H, maskRaw, sourceRaw, null, ({ u, v, px, py, lum }) => {
    const shade = sourceHasContent
      ? lerp(0.62, 1.24, clamp((lum - stats.lo) / (stats.hi - stats.lo)))
      : 0.90 + 0.10 * Math.cos(u * Math.PI * 16);
    let { col, h } = evalFabricSurface(fabric, baseCol, u, v, shade, 0.6, { repeat: 5.5, accentCol: trimCol });

    if (fishnetPanel && u > 0.62 && u < 0.86 && v > 0.25) {
      const fn = evalFabricSurface("fishnet", PAL.obsidian, u, v, shade, 0.6);
      col = mixRgb(col, fn.col, 0.92);
      h = fn.h;
    }

    if (belt && v < 0.14) {
      const leather = evalFabricSurface("leather", PAL.obsidian, u, v, shade, 0.8);
      col = leather.col; h = clamp(leather.h + 0.2, 0, 1);
      if (Math.abs(u - 0.5) < 0.035 && v > 0.03 && v < 0.11) {
        col = trimCol; h = 0.96;
      }
    }

    if (laceHem && v > 0.84) {
      const l = evalFabricSurface("lace", PAL.obsidian, u, v, shade, 0.6, { repeat: 7.0, accentCol: trimCol });
      col = mixRgb(col, l.col, 0.92);
      h = l.h;
    }

    const pleat = ((u * 16) % 1);
    if (pleat < 0.06 && /Bottoms_01_CLOTH/.test(material)) {
      col = mulRgb(col, 0.78);
      h = clamp(h - 0.15, 0, 1);
    }
    return { col, h };
  });

  const maps = await saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, useSourceAlpha, `wardrobe/${modelBase}/${outName}.png`);
  return { ...maps, sylToon: SYLTOON_PROFILES[profile] };
}

async function genShoesAtlas(modelBase, material, outName, {
  upperCol = PAL.obsidian, trimCol = PAL.bordeaux, laceCol = PAL.silver, soleCol = PAL.obsidian,
  fabric = "leather", profile = "leather",
}) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, material);
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);

  const { buf, heightArr } = paintShader(W, H, maskRaw, sourceRaw, null, ({ u, v, lum, sr, sg, sb }) => {
    const t = clamp((lum - stats.lo) / (stats.hi - stats.lo));
    const shade = lerp(0.58, 1.24, t);
    const isBrightAccent = lum > 0.72;
    if (isBrightAccent) {
      return { col: mulRgb(laceCol, lerp(0.85, 1.05, t)), h: 0.82 };
    }
    if (v > 0.86 || (v < 0.28 && lum < 0.35)) {
      const sole = evalFabricSurface("leather", soleCol, u, v, shade, 0.5, { repeat: 4.0 });
      return { col: sole.col, h: sole.h };
    }
    const base = lum > 0.45 ? trimCol : upperCol;
    return evalFabricSurface(fabric, base, u, v, shade, 0.7, { repeat: 5.0, accentCol: laceCol });
  });

  const maps = await saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, true, `wardrobe/${modelBase}/${outName}.png`);
  return { ...maps, sylToon: SYLTOON_PROFILES[profile] };
}

// =========================================================================
// MAIN PIPELINE
// =========================================================================

async function run() {
  await loadFabricSwatches();
  const wardrobe = JSON.parse(fs.readFileSync(WARDROBE_JSON, "utf8"));

  console.log("Step 1: Repairing 32 failing legacy wardrobe textures...");
  const repairs = [
    ["Sylvia", "N00_002_01_Tops_01_CLOTH_01", "wardrobe/Sylvia/generated_fairisle_sweater.png", { tintRgb: [86, 68, 96], fabric: "rib" }],
    ["Sylvia", "N00_003_01_Bottoms_01_CLOTH", "wardrobe/Sylvia/generated_plaid_skirt.png", { tintRgb: [96, 52, 74], fabric: "wool" }],
    ["Sylvia", "N00_008_01_Shoes_01_CLOTH", "wardrobe/Sylvia/cream_navy_combat_boots_uv.png", { tintRgb: [38, 48, 72], fabric: "leather" }],
    ["Sylvia", "N00_008_01_Shoes_01_CLOTH", "wardrobe/Sylvia/gothic_black_leather_boots_uv.png", { tintRgb: [28, 26, 32], fabric: "leather" }],
    ["Sylvia", "N00_008_01_Shoes_01_CLOTH", "wardrobe/Sylvia/street_noir_sneaker_boots.png", { tintRgb: [36, 36, 42], fabric: "leather" }],
    ["Sylvia_bodysuit_pants", "N00_010_01_Onepiece_00_CLOTH", "wardrobe/Sylvia_bodysuit_pants/ivory_bodysuit_top.png", { tintRgb: [224, 216, 206], fabric: "cotton", isBodysuit: true }],
    ["Sylvia_bodysuit_pants", "N00_010_01_Onepiece_00_CLOTH", "wardrobe/Sylvia_bodysuit_pants/navy_corset_bodysuit_top.png", { tintRgb: [46, 58, 92], fabric: "satin", isBodysuit: true }],
    ["Sylvia_bodysuit_pants", "N00_010_01_Onepiece_00_CLOTH", "wardrobe/Sylvia_bodysuit_pants/street_cream_ribbed_bodysuit.png", { tintRgb: [214, 206, 196], fabric: "rib", isBodysuit: true }],
    ["Sylvia_bodysuit_pants", "N00_006_01_Shoes_01_CLOTH", "wardrobe/Sylvia_bodysuit_pants/cream_sage_sneakers_uv.png", { tintRgb: [108, 126, 108], fabric: "cotton" }],
    ["Sylvia_bodysuit_pants", "N00_006_01_Shoes_01_CLOTH", "wardrobe/Sylvia_bodysuit_pants/street_noir_kicks.png", { tintRgb: [38, 38, 44], fabric: "leather" }],
    ["Sylvia_bodysuit_skirt", "N00_010_01_Onepiece_00_CLOTH", "wardrobe/Sylvia_bodysuit_skirt/lilac_bodysuit_top.png", { tintRgb: [162, 142, 192], fabric: "satin", isBodysuit: true }],
    ["Sylvia_bodysuit_skirt", "N00_010_01_Onepiece_00_CLOTH", "wardrobe/Sylvia_bodysuit_skirt/lingerie_black_lace_bodysuit.png", { tintRgb: [28, 24, 32], fabric: "lace", isBodysuit: true }],
    ["Sylvia_bodysuit_skirt", "N00_010_01_Onepiece_00_CLOTH", "wardrobe/Sylvia_bodysuit_skirt/street_noir_ribbed_bodysuit.png", { tintRgb: [36, 36, 42], fabric: "rib", isBodysuit: true }],
    ["Sylvia_bodysuit_skirt", "N00_001_03_Bottoms_01_CLOTH_01", "wardrobe/Sylvia_bodysuit_skirt/periwinkle_skirt_panel_a.png", { isSkirt1024x512: true }],
    ["Sylvia_bodysuit_skirt", "N00_001_03_Bottoms_01_CLOTH_02", "wardrobe/Sylvia_bodysuit_skirt/periwinkle_skirt_panel_b.png", { isSkirt1024x512: true }],
    ["Sylvia_bodysuit_skirt", "N00_006_01_Shoes_01_CLOTH", "wardrobe/Sylvia_bodysuit_skirt/plum_ankle_sneakers_uv.png", { tintRgb: [86, 42, 68], fabric: "cotton" }],
    ["Sylvia_casual_short", "N00_006_01_Shoes_01_CLOTH", "wardrobe/Sylvia_casual_short/sky_canvas_high_tops_uv.png", { tintRgb: [78, 134, 186], fabric: "cotton" }],
    ["Sylvia_casual_skirt", "N00_001_03_Bottoms_01_CLOTH_01", "wardrobe/Sylvia_casual_skirt/moss_floral_skirt_a.png", { isSkirt1024x512: true }],
    ["Sylvia_casual_skirt", "N00_001_03_Bottoms_01_CLOTH_02", "wardrobe/Sylvia_casual_skirt/moss_floral_skirt_b.png", { isSkirt1024x512: true }],
    ["Sylvia_casual_skirt", "N00_004_01_Shoes_01_CLOTH", "wardrobe/Sylvia_casual_skirt/caramel_mary_janes_uv.png", { tintRgb: [148, 86, 46], fabric: "leather" }],
    ["Sylvia_casual_skirt", "N00_004_01_Shoes_01_CLOTH", "wardrobe/Sylvia_casual_skirt/navy_sky_sneakers_uv.png", { tintRgb: [52, 74, 114], fabric: "cotton" }],
    ["Sylvia_casual", "N00_004_01_Shoes_01_CLOTH", "wardrobe/Sylvia_casual/ivory_teal_sneakers_uv.png", { tintRgb: [54, 112, 114], fabric: "leather" }],
    ["Sylvia_comfy", "N00_010_01_Onepiece_00_CLOTH_02", "wardrobe/Sylvia_comfy/lavender_lounge_top.png", { tintRgb: [164, 148, 188], fabric: "cotton", isBodysuit: true }],
    ["Sylvia_comfy", "N00_010_01_Onepiece_00_CLOTH_02", "wardrobe/Sylvia_comfy/street_cream_lounge_top.png", { tintRgb: [216, 206, 194], fabric: "rib", isBodysuit: true }],
    ["Sylvia_comfy", "N00_006_01_Shoes_01_CLOTH", "wardrobe/Sylvia_comfy/lilac_house_sneakers_uv.png", { tintRgb: [152, 134, 182], fabric: "cotton" }],
    ["Sylvia_dress_jacket", "N00_001_03_Bottoms_01_CLOTH_01", "wardrobe/Sylvia_dress_jacket/charcoal_plaid_skirt_a.png", { isSkirt1024x512: true }],
    ["Sylvia_dress_jacket", "N00_001_03_Bottoms_01_CLOTH_02", "wardrobe/Sylvia_dress_jacket/charcoal_plaid_skirt_b.png", { isSkirt1024x512: true }],
    ["Sylvia_dress_jacket", "N00_004_01_Shoes_01_CLOTH", "wardrobe/Sylvia_dress_jacket/plum_ankle_boots_uv.png", { tintRgb: [86, 36, 62], fabric: "leather" }],
    ["Sylvia_dress_jacket", "N00_004_01_Shoes_01_CLOTH", "wardrobe/Sylvia_dress_jacket/navy_gold_sneakers_uv.png", { tintRgb: [44, 54, 86], fabric: "leather" }],
    ["Sylvia_hoodie", "N00_004_01_Shoes_01_CLOTH", "wardrobe/Sylvia_hoodie/forest_street_sneakers_uv.png", { tintRgb: [46, 78, 58], fabric: "leather" }],
    ["Sylvia_hoodie", "N00_004_01_Shoes_01_CLOTH", "wardrobe/Sylvia_hoodie/berry_cream_sneakers_uv.png", { tintRgb: [108, 36, 56], fabric: "cotton" }],
  ];
  for (const [modelBase, material, relMap, opts] of repairs) {
    await repairLegacyMap({ modelBase, material, relMap, ...opts });
  }
  // Remove debug checker entry from wardrobe.json
  const sylviaSweaterVars = wardrobe.models["Sylvia.vrm"]?.textureVariants?.["N00_002_01_Tops_01_CLOTH_01"];
  if (Array.isArray(sylviaSweaterVars)) {
    wardrobe.models["Sylvia.vrm"].textureVariants["N00_002_01_Tops_01_CLOTH_01"] =
      sylviaSweaterVars.filter((v) => !v.map.includes("debug_checker_top_full"));
  }

  console.log("\nStep 2: Generating Collections A-E + Normal Maps across all 9 VRMs + 4 Custom 3D Meshes...");
  const upsertVariant = (modelFile, material, label, data, makeDefault = false) => {
    wardrobe.models[modelFile] ??= {};
    wardrobe.models[modelFile].textureVariants ??= {};
    const list = (wardrobe.models[modelFile].textureVariants[material] ??= []);
    if (makeDefault) list.forEach((v) => { delete v.default; });
    const entry = { label, map: data.map, normalMap: data.normalMap, ...(data.sylToon ? { sylToon: data.sylToon } : {}), ...(makeDefault ? { default: true } : {}) };
    const idx = list.findIndex((v) => v.map === entry.map || v.label === entry.label);
    if (idx >= 0) list[idx] = entry;
    else list.push(entry);
  };

  // --- Sylvia.vrm: Custom 3D Garments ---
  const ensureDefaultHidden = (modelFile, mat) => {
    const arr = (wardrobe.models[modelFile].defaultHiddenMaterials ??= []);
    if (!arr.includes(mat)) arr.push(mat);
  };
  for (const mat of ["N00_901_01_Tops_01_CLOTH", "N00_902_01_EveningGown_01_CLOTH", "N00_903_01_Bottoms_01_CLOTH", "N00_904_01_Accessory_01_CLOTH"]) {
    ensureDefaultHidden("Sylvia.vrm", mat);
  }

  upsertVariant("Sylvia.vrm", "N00_901_01_Tops_01_CLOTH", "Gothic black velvet corset",
    await genCustomCorset("gothic_velvet_corset", { fabric: "velvet", baseCol: PAL.obsidian, trimCol: PAL.silver, lacePanel: true, profile: "velvet" }), true);
  upsertVariant("Sylvia.vrm", "N00_901_01_Tops_01_CLOTH", "Burgundy satin corset",
    await genCustomCorset("burgundy_satin_corset", { fabric: "satin", baseCol: PAL.bordeaux, trimCol: PAL.gold, lacePanel: false, profile: "satin" }));
  upsertVariant("Sylvia.vrm", "N00_901_01_Tops_01_CLOTH", "Black Chantilly lace corset",
    await genCustomCorset("black_lace_corset", { fabric: "lace", baseCol: PAL.noir, trimCol: PAL.silver, lacePanel: true, profile: "lace" }));
  upsertVariant("Sylvia.vrm", "N00_901_01_Tops_01_CLOTH", "Midnight plum satin corset",
    await genCustomCorset("midnight_plum_corset", { fabric: "satin", baseCol: PAL.plum, trimCol: PAL.silver, lacePanel: true, profile: "satin" }));
  upsertVariant("Sylvia.vrm", "N00_901_01_Tops_01_CLOTH", "Obsidian latex bustier",
    await genCustomCorset("obsidian_latex_corset", { fabric: "latex", baseCol: PAL.obsidian, trimCol: PAL.gunmetal, lacePanel: false, profile: "latex" }));

  upsertVariant("Sylvia.vrm", "N00_902_01_EveningGown_01_CLOTH", "Bordeaux silk slit gown",
    await genCustomEveningGown("bordeaux_silk_gown", { fabric: "satin", baseCol: PAL.bordeaux, accentCol: PAL.gold, embroidery: true, profile: "satin" }), true);
  upsertVariant("Sylvia.vrm", "N00_902_01_EveningGown_01_CLOTH", "Midnight velvet slit gown",
    await genCustomEveningGown("midnight_velvet_gown", { fabric: "velvet", baseCol: PAL.obsidian, accentCol: PAL.silver, embroidery: true, profile: "velvet" }));
  upsertVariant("Sylvia.vrm", "N00_902_01_EveningGown_01_CLOTH", "Emerald silk & gold gown",
    await genCustomEveningGown("emerald_brocade_gown", { fabric: "satin", baseCol: PAL.emerald, accentCol: PAL.gold, embroidery: true, profile: "satin" }));
  upsertVariant("Sylvia.vrm", "N00_902_01_EveningGown_01_CLOTH", "Black lace & champagne gown",
    await genCustomEveningGown("lace_champagne_gown", { fabric: "lace", baseCol: PAL.obsidian, accentCol: PAL.champagne, laceOverlay: true, profile: "lace" }));

  upsertVariant("Sylvia.vrm", "N00_903_01_Bottoms_01_CLOTH", "Sheer black nylon & lace",
    await genCustomStockings("sheer_black_lace_stockings", { style: "sheer_lace", baseCol: PAL.obsidian, cuffCol: PAL.obsidian, sheerAlpha: 120, profile: "lace" }), true);
  upsertVariant("Sylvia.vrm", "N00_903_01_Bottoms_01_CLOTH", "Gothic fishnet stockings",
    await genCustomStockings("gothic_fishnet_stockings", { style: "fishnet", baseCol: PAL.obsidian, cuffCol: PAL.noir, profile: "lace" }));
  upsertVariant("Sylvia.vrm", "N00_903_01_Bottoms_01_CLOTH", "Burgundy velvet-cuff nylon",
    await genCustomStockings("burgundy_velvet_stockings", { style: "velvet_cuff", baseCol: PAL.noir, cuffCol: PAL.bordeaux, sheerAlpha: 130, profile: "velvet" }));
  upsertVariant("Sylvia.vrm", "N00_903_01_Bottoms_01_CLOTH", "Ivory Chantilly lace stockings",
    await genCustomStockings("ivory_lace_stockings", { style: "sheer_lace", baseCol: PAL.ivory, cuffCol: PAL.ivory, sheerAlpha: 105, profile: "lace" }));

  upsertVariant("Sylvia.vrm", "N00_904_01_Accessory_01_CLOTH", "Black leather & silver harness",
    await genCustomChokerHarness("black_leather_harness", { fabric: "leather", baseCol: PAL.obsidian, metalCol: PAL.silver, profile: "leather" }), true);
  upsertVariant("Sylvia.vrm", "N00_904_01_Accessory_01_CLOTH", "Oxblood velvet & gold harness",
    await genCustomChokerHarness("oxblood_velvet_harness", { fabric: "velvet", baseCol: PAL.bordeaux, metalCol: PAL.gold, profile: "velvet" }));
  upsertVariant("Sylvia.vrm", "N00_904_01_Accessory_01_CLOTH", "Glossy latex & gunmetal",
    await genCustomChokerHarness("gloss_latex_harness", { fabric: "latex", baseCol: PAL.obsidian, metalCol: PAL.gunmetal, profile: "latex" }));

  // --- Sylvia.vrm: Existing Garments ---
  upsertVariant("Sylvia.vrm", "N00_002_01_Tops_01_CLOTH_01", "Gothic velvet knit sweater",
    await genTopOrBodysuit("Sylvia", "N00_002_01_Tops_01_CLOTH_01", "gothic_velvet_sweater", { fabric: "velvet", baseCol: PAL.obsidian, trimCol: PAL.silver, preserveSource: true, profile: "velvet" }));
  upsertVariant("Sylvia.vrm", "N00_002_01_Tops_01_CLOTH_01", "Alt sheer-mesh noir knit",
    await genTopOrBodysuit("Sylvia", "N00_002_01_Tops_01_CLOTH_01", "alt_sheer_mesh_noir_knit", { fabric: "fishnet", baseCol: PAL.charcoal, trimCol: PAL.gunmetal, preserveSource: true, profile: "knit" }));

  upsertVariant("Sylvia.vrm", "N00_003_01_Tops_01_CLOTH", "Lingerie champagne silk crop",
    await genTopOrBodysuit("Sylvia", "N00_003_01_Tops_01_CLOTH", "lingerie_champagne_silk_crop", { fabric: "satin", baseCol: PAL.champagne, trimCol: PAL.rosewood, laceAccent: true, profile: "satin" }));
  upsertVariant("Sylvia.vrm", "N00_003_01_Tops_01_CLOTH", "Alt fishnet-paneled crop",
    await genTopOrBodysuit("Sylvia", "N00_003_01_Tops_01_CLOTH", "alt_fishnet_mesh_crop", { fabric: "fishnet", baseCol: PAL.obsidian, trimCol: PAL.silver, harnessStraps: true, profile: "leather" }));

  upsertVariant("Sylvia.vrm", "N00_004_01_Tops_01_CLOTH", "Gothic velvet mini tunic",
    await genTopOrBodysuit("Sylvia", "N00_004_01_Tops_01_CLOTH", "gothic_velvet_mini_tunic", { fabric: "velvet", baseCol: PAL.obsidian, trimCol: PAL.silver, laceAccent: true, profile: "velvet" }), true);
  upsertVariant("Sylvia.vrm", "N00_004_01_Tops_01_CLOTH", "Bordeaux satin slip tunic",
    await genTopOrBodysuit("Sylvia", "N00_004_01_Tops_01_CLOTH", "bordeaux_satin_slip_tunic", { fabric: "satin", baseCol: PAL.bordeaux, trimCol: PAL.gold, laceAccent: true, profile: "satin" }));
  upsertVariant("Sylvia.vrm", "N00_004_01_Tops_01_CLOTH", "Alt latex-trimmed tunic",
    await genTopOrBodysuit("Sylvia", "N00_004_01_Tops_01_CLOTH", "alt_latex_trimmed_tunic", { fabric: "latex", baseCol: PAL.obsidian, trimCol: PAL.gunmetal, harnessStraps: true, profile: "latex" }));

  upsertVariant("Sylvia.vrm", "N00_003_01_Bottoms_01_CLOTH", "Alt leather & fishnet wrap",
    await genBottomGarment("Sylvia", "N00_003_01_Bottoms_01_CLOTH", "alt_leather_fishnet_wrap", { fabric: "leather", baseCol: PAL.obsidian, trimCol: PAL.silver, laceHem: true, fishnetPanel: true, profile: "leather" }));
  upsertVariant("Sylvia.vrm", "N00_003_01_Bottoms_01_CLOTH", "Evening emerald silk wrap",
    await genBottomGarment("Sylvia", "N00_003_01_Bottoms_01_CLOTH", "evening_emerald_silk_wrap", { fabric: "satin", baseCol: PAL.emerald, trimCol: PAL.gold, laceHem: true, profile: "satin" }));
  upsertVariant("Sylvia.vrm", "N00_003_01_Bottoms_01_CLOTH", "Lingerie noir lace wrap",
    await genBottomGarment("Sylvia", "N00_003_01_Bottoms_01_CLOTH", "lingerie_noir_lace_wrap", { fabric: "lace", baseCol: PAL.noir, trimCol: PAL.rosewood, laceHem: true, profile: "lace" }));

  upsertVariant("Sylvia.vrm", "N00_001_03_Bottoms_01_CLOTH", "Gothic velvet pleated skirt",
    await genBottomGarment("Sylvia", "N00_001_03_Bottoms_01_CLOTH", "gothic_velvet_pleated_skirt", { fabric: "velvet", baseCol: PAL.obsidian, trimCol: PAL.silver, laceHem: true, preserveSource: false, profile: "velvet" }), true);
  upsertVariant("Sylvia.vrm", "N00_001_03_Bottoms_01_CLOTH", "Evening bordeaux satin skirt",
    await genBottomGarment("Sylvia", "N00_001_03_Bottoms_01_CLOTH", "evening_bordeaux_satin_skirt", { fabric: "satin", baseCol: PAL.bordeaux, trimCol: PAL.gold, preserveSource: false, profile: "satin" }));

  upsertVariant("Sylvia.vrm", "N00_008_01_Shoes_01_CLOTH", "Alt latex patent knee boots",
    await genShoesAtlas("Sylvia", "N00_008_01_Shoes_01_CLOTH", "alt_latex_patent_boots_uv", { upperCol: PAL.obsidian, trimCol: PAL.noir, laceCol: PAL.silver, fabric: "latex", profile: "latex" }));
  upsertVariant("Sylvia.vrm", "N00_008_01_Shoes_01_CLOTH", "Gothic oxblood velvet boots",
    await genShoesAtlas("Sylvia", "N00_008_01_Shoes_01_CLOTH", "gothic_oxblood_velvet_boots_uv", { upperCol: PAL.bordeaux, trimCol: PAL.obsidian, laceCol: PAL.gold, fabric: "velvet", profile: "velvet" }));

  // --- Sylvia_bodysuit_pants.vrm ---
  upsertVariant("Sylvia_bodysuit_pants.vrm", "N00_010_01_Onepiece_00_CLOTH", "Lingerie black lace bodysuit",
    await genTopOrBodysuit("Sylvia_bodysuit_pants", "N00_010_01_Onepiece_00_CLOTH", "gothic_lace_satin_bodysuit", { fabric: "lace", baseCol: PAL.obsidian, trimCol: PAL.silver, laceAccent: true, preserveSource: true, profile: "lace" }));
  upsertVariant("Sylvia_bodysuit_pants.vrm", "N00_010_01_Onepiece_00_CLOTH", "Alt obsidian latex bodysuit",
    await genTopOrBodysuit("Sylvia_bodysuit_pants", "N00_010_01_Onepiece_00_CLOTH", "alt_obsidian_latex_bodysuit", { fabric: "latex", baseCol: PAL.obsidian, trimCol: PAL.gunmetal, preserveSource: true, profile: "latex" }));
  upsertVariant("Sylvia_bodysuit_pants.vrm", "N00_010_01_Onepiece_00_CLOTH", "Evening burgundy velvet bodysuit",
    await genTopOrBodysuit("Sylvia_bodysuit_pants", "N00_010_01_Onepiece_00_CLOTH", "evening_burgundy_velvet_bodysuit", { fabric: "velvet", baseCol: PAL.bordeaux, trimCol: PAL.gold, preserveSource: true, profile: "velvet" }));
  upsertVariant("Sylvia_bodysuit_pants.vrm", "N00_011_03_Bottoms_01_CLOTH", "Alt coated leather trousers",
    await genBottomGarment("Sylvia_bodysuit_pants", "N00_011_03_Bottoms_01_CLOTH", "alt_coated_leather_pants", { fabric: "latex", baseCol: PAL.obsidian, trimCol: PAL.silver, belt: true, profile: "latex" }));
  upsertVariant("Sylvia_bodysuit_pants.vrm", "N00_011_03_Bottoms_01_CLOTH", "Evening wine satin trousers",
    await genBottomGarment("Sylvia_bodysuit_pants", "N00_011_03_Bottoms_01_CLOTH", "evening_wine_satin_trousers", { fabric: "satin", baseCol: PAL.bordeaux, trimCol: PAL.gold, belt: true, profile: "satin" }));
  upsertVariant("Sylvia_bodysuit_pants.vrm", "N00_006_01_Shoes_01_CLOTH", "Alt patent noir high-tops",
    await genShoesAtlas("Sylvia_bodysuit_pants", "N00_006_01_Shoes_01_CLOTH", "alt_patent_noir_hightops_uv", { upperCol: PAL.obsidian, trimCol: PAL.noir, laceCol: PAL.silver, fabric: "latex", profile: "latex" }));

  // --- Sylvia_bodysuit_skirt.vrm ---
  upsertVariant("Sylvia_bodysuit_skirt.vrm", "N00_010_01_Onepiece_00_CLOTH", "Alt obsidian latex bodysuit",
    await genTopOrBodysuit("Sylvia_bodysuit_skirt", "N00_010_01_Onepiece_00_CLOTH", "alt_obsidian_latex_bodysuit", { fabric: "latex", baseCol: PAL.obsidian, trimCol: PAL.gunmetal, preserveSource: true, profile: "latex" }));
  upsertVariant("Sylvia_bodysuit_skirt.vrm", "N00_010_01_Onepiece_00_CLOTH", "Evening bordeaux velvet bodysuit",
    await genTopOrBodysuit("Sylvia_bodysuit_skirt", "N00_010_01_Onepiece_00_CLOTH", "evening_bordeaux_velvet_bodysuit", { fabric: "velvet", baseCol: PAL.bordeaux, trimCol: PAL.gold, preserveSource: true, profile: "velvet" }));
  upsertVariant("Sylvia_bodysuit_skirt.vrm", "N00_001_03_Bottoms_01_CLOTH_01", "Alt leather buckled skirt",
    await genBottomGarment("Sylvia_bodysuit_skirt", "N00_001_03_Bottoms_01_CLOTH_01", "alt_leather_skirt_01", { fabric: "leather", baseCol: PAL.obsidian, trimCol: PAL.silver, laceHem: true, profile: "leather" }));
  upsertVariant("Sylvia_bodysuit_skirt.vrm", "N00_001_03_Bottoms_01_CLOTH_02", "Alt fishnet petticoat",
    await genBottomGarment("Sylvia_bodysuit_skirt", "N00_001_03_Bottoms_01_CLOTH_02", "alt_fishnet_petticoat_02", { fabric: "fishnet", baseCol: PAL.noir, trimCol: PAL.silver, laceHem: true, belt: false, profile: "lace" }));
  upsertVariant("Sylvia_bodysuit_skirt.vrm", "N00_001_03_Bottoms_01_CLOTH_01", "Evening emerald satin skirt",
    await genBottomGarment("Sylvia_bodysuit_skirt", "N00_001_03_Bottoms_01_CLOTH_01", "evening_emerald_satin_skirt_01", { fabric: "satin", baseCol: PAL.emerald, trimCol: PAL.gold, profile: "satin" }));
  upsertVariant("Sylvia_bodysuit_skirt.vrm", "N00_001_03_Bottoms_01_CLOTH_02", "Evening black tulle petticoat",
    await genBottomGarment("Sylvia_bodysuit_skirt", "N00_001_03_Bottoms_01_CLOTH_02", "evening_tulle_petticoat_02", { fabric: "lace", baseCol: PAL.obsidian, trimCol: PAL.gold, laceHem: true, belt: false, profile: "lace" }));
  upsertVariant("Sylvia_bodysuit_skirt.vrm", "N00_006_01_Shoes_01_CLOTH", "Gothic patent high-tops",
    await genShoesAtlas("Sylvia_bodysuit_skirt", "N00_006_01_Shoes_01_CLOTH", "gothic_patent_hightops_uv", { upperCol: PAL.obsidian, trimCol: PAL.bordeaux, laceCol: PAL.silver, fabric: "latex", profile: "latex" }));

  // --- Sylvia_casual.vrm ---
  upsertVariant("Sylvia_casual.vrm", "N00_010_01_Onepiece_00_CLOTH", "Lingerie black lace bralette",
    await genTopOrBodysuit("Sylvia_casual", "N00_010_01_Onepiece_00_CLOTH", "lingerie_black_lace_bralette", { fabric: "lace", baseCol: PAL.obsidian, trimCol: PAL.silver, preserveSource: true, profile: "lace" }), true);
  upsertVariant("Sylvia_casual.vrm", "N00_010_01_Onepiece_00_CLOTH", "Champagne silk bralette",
    await genTopOrBodysuit("Sylvia_casual", "N00_010_01_Onepiece_00_CLOTH", "lingerie_champagne_silk_bralette", { fabric: "satin", baseCol: PAL.champagne, trimCol: PAL.rosewood, preserveSource: true, profile: "satin" }));
  upsertVariant("Sylvia_casual.vrm", "N00_010_01_Onepiece_00_CLOTH", "Burgundy velvet bralette",
    await genTopOrBodysuit("Sylvia_casual", "N00_010_01_Onepiece_00_CLOTH", "gothic_burgundy_velvet_bralette", { fabric: "velvet", baseCol: PAL.bordeaux, trimCol: PAL.gold, preserveSource: true, profile: "velvet" }));
  upsertVariant("Sylvia_casual.vrm", "N00_010_01_Onepiece_00_CLOTH", "Alt mesh strap bralette",
    await genTopOrBodysuit("Sylvia_casual", "N00_010_01_Onepiece_00_CLOTH", "alt_mesh_strap_bralette", { fabric: "mesh", baseCol: PAL.noir, trimCol: PAL.gunmetal, preserveSource: true, profile: "leather" }));
  upsertVariant("Sylvia_casual.vrm", "N00_003_01_Tops_01_CLOTH", "Alt sheer-mesh noir crop",
    await genTopOrBodysuit("Sylvia_casual", "N00_003_01_Tops_01_CLOTH", "alt_sheer_mesh_crop", { fabric: "mesh", baseCol: PAL.obsidian, trimCol: PAL.silver, harnessStraps: true, preserveSource: true, profile: "lace" }));
  upsertVariant("Sylvia_casual.vrm", "N00_003_01_Tops_01_CLOTH", "Seductive burgundy rib crop",
    await genTopOrBodysuit("Sylvia_casual", "N00_003_01_Tops_01_CLOTH", "casual_burgundy_rib_crop", { fabric: "rib", baseCol: PAL.bordeaux, trimCol: PAL.champagne, preserveSource: true, profile: "knit" }));
  upsertVariant("Sylvia_casual.vrm", "N00_011_03_Bottoms_01_CLOTH", "Alt coated leather pants",
    await genBottomGarment("Sylvia_casual", "N00_011_03_Bottoms_01_CLOTH", "alt_coated_leather_pants", { fabric: "latex", baseCol: PAL.obsidian, trimCol: PAL.silver, belt: true, profile: "latex" }));
  upsertVariant("Sylvia_casual.vrm", "N00_011_03_Bottoms_01_CLOTH", "Alt fishnet-panel dark denim",
    await genBottomGarment("Sylvia_casual", "N00_011_03_Bottoms_01_CLOTH", "alt_fishnet_denim_pants", { fabric: "denim", baseCol: PAL.charcoal, trimCol: PAL.silver, fishnetPanel: true, profile: "denim" }));
  upsertVariant("Sylvia_casual.vrm", "N00_004_01_Shoes_01_CLOTH", "Gothic calfskin sneakers",
    await genShoesAtlas("Sylvia_casual", "N00_004_01_Shoes_01_CLOTH", "gothic_calfskin_sneakers_uv", { upperCol: PAL.obsidian, trimCol: PAL.bordeaux, laceCol: PAL.silver, fabric: "leather", profile: "leather" }));

  // --- Sylvia_casual_short.vrm ---
  upsertVariant("Sylvia_casual_short.vrm", "N00_010_01_Onepiece_00_CLOTH_02", "Lingerie black lace cami",
    await genTopOrBodysuit("Sylvia_casual_short", "N00_010_01_Onepiece_00_CLOTH_02", "lingerie_black_lace_cami", { fabric: "lace", baseCol: PAL.obsidian, trimCol: PAL.silver, preserveSource: true, profile: "lace" }));
  upsertVariant("Sylvia_casual_short.vrm", "N00_010_01_Onepiece_00_CLOTH_02", "Evening wine satin cami",
    await genTopOrBodysuit("Sylvia_casual_short", "N00_010_01_Onepiece_00_CLOTH_02", "evening_wine_satin_cami", { fabric: "satin", baseCol: PAL.bordeaux, trimCol: PAL.gold, preserveSource: true, profile: "satin" }));
  upsertVariant("Sylvia_casual_short.vrm", "N00_003_01_Tops_01_CLOTH", "Alt sheer-sleeve noir top",
    await genTopOrBodysuit("Sylvia_casual_short", "N00_003_01_Tops_01_CLOTH", "alt_sheer_sleeve_noir_top", { fabric: "mesh", baseCol: PAL.obsidian, trimCol: PAL.silver, laceAccent: true, preserveSource: true, profile: "lace" }));
  upsertVariant("Sylvia_casual_short.vrm", "N00_003_01_Tops_01_CLOTH", "Crimson silk off-shoulder",
    await genTopOrBodysuit("Sylvia_casual_short", "N00_003_01_Tops_01_CLOTH", "lingerie_crimson_silk_offshoulder", { fabric: "satin", baseCol: PAL.crimson, trimCol: PAL.champagne, preserveSource: true, profile: "satin" }));
  upsertVariant("Sylvia_casual_short.vrm", "N00_001_02_Bottoms_01_CLOTH", "Alt black leather shorts",
    await genBottomGarment("Sylvia_casual_short", "N00_001_02_Bottoms_01_CLOTH", "alt_black_leather_shorts", { fabric: "leather", baseCol: PAL.obsidian, trimCol: PAL.silver, belt: true, profile: "leather" }));
  upsertVariant("Sylvia_casual_short.vrm", "N00_001_02_Bottoms_01_CLOTH", "Gothic lace-hem denim shorts",
    await genBottomGarment("Sylvia_casual_short", "N00_001_02_Bottoms_01_CLOTH", "gothic_lace_hem_denim_shorts", { fabric: "denim", baseCol: PAL.charcoal, trimCol: PAL.silver, laceHem: true, profile: "denim" }));
  upsertVariant("Sylvia_casual_short.vrm", "N00_006_01_Shoes_01_CLOTH", "Alt patent stud high-tops",
    await genShoesAtlas("Sylvia_casual_short", "N00_006_01_Shoes_01_CLOTH", "alt_patent_stud_hightops_uv", { upperCol: PAL.obsidian, trimCol: PAL.charcoal, laceCol: PAL.silver, fabric: "latex", profile: "latex" }));

  // --- Sylvia_casual_skirt.vrm ---
  upsertVariant("Sylvia_casual_skirt.vrm", "N00_010_01_Onepiece_00_CLOTH_02", "Lingerie black lace cami",
    await genTopOrBodysuit("Sylvia_casual_skirt", "N00_010_01_Onepiece_00_CLOTH_02", "lingerie_black_lace_cami", { fabric: "lace", baseCol: PAL.obsidian, trimCol: PAL.silver, preserveSource: true, profile: "lace" }));
  upsertVariant("Sylvia_casual_skirt.vrm", "N00_003_01_Tops_01_CLOTH", "Gothic plum velvet off-shoulder",
    await genTopOrBodysuit("Sylvia_casual_skirt", "N00_003_01_Tops_01_CLOTH", "gothic_plum_velvet_offshoulder", { fabric: "velvet", baseCol: PAL.plum, trimCol: PAL.silver, laceAccent: true, preserveSource: true, profile: "velvet" }));
  upsertVariant("Sylvia_casual_skirt.vrm", "N00_002_04_Tops_01_CLOTH", "Burgundy satin waist corset",
    await genTopOrBodysuit("Sylvia_casual_skirt", "N00_002_04_Tops_01_CLOTH", "gothic_burgundy_satin_corset", { fabric: "satin", baseCol: PAL.bordeaux, trimCol: PAL.gold, preserveSource: true, profile: "satin" }));
  upsertVariant("Sylvia_casual_skirt.vrm", "N00_002_04_Tops_01_CLOTH", "Gothic velvet brocade corset",
    await genTopOrBodysuit("Sylvia_casual_skirt", "N00_002_04_Tops_01_CLOTH", "gothic_velvet_embroidery_corset", { fabric: "embroidery", baseCol: PAL.obsidian, trimCol: PAL.silver, preserveSource: true, profile: "embroidery" }));
  upsertVariant("Sylvia_casual_skirt.vrm", "N00_002_04_Tops_01_CLOTH", "Alt latex harness corset",
    await genTopOrBodysuit("Sylvia_casual_skirt", "N00_002_04_Tops_01_CLOTH", "alt_latex_harness_corset", { fabric: "latex", baseCol: PAL.obsidian, trimCol: PAL.gunmetal, preserveSource: true, profile: "latex" }));
  upsertVariant("Sylvia_casual_skirt.vrm", "N00_001_03_Bottoms_01_CLOTH_01", "Gothic velvet mini skirt",
    await genBottomGarment("Sylvia_casual_skirt", "N00_001_03_Bottoms_01_CLOTH_01", "gothic_velvet_mini_01", { fabric: "velvet", baseCol: PAL.obsidian, trimCol: PAL.silver, laceHem: true, profile: "velvet" }));
  upsertVariant("Sylvia_casual_skirt.vrm", "N00_001_03_Bottoms_01_CLOTH_02", "Gothic lace tier skirt",
    await genBottomGarment("Sylvia_casual_skirt", "N00_001_03_Bottoms_01_CLOTH_02", "gothic_lace_tier_02", { fabric: "lace", baseCol: PAL.noir, trimCol: PAL.silver, laceHem: true, belt: false, profile: "lace" }));
  upsertVariant("Sylvia_casual_skirt.vrm", "N00_004_01_Shoes_01_CLOTH", "Gothic buckled Mary Janes",
    await genShoesAtlas("Sylvia_casual_skirt", "N00_004_01_Shoes_01_CLOTH", "gothic_buckled_maryjanes_uv", { upperCol: PAL.obsidian, trimCol: PAL.bordeaux, laceCol: PAL.silver, fabric: "latex", profile: "latex" }));

  // --- Sylvia_comfy.vrm ---
  upsertVariant("Sylvia_comfy.vrm", "N00_010_01_Onepiece_00_CLOTH_02", "Lingerie black lace cami",
    await genTopOrBodysuit("Sylvia_comfy", "N00_010_01_Onepiece_00_CLOTH_02", "lingerie_black_lace_cami", { fabric: "lace", baseCol: PAL.obsidian, trimCol: PAL.rosewood, preserveSource: true, profile: "lace" }));
  upsertVariant("Sylvia_comfy.vrm", "N00_010_01_Onepiece_00_CLOTH_02", "Wine silk & ribbon cami",
    await genTopOrBodysuit("Sylvia_comfy", "N00_010_01_Onepiece_00_CLOTH_02", "lingerie_wine_silk_ribbon_cami", { fabric: "satin", baseCol: PAL.bordeaux, trimCol: PAL.champagne, preserveSource: true, profile: "satin" }));
  upsertVariant("Sylvia_comfy.vrm", "N00_001_02_Bottoms_01_CLOTH", "Lingerie black satin shorts",
    await genBottomGarment("Sylvia_comfy", "N00_001_02_Bottoms_01_CLOTH", "lingerie_black_satin_lace_shorts", { fabric: "satin", baseCol: PAL.obsidian, trimCol: PAL.champagne, laceHem: true, belt: false, profile: "satin" }));
  upsertVariant("Sylvia_comfy.vrm", "N00_001_02_Bottoms_01_CLOTH", "Burgundy silk lounge shorts",
    await genBottomGarment("Sylvia_comfy", "N00_001_02_Bottoms_01_CLOTH", "lingerie_burgundy_silk_shorts", { fabric: "satin", baseCol: PAL.bordeaux, trimCol: PAL.blush, laceHem: true, belt: false, profile: "satin" }));
  upsertVariant("Sylvia_comfy.vrm", "N00_006_01_Shoes_01_CLOTH", "Gothic velvet lounge kicks",
    await genShoesAtlas("Sylvia_comfy", "N00_006_01_Shoes_01_CLOTH", "gothic_velvet_lounge_hightops_uv", { upperCol: PAL.obsidian, trimCol: PAL.plum, laceCol: PAL.champagne, fabric: "velvet", profile: "velvet" }));

  // --- Sylvia_dress_jacket.vrm ---
  upsertVariant("Sylvia_dress_jacket.vrm", "N00_005_01_Tops_01_CLOTH", "Evening burgundy velvet blazer",
    await genTopOrBodysuit("Sylvia_dress_jacket", "N00_005_01_Tops_01_CLOTH", "evening_burgundy_velvet_blazer", { fabric: "velvet", baseCol: PAL.bordeaux, trimCol: PAL.gold, preserveSource: true, profile: "velvet" }));
  upsertVariant("Sylvia_dress_jacket.vrm", "N00_005_01_Tops_01_CLOTH", "Gothic brocade evening jacket",
    await genTopOrBodysuit("Sylvia_dress_jacket", "N00_005_01_Tops_01_CLOTH", "gothic_brocade_evening_jacket", { fabric: "embroidery", baseCol: PAL.obsidian, trimCol: PAL.silver, preserveSource: true, profile: "embroidery" }));
  upsertVariant("Sylvia_dress_jacket.vrm", "N00_002_01_Tops_01_CLOTH", "Evening crimson satin bodice",
    await genTopOrBodysuit("Sylvia_dress_jacket", "N00_002_01_Tops_01_CLOTH", "evening_crimson_satin_bodice", { fabric: "satin", baseCol: PAL.crimson, trimCol: PAL.gold, laceAccent: true, preserveSource: true, profile: "satin" }));
  upsertVariant("Sylvia_dress_jacket.vrm", "N00_002_01_Tops_01_CLOTH", "Gothic black lace bodice",
    await genTopOrBodysuit("Sylvia_dress_jacket", "N00_002_01_Tops_01_CLOTH", "gothic_black_lace_bodice", { fabric: "lace", baseCol: PAL.obsidian, trimCol: PAL.silver, laceAccent: true, preserveSource: true, profile: "lace" }));
  upsertVariant("Sylvia_dress_jacket.vrm", "N00_002_01_Tops_01_CLOTH", "Evening emerald silk bodice",
    await genTopOrBodysuit("Sylvia_dress_jacket", "N00_002_01_Tops_01_CLOTH", "evening_emerald_silk_bodice", { fabric: "satin", baseCol: PAL.emerald, trimCol: PAL.gold, preserveSource: true, profile: "satin" }));
  upsertVariant("Sylvia_dress_jacket.vrm", "N00_010_01_Onepiece_00_CLOTH_03", "Gothic velvet silver ribbon",
    await genTopOrBodysuit("Sylvia_dress_jacket", "N00_010_01_Onepiece_00_CLOTH_03", "gothic_velvet_silver_ribbon", { fabric: "velvet", baseCol: PAL.obsidian, trimCol: PAL.silver, preserveSource: true, profile: "velvet" }));
  upsertVariant("Sylvia_dress_jacket.vrm", "N00_001_03_Bottoms_01_CLOTH_01", "Evening emerald silk skirt",
    await genBottomGarment("Sylvia_dress_jacket", "N00_001_03_Bottoms_01_CLOTH_01", "evening_emerald_silk_skirt_01", { fabric: "satin", baseCol: PAL.emerald, trimCol: PAL.gold, profile: "satin" }));
  upsertVariant("Sylvia_dress_jacket.vrm", "N00_001_03_Bottoms_01_CLOTH_02", "Evening black tulle petticoat",
    await genBottomGarment("Sylvia_dress_jacket", "N00_001_03_Bottoms_01_CLOTH_02", "evening_tulle_petticoat_02", { fabric: "lace", baseCol: PAL.obsidian, trimCol: PAL.gold, laceHem: true, belt: false, profile: "lace" }));
  upsertVariant("Sylvia_dress_jacket.vrm", "N00_004_01_Shoes_01_CLOTH", "Evening patent ankle shoes",
    await genShoesAtlas("Sylvia_dress_jacket", "N00_004_01_Shoes_01_CLOTH", "evening_patent_ankle_shoes_uv", { upperCol: PAL.obsidian, trimCol: PAL.bordeaux, laceCol: PAL.gold, fabric: "latex", profile: "latex" }));

  // --- Sylvia_hoodie.vrm ---
  upsertVariant("Sylvia_hoodie.vrm", "N00_005_01_Tops_01_CLOTH", "Gothic black velvet hoodie",
    await genTopOrBodysuit("Sylvia_hoodie", "N00_005_01_Tops_01_CLOTH", "gothic_black_velvet_hoodie", { fabric: "velvet", baseCol: PAL.obsidian, trimCol: PAL.silver, preserveSource: true, profile: "velvet" }));
  upsertVariant("Sylvia_hoodie.vrm", "N00_005_01_Tops_01_CLOTH", "Alt fishnet-panel noir hoodie",
    await genTopOrBodysuit("Sylvia_hoodie", "N00_005_01_Tops_01_CLOTH", "alt_fishnet_panel_noir_hoodie", { fabric: "cotton", baseCol: PAL.noir, trimCol: PAL.gunmetal, harnessStraps: true, preserveSource: true, profile: "knit" }));
  upsertVariant("Sylvia_hoodie.vrm", "N00_001_02_Bottoms_01_CLOTH", "Alt leather-trimmed shorts",
    await genBottomGarment("Sylvia_hoodie", "N00_001_02_Bottoms_01_CLOTH", "alt_leather_trimmed_shorts", { fabric: "leather", baseCol: PAL.obsidian, trimCol: PAL.silver, belt: true, profile: "leather" }));
  upsertVariant("Sylvia_hoodie.vrm", "N00_001_02_Bottoms_01_CLOTH", "Gothic lace-hem denim shorts",
    await genBottomGarment("Sylvia_hoodie", "N00_001_02_Bottoms_01_CLOTH", "gothic_lace_hem_denim_shorts", { fabric: "denim", baseCol: PAL.charcoal, trimCol: PAL.silver, laceHem: true, profile: "denim" }));
  upsertVariant("Sylvia_hoodie.vrm", "N00_004_01_Shoes_01_CLOTH", "Alt leather gunmetal sneakers",
    await genShoesAtlas("Sylvia_hoodie", "N00_004_01_Shoes_01_CLOTH", "alt_leather_gunmetal_sneakers_uv", { upperCol: PAL.obsidian, trimCol: PAL.charcoal, laceCol: PAL.silver, fabric: "leather", profile: "leather" }));

  fs.writeFileSync(WARDROBE_JSON, JSON.stringify(wardrobe, null, 2) + "\n");
  console.log("\nUpdated wardrobe.json successfully!");
}

async function catalogPass() {
  const looks = {
    Sylvia: ["Bordeaux", "burgundy", "velvet", "charcoal", "satin"],
    Sylvia_bodysuit_pants: ["Gunmetal", "charcoal", "satin", "obsidian", "leather"],
    Sylvia_bodysuit_skirt: ["Rosewood", "rosewood", "satin", "plum", "velvet"],
    Sylvia_casual: ["Espresso", "champagne", "rib", "charcoal", "denim"],
    Sylvia_casual_short: ["Crimson", "crimson", "rib", "obsidian", "denim"],
    Sylvia_casual_skirt: ["Damson", "plum", "velvet", "burgundy", "satin"],
    Sylvia_comfy: ["Blush", "blush", "cotton", "rosewood", "satin"],
    Sylvia_dress_jacket: ["Emerald", "emerald", "satin", "emerald", "satin"],
    Sylvia_hoodie: ["After hours", "bordeaux", "terry", "charcoal", "denim"],
  };
  await loadFabricSwatches();
  const wardrobe = JSON.parse(fs.readFileSync(WARDROBE_JSON, "utf8"));
  for (const [model, [label, top, weave, bottom, cloth]] of Object.entries(looks)) {
    const config = wardrobe.models[model + ".vrm"];
    const vrm = loadVrm("model/" + model + ".vrm");
    config.textureVariants = {};
    for (const layer of vrm.gltf.materials) {
      const name = layer.name.split(" ")[0];
      if (!name.includes("CLOTH") || name.endsWith("Onepiece_00_CLOTH_01")) continue;
      if (model === "Sylvia_casual" && name.includes("Onepiece")) continue;
      if (config.hiddenMaterials?.includes(name) || config.defaultHiddenMaterials?.includes(name)) continue;
      const shoe = name.includes("Shoes");
      const lining = name.endsWith("Bottoms_01_CLOTH_02");
      const jacket = model === "Sylvia_dress_jacket" && name.includes("005_01_Tops");
      const accent = name.includes("002_04_Tops") || name.endsWith("CLOTH_03");
      const lower = name.includes("Bottoms");
      const fabric = shoe || accent ? "leather" : lining ? "lace" : jacket ? "velvet" : lower ? cloth : weave;
      const tint = PAL[shoe || accent ? "obsidian" : jacket || lining ? "charcoal" : lower ? bottom : top];
      const profile = {
        ...(SYLTOON_PROFILES[fabric] ?? SYLTOON_PROFILES.knit),
        sylRimStrength: fabric === "velvet" ? 0.45 : 0.28,
        sylRimBaseColorInfluence: 0.92,
        sylSpecStrength: ({ satin: 0.19, leather: 0.14, velvet: 0.05 })[fabric] ?? 0.025,
        sylSpecBaseColorInfluence: 0.85,
        sylShadeNormalStrength: 0.68,
      };
      await refreshMaterial("model/" + model + ".vrm", name, vrm);
      const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(model, name);
      const { lo, hi } = sourceLumaStats(sourceRaw, maskRaw, W, H);
      const preserveShading = name.includes("008_01_Shoes") || name.endsWith("CLOTH_03");
      const { buf, heightArr } = paintShader(W, H, maskRaw, sourceRaw, null, ({ px, py, lum }) => {
        const t = clamp((lum - lo) / (hi - lo));
        const sw = sampleSwatchBilinear(fabric, px / Math.max(W,H), py / Math.max(W,H), 1);
        if (preserveShading) {
          const dye = shoe ? PAL[top] : tint;
          const col = dye.map(c => lum * (155 + c * 0.6) * (0.92 + 0.08 * sw.d));
          return { col, h: 0.43 + 0.04 * sw.h + 0.1 * t };
        }
        const base = mixRgb(tint, shoe ? PAL[top] : PAL.champagne, (shoe ? 0.8 : 0.22) * t ** 4);
        const shade = (0.54 + 0.76 * t) * (1 + (sw.d - 1) * (shoe ? 0.08 : 0.48));
        return { col: mulRgb(base, shade), h: 0.43 + 0.04 * sw.h + 0.1 * t };
      });
      const maps = await saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, true,
        `wardrobe/${model}/catalog_${name}.png`, 1.3);
      config.textureVariants[name] = [{ label: label + " · " + fabric, ...maps, shadeMultiply: maps.map, sylToon: profile }];
    }
  }
  fs.writeFileSync(WARDROBE_JSON, JSON.stringify(wardrobe, null, 2) + "\n");
}

function padCut(field, W, maskRaw, buf, heightArr) {
  // Extend only the triangle boundary. A cut inside a triangle must stay open.
  for (let i = 0; i < field.hitArr.length; i++) {
    if (field.hitArr[i] || maskRaw[i * 4 + 3] < 128) continue;
    for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) {
      if (!field.hitArr[j] || Math.abs(i % W - j % W) > 1) continue;
      buf.copy(buf, i * 4, j * 4, j * 4 + 4);
      heightArr[i] = heightArr[j];
      break;
    }
  }
}

const neutrals = {
  ink: [25,26,30], graphite: [54,56,62], chalk: [227,225,218], silver: [196,201,207],
  stone: [154,149,140], taupe: [111,104,94], smoke: [112,116,123], pearl: [198,194,184],
};

// Top, bottom, accent and waist height in the model's rest pose.
const seoulLooks = {
  Sylvia: ["chalk", "graphite", "ink", 1.32],
  Sylvia_bodysuit_pants: ["ink", "stone", "chalk", 1.30],
  Sylvia_bodysuit_skirt: ["pearl", "ink", "silver", 1.28],
  Sylvia_casual_short: ["graphite", "chalk", "ink", 1.23],
  Sylvia_casual_skirt: ["ink", "stone", "chalk", 1.22],
  Sylvia_casual: ["chalk", "graphite", "ink", 1.315],
  Sylvia_comfy: ["pearl", "taupe", "chalk", 1.23],
  Sylvia_dress_jacket: ["chalk", "graphite", "ink", 1.31],
  Sylvia_hoodie: ["smoke", "ink", "chalk", 1.24],
};

async function collectionPass(collection) {
  const fashion = collection !== "Seoul";
  await loadFabricSwatches();
  const wardrobe = JSON.parse(fs.readFileSync(WARDROBE_JSON, "utf8"));
  for (const [model, [top, bottom, accent, waist]] of Object.entries(seoulLooks)) {
    const only = fashion ? process.env.FASHION_MODEL : process.env.SEOUL_MODEL;
    if (only && only !== model) continue;
    const file = model + ".vrm";
    const config = wardrobe.models[file];
    const vrm = loadVrm("model/" + file);
    const variants = config.textureVariants;
    for (const mat of vrm.gltf.materials) {
      const name = mat.name.split(" ")[0];
      if (!name.includes("CLOTH") || name.endsWith("Onepiece_00_CLOTH_01")) continue;
      if (process.env.FASHION_MATERIAL && !name.startsWith(process.env.FASHION_MATERIAL)) continue;
      const cut = collectionCut(collection,model,name);
      const keepNeck = retainNeckline(model, name);
      if (config.hiddenMaterials?.includes(name) || (config.defaultHiddenMaterials?.includes(name) && !cut)) continue;
      if (model === "Sylvia" && !cut && !name.includes("008_01_Shoes")) continue;
      if (model === "Sylvia_casual" && name.includes("Onepiece")) continue;
      const replaces = model !== "Sylvia" || !cut ? undefined : name.includes("Tops")
        ? "N00_002_01_Tops_01_CLOTH_01" : "N00_003_01_Bottoms_01_CLOTH";
      const shoe = name.includes("Shoes");
      const lower = name.includes("Bottoms");
      const skirt = name.includes("001_03_Bottoms");
      const pants = name.includes("011_03_Bottoms");
      const lining = skirt && name.endsWith("_02");
      const jacket = model === "Sylvia_dress_jacket" && name.includes("005_01_Tops");
      const hoodie = name.includes("005_01_Tops") && !jacket;
      const belt = name.includes("002_04_Tops");
      const ribbon = name.endsWith("CLOTH_03");
      const inner = name.endsWith("Onepiece_00_CLOTH_02") && model !== "Sylvia_comfy";
      const suit = name.endsWith("Onepiece_00_CLOTH");
      const dye = shoe || jacket || belt || ribbon ? "ink" : lining || inner ? accent : lower ? bottom : top;
      const stage = fashion && fashionLook(collection,model,{shoe,lower,skirt,pants,lining,jacket,hoodie,belt,ribbon,inner,suit,waist});
      const fabric = stage ? stage.fabric : shoe || belt ? "leather" : lining ? "lace" : suit || ribbon ? "satin"
        : jacket || skirt || pants ? "wool" : hoodie ? "terry" : lower ? (model === "Sylvia_comfy" ? "satin" : "wool") : "rib";
      const label = shoe ? "Leather" : jacket ? "Short blazer" : hoodie ? "Zip hoodie" : belt ? "Waist cincher"
        : lining ? "Lace tier" : skirt ? "Wrap mini" : pants ? "Suit trousers" : lower ? "Hot pants"
        : ribbon ? "Silk bow" : suit ? "Satin body" : inner || model === "Sylvia_comfy" ? "Cami"
        : model === "Sylvia_dress_jacket" ? "Blouse" : "Bias knit";
      await refreshMaterial("model/" + file, name, vrm);
      const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(model, name);
      const field = buildMeshCoordField(W, H, getPrimitive(vrm.gltf, vrm.bin, name));

      const {buf, heightArr} = paintShader(W,H,maskRaw,sourceRaw,field,({ x,y,z,u,v,px,py,lum,hit }) => {
        const edge = cut ? cut(x,y,z,u,v) : 1;
        const sw = sampleSwatchBilinear(fabric, px / Math.max(W,H), py / Math.max(W,H), 1);
        if (stage) return stage.paint(x,y,z,edge,lum,sw,!cut || (hit && edge >= 0) ? 255 : 0);
        const base = neutrals[dye];
        const front = z > 0;
        const side = Math.abs(x);
        const angle = Math.atan2(x,z);
        let light = cut ? 1 : 0.65 + 0.5 * lum;
        let h = 0.475 + 0.05 * sw.h;
        let tone = base;

        if (shoe || ribbon || suit || inner) {
          // Retain the baked laces, sole and bodice seams in achromatic values.
          const l = 255 * lum;
          const gain = shoe ? 0.79 : ribbon ? 0.58 : dye === "ink" ? 0.55 : 0.95;
          const col = base.map(c => (gain*l + c*(shoe ? 0.18 : 0.28)) * (1 + (shoe ? 0.06 : 0.48)*(sw.d-1)));
          return { col, h: h + 0.08*lum, alpha: !cut || (hit && edge >= 0) ? 255 : 0 };
        }
        if (lower || belt) {
          const alpha = !cut || (hit && edge >= 0) ? 255 : 0;
          if (lining) {
            const hemPx = model === "Sylvia_casual_skirt" ? edge*H : edge*1000;
            return { ...pleatedSilk(base,px,py,hemPx,lum,sw.d), alpha };
          }
          if (lower && !skirt) {
            return { ...suiting(base,px,py,lum,edge,waist-y,pants,model === "Sylvia_comfy",sw), alpha };
          }
          const grain = nap(px,py);
          h = 0.5 + grain*0.018;
          light = 0.91 + 0.065*Math.cos(32*angle) + 0.05*grain;
          if (belt) light = 0.75 + 0.5*lum + 0.04*grain;
          else if (model === "Sylvia_casual_skirt") {
            const check = Math.min(Math.abs(Math.sin(26*Math.PI*u)), Math.abs(Math.sin(6*Math.PI*v)));
            tone = mixRgb(base,neutrals.graphite,0.72*(1-smoothstep(0.05,0.20,check)));
          } else {
            const pin = Math.abs(Math.sin(Math.PI*u*40));
            tone = mixRgb(base, neutrals.pearl, 0.095*(1-smoothstep(0.04,0.19,pin)));
            light *= 0.78 + 0.22*smoothstep(0.050,0.055,waist-y);
          }
          return { col: mulRgb(tone,light*(0.55+0.45*sw.d)), h, alpha };
        } else {
          const hem = edge;
          if (fabric === "rib") {
            const rib = Math.cos(2*Math.PI*px/12);
            light *= 0.96 + 0.04*rib;
            h += 0.016*rib;
          }
          if (hem < 0.012) { tone = neutrals[accent]; h = 0.59; }
          if (hem > 0.015 && hem < 0.018) tone = mixRgb(base, neutrals[accent], 0.55);
          if (jacket && front && Math.abs(x) < 0.1 && y > 1.3) tone = neutrals.graphite;
          if (model === "Sylvia_dress_jacket" && !jacket) {
            const lapel = side - 0.029 - 0.19 * Math.max(0, y - 1.28);
            tone = front && lapel < 0 ? neutrals.chalk : neutrals.ink;
            if (front && lapel >= 0 && lapel < 0.018) tone = neutrals.graphite;
          }
          if (front && (jacket || hoodie || model === "Sylvia_casual_skirt")) {
            const placket = jacket ? Math.abs(side-0.081) : side;
            if (!jacket && placket < 0.012) tone = neutrals.ink;
            if (hoodie ? placket < 0.0028 : Math.hypot(placket,(y%0.053)-0.026) < 0.0065) {
              tone = neutrals.silver; h = 0.63;
            }
          }
          if (hoodie && front && y < 1.228 && side < 0.11 - 0.36*(y-1.18) && side > 0.013)
            light *= 0.78;
        }
        return { col: mulRgb(tone,light*(0.46+0.54*sw.d)), h, alpha: !cut || (hit && edge >= 0) ? 255 : 0 };
      });
      if (cut) padCut(field, W, maskRaw, buf, heightArr);
      const maps = await saveAlbedoAndNormal(buf,heightArr,W,H,maskRaw,sourceRaw,!cut || keepNeck,
        "wardrobe/" + model + "/" + collection.toLowerCase() + "_" + name + ".png", 0.68);
      variants[name] = (variants[name] ?? []).filter(v => v.collection !== collection && v.collection !== "C-Pop");
      variants[name].push({label:collection+" · " + (stage ? stage.label : label), collection, replaces, ...maps, shadeMultiply:maps.map,
        sylToon:{ sylSpecStrength: fashion ? (shoe || belt ? 0.13 : 0.044) : shoe || suit ? 0.14 : 0.035, sylSpecBaseColorInfluence:0.9,
          sylRimStrength:0.24, sylRimBaseColorInfluence:0.94, sylShadeNormalStrength:0.64 }});
      variants[name].sort((a,b)=>designs.indexOf(a.collection)-designs.indexOf(b.collection));
    }
  }
  fs.writeFileSync(WARDROBE_JSON, JSON.stringify(wardrobe,null,2)+"\n");
}

async function tailor() {
  await loadFabricSwatches();
  const wardrobe = JSON.parse(fs.readFileSync(WARDROBE_JSON, "utf8"));
  for (const [model, designs] of Object.entries(patterns)) {
    const { gltf, bin } = loadVrm("model/" + model + ".vrm");
    const variants = wardrobe.models[model + ".vrm"].textureVariants;
    const resolve = prefix => gltf.materials.find(m => m.name.startsWith("N00_" + prefix)).name.split(" ")[0];
    for (const [prefix, label, hem, fabric, color, trim, replace] of designs) {
      const name = resolve(prefix);
      if (!process.argv.includes("--catalog") || replace)
        await refreshMaterial("model/" + model + ".vrm", name, { gltf, bin });
      const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(model, name);
      const field = buildMeshCoordField(W, H, getPrimitive(gltf, bin, name));
      const skirt = prefix.startsWith("001_03") || model === "Sylvia_comfy";
      const shirt = prefix.includes("Tops");
      const coat = model === "Sylvia_dress_jacket";
      const pants = prefix.startsWith("011");

      const { buf, heightArr } = paintShader(W, H, maskRaw, sourceRaw, field, ({ x, y, z, px, py, hit, lum }) => {
        const angle = Math.atan2(x, z);
        const side = Math.abs(x);
        const edge = cutEdge(model, prefix, hem, x, y, z, px, py, W, H);
        const sw = sampleSwatchBilinear(fabric, px / Math.max(W,H), py / Math.max(W,H), 1);
        if (skirt && model !== "Sylvia") {
          const hemPx = model === "Sylvia_casual_skirt" ? edge*H : edge*1000;
          return { ...pleatedSilk(PAL[color],px,py,hemPx,lum,sw.d), alpha: hit && edge >= 0 ? 255 : 0 };
        }
        const belt = !shirt && y > (model === "Sylvia" ? 1.26 : pants ? 1.245 : 1.175);
        const seam = Math.abs(z + 0.015);
        const stripe = !shirt && !skirt && (seam < 0.011 || Math.abs(seam - 0.022) < 0.003);
        const piping = edge < 0.008 || Math.abs(edge - 0.018) < 0.0025;
        const lapel = shirt && z > 0 && side < 0.083 && y > 1.458 + side * 0.83;
        const placket = shirt && z > 0 && side < 0.006 && y <= 1.458;
        const braid = skirt && Math.abs(edge - 0.044 - 0.01 * Math.sin(angle * 32)) < 0.003;
        const pocket = pants && side > 0.08 && seam < 0.084 && y > 0.64 && y < 0.83;
        const flap = pocket && y > 0.78 + seam * 0.18;
        const stud = flap && Math.hypot(seam, y - 0.802) < 0.007;
        const thread = !shirt && (piping || (stripe && !pocket) || braid || stud);
        const ground = belt || flap ? PAL.obsidian : pocket ? PAL.gunmetal : PAL[color];
        const fold = skirt ? 0.87 + 0.13 * Math.cos(angle * 32) : 0.96 + 0.04 * Math.sin(65 * y + 8 * x);
        const col = mulRgb(thread ? PAL[trim] : ground, shirt ? (lapel ? 0.92 : placket ? 0.88 : 1) * (0.87 + 0.13*sw.d) : fold * (0.55 + 0.45 * sw.d));
        return { col, h: thread ? 0.64 : 0.475 + sw.h * 0.05, alpha: hit && edge >= 0 ? 255 : 0 };
      });
      padCut(field, W, maskRaw, buf, heightArr);
      const maps = await saveAlbedoAndNormal(buf, heightArr, W, H, maskRaw, sourceRaw, retainNeckline(model, name),
        `wardrobe/${model}/atelier_${name}.png`, 0.85);
      variants[name] = (variants[name] ?? []).filter(v => !v.atelier);
      variants[name].push({ label, atelier: true, replaces: replace ? resolve(replace) : undefined,
        ...maps, shadeMultiply: maps.map, sylToon: { sylSpecStrength: 0.055, sylRimStrength: 0.25, sylSpecBaseColorInfluence: 0.9 } });
    }
  }
  fs.writeFileSync(WARDROBE_JSON, JSON.stringify(wardrobe, null, 2) + "\n");
}

const designs = ["Noir","Gothic","Soft"]
if (process.argv.includes("--fashion")) {
  const requested = designs.filter(design=>process.argv.includes(design));
  for (const design of requested.length ? requested : designs) await collectionPass(design);
}
else if (process.argv.includes("--seoul")) await collectionPass("Seoul");
else if (process.argv.includes("--atelier")) await tailor();
else if (process.argv.includes("--catalog")) { await catalogPass(); await tailor(); await collectionPass("Seoul"); for (const design of designs) await collectionPass(design); }
else await run();
