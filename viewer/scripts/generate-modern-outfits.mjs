import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const ROOT = path.resolve(import.meta.dirname, "../..");
const MASK_ROOT = path.join(ROOT, "viewer/out/uv-mask");
const WARDROBE_OUT = path.join(ROOT, "textures/wardrobe");

const SWATCH_PATHS = {
  rib: path.join(ROOT, "src/assets/images/fabric_ribbed_knit_1797345604214.jpg"),
  denim: path.join(ROOT, "src/assets/images/fabric_washed_denim_1797345604539.jpg"),
  terry: path.join(ROOT, "src/assets/images/fabric_french_terry_1797345603258.jpg"),
  leather: path.join(ROOT, "src/assets/images/fabric_calfskin_leather_1797345603053.jpg"),
  satin: path.join(ROOT, "src/assets/images/fabric_silk_satin_1797345604102.jpg"),
  wool: path.join(ROOT, "src/assets/images/fabric_wool_suiting_1797345605398.jpg"),
};

const PAL = {
  obsidian: [24, 23, 27],
  charcoal: [42, 42, 48],
  slate: [64, 66, 74],
  espresso: [46, 32, 34],
  oxblood: [104, 24, 38],
  wine: [82, 20, 34],
  rosewood: [188, 128, 134],
  blushSilk: [224, 186, 190],
  champagne: [232, 218, 204],
  bone: [240, 236, 228],
  stitchLight: [158, 154, 152],
  stitchDark: [72, 70, 76],
  gunmetal: [176, 180, 188],
  silver: [222, 226, 234],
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
// SEAMLESS HIGH-PASS FABRIC SWATCH LOADER (ZERO MACRO GRADIENT, ZERO SEAMS)
// =========================================================================

const swatches = {};

async function loadFabricSwatches() {
  for (const [key, filePath] of Object.entries(SWATCH_PATHS)) {
    const size = 512;
    const raw = await sharp(filePath).resize(size, size).greyscale().raw().toBuffer();
    const blurred = await sharp(filePath).resize(size, size).greyscale().blur(24).raw().toBuffer();

    // Mirror-fold seamless 2x2 tile of high-pass detail factors around 1.0
    const detail = new Float32Array(size * size);
    const strength = key === "leather" ? 1.35 : key === "wool" ? 0.95 : key === "rib" ? 0.88 : 1.05;
    for (let i = 0; i < size * size; i++) {
      const ratio = raw[i] / Math.max(24, blurred[i]);
      detail[i] = clamp(1.0 + (ratio - 1.0) * strength, 0.58, 1.45);
    }
    swatches[key] = { size, detail };
  }
}

// Mirror-tiled bilinear sampling so any repeat scale has 0 seam discontinuities
function sampleSwatch(key, u, v, repeat = 4.0) {
  const s = swatches[key];
  const N = s.size;
  let fx = ((u * repeat) % 2 + 2) % 2;
  let fy = ((v * repeat) % 2 + 2) % 2;
  if (fx > 1) fx = 2 - fx;
  if (fy > 1) fy = 2 - fy;

  const gx = fx * (N - 1);
  const gy = fy * (N - 1);
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(N - 1, x0 + 1);
  const y1 = Math.min(N - 1, y0 + 1);
  const tx = gx - x0;
  const ty = gy - y0;

  const d00 = s.detail[y0 * N + x0];
  const d10 = s.detail[y0 * N + x1];
  const d01 = s.detail[y1 * N + x0];
  const d11 = s.detail[y1 * N + x1];
  return lerp(lerp(d00, d10, tx), lerp(d01, d11, tx), ty);
}

// Subtle dashed topstitching helper along any 1D distance metric
function applyStitch(col, distPx, alongPx, threadCol = PAL.stitchLight, pitch = 6.0) {
  const inLine = Math.abs(distPx) < 0.9;
  const inTwin = Math.abs(Math.abs(distPx) - 3.2) < 0.85;
  if (!inLine && !inTwin) return col;
  const phase = ((alongPx % pitch) + pitch) % pitch;
  if (phase < pitch * 0.58) return mixRgb(col, threadCol, 0.78);
  return mulRgb(col, 0.78);
}

function sdSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const b = c1 / c2;
  return Math.hypot(px - (ax + b * vx), py - (ay + b * vy));
}

function sdRing(px, py, cx, cy, r, thickness) {
  return Math.abs(Math.hypot(px - cx, py - cy) - r) - thickness;
}

// =========================================================================
// VRM GEOMETRY + MASK HELPERS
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
  throw new Error(`Primitive not found: ${matName}`);
}

async function loadMaskAndSource(modelBase, matName) {
  const maskPath = path.join(MASK_ROOT, modelBase, `${matName}.mask.png`);
  const sourcePath = path.join(MASK_ROOT, modelBase, `${matName}.source.png`);
  const meta = await sharp(maskPath).metadata();
  const W = meta.width;
  const H = meta.height;
  const maskRaw = await sharp(maskPath).ensureAlpha().raw().toBuffer();
  const sourceRaw = await sharp(sourcePath).resize(W, H, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  return { W, H, maskRaw, sourceRaw };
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
              r += snap[nIdx * 4];
              g += snap[nIdx * 4 + 1];
              b += snap[nIdx * 4 + 2];
              cnt++;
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

async function saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, outPath, preserveSourceAlpha = true) {
  dilateColor(buf, W, H, 1);
  for (let i = 0; i < W * H; i++) {
    const mA = maskRaw[i * 4 + 3];
    const sA = preserveSourceAlpha ? sourceRaw[i * 4 + 3] : 255;
    const a = Math.round((mA * sA) / 255);
    buf[i * 4 + 3] = a;
    if (a === 0) {
      buf[i * 4] = sourceRaw[i * 4];
      buf[i * 4 + 1] = sourceRaw[i * 4 + 1];
      buf[i * 4 + 2] = sourceRaw[i * 4 + 2];
    }
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(buf, { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(outPath);
  console.log("  saved", path.relative(ROOT, outPath), `${W}x${H}`);
}

function buildMeshCoordField(W, H, prim) {
  const wxArr = new Float32Array(W * H);
  const wyArr = new Float32Array(W * H);
  const wzArr = new Float32Array(W * H);
  const nyArr = new Float32Array(W * H);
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
          hitArr[p] = 1;
          if (strict) covered[p] = 1;
        }
      }
    }
  }
  return { wxArr, wyArr, wzArr, nyArr, hitArr };
}

function sourceLumaStats(sourceRaw, maskRaw, W, H) {
  const vals = [];
  for (let i = 0; i < W * H; i++) {
    if (maskRaw[i * 4 + 3] > 128 && sourceRaw[i * 4 + 3] > 128) {
      const l = (0.299 * sourceRaw[i * 4] + 0.587 * sourceRaw[i * 4 + 1] + 0.114 * sourceRaw[i * 4 + 2]) / 255;
      vals.push(l);
    }
  }
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.05)] ?? 0;
  const hi = vals[Math.floor(vals.length * 0.95)] ?? 1;
  return { lo, hi: Math.max(hi, lo + 0.05) };
}

function paintFromPixels(W, H, maskRaw, sourceRaw, field, shaderFn) {
  const buf = Buffer.alloc(W * H * 4, 0);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (maskRaw[i * 4 + 3] < 8) continue;
      const sr = sourceRaw[i * 4], sg = sourceRaw[i * 4 + 1], sb = sourceRaw[i * 4 + 2], sa = sourceRaw[i * 4 + 3];
      const lum = (0.299 * sr + 0.587 * sg + 0.114 * sb) / 255;
      const col = shaderFn({
        i, px: x, py: y, u: (x + 0.5) / W, v: (y + 0.5) / H,
        sr, sg, sb, sa, lum,
        hit: field ? field.hitArr[i] === 1 : false,
        x: field ? field.wxArr[i] : 0,
        y: field ? field.wyArr[i] : 0,
        z: field ? field.wzArr[i] : 0,
        ny: field ? field.nyArr[i] : 0,
      });
      buf[i * 4] = Math.round(clamp(col[0], 0, 255));
      buf[i * 4 + 1] = Math.round(clamp(col[1], 0, 255));
      buf[i * 4 + 2] = Math.round(clamp(col[2], 0, 255));
      buf[i * 4 + 3] = 255;
    }
  }
  return buf;
}

// =========================================================================
// REALISTIC FOOTWEAR GENERATORS (LEATHER, SUEDE, CANVAS + ORIGINAL PANELS)
// =========================================================================

async function genShoes004(modelBase, outName, {
  upperCol = [84, 84, 92],
  overlayCol = [56, 58, 66],
  accentCol = PAL.oxblood,
  laceCol = [188, 184, 178],
  soleCol = [178, 174, 168],
  treadCol = [38, 38, 44],
} = {}) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, "N00_004_01_Shoes_01_CLOTH");
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum }) => {
    const isOutsole = v < 0.305 || (v < 0.35 && Math.abs(u - 0.5) < 0.22);
    const dx = Math.abs(u - 0.5);
    const inLaceBox = dx < 0.088 && v > 0.48 && v < 0.77;
    const sideMask = smoothstep(0.20, 0.28, dx) * smoothstep(0.36, 0.45, v) * (1 - smoothstep(0.66, 0.74, v));
    const midsoleMask = smoothstep(0.77, 0.85, v) * smoothstep(0.11, 0.24, dx);
    const leatherGrain = 1.0 + (sampleSwatch("leather", u, v, 4.5) - 1.0) * 0.28;
    const suedeGrain = 1.0 + (sampleSwatch("terry", u, v, 5.0) - 1.0) * 0.28;

    let tint = mulRgb(upperCol, leatherGrain);
    if (isOutsole) {
      tint = mixRgb(treadCol, accentCol, smoothstep(0.35, 0.50, lum) * 0.35);
    } else {
      const panelOverlay = mulRgb(overlayCol, suedeGrain);
      tint = mixRgb(tint, panelOverlay, sideMask * 0.85);
      tint = mixRgb(tint, soleCol, midsoleMask * 0.85);
      if (inLaceBox && lum > 0.54) {
        tint = mixRgb(tint, laceCol, smoothstep(0.54, 0.64, lum));
      }
    }
    const k = Math.pow(clamp(lum / 0.49, 0.28, 1.55), 1.32);
    return mulRgb(tint, k);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

async function genShoes006(modelBase, outName, {
  upperCol = PAL.obsidian,
  foxingCol = PAL.charcoal,
  laceCol = PAL.bone,
  soleCol = PAL.bone,
  treadCol = PAL.charcoal,
} = {}) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, "N00_006_01_Shoes_01_CLOTH");
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum }) => {
    const isTopLacesStrip = v < 0.09;
    const isSoleBottom = v >= 0.09 && v < 0.328 && u > 0.27 && lum > 0.50;
    const isInsole = v >= 0.10 && v < 0.318 && u <= 0.25;
    const isCenterLace = u > 0.38 && u < 0.62 && v > 0.44 && v < 0.85;
    const grain = sampleSwatch("leather", u, v, 4.0);

    if (isTopLacesStrip) return mulRgb(laceCol, clamp(lum * 1.12, 0.52, 1.04));
    if (isSoleBottom) {
      const col = mixRgb(treadCol, soleCol, smoothstep(0.70, 0.90, lum));
      return mulRgb(col, clamp(0.68 + lum * 0.38, 0.65, 1.02));
    }
    if (isInsole) return mulRgb(foxingCol, 0.50 + lum * 1.1);
    if (lum > 0.56) {
      const target = isCenterLace ? laceCol : soleCol;
      return mulRgb(target, clamp(lum * 1.06, 0.58, 1.02));
    }
    const stitchBlend = smoothstep(0.20, 0.54, lum);
    const body = mixRgb(mulRgb(upperCol, grain), PAL.stitchLight, stitchBlend * 0.45);
    return mulRgb(body, clamp(0.82 + lum * 1.55, 0.65, 1.24));
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

async function genShoes008(modelBase, outName) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, "N00_008_01_Shoes_01_CLOTH");
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum, sr, sg, sb }) => {
    const leatherGrain = sampleSwatch("leather", u, v, 5.0);
    const isLaceZone = u > 0.36 && u < 0.64 && v > 0.38 && v < 0.72 && Math.abs(u - 0.5) <= 0.095;
    const isTongue = Math.abs(u - 0.5) < 0.055 && v > 0.38 && v < 0.68;
    const sat = Math.max(sr, sg, sb) - Math.min(sr, sg, sb);
    // Keep metal toe plate & chrome eyelets intact
    if (lum > 0.45 && sat < 18) return [sr, sg, sb];
    if (isLaceZone && lum > 0.05) {
      return mulRgb(PAL.charcoal, clamp(0.45 + lum * 2.2, 0.4, 1.2));
    }
    if (lum < 0.42 && v < 0.89 && !isTongue) {
      const shade = clamp(0.65 + lum * 2.4, 0.55, 1.35);
      return mulRgb(PAL.oxblood, shade * leatherGrain * 0.78);
    }
    return [sr, sg, sb];
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

// =========================================================================
// TAILORED SKIRTS, TROUSERS, SHORTS (WOOL SUITING, WASHED DENIM, SILK)
// =========================================================================

async function genWoolSkirtPanel(modelBase, matName, outName, baseTint = PAL.charcoal, accentTint = null) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, matName);
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, py, lum }) => {
    const shade = lerp(0.54, 1.18, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const wool = sampleSwatch("wool", u, v, 6.0);
    let col = mulRgb(baseTint, wool);
    if (accentTint && v > 0.89 && v < 0.95) {
      col = mixRgb(col, accentTint, 0.35);
    }
    col = applyStitch(col, py - H * 0.88, u * W, PAL.stitchDark, 6.0);
    return mulRgb(col, shade);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

async function genSilkPetticoatPanel(modelBase, matName, outName, tintCol = PAL.espresso) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, matName);
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum }) => {
    const shade = lerp(0.68, 1.16, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const silk = sampleSwatch("satin", u, v, 5.0);
    const col = mulRgb(tintCol, silk);
    return mulRgb(col, shade);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

async function genTailoredJoggers(modelBase, outName, {
  fabricType = "terry",
  baseCol = PAL.charcoal,
  panelCol = PAL.obsidian,
  repeat = 5.0,
} = {}) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, "N00_011_03_Bottoms_01_CLOTH");
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, px, py, lum }) => {
    const shade = lerp(0.56, 1.22, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const mainGrain = sampleSwatch(fabricType, u, v, repeat);
    const sideGrain = sampleSwatch("satin", u, v, 6.0);

    // Subtle tonal matte-vs-satin side gusset (follows the actual UV seam panels!)
    const inLeftGusset = Math.abs(u - 0.245) < 0.052 && v > 0.08 && v < 0.93;
    const inRightGusset = Math.abs(u - 0.755) < 0.052 && v > 0.08 && v < 0.93;
    let col = (inLeftGusset || inRightGusset)
      ? mulRgb(panelCol, sideGrain)
      : mulRgb(baseCol, mainGrain);

    // Realistic twin-needle coverstitch along gusset edges, waistband, and ankle cuffs
    const edgeL = Math.abs(Math.abs(u - 0.245) - 0.052) * W;
    const edgeR = Math.abs(Math.abs(u - 0.755) - 0.052) * W;
    if (v > 0.08 && v < 0.93) {
      col = applyStitch(col, edgeL, py, PAL.stitchDark, 6.0);
      col = applyStitch(col, edgeR, py, PAL.stitchDark, 6.0);
    }
    if (v > 0.06 && v < 0.11) col = applyStitch(col, py - H * 0.09, px, PAL.stitchLight, 6.0);
    if (v > 0.92 && v < 0.95) col = applyStitch(col, py - H * 0.935, px, PAL.stitchLight, 6.0);

    return mulRgb(col, shade);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

async function genWashedDenimShorts(modelBase, outName, {
  denimCol = PAL.charcoal,
  beltCol = PAL.obsidian,
  laceHem = false,
} = {}) {
  const { gltf, bin } = loadVrm(`model/${modelBase}.vrm`);
  const prim = getPrimitive(gltf, bin, "N00_001_02_Bottoms_01_CLOTH");
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, "N00_001_02_Bottoms_01_CLOTH");
  const field = buildMeshCoordField(W, H, prim);
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);

  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, field, ({ u, v, px, py, lum, hit, x, y, z }) => {
    const shade = lerp(0.58, 1.24, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const denim = sampleSwatch("denim", u, v, 5.5);
    const leather = sampleSwatch("leather", u, v, 4.0);

    // Subtle vintage stonewash thigh highlight on front
    let wash = 1.0;
    if (hit && z > 0.04) {
      const thigh = Math.exp(-Math.pow((Math.abs(x) - 0.08) / 0.055, 2) - Math.pow((y - 0.96) / 0.05, 2));
      wash = 1.0 + thigh * 0.16;
    }

    let col = mulRgb(denimCol, denim * wash);

    if (v < 0.088) {
      // Real pebbled black leather belt + brushed silver buckle at actual top waistband UV
      col = mulRgb(beltCol, leather);
      if (hit && z > 0.06 && Math.abs(x) < 0.025 && Math.abs(v - 0.072) < 0.012 && Math.abs(Math.abs(x) - 0.018) < 0.005) {
        return PAL.silver;
      }
    } else if (hit) {
      if (z > 0.04) {
        const dPock = Math.hypot(Math.abs(x) - 0.11, y - 1.055) - 0.062;
        col = applyStitch(col, dPock * 1400, (x + y) * 1400, PAL.stitchLight, 6.0);
        const dFly = Math.min(
          Math.abs(x - 0.016) * (y > 0.985 && y < 1.065 ? 1 : 99),
          Math.abs(Math.hypot(x, y - 0.985) - 0.016)
        );
        if (x > -0.002 && x < 0.025 && y > 0.965 && y < 1.065) {
          col = applyStitch(col, dFly * 1400, y * 1400, PAL.stitchLight, 6.0);
        }
        if (sdRing(Math.abs(x), y, 0.105, 1.01, 0.0038, 0.002) < 0.0004) return PAL.silver;
      } else if (z < -0.04) {
        const dYoke = (y - (1.03 + Math.abs(x) * 0.18)) * 1400;
        col = applyStitch(col, dYoke, x * 1400, PAL.stitchLight, 6.0);
      }
    }

    if (laceHem && lum > 0.50 && v > 0.16) {
      return mulRgb(PAL.bone, clamp(0.72 + lum * 0.35, 0.7, 1.05));
    }
    if (lum > 0.55 && v < 0.11) return PAL.silver;
    col = applyStitch(col, py - H * 0.255, px, PAL.stitchLight, 6.0);
    return mulRgb(col, shade);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

async function genSilkLaceShorts(modelBase, outName, baseCol = PAL.obsidian, laceCol = PAL.champagne) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, "N00_001_02_Bottoms_01_CLOTH");
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum }) => {
    const shade = lerp(0.68, 1.18, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const silk = sampleSwatch("satin", u, v, 5.0);
    // Preserve exact white scalloped lace hem from source.png cleanly
    if (lum > 0.45 && v > 0.15) {
      return mulRgb(laceCol, clamp(0.75 + lum * 0.3, 0.75, 1.05));
    }
    return mulRgb(mulRgb(baseCol, silk), shade);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

// =========================================================================
// TOPS, BODYSUITS, CAMIS, HOODIE (MICRO-RIB KNIT, SILK SATIN, FRENCH TERRY)
// =========================================================================

async function genRibbedTop(modelBase, matName, outName, {
  bodyCol = PAL.obsidian,
  trimCol = PAL.charcoal,
  hardwareCol = PAL.silver,
  chestY = 1.43,
  preserveOriginalNeck = false,
  keyholeHardware = true,
} = {}) {
  const { gltf, bin } = loadVrm(`model/${modelBase}.vrm`);
  const prim = getPrimitive(gltf, bin, matName);
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, matName);
  const field = buildMeshCoordField(W, H, prim);
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);

  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, field, ({ u, v, px, py, lum, hit, x, y, z, ny }) => {
    const shade = lerp(0.80, 1.14, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const rib = sampleSwatch("rib", u, v, 5.5);
    const foldAo = 0.90 + 0.10 * clamp(ny * 0.5 + 0.5);
    let col = mulRgb(bodyCol, rib * (preserveOriginalNeck ? shade : lerp(shade, foldAo, 0.45)));

    if (hit) {
      // Subtle sculpted bust princess-seam contouring + twin-needle coverstitch
      if (z > 0.03 && y < chestY + 0.06 && y > chestY - 0.06) {
        const princessL = (Math.abs(x) - (0.056 + (y - chestY) * 0.12)) * 1200;
        col = applyStitch(col, princessL, y * 1200, trimCol, 5.5);
      }

      // Clean twin-needle coverstitch along cropped hem & sleeve cuffs (NO thick stripes)
      if (y < chestY - 0.048) {
        col = applyStitch(col, (y - (chestY - 0.052)) * 1200, x * 1200, PAL.stitchDark, 6.0);
      }
      if (Math.abs(x) > 0.19) {
        col = applyStitch(col, (Math.abs(x) - 0.198) * 1200, y * 1200, PAL.stitchDark, 6.0);
      }

      // Sleek minimalist front metal zip / bar slit hardware
      if (keyholeHardware && z > 0.05 && Math.abs(x) < 0.025 && y > chestY - 0.01 && y < chestY + 0.055) {
        const dPlacket = sdSegment(x, y, 0.0, chestY + 0.004, 0.0, chestY + 0.048);
        if (dPlacket < 0.0022) return mulRgb(hardwareCol, foldAo);
        if (sdRing(x, y, 0.0, chestY + 0.003, 0.005, 0.0018) < 0.0004) return mulRgb(hardwareCol, foldAo);
      }
    }

    // Preserve crisp original neckline seam shadows on off-shoulder tops
    if (preserveOriginalNeck && lum < stats.lo + 0.04 && v < 0.45) {
      col = mulRgb(col, 0.85);
    }
    // Keep clean sleeve & bottom coverstitch on UV borders
    if (!preserveOriginalNeck) {
      col = applyStitch(col, py - H * 0.34, px, PAL.stitchDark, 6.0);
    }
    return col;
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

async function genBodysuit(modelBase, outName, {
  bodyCol = PAL.rosewood,
  pipingCol = PAL.espresso,
} = {}) {
  const { gltf, bin } = loadVrm(`model/${modelBase}.vrm`);
  const prim = getPrimitive(gltf, bin, "N00_010_01_Onepiece_00_CLOTH");
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, "N00_010_01_Onepiece_00_CLOTH");
  const field = buildMeshCoordField(W, H, prim);

  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, field, ({ u, v, lum, hit, x, y, z }) => {
    const k = 0.86 + lum * 1.14;
    const silk = sampleSwatch("satin", u, v, 5.0);
    const rib = sampleSwatch("rib", u, v, 6.5);
    const weave = lerp(silk, rib, 0.45);
    let col = mulRgb(bodyCol, weave);

    // Refined princess piping curves (inspired by ivory_rosewood_bodysuit_top)
    const pipeCurve = 0.088 + 0.02 * Math.cos((v - 0.45) * 8.0);
    const pipeDist = Math.abs(Math.abs(u - 0.5) - pipeCurve);
    if (pipeDist < 0.0038 && v > 0.22 && v < 0.65) {
      col = mixRgb(col, pipingCol, 0.72);
    }
    // Dainty double hook-and-eye silver detail at front center neckline
    if (hit && z > 0.04 && Math.abs(x) < 0.015 && y > 1.355 && y < 1.385) {
      const r1 = sdSegment(x, y, -0.008, 1.375, 0.008, 1.375);
      const r2 = sdSegment(x, y, -0.008, 1.363, 0.008, 1.363);
      if (Math.min(r1, r2) < 0.0014) col = PAL.silver;
    }
    return mulRgb(col, k);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

async function genSilkCami(modelBase, matName, outName, baseCol = PAL.champagne, laceCol = PAL.espresso) {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource(modelBase, matName);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum }) => {
    const k = 0.88 + lum * 1.12;
    const silk = sampleSwatch("satin", u, v, 5.0);
    const laceBand = smoothstep(0.29, 0.305, v) * (1 - smoothstep(0.325, 0.34, v));
    const col = mixRgb(mulRgb(baseCol, silk), laceCol, laceBand * 0.55);
    return mulRgb(col, k);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, modelBase, outName));
}

// =========================================================================
// MODEL-SPECIFIC HERO PIECES
// =========================================================================

async function genSylviaCableKnit() {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia", "N00_002_01_Tops_01_CLOTH_01");
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum }) => {
    // Preserve 100% of the realistic cable knit & ribbed trim from source.png!
    const t = clamp((lum - stats.lo) / (stats.hi - stats.lo));
    const k = lerp(0.55, 1.25, t);
    const fiber = sampleSwatch("rib", u, v, 6.0);
    const isSleeve = u < 0.26 || u > 0.74;
    const isCuff = isSleeve && v > 0.448 && v < 0.50;
    const isVCollar = isSleeve && Math.abs((v - 0.10) - Math.abs(u - (u < 0.5 ? 0.13 : 0.87)) * 1.15) < 0.032 && v < 0.25;
    const isCenterHem = !isSleeve && v > 0.468;
    const isCenterNeck = !isSleeve && v > 0.33 && v < 0.40 && Math.abs((v - 0.365) - Math.abs(u - 0.5) * 0.26) < 0.022;

    const base = (isCuff || isVCollar || isCenterHem || isCenterNeck) ? PAL.champagne : PAL.espresso;
    return mulRgb(base, k * lerp(0.92, 1.08, fiber - 0.5));
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, "Sylvia", "modern_espresso_cable_knit.png"));
}

async function genSylviaWrapSkirt() {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia", "N00_003_01_Bottoms_01_CLOTH");
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum, sr }) => {
    const shade = lerp(0.56, 1.18, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const leather = sampleSwatch("leather", u, v, 4.5);
    const wool = sampleSwatch("wool", u, v, 6.0);
    const isBeltZone = v < 0.13;
    const isBuckle = v > 0.06 && v < 0.125 && u > 0.67 && u < 0.74;
    const isPleatPanel = u > 0.555 && u < 0.925 && v >= 0.125 && v < 0.465;

    if (isBuckle && lum > 0.25) return PAL.silver;
    if (isBeltZone) {
      return mulRgb(mulRgb(PAL.obsidian, leather), shade);
    }
    if (isPleatPanel) {
      return mulRgb(mulRgb(PAL.charcoal, wool), shade);
    }
    // Black calfskin wrap + deep wine floral Chantilly lace hem
    let col = mulRgb(PAL.obsidian, leather);
    if (v > 0.39 && (sr > 65 || lum > 0.14)) {
      col = mixRgb(PAL.wine, PAL.oxblood, clamp((lum - 0.14) * 3));
    }
    return mulRgb(col, shade);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, "Sylvia", "modern_noir_leather_lace_skirt.png"));
}

async function genCasualSkirtCorset() {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia_casual_skirt", "N00_002_04_Tops_01_CLOTH");
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, px, py, lum }) => {
    const shade = lerp(0.68, 1.20, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const leather = sampleSwatch("leather", u, v, 5.5);
    // Preserve crisp original silver grommets & waxed laces!
    if (lum > 0.62) return PAL.silver;
    if (lum > 0.26) return mulRgb(PAL.charcoal, shade * 1.15);
    let col = mulRgb(PAL.obsidian, leather * shade);
    // Subtle vertical boning twin stitching
    const uBon = Math.abs(((u * 8) % 1) - 0.5) * (W / 8);
    col = applyStitch(col, uBon, py, PAL.stitchDark, 6.0);
    return col;
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, "Sylvia_casual_skirt", "modern_calfskin_leather_corset.png"));
}

async function genDressJacketBlouse() {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia_dress_jacket", "N00_002_01_Tops_01_CLOTH");
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum, sr, sg, sb }) => {
    const shade = lerp(0.76, 1.06, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const silk = sampleSwatch("satin", u, v, 5.5);
    if (lum < 0.42 && v > 0.78) return mulRgb(PAL.obsidian, lerp(0.7, 1.2, lum * 2.5));
    const sat = Math.max(sr, sg, sb) - Math.min(sr, sg, sb);
    if (sat > 28) return mulRgb(PAL.rosewood, shade);
    return mulRgb(mulRgb(PAL.champagne, silk), shade);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, "Sylvia_dress_jacket", "modern_champagne_silk_blouse.png"));
}

async function genDressJacketRibbon() {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia_dress_jacket", "N00_010_01_Onepiece_00_CLOTH_03");
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum, sr, sg, sb }) => {
    if (lum > 0.80) return PAL.silver;
    const silk = sampleSwatch("satin", u, v, 6.0);
    const isTie = sg > sr + 8 && sg > sb + 8;
    if (isTie) return mulRgb(mulRgb(PAL.oxblood, silk), lerp(0.76, 1.15, lum * 1.3));
    return mulRgb(mulRgb(PAL.obsidian, silk), lerp(0.76, 1.2, lum * 1.6));
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, "Sylvia_dress_jacket", "modern_oxblood_silk_ribbon.png"));
}

async function genDressJacketOuter() {
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia_dress_jacket", "N00_005_01_Tops_01_CLOTH");
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);
  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, null, ({ u, v, lum, sr, sg, sb }) => {
    const shade = lerp(0.62, 1.18, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const wool = sampleSwatch("wool", u, v, 6.0);
    const satin = sampleSwatch("satin", u, v, 6.0);
    const isTrim = sg > sr + 8 && sg > sb + 18;
    const isCrest = sr > sg + 5 && sg > sb + 30;
    const isButton = lum > 0.85;
    if (isButton) return PAL.silver;
    if (isTrim) return mulRgb(mulRgb(PAL.obsidian, satin), shade * 1.1);
    if (isCrest) return mulRgb(PAL.champagne, shade * 1.05);
    return mulRgb(mulRgb(PAL.charcoal, wool), shade);
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, "Sylvia_dress_jacket", "modern_tailored_wool_blazer.png"));
}

async function genWashedHoodie() {
  const { gltf, bin } = loadVrm("model/Sylvia_hoodie.vrm");
  const prim = getPrimitive(gltf, bin, "N00_005_01_Tops_01_CLOTH");
  const { W, H, maskRaw, sourceRaw } = await loadMaskAndSource("Sylvia_hoodie", "N00_005_01_Tops_01_CLOTH");
  const field = buildMeshCoordField(W, H, prim);
  const stats = sourceLumaStats(sourceRaw, maskRaw, W, H);

  const buf = paintFromPixels(W, H, maskRaw, sourceRaw, field, ({ u, v, px, py, lum, hit, x, y, z, ny }) => {
    const shade = lerp(0.64, 1.24, clamp((lum - stats.lo) / (stats.hi - stats.lo)));
    const terry = sampleSwatch("terry", u, v, 5.0);
    const rib = sampleSwatch("rib", u, v, 7.5);
    const foldAo = 0.88 + 0.12 * clamp(ny * 0.5 + 0.5);

    const isDrawstring = v > 0.41 && v < 0.64 && (Math.abs(u - 0.351) < 0.012 || Math.abs(u - 0.648) < 0.012);
    const isHood = v < 0.42 && u > 0.305 && u < 0.695;
    const isHoodInside = isHood && v > 0.31;
    const isSleeveCuff = (u < 0.30 || u > 0.70) && v > 0.40 && v < 0.485;
    const isTorsoHem = v > 0.905;

    if (isDrawstring) {
      // Braided bone-grey cotton cord + gunmetal aglet tips
      const braid = 0.88 + 0.12 * Math.sin(py * 0.45 + Math.abs((u > 0.5 ? u - 0.648 : u - 0.351) * W) * 0.6);
      if (v > 0.618) return mulRgb(PAL.gunmetal, 0.95);
      return mulRgb(PAL.bone, braid * 0.92);
    }

    let col;
    if (isSleeveCuff || isTorsoHem) {
      // Authentic 1x1 ribbed knit cuffs & waistband
      col = mulRgb(PAL.obsidian, rib * lerp(shade, foldAo, 0.45));
      if (isTorsoHem) col = applyStitch(col, py - H * 0.908, px, PAL.stitchDark, 6.0);
      else col = applyStitch(col, py - H * 0.404, px, PAL.stitchDark, 6.0);
    } else if (isHoodInside) {
      col = mulRgb(PAL.obsidian, terry * lerp(shade, foldAo, 0.5));
    } else {
      // Heavyweight washed obsidian-charcoal French terry fleece
      col = mulRgb(PAL.charcoal, terry * lerp(shade, foldAo, 0.4));
    }

    // Crisp twin-needle coverstitch along hood seam, neckline, and kangaroo pocket
    if (isHood) {
      col = applyStitch(col, px - W * 0.5, py, PAL.stitchDark, 6.0);
    }
    if (hit && z > 0.05 && y > 1.07 && y < 1.25 && Math.abs(x) < 0.12) {
      const dTop = (y - 1.23) * 1400;
      const dSlant = ((y - 1.09) - (0.115 - Math.abs(x)) * 2.2) * 1400;
      col = applyStitch(col, dTop, x * 1400, PAL.stitchLight, 6.0);
      col = applyStitch(col, dSlant, (x + y) * 1400, PAL.stitchLight, 6.0);
      if (sdRing(Math.abs(x), y, 0.095, 1.23, 0.004, 0.002) < 0.0005) return PAL.gunmetal;
    }
    // Gunmetal hood grommets at drawstring exits
    if (hit && z > 0.05 && sdRing(Math.abs(x), y, 0.036, 1.485, 0.0055, 0.0022) < 0.0005) {
      return PAL.silver;
    }

    return col;
  });
  await saveWithMaskAlpha(buf, W, H, maskRaw, sourceRaw, path.join(WARDROBE_OUT, "Sylvia_hoodie", "modern_washed_noir_hoodie.png"));
}

async function run() {
  await loadFabricSwatches();
  console.log("Generating modern real-fabric outfit textures for all 9 VRMs...");

  // 1. Sylvia.vrm
  console.log("[1/9] Sylvia.vrm");
  await genSylviaCableKnit();
  await genRibbedTop("Sylvia", "N00_003_01_Tops_01_CLOTH", "modern_noir_rib_crop_tee.png", {
    bodyCol: PAL.obsidian, trimCol: PAL.stitchDark, chestY: 1.45,
  });
  await genSylviaWrapSkirt();
  await genShoes008("Sylvia", "modern_noir_oxblood_boots_uv.png");

  // 2. Sylvia_bodysuit_pants.vrm
  console.log("[2/9] Sylvia_bodysuit_pants.vrm");
  await genBodysuit("Sylvia_bodysuit_pants", "modern_rosewood_silk_bodysuit.png", {
    bodyCol: PAL.rosewood, pipingCol: PAL.espresso,
  });
  await genTailoredJoggers("Sylvia_bodysuit_pants", "modern_charcoal_tailored_joggers.png", {
    fabricType: "terry", baseCol: PAL.charcoal, panelCol: PAL.obsidian,
  });
  await genShoes006("Sylvia_bodysuit_pants", "modern_obsidian_bone_hightops_uv.png", {
    upperCol: PAL.obsidian, foxingCol: PAL.charcoal, laceCol: PAL.bone, soleCol: PAL.bone,
  });

  // 3. Sylvia_bodysuit_skirt.vrm
  console.log("[3/9] Sylvia_bodysuit_skirt.vrm");
  await genBodysuit("Sylvia_bodysuit_skirt", "modern_champagne_silk_bodysuit.png", {
    bodyCol: PAL.blushSilk, pipingCol: PAL.espresso,
  });
  await genWoolSkirtPanel("Sylvia_bodysuit_skirt", "N00_001_03_Bottoms_01_CLOTH_01", "modern_herringbone_pleat_skirt_a.png", PAL.charcoal, PAL.oxblood);
  await genSilkPetticoatPanel("Sylvia_bodysuit_skirt", "N00_001_03_Bottoms_01_CLOTH_02", "modern_espresso_silk_petticoat_b.png", PAL.espresso);
  await genShoes006("Sylvia_bodysuit_skirt", "modern_espresso_cream_hightops_uv.png", {
    upperCol: PAL.espresso, foxingCol: PAL.charcoal, laceCol: PAL.bone, soleCol: PAL.bone,
  });

  // 4. Sylvia_casual.vrm
  console.log("[4/9] Sylvia_casual.vrm");
  await genRibbedTop("Sylvia_casual", "N00_003_01_Tops_01_CLOTH", "modern_charcoal_rib_crop_tee.png", {
    bodyCol: PAL.charcoal, trimCol: PAL.stitchLight, chestY: 1.44,
  });
  await genTailoredJoggers("Sylvia_casual", "modern_washed_noir_denim_pants.png", {
    fabricType: "denim", baseCol: PAL.charcoal, panelCol: PAL.obsidian, repeat: 5.5,
  });
  await genShoes004("Sylvia_casual", "modern_noir_bone_sneakers_uv.png", {
    upperCol: [78, 78, 86], overlayCol: [54, 56, 64], accentCol: PAL.oxblood, laceCol: [188, 184, 178], soleCol: [180, 176, 170],
  });

  // 5. Sylvia_casual_short.vrm
  console.log("[5/9] Sylvia_casual_short.vrm");
  await genSilkCami("Sylvia_casual_short", "N00_010_01_Onepiece_00_CLOTH_02", "modern_blush_silk_cami.png", PAL.blushSilk, PAL.espresso);
  await genRibbedTop("Sylvia_casual_short", "N00_003_01_Tops_01_CLOTH", "modern_oxblood_rib_offshoulder.png", {
    bodyCol: PAL.oxblood, trimCol: PAL.espresso, chestY: 1.39, preserveOriginalNeck: true, keyholeHardware: false,
  });
  await genWashedDenimShorts("Sylvia_casual_short", "modern_washed_noir_denim_shorts.png", {
    denimCol: PAL.charcoal, beltCol: PAL.obsidian, laceHem: false,
  });
  await genShoes006("Sylvia_casual_short", "modern_noir_ivory_hightops_uv.png", {
    upperCol: PAL.obsidian, foxingCol: PAL.charcoal, laceCol: PAL.bone, soleCol: PAL.bone,
  });

  // 6. Sylvia_casual_skirt.vrm
  console.log("[6/9] Sylvia_casual_skirt.vrm");
  await genSilkCami("Sylvia_casual_skirt", "N00_010_01_Onepiece_00_CLOTH_02", "modern_ivory_silk_cami.png", PAL.champagne, PAL.espresso);
  await genRibbedTop("Sylvia_casual_skirt", "N00_003_01_Tops_01_CLOTH", "modern_noir_rib_offshoulder.png", {
    bodyCol: PAL.obsidian, trimCol: PAL.stitchDark, chestY: 1.40, preserveOriginalNeck: true, keyholeHardware: false,
  });
  await genCasualSkirtCorset();
  await genWoolSkirtPanel("Sylvia_casual_skirt", "N00_001_03_Bottoms_01_CLOTH_01", "modern_charcoal_wool_skirt_a.png", PAL.charcoal);
  await genWoolSkirtPanel("Sylvia_casual_skirt", "N00_001_03_Bottoms_01_CLOTH_02", "modern_charcoal_wool_skirt_b.png", PAL.charcoal);
  await genShoes004("Sylvia_casual_skirt", "modern_oxblood_noir_sneakers_uv.png", {
    upperCol: [122, 42, 56], overlayCol: [58, 56, 64], accentCol: PAL.wine, laceCol: [188, 184, 178], soleCol: [180, 176, 170],
  });

  // 7. Sylvia_comfy.vrm
  console.log("[7/9] Sylvia_comfy.vrm");
  await genSilkCami("Sylvia_comfy", "N00_010_01_Onepiece_00_CLOTH_02", "modern_champagne_silk_cami.png", PAL.champagne, PAL.espresso);
  await genSilkLaceShorts("Sylvia_comfy", "modern_noir_silk_lace_shorts.png", PAL.obsidian, PAL.champagne);
  await genShoes006("Sylvia_comfy", "modern_charcoal_cream_hightops_uv.png", {
    upperCol: PAL.charcoal, foxingCol: PAL.obsidian, laceCol: PAL.bone, soleCol: PAL.bone,
  });

  // 8. Sylvia_dress_jacket.vrm
  console.log("[8/9] Sylvia_dress_jacket.vrm");
  await genDressJacketBlouse();
  await genDressJacketRibbon();
  await genDressJacketOuter();
  await genWoolSkirtPanel("Sylvia_dress_jacket", "N00_001_03_Bottoms_01_CLOTH_01", "modern_herringbone_dress_skirt_a.png", PAL.charcoal);
  await genSilkPetticoatPanel("Sylvia_dress_jacket", "N00_001_03_Bottoms_01_CLOTH_02", "modern_obsidian_silk_petticoat_b.png", PAL.obsidian);
  await genShoes004("Sylvia_dress_jacket", "modern_slate_bone_sneakers_uv.png", {
    upperCol: [74, 76, 84], overlayCol: [52, 54, 62], accentCol: PAL.oxblood, laceCol: [188, 184, 178], soleCol: [180, 176, 170],
  });

  // 9. Sylvia_hoodie.vrm
  console.log("[9/9] Sylvia_hoodie.vrm");
  await genWashedHoodie();
  await genWashedDenimShorts("Sylvia_hoodie", "modern_washed_charcoal_denim_shorts.png", {
    denimCol: PAL.charcoal, beltCol: PAL.obsidian, laceHem: true,
  });
  await genShoes004("Sylvia_hoodie", "modern_street_noir_bone_sneakers_uv.png", {
    upperCol: [76, 78, 86], overlayCol: [54, 56, 64], accentCol: PAL.charcoal, laceCol: [188, 184, 178], soleCol: [180, 176, 170],
  });

  console.log("All 9 VRM modern real-fabric outfit sets generated!");
}

await run();
