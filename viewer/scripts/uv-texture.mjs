#!/usr/bin/env node
/**
 * UV texture pipeline: mask -> compose -> check.
 *
 * The image generator returns arbitrary sizes, no alpha, and paints the *object*
 * instead of the UV islands. So generated art must never be copied straight into
 * textures/. Route it through here:
 *
 *   1. mask    rasterise the material's real UV islands at the embedded texture size
 *   2. extract the material's original baked map (the only layout ground truth)
 *   3. compose art (seamless swatch / flat panel) through that mask -> RGBA PNG
 *   4. check   hard gate: exact size, real alpha, island coverage, no leakage,
 *              and layout similarity to the original map
 *
 * Usage:
 *   node scripts/uv-texture.mjs mask    --model model/Sylvia.vrm --material N00_008_01_Shoes_01_CLOTH
 *   node scripts/uv-texture.mjs mask    --model model/Sylvia.vrm --all
 *   node scripts/uv-texture.mjs extract --model model/Sylvia.vrm --material N00_008_01_Shoes_01_CLOTH
 *   node scripts/uv-texture.mjs compose --mask out/uv-mask/Sylvia/N00_008_01_Shoes_01_CLOTH.mask.png \
 *                                       --art <image> --out textures/wardrobe/Sylvia/boots_uv.png [--tint #rrggbb] [--flip-y]
 *                                       [--alpha <source.png>]   # preserve the original garment silhouette
 *   node scripts/uv-texture.mjs check   --texture <png> --mask out/uv-mask/.../<material>.mask.png \
 *                                       [--baseline out/uv-mask/.../<material>.source.png]
 */
import { sampleCut } from "./lib/uv-surface.mjs";
import { collectionCut } from "./lib/garment-cuts.mjs";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const ROOT = path.resolve(import.meta.dirname, "../..");
const MASK_ROOT = path.join(ROOT, "viewer/out/uv-mask");
const SS = 2; // supersample factor for the mask raster

const color = {
  reset: "\x1b[0m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
};

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        out[key] = next;
        i++;
      } else {
        out[key] = true;
      }
    } else {
      out._.push(a);
    }
  }
  return out;
}

function fail(message) {
  console.error(`${color.red}error${color.reset} ${message}`);
  process.exit(1);
}

function loadVrm(relPath) {
  const file = path.resolve(ROOT, relPath);
  if (!fs.existsSync(file)) fail(`VRM not found: ${file}`);
  const buf = fs.readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const bin = buf.subarray(20 + jsonLen + 8);
  return { file, gltf, bin };
}

function readAccessor(gltf, bin, index) {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  const compSize = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[accessor.componentType];
  const compCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[accessor.type];
  const stride = view.byteStride || compSize * compCount;
  const base = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  const out = new Float64Array(accessor.count * compCount);
  for (let i = 0; i < accessor.count; i++) {
    const off = base + i * stride;
    for (let c = 0; c < compCount; c++) {
      if (accessor.componentType === 5126) out[i * compCount + c] = bin.readFloatLE(off + c * 4);
      else if (accessor.componentType === 5123) out[i * compCount + c] = bin.readUInt16LE(off + c * 2);
      else if (accessor.componentType === 5125) out[i * compCount + c] = bin.readUInt32LE(off + c * 4);
      else if (accessor.componentType === 5121) out[i * compCount + c] = bin.readUInt8(off + c);
    }
  }
  return out;
}

function materialName(gltfMaterial) {
  return gltfMaterial.name.replace(/\s*\(Instance\)\s*$/i, "");
}

function findPrimitive(gltf, name) {
  let found;
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const mat = gltf.materials?.[prim.material];
      if (mat && materialName(mat) === name) {
        if (found) throw Error(name + ": multiple primitives require a combined UV atlas");
        found = { mesh, prim, mat };
      }
    }
  }
  return found;
}

function textureSizeForMaterial(gltf, bin, mat) {
  const texIndex = mat.pbrMetallicRoughness?.baseColorTexture?.index;
  const image = texIndex !== undefined ? gltf.images?.[gltf.textures?.[texIndex]?.source] : null;
  const view = image?.bufferView !== undefined ? gltf.bufferViews[image.bufferView] : null;
  if (!view) return null;
  const bytes = bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
  // Fast path: PNG IHDR (works before sharp decode).
  if (bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  return null;
}

const edge = (ax, ay, bx, by, px, py) => (px - ax) * (by - ay) - (py - ay) * (bx - ax);

/** Group triangles into islands by welded UV coordinates. */
function buildIslands(uv, indices) {
  const key = (v) => `${Math.round(uv[v * 2] * 1e5)}:${Math.round(uv[v * 2 + 1] * 1e5)}`;
  const parent = new Map();
  const find = (x) => {
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root);
    while (parent.get(x) !== root) {
      const next = parent.get(x);
      parent.set(x, root);
      x = next;
    }
    return root;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  const triCount = indices.length / 3;
  const triKeys = new Array(triCount);
  for (let t = 0; t < triCount; t++) {
    const keys = [key(indices[t * 3]), key(indices[t * 3 + 1]), key(indices[t * 3 + 2])];
    for (const k of keys) if (!parent.has(k)) parent.set(k, k);
    union(keys[0], keys[1]);
    union(keys[1], keys[2]);
    triKeys[t] = keys;
  }

  const byRoot = new Map();
  for (let t = 0; t < triCount; t++) {
    const root = find(triKeys[t][0]);
    if (!byRoot.has(root)) byRoot.set(root, []);
    byRoot.get(root).push(t);
  }

  const islands = [];
  for (const [root, tris] of byRoot) {
    let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
    for (const t of tris) {
      for (let k = 0; k < 3; k++) {
        const v = indices[t * 3 + k];
        const u = uv[v * 2];
        const vv = uv[v * 2 + 1];
        if (u < minU) minU = u;
        if (u > maxU) maxU = u;
        if (vv < minV) minV = vv;
        if (vv > maxV) maxV = vv;
      }
    }
    islands.push({ id: islands.length, root, tris, minU, maxU, minV, maxV });
  }
  islands.sort((a, b) => (b.maxU - b.minU) * (b.maxV - b.minV) - (a.maxU - a.minU) * (a.maxV - a.minV));
  islands.forEach((island, i) => (island.id = i));
  return islands;
}

function palette(i) {
  const hue = (i * 137.508) % 360;
  const c = (n) => {
    const k = (n + hue / 30) % 12;
    const a = 0.55;
    return Math.round(255 * (0.45 + a * Math.max(-1, Math.min(1, Math.min(k - 3, 9 - k, 1)))));
  };
  return [c(0), c(8), c(4)];
}

async function rasterize(uv, pos, indices, islands, W, H) {
  const SW = W * SS;
  const SH = H * SS;
  const alpha = new Uint8Array(SW * SH);
  const ids = new Uint8Array(SW * SH);
  const triIsland = new Uint8Array(indices.length / 3);
  for (const island of islands) for (const t of island.tris) triIsland[t] = island.id + 1;

  for (let t = 0; t < indices.length / 3; t++) {
    const i0 = indices[t * 3], i1 = indices[t * 3 + 1], i2 = indices[t * 3 + 2];
    const x0 = uv[i0 * 2] * SW, y0 = uv[i0 * 2 + 1] * SH;
    const x1 = uv[i1 * 2] * SW, y1 = uv[i1 * 2 + 1] * SH;
    const x2 = uv[i2 * 2] * SW, y2 = uv[i2 * 2 + 1] * SH;
    const area = edge(x0, y0, x1, y1, x2, y2);
    if (Math.abs(area) < 1e-9) continue;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(SW - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(SH - 1, Math.ceil(Math.max(y0, y1, y2)));
    const id = triIsland[t];
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const cx = px + 0.5, cy = py + 0.5;
        const w0 = edge(x1, y1, x2, y2, cx, cy) / area;
        const w1 = edge(x2, y2, x0, y0, cx, cy) / area;
        const w2 = edge(x0, y0, x1, y1, cx, cy) / area;
        if (w0 >= -0.0001 && w1 >= -0.0001 && w2 >= -0.0001) {
          const p = py * SW + px;
          alpha[p] = 255;
          ids[p] = id;
        }
      }
    }
  }
  return { SW, SH, alpha, ids };
}

async function cmdMask(args) {
  const modelRel = args.model ?? "model/Sylvia.vrm";
  const { gltf, bin } = args.vrm ?? loadVrm(modelRel);
  const modelName = path.basename(modelRel, path.extname(modelRel));
  const outDir = path.join(MASK_ROOT, modelName);
  fs.mkdirSync(outDir, { recursive: true });

  let targets;
  if (args.material) {
    targets = [String(args.material)];
  } else if (args.all) {
    targets = [...new Set(gltf.materials.map(materialName).filter((n) => /CLOTH|Tops|Bottoms|Shoes|Onepiece|Body|SKIN/i.test(n)))];
  } else {
    fail("pass --material <name> or --all");
  }

  for (const name of targets) {
    const found = findPrimitive(gltf, name);
    if (!found) {
      console.log(`${color.yellow}skip${color.reset} ${name}: no primitive`);
      continue;
    }
    const { prim, mat } = found;
    if (prim.attributes.TEXCOORD_0 === undefined) {
      console.log(`${color.yellow}skip${color.reset} ${name}: no UVs`);
      continue;
    }
    const uv = readAccessor(gltf, bin, prim.attributes.TEXCOORD_0);
    const pos = readAccessor(gltf, bin, prim.attributes.POSITION);
    const indices = readAccessor(gltf, bin, prim.indices);
    const size = textureSizeForMaterial(gltf, bin, mat);
    if (!size) throw Error(name + ": missing native PNG dimensions");

    const islands = buildIslands(uv, indices);
    const { SW, SH, alpha, ids } = await rasterize(uv, pos, indices, islands, size.width, size.height);

    const upAlpha = await sharp(Buffer.from(alpha), { raw: { width: SW, height: SH, channels: 1 } })
      .resize(size.width, size.height, { kernel: "lanczos3" })
      .toColourspace("b-w")
      .raw()
      .toBuffer();
    const upIds = await sharp(Buffer.from(ids), { raw: { width: SW, height: SH, channels: 1 } })
      .resize(size.width, size.height, { kernel: "nearest" })
      .toColourspace("b-w")
      .raw()
      .toBuffer();

    // Bilinear filtering reads the neighboring texel even at a triangle edge.
    // Keep the raw coverage for island reports and mark the one-texel footprint
    // separately in the mask used for paint and bleed checks.
    const footprint = Buffer.from(upAlpha);
    const w = size.width, h = size.height;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (upAlpha[i] === 255) continue;
      for (let row = Math.max(0, y - 1); row <= Math.min(h - 1, y + 1); row++) {
        const j = row * w + x;
        if (upAlpha[j] >= 64 || (x && upAlpha[j - 1] >= 64) || (x + 1 < w && upAlpha[j + 1] >= 64)) {
          footprint[i] = 255;
          break;
        }
      }
    }
    const mask = Buffer.alloc(size.width * size.height * 4);
    const preview = Buffer.alloc(size.width * size.height * 4);
    let covered = 0;
    for (let i = 0; i < size.width * size.height; i++) {
      const a = upAlpha[i];
      if (a > 127) covered++;
      mask[i * 4] = 255;
      mask[i * 4 + 1] = 255;
      mask[i * 4 + 2] = 255;
      mask[i * 4 + 3] = footprint[i];
      const [r, g, b] = palette(Math.max(0, upIds[i] - 1));
      preview[i * 4] = r;
      preview[i * 4 + 1] = g;
      preview[i * 4 + 2] = b;
      preview[i * 4 + 3] = a > 24 ? 255 : 0;
    }

    const base = path.join(outDir, name);
    await sharp(mask, { raw: { width: size.width, height: size.height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${base}.mask.png`);
    await sharp(preview, { raw: { width: size.width, height: size.height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${base}.islands.png`);

    const islandInfo = islands.map((island) => {
      const x0 = Math.floor(island.minU * size.width);
      const y0 = Math.floor(island.minV * size.height);
      const x1 = Math.ceil(island.maxU * size.width);
      const y1 = Math.ceil(island.maxV * size.height);
      return {
        id: island.id,
        triangles: island.tris.length,
        bounds: [x0, y0, x1, y1],
        size: [x1 - x0, y1 - y0],
        uv: [island.minU, island.minV, island.maxU, island.maxV].map((n) => Number(n.toFixed(5))),
      };
    });
    const report = {
      model: modelRel,
      material: name,
      filterBorderPx: 1,
      width: size.width,
      height: size.height,
      islands: islandInfo,
      coverage: Number((covered / (size.width * size.height)).toFixed(4)),
    };
    fs.writeFileSync(`${base}.json`, JSON.stringify(report, null, 2));

    console.log(
      `${color.green}mask${color.reset} ${name} ${size.width}x${size.height} islands:${islands.length} coverage:${(report.coverage * 100).toFixed(1)}%`
    );
  }
}

async function cmdExtract(args) {
  const modelRel = args.model ?? "model/Sylvia.vrm";
  const { gltf, bin } = args.vrm ?? loadVrm(modelRel);
  const modelName = path.basename(modelRel, path.extname(modelRel));
  const outDir = path.join(MASK_ROOT, modelName);
  fs.mkdirSync(outDir, { recursive: true });

  const targets = args.material
    ? [String(args.material)]
    : [...new Set(gltf.materials.map(materialName).filter((n) => /CLOTH|Tops|Bottoms|Shoes|Onepiece/i.test(n)))];

  for (const name of targets) {
    const found = findPrimitive(gltf, name);
    if (!found) {
      console.log(`${color.yellow}skip${color.reset} ${name}: no primitive`);
      continue;
    }
    const mat = found.mat;
    const texIndex = mat.pbrMetallicRoughness?.baseColorTexture?.index;
    const image = texIndex !== undefined ? gltf.images?.[gltf.textures?.[texIndex]?.source] : null;
    const view = image?.bufferView !== undefined ? gltf.bufferViews[image.bufferView] : null;
    if (!view) {
      console.log(`${color.yellow}skip${color.reset} ${name}: no embedded map`);
      continue;
    }
    const bytes = bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    const out = path.join(outDir, `${name}.source.png`);
    await sharp(bytes).png({ compressionLevel: 9 }).toFile(out);
    const meta = await sharp(out).metadata();
    console.log(
      `${color.green}source${color.reset} ${name} ${meta.width}x${meta.height} -> ${path.relative(ROOT, out)}`
    );
  }
}

function gradientMap(gray, w, h) {
  const out = new Float64Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = gray[i + 1] - gray[i - 1];
      const gy = gray[i + w] - gray[i - w];
      out[i] = Math.sqrt(gx * gx + gy * gy);
    }
  }
  return out;
}

function pearson(a, b, mask = null) {
  let ma = 0, mb = 0, n = 0;
  for (let i = 0; i < a.length; i++) {
    if (mask && !mask[i]) continue;
    ma += a[i]; mb += b[i]; n++;
  }
  if (!n) return 0;
  ma /= n; mb /= n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) {
    if (mask && !mask[i]) continue;
    const x = a[i] - ma, y = b[i] - mb;
    num += x * y; da += x * x; db += y * y;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/** Layout similarity: how well edge structure matches the original baked map. */
async function layoutSimilarity(texturePath, baselinePath) {
  const S = 256;
  const srcAlphaRaw = await sharp(baselinePath).resize(S, S, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  let srcHasTrans = false;
  for (let i = 3; i < srcAlphaRaw.length; i += 4) {
    if (srcAlphaRaw[i] < 128) { srcHasTrans = true; break; }
  }
  const prep = async (p, stripAlpha) => {
    let pipe = sharp(p).rotate().resize(S, S, { fit: "fill" });
    if (stripAlpha) pipe = pipe.removeAlpha();
    const { data, info } = await pipe
      .greyscale()
      .blur(1.2)
      .raw()
      .toBuffer({ resolveWithObject: true });
    return gradientMap(data, info.width, info.height);
  };
  if (srcHasTrans) {
    const a = await prep(texturePath, false);
    const b = await prep(baselinePath, false);
    return pearson(a, b);
  }
  // When the original baked map has an opaque background (no alpha), compare interior
  // UV-island gradients rather than punishing the transparent background removal.
  const texRaw = await sharp(texturePath).resize(S, S, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  const inside = new Uint8Array(S * S);
  for (let y = 2; y < S - 2; y++) {
    for (let x = 2; x < S - 2; x++) {
      let ok = true;
      for (let dy = -2; dy <= 2 && ok; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (texRaw[((y + dy) * S + (x + dx)) * 4 + 3] < 200) { ok = false; break; }
        }
      }
      if (ok) inside[y * S + x] = 1;
    }
  }
  const a = await prep(texturePath, true);
  const b = await prep(baselinePath, true);
  return pearson(a, b, inside);
}

async function cmdCompose(args) {
  if (!args.mask || !args.out) fail("compose needs --mask <mask.png> and --out <png>");
  if (!args.art && !args.solid) fail("compose needs --art <image> or --solid #rrggbb");
  if (!fs.existsSync(args.mask)) fail(`mask not found: ${args.mask}`);

  const maskMeta = await sharp(args.mask).metadata();
  const W = maskMeta.width;
  const H = maskMeta.height;
  const maskRaw = await sharp(args.mask).ensureAlpha().raw().toBuffer();

  let artRaw;
  if (args.art) {
    if (!fs.existsSync(args.art)) fail(`art not found: ${args.art}`);
    const fitted = await sharp(args.art)
      .rotate()
      .resize(W, H, { fit: String(args.fit ?? "cover"), position: "centre" })
      .toColourspace("srgb")
      .ensureAlpha()
      .raw()
      .toBuffer();
    artRaw = Buffer.from(fitted);
  } else {
    artRaw = Buffer.alloc(W * H * 4);
  }

  let alphaRaw = null;
  if (args.alpha) {
    if (!fs.existsSync(args.alpha)) fail(`alpha source not found: ${args.alpha}`);
    alphaRaw = await sharp(args.alpha)
      .resize(W, H, { fit: "fill", position: "centre" })
      .ensureAlpha()
      .raw()
      .toBuffer();
  }

  let tint = null;
  if (args.tint) {
    const hex = String(args.tint).replace("#", "");
    if (!/^[0-9a-f]{6}$/i.test(hex)) fail(`bad --tint ${args.tint}`);
    tint = [parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255];
  }
  const solid = args.solid ? (() => {
    const hex = String(args.solid).replace("#", "");
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  })() : null;

  const out = Buffer.alloc(W * H * 4);
  const flip = Boolean(args["flip-y"]);
  for (let y = 0; y < H; y++) {
    const sy = flip ? H - 1 - y : y;
    for (let x = 0; x < W; x++) {
      const d = (y * W + x) * 4;
      const s = (sy * W + x) * 4;
      let r = solid ? solid[0] : artRaw[s];
      let g = solid ? solid[1] : artRaw[s + 1];
      let b = solid ? solid[2] : artRaw[s + 2];
      if (tint) {
        r *= tint[0];
        g *= tint[1];
        b *= tint[2];
      }
      const artA = solid ? 255 : artRaw[s + 3];
      const sourceA = alphaRaw ? alphaRaw[s + 3] : 255;
      out[d] = Math.min(255, r);
      out[d + 1] = Math.min(255, g);
      out[d + 2] = Math.min(255, b);
      out[d + 3] = Math.round((maskRaw[d + 3] * artA * sourceA) / (255 * 255));
    }
  }

  fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
  await sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(args.out);

  const mode = args.solid ? `solid ${args.solid}` : `art ${path.basename(args.art)} (${args.fit ?? "cover"})`;
  console.log(`${color.green}composed${color.reset} ${args.out} ${W}x${H} RGBA from ${mode}`);
}

export async function refreshMaterial(model, material, vrm = loadVrm(model)) {
  const options = { model, material, vrm };
  const { gltf, bin } = vrm;
  const found = findPrimitive(gltf, material);
  if (!found) throw Error(model + ": unknown material " + material);
  const { prim, mat } = found;
  const info = mat.pbrMetallicRoughness.baseColorTexture;
  const tr = info.extensions?.KHR_texture_transform ?? {};
  const attr = gltf.accessors[prim.attributes.TEXCOORD_0];
  if ((tr.texCoord ?? info.texCoord ?? 0) !== 0 || tr.rotation || tr.scale?.some(x => x !== 1)
    || tr.offset?.some(x => x !== 0) || attr?.componentType !== 5126 || attr.sparse
    || (prim.mode ?? 4) !== 4 || mat.alphaMode !== "MASK" || (mat.alphaCutoff ?? 0.5) !== 0.5)
    throw Error(material + ": unsupported UV or alpha settings");
  const uv = readAccessor(gltf, bin, prim.attributes.TEXCOORD_0);
  const pos = readAccessor(gltf, bin, prim.attributes.POSITION);
  const indices = readAccessor(gltf, bin, prim.indices);
  if (!indices.length || indices.length % 3 || indices.some(i => !Number.isInteger(i) || i < 0 ||
    i * 3 >= pos.length || ![uv[i*2], uv[i*2+1]].every(x => x >= 0 && x <= 1)))
    throw Error(material + ": invalid triangle indices or UVs");
  await cmdMask(options);
  await cmdExtract(options);
  return { mat, uv, pos, indices };
}

async function cmdAudit(args) {
  const wardrobe = JSON.parse(fs.readFileSync(path.resolve(ROOT, args.wardrobe ?? "wardrobe.json")));
  const textureRoot = path.join(ROOT, "textures");
  const reports = [];
  for (const [file, config] of Object.entries(wardrobe.models ?? {})) {
    const model = path.basename(file, ".vrm");
    const modelRel = "model/" + file;
    const vrm = loadVrm(modelRel);
    const { gltf, bin } = vrm;
    for (const [material, variants] of Object.entries(config.textureVariants ?? {})) {
      if (!variants.length) throw Error(material + ": empty variant list");
      const { mat, uv, pos, indices } = await refreshMaterial(modelRel, material, vrm);
      const base = path.join(MASK_ROOT, model, material);
      const baseline = base + ".source.png";
      const { width, height } = textureSizeForMaterial(gltf, bin, mat);
      const source = await sharp(baseline).ensureAlpha().raw().toBuffer();
      const surface = { model, material, uv, pos, indices, width, height, source };
      for (const variant of variants) {
        const report = { model, material, label: variant.label, problems: [] };
        try {
          const texture = path.join(textureRoot, variant.map);
          if (!fs.existsSync(texture)) throw Error("missing color map " + variant.map);
          const check = await cmdCheck({ texture, mask: base + ".mask.png", baseline, material,
            surface, atelier: variant.atelier === true, collection: variant.collection });
          Object.assign(report, check);
          for (const key of ["normalMap", "shadeMultiply", "matcap", "emissiveMap"]) {
            if (!variant[key] || variant[key] === variant.map && key === "shadeMultiply") continue;
            const channel = sharp(path.join(textureRoot, variant[key]));
            const meta = await channel.metadata();
            if (key !== "matcap" && (meta.width !== width || meta.height !== height))
              report.problems.push(key + ": resolution mismatch");
            if (key === "normalMap" && (meta.format !== "png" || meta.channels !== 3 || variant[key] === variant.map))
              report.problems.push("invalid normal map");
            await channel.raw().toBuffer();
          }
        } catch (error) {
          report.problems.push(error.message);
        }
        reports.push(report);
        console.log(report.problems.length ? "FAIL" : "PASS", model, variant.label, ...report.problems);
      }
    }
  }
  const failures = reports.filter(r => r.problems.length).length;
  fs.mkdirSync(MASK_ROOT, { recursive: true });
  const reportName = args.wardrobe ? path.parse(args.wardrobe).name + ".audit.json" : "audit.json";
  fs.writeFileSync(path.join(MASK_ROOT, reportName), JSON.stringify(reports, null, 2));
  console.log(reports.length + " texture(s) checked, " + failures + " failing");
  if (failures || !reports.length) process.exitCode = 1;
}

async function cmdCheck(args) {
  if (!args.texture) fail("check needs --texture <png>");
  const texture = path.resolve(process.cwd(), String(args.texture));
  if (!fs.existsSync(texture)) fail(`texture not found: ${texture}`);
  const maskPath = args.mask ? path.resolve(process.cwd(), String(args.mask)) : null;
  if (maskPath && !fs.existsSync(maskPath)) fail(`mask not found: ${maskPath}`);

  const stats = fs.statSync(texture);
  const head = Buffer.alloc(8);
  const fd = fs.openSync(texture, "r");
  fs.readSync(fd, head, 0, 8, 0);
  fs.closeSync(fd);
  const isPng = head.readUInt32BE(0) === 0x89504e47 && head.readUInt32BE(4) === 0x0d0a1a0a;

  const meta = await sharp(texture).metadata();
  const problems = [];
  const notes = [];

  if (!isPng) problems.push(`not a PNG (magic ${head.toString("hex")}); image gen often returns JPEG`);
  if (meta.format !== "png") problems.push(`format is ${meta.format}`);

  let hasAlpha = Boolean(meta.hasAlpha);
  let alphaRaw = null;
  if (!hasAlpha) {
    problems.push(`no alpha channel (${meta.channels} channels) - image gen ignores transparent_background`);
  } else {
    alphaRaw = await sharp(texture).ensureAlpha().raw().toBuffer();
    let transparent = 0;
    if (!alphaRaw.some((v, i) => i % 4 === 3 && v >= 128)) problems.push("no visible texels at MASK cutoff");
    for (let i = 3; i < alphaRaw.length; i += 4) if (alphaRaw[i] < 8) transparent++;
    if (transparent === 0) {
      problems.push("alpha channel is fully opaque - background was not removed");
      hasAlpha = false;
    } else {
      notes.push(`transparent pixels: ${((transparent / (alphaRaw.length / 4)) * 100).toFixed(1)}%`);
    }
  }

  if (maskPath) {
    const maskMeta = await sharp(maskPath).metadata();
    if (meta.width !== maskMeta.width || meta.height !== maskMeta.height) {
      const texAspect = meta.width / meta.height;
      const uvAspect = maskMeta.width / maskMeta.height;
      const stretch = Math.abs(texAspect / uvAspect - 1);
      if (stretch > 0.02) {
        problems.push(
          `aspect ${meta.width}x${meta.height} vs UV ${maskMeta.width}x${maskMeta.height} - art stretches ${(stretch * 100).toFixed(0)}% (parts land mirrored/inward)`
        );
      } else {
        problems.push(`size ${meta.width}x${meta.height} != UV ${maskMeta.width}x${maskMeta.height}`);
      }
    }
    if (alphaRaw && meta.width === maskMeta.width && meta.height === maskMeta.height) {
      const maskRaw = await sharp(maskPath).ensureAlpha().raw().toBuffer();
      let baselineAlpha = null;
      if (args.baseline) {
        const bp = path.resolve(process.cwd(), String(args.baseline));
        if (fs.existsSync(bp)) {
          const bm = await sharp(bp).metadata();
          if (bm.width === meta.width && bm.height === meta.height) baselineAlpha = await sharp(bp).ensureAlpha().raw().toBuffer();
          else problems.push("baseline resolution mismatch");
        }
      }
      let maskPx = 0, insideOpaque = 0, outsideOpaque = 0, expectedPx = 0, missingPx = 0;
      for (let i = 0; i < maskRaw.length; i += 4) {
        const m = maskRaw[i + 3] > 127;
        const t = alphaRaw[i + 3] > 127;
        if (m) {
          maskPx++;
          if (t) insideOpaque++;
          if (baselineAlpha && baselineAlpha[i + 3] > 127) {
            expectedPx++;
            if (!t) missingPx++;
          }
        } else if (t) outsideOpaque++;
      }
      const coverage = maskPx ? insideOpaque / maskPx : 0;
      const leak = outsideOpaque / Math.max(1, outsideOpaque + insideOpaque);
      if (!insideOpaque) problems.push("no visible garment inside UV islands");
      notes.push(`island coverage: ${(coverage * 100).toFixed(1)}%`);
      notes.push(`paint outside islands: ${(leak * 100).toFixed(2)}%`);
      if (baselineAlpha && expectedPx) {
        const holes = missingPx / expectedPx;
        notes.push(`holes where the original was solid: ${(holes * 100).toFixed(2)}%`);
        const cut = args.surface && (args.atelier || collectionCut(args.collection, args.surface.model, args.material));
        if (!cut && holes > 0.03) problems.push(`${(holes * 100).toFixed(1)}% of solid garment area became transparent`);
      } else if (coverage < 0.9) {
        notes.push(`WARN island coverage ${(coverage * 100).toFixed(1)}% - verify no unintended holes`);
      }
      if (leak > 0.005) problems.push(`paint outside UV islands: ${(leak * 100).toFixed(2)}% (will bleed on seams)`);
    }
  } else {
    notes.push("no --mask given, island alignment not verified");
  }

  let similarity = null;
  if (args.baseline) {
    const baseline = path.resolve(process.cwd(), String(args.baseline));
    if (!fs.existsSync(baseline)) fail(`baseline not found: ${baseline}`);
    similarity = Number((await layoutSimilarity(texture, baseline)).toFixed(3));
    notes.push(`layout similarity to original map: ${similarity.toFixed(2)}`);
    const allowChange = Boolean(args["allow-layout-change"]);
    const layoutSensitive = Boolean(args["strict"]) || /Shoes|Boot|Onepiece/i.test(String(args.material ?? ""));
    if (similarity < 0.6 && layoutSensitive && !allowChange) {
      problems.push(
        `layout similarity ${similarity.toFixed(2)} < 0.60 - parts moved, mirrored or redrawn; recolor the original map (or pass --allow-layout-change)`
      );
    } else if (similarity < 0.6 && !allowChange) {
      notes.push(`WARN layout similarity ${similarity.toFixed(2)} - free-form art; check seams on the model`);
    }
  }

  const result = {
    texture: path.relative(ROOT, texture),
    bytes: stats.size,
    width: meta.width,
    height: meta.height,
    format: meta.format,
    channels: meta.channels,
    hasAlpha,
    layoutSimilarity: similarity,
    problems,
    notes,
  };
  if (args.surface && !problems.length) {
    const sample = sampleCut({ ...args.surface, atelier: args.atelier, collection: args.collection, map: alphaRaw });
    result.surface = sample;
    if (!sample.visible || sample.missing || sample.extra)
      problems.push("surface mismatch " + JSON.stringify(sample));
  }
  if (args.surface) return result;
  console.log(JSON.stringify(result, null, 2));
  if (problems.length) {
    if (!args["json-only"]) console.error(`${color.red}FAIL${color.reset} ${problems.length} problem(s)`);
    process.exit(1);
  }
  if (!args["json-only"]) console.log(`${color.green}PASS${color.reset} ${path.relative(ROOT, texture)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  if (command === "mask") await cmdMask(args);
  else if (command === "extract") await cmdExtract(args);
  else if (command === "compose") await cmdCompose(args);
  else if (command === "check") await cmdCheck(args);
  else if (command === "audit") await cmdAudit(args);
  else {
    console.log(`usage: node scripts/uv-texture.mjs <mask|extract|compose|check|audit> [options]`);
    process.exit(1);
  }
}
