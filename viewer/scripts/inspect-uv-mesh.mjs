import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const ROOT = path.resolve(import.meta.dirname, "../..");
const args = process.argv.slice(2);
const modelFlag = args.indexOf("--model");
const modelFile = modelFlag >= 0 ? args[modelFlag + 1] : "model/Sylvia.vrm";
if (!modelFile || modelFile.startsWith("--")) {
  throw new Error("Usage: node scripts/inspect-uv-mesh.mjs [material...] [--model model/file.vrm]");
}
const targetArgs = args.filter((_, index) => modelFlag < 0 || (index !== modelFlag && index !== modelFlag + 1));
const targets = targetArgs.length ? new Set(targetArgs) : null;
const VRM_PATH = path.resolve(ROOT, modelFile);
const OUT_DIR = path.join(ROOT, "viewer/out/uv-inspect", path.basename(modelFile, path.extname(modelFile)));

console.log(`UV mesh audit: ${path.relative(ROOT, VRM_PATH)}`);

const vrmBuf = fs.readFileSync(VRM_PATH);
const jsonLen = vrmBuf.readUInt32LE(12);
const gltf = JSON.parse(vrmBuf.subarray(20, 20 + jsonLen).toString("utf8"));
const bin = vrmBuf.subarray(20 + jsonLen + 8);

function readAccessor(idx) {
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
    }
  }
  return out;
}

const edge = (ax, ay, bx, by, px, py) => (px - ax) * (by - ay) - (py - ay) * (bx - ax);

fs.mkdirSync(OUT_DIR, { recursive: true });

for (const mesh of gltf.meshes) {
  for (const prim of mesh.primitives) {
    const mat = gltf.materials[prim.material];
    const base = mat.name.replace(/\s*\(Instance\)\s*$/i, "");
    if (!base.includes("CLOTH") && !base.includes("Body")) continue;
    if (targets && !targets.has(base)) continue;

    const pos = readAccessor(prim.attributes.POSITION);
    const uv = readAccessor(prim.attributes.TEXCOORD_0);
    const idx = readAccessor(prim.indices);
    const used = [...new Set(idx)];

    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
    for (const v of used) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      const u = uv[v * 2], vv = uv[v * 2 + 1];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      if (u < minU) minU = u; if (u > maxU) maxU = u;
      if (vv < minV) minV = vv; if (vv > maxV) maxV = vv;
    }

    const G = 64;
    const grid = new Uint8Array(G * G);
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
      const u0 = uv[i0 * 2] * G, v0 = uv[i0 * 2 + 1] * G;
      const u1 = uv[i1 * 2] * G, v1 = uv[i1 * 2 + 1] * G;
      const u2 = uv[i2 * 2] * G, v2 = uv[i2 * 2 + 1] * G;
      const area = edge(u0, v0, u1, v1, u2, v2);
      if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(u0, u1, u2)));
      const x1 = Math.min(G - 1, Math.ceil(Math.max(u0, u1, u2)));
      const y0 = Math.max(0, Math.floor(Math.min(v0, v1, v2)));
      const y1 = Math.min(G - 1, Math.ceil(Math.max(v0, v1, v2)));
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const w0 = edge(u1, v1, u2, v2, px + 0.5, py + 0.5) / area;
          const w1 = edge(u2, v2, u0, v0, px + 0.5, py + 0.5) / area;
          const w2 = edge(u0, v0, u1, v1, px + 0.5, py + 0.5) / area;
          if (w0 >= 0 && w1 >= 0 && w2 >= 0) grid[py * G + px]++;
        }
      }
    }
    let cov = 0, ov2 = 0, ov3 = 0;
    for (let i = 0; i < G * G; i++) {
      if (grid[i] > 0) cov++;
      if (grid[i] > 1) ov2++;
      if (grid[i] > 2) ov3++;
    }

    console.log(
      `${base} | tris:${idx.length / 3} verts:${used.length} | alpha:${mat.alphaMode ?? "OPAQUE"}(${mat.alphaCutoff ?? "-"}) doubleSided:${!!mat.doubleSided}`
    );
    console.log(
      `  3D X:[${minX.toFixed(3)},${maxX.toFixed(3)}] Y:[${minY.toFixed(3)},${maxY.toFixed(3)}] Z:[${minZ.toFixed(3)},${maxZ.toFixed(3)}]`
    );
    console.log(
      `  UV U:[${minU.toFixed(3)},${maxU.toFixed(3)}] V:[${minV.toFixed(3)},${maxV.toFixed(3)}] | uvCov:${cov} ov>1:${ov2} ov>2:${ov3}`
    );

    const S = 512;
    const img = Buffer.alloc(S * S * 4, 0);
    for (let i = 0; i < S * S; i++) {
      img[i * 4] = 25;
      img[i * 4 + 1] = 25;
      img[i * 4 + 2] = 30;
      img[i * 4 + 3] = 255;
    }
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
      const u0 = uv[i0 * 2] * S, v0 = uv[i0 * 2 + 1] * S;
      const u1 = uv[i1 * 2] * S, v1 = uv[i1 * 2 + 1] * S;
      const u2 = uv[i2 * 2] * S, v2 = uv[i2 * 2 + 1] * S;
      const area = edge(u0, v0, u1, v1, u2, v2);
      if (Math.abs(area) < 1e-5) continue;
      const x0 = Math.max(0, Math.floor(Math.min(u0, u1, u2)));
      const x1 = Math.min(S - 1, Math.ceil(Math.max(u0, u1, u2)));
      const y0 = Math.max(0, Math.floor(Math.min(v0, v1, v2)));
      const y1 = Math.min(S - 1, Math.ceil(Math.max(v0, v1, v2)));
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const w0 = edge(u1, v1, u2, v2, px + 0.5, py + 0.5) / area;
          const w1 = edge(u2, v2, u0, v0, px + 0.5, py + 0.5) / area;
          const w2 = edge(u0, v0, u1, v1, px + 0.5, py + 0.5) / area;
          if (w0 >= -0.01 && w1 >= -0.01 && w2 >= -0.01) {
            const wx = w0 * pos[i0 * 3] + w1 * pos[i1 * 3] + w2 * pos[i2 * 3];
            const wy = w0 * pos[i0 * 3 + 1] + w1 * pos[i1 * 3 + 1] + w2 * pos[i2 * 3 + 1];
            const wz = w0 * pos[i0 * 3 + 2] + w1 * pos[i1 * 3 + 2] + w2 * pos[i2 * 3 + 2];
            const nx = (wx - minX) / (maxX - minX || 1);
            const ny = (wy - minY) / (maxY - minY || 1);
            const front = wz >= 0 ? 230 : 70;
            const isEdge = w0 < 0.04 || w1 < 0.04 || w2 < 0.04 ? 0.65 : 1.0;
            const p = (py * S + px) * 4;
            img[p] = Math.round(nx * 255 * isEdge);
            img[p + 1] = Math.round(ny * 255 * isEdge);
            img[p + 2] = Math.round(front * isEdge);
          }
        }
      }
    }
    await sharp(img, { raw: { width: S, height: S, channels: 4 } })
      .png()
      .toFile(path.join(OUT_DIR, `${base}.png`));
  }
}
