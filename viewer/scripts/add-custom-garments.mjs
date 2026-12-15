#!/usr/bin/env node
/**
 * Add 4 genuinely new 3D skinned clothing meshes to model/Sylvia.vrm:
 *   - N00_901_01_Tops_01_CLOTH        : Sculpted Bustier Corset
 *   - N00_902_01_EveningGown_01_CLOTH : Open-Back Thigh-Slit Evening Gown
 *   - N00_903_01_Bottoms_01_CLOTH     : Sheer Thigh-High Stockings & Lace Cuffs
 *   - N00_904_01_Accessory_01_CLOTH   : Leather Choker Collar & Chest Harness
 *
 * Non-destructive to Body (merged): attaches a sibling SkinnedMesh node
 * referencing Body's skin (skin: 1), with positions, normals, and skinning
 * weights projected directly onto N00_000_00_Body_00_SKIN. Idempotent.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const ROOT = path.resolve(import.meta.dirname, "../..");
const VRM_PATH = path.join(ROOT, "model/Sylvia.vrm");

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function readAccessor(gltf, bin, idx) {
  const acc = gltf.accessors[idx];
  const bv = gltf.bufferViews[acc.bufferView];
  const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const compSizes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  const numComps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
  const cs = compSizes[acc.componentType];
  const stride = bv.byteStride || cs * numComps;
  const out = new Float32Array(acc.count * numComps);
  for (let i = 0; i < acc.count; i++) {
    const o = off + i * stride;
    for (let c = 0; c < numComps; c++) {
      if (acc.componentType === 5126) out[i * numComps + c] = bin.readFloatLE(o + c * 4);
      else if (acc.componentType === 5123) out[i * numComps + c] = bin.readUInt16LE(o + c * 2);
      else if (acc.componentType === 5125) out[i * numComps + c] = bin.readUInt32LE(o + c * 4);
      else if (acc.componentType === 5121) out[i * numComps + c] = bin.readUInt8(o + c);
    }
  }
  return out;
}

function buildBodyRegions(gltf, bin) {
  const bodyMesh = gltf.meshes[1];
  const skinPrim = bodyMesh.primitives[0];
  const pos = readAccessor(gltf, bin, skinPrim.attributes.POSITION);
  const nrm = readAccessor(gltf, bin, skinPrim.attributes.NORMAL);
  const jnt = readAccessor(gltf, bin, skinPrim.attributes.JOINTS_0);
  const wgt = readAccessor(gltf, bin, skinPrim.attributes.WEIGHTS_0);
  const idx = readAccessor(gltf, bin, skinPrim.indices);

  const skin = gltf.skins[1];
  const jointNames = skin.joints.map((ni) => gltf.nodes[ni]?.name ?? "");
  const jointByName = new Map();
  jointNames.forEach((name, ji) => {
    if (name && !jointByName.has(name)) jointByName.set(name, ji);
  });

  const classifyVert = (v) => {
    let bestJ = jnt[v * 4];
    let bestW = wgt[v * 4];
    for (let k = 1; k < 4; k++) {
      if (wgt[v * 4 + k] > bestW) {
        bestW = wgt[v * 4 + k];
        bestJ = jnt[v * 4 + k];
      }
    }
    const nm = jointNames[bestJ] || "";
    if (/UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little|Shoulder/i.test(nm)) return "arm";
    if (/Neck|Head/i.test(nm)) return "neck";
    if (/Hips|Spine|Chest|Bust/i.test(nm)) return "torso";
    if (/L_UpperLeg|L_LowerLeg|L_Foot/i.test(nm)) return "lleg";
    if (/R_UpperLeg|R_LowerLeg|R_Foot/i.test(nm)) return "rleg";
    return "other";
  };

  const regions = { torso: [], torsoAndThighs: [], neck: [], lleg: [], rleg: [] };
  for (let t = 0; t < idx.length; t += 3) {
    const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
    const c0 = classifyVert(i0), c1 = classifyVert(i1), c2 = classifyVert(i2);
    if (c0 === "arm" || c1 === "arm" || c2 === "arm") continue;
    const minY = Math.min(pos[i0 * 3 + 1], pos[i1 * 3 + 1], pos[i2 * 3 + 1]);
    const maxY = Math.max(pos[i0 * 3 + 1], pos[i1 * 3 + 1], pos[i2 * 3 + 1]);
    const tri = { i0, i1, i2, minY, maxY };
    if (c0 === "torso" || c1 === "torso" || c2 === "torso") {
      regions.torso.push(tri);
      regions.torsoAndThighs.push(tri);
    } else if (c0 === "lleg" || c1 === "lleg" || c2 === "lleg") {
      regions.lleg.push(tri);
      if (maxY > 0.90) regions.torsoAndThighs.push(tri);
    } else if (c0 === "rleg" || c1 === "rleg" || c2 === "rleg") {
      regions.rleg.push(tri);
      if (maxY > 0.90) regions.torsoAndThighs.push(tri);
    }
    if (c0 === "neck" || c1 === "neck" || c2 === "neck" || maxY > 1.54) {
      if (c0 !== "arm" && c1 !== "arm" && c2 !== "arm") regions.neck.push(tri);
    }
  }

  return { pos, nrm, jnt, wgt, regions, jointByName };
}

/**
 * Raycast horizontally from (cx, y, cz) along direction (dx, 0, dz) against triangles.
 * Returns outermost hit { x, y, z, nx, ny, nz, joints, weights } or null.
 */
function raycastHorizontal(cx, y, cz, dx, dz, tris, body) {
  const { pos, nrm, jnt, wgt } = body;
  let bestT = -1;
  let bestHit = null;

  for (const tri of tris) {
    if (y < tri.minY - 0.002 || y > tri.maxY + 0.002) continue;
    const { i0, i1, i2 } = tri;
    const ax = pos[i0 * 3], ay = pos[i0 * 3 + 1], az = pos[i0 * 3 + 2];
    const bx = pos[i1 * 3], by = pos[i1 * 3 + 1], bz = pos[i1 * 3 + 2];
    const cxp = pos[i2 * 3], cyp = pos[i2 * 3 + 1], czp = pos[i2 * 3 + 2];

    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cxp - ax, e2y = cyp - ay, e2z = czp - az;

    // Moller-Trumbore with ray dir D = (dx, 0, dz)
    const px = -dz * e2y; // D.y*e2z - D.z*e2y
    const py = dz * e2x - dx * e2z;
    const pz = dx * e2y;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-8) continue;
    const invDet = 1 / det;

    const tx = cx - ax, ty = y - ay, tz = cz - az;
    const u = (tx * px + ty * py + tz * pz) * invDet;
    if (u < -0.005 || u > 1.005) continue;

    const qx = ty * e1z - tz * e1y;
    const qy = tz * e1x - tx * e1z;
    const qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dz * qz) * invDet;
    if (v < -0.005 || u + v > 1.005) continue;

    const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
    if (t > 0.005 && t > bestT) {
      bestT = t;
      const w0 = clamp(1 - u - v, 0, 1);
      const w1 = clamp(u, 0, 1);
      const w2 = clamp(v, 0, 1);
      const wSum = w0 + w1 + w2 || 1;
      const b0 = w0 / wSum, b1 = w1 / wSum, b2 = w2 / wSum;

      let nx = b0 * nrm[i0 * 3] + b1 * nrm[i1 * 3] + b2 * nrm[i2 * 3];
      let ny = b0 * nrm[i0 * 3 + 1] + b1 * nrm[i1 * 3 + 1] + b2 * nrm[i2 * 3 + 1];
      let nz = b0 * nrm[i0 * 3 + 2] + b1 * nrm[i1 * 3 + 2] + b2 * nrm[i2 * 3 + 2];
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      // Merge top 4 bone weights across hit triangle vertices
      const accWeights = new Map();
      const addVert = (vi, bw) => {
        for (let k = 0; k < 4; k++) {
          const j = jnt[vi * 4 + k];
          const w = wgt[vi * 4 + k] * bw;
          if (w > 1e-5) accWeights.set(j, (accWeights.get(j) ?? 0) + w);
        }
      };
      addVert(i0, b0); addVert(i1, b1); addVert(i2, b2);
      const sorted = [...accWeights.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sumW = sorted.reduce((s, [, w]) => s + w, 0) || 1;
      const joints = [0, 0, 0, 0];
      const weights = [0, 0, 0, 0];
      for (let k = 0; k < sorted.length; k++) {
        joints[k] = sorted[k][0];
        weights[k] = sorted[k][1] / sumW;
      }

      bestHit = {
        x: cx + dx * t,
        y,
        z: cz + dz * t,
        nx, ny, nz,
        joints, weights,
      };
    }
  }
  return bestHit;
}

function fillGridMisses(grid, rows, cols, fallbackCenter) {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c]) continue;
      let found = null;
      for (let rad = 1; rad <= 4 && !found; rad++) {
        for (let dr = -rad; dr <= rad && !found; dr++) {
          for (let dc = -rad; dc <= rad && !found; dc++) {
            const rr = clamp(r + dr, 0, rows - 1);
            const cc = (c + dc + cols) % cols;
            if (grid[rr][cc]) found = grid[rr][cc];
          }
        }
      }
      grid[r][c] = found ? { ...found } : { ...fallbackCenter };
    }
  }
}

function recomputeNormals(positions, indices) {
  const nrm = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
    const ax = positions[i0 * 3], ay = positions[i0 * 3 + 1], az = positions[i0 * 3 + 2];
    const bx = positions[i1 * 3] - ax, by = positions[i1 * 3 + 1] - ay, bz = positions[i1 * 3 + 2] - az;
    const cx = positions[i2 * 3] - ax, cy = positions[i2 * 3 + 1] - ay, cz = positions[i2 * 3 + 2] - az;
    const nx = by * cz - bz * cy;
    const ny = bz * cx - bx * cz;
    const nz = bx * cy - by * cx;
    for (const i of [i0, i1, i2]) {
      nrm[i * 3] += nx;
      nrm[i * 3 + 1] += ny;
      nrm[i * 3 + 2] += nz;
    }
  }
  for (let i = 0; i < nrm.length; i += 3) {
    const len = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
    nrm[i] /= len; nrm[i + 1] /= len; nrm[i + 2] /= len;
  }
  return nrm;
}

/** 1. Sculpted Bustier Corset (N00_901_01_Tops_01_CLOTH) */
function buildCorsetMesh(body) {
  const cols = 48;
  const rows = 26;
  const grid = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(null));
  const tris = body.regions.torsoAndThighs;

  for (let r = 0; r <= rows; r++) {
    const vf = r / rows; // 0 = bottom hem, 1 = top neckline
    for (let c = 0; c <= cols; c++) {
      const uf = c / cols;
      // Back center seam at uf=0/1 (angle=PI), front center at uf=0.5 (angle=0)
      const angle = (uf - 0.5) * Math.PI * 2;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      const front = Math.max(0, dz);
      const yMin = 1.15 - 0.025 * Math.pow(front, 1.8); // Basque V front dip
      const sweetheart = Math.cos(angle * 2);
      const yMax = 1.455 + 0.028 * front * Math.max(0, -sweetheart) - 0.015 * Math.pow(front, 4) - 0.045 * Math.max(0, -dz);
      const y = lerp(yMin, yMax, vf);

      // Torso Z center shifts forward slightly at bust
      const cz = lerp(0.01, 0.04, smoothstep(1.15, 1.42, y));
      const hit = raycastHorizontal(0, y, cz, dx, dz, tris, body);
      if (hit) {
        // Sculpted boning channels + slight hem flare
        const boning = 0.0018 * Math.pow(Math.max(0, Math.cos(angle * 8)), 6);
        const hemFlare = 0.002 * Math.pow(1 - vf, 3);
        const off = 0.0055 + boning + hemFlare;
        grid[r][c] = {
          x: hit.x + hit.nx * off,
          y: hit.y + hit.ny * off,
          z: hit.z + hit.nz * off,
          joints: hit.joints,
          weights: hit.weights,
        };
      }
    }
  }
  fillGridMisses(grid, rows + 1, cols + 1, {
    x: 0, y: 1.32, z: 0.1,
    joints: [body.jointByName.get("J_Bip_C_Spine") ?? 50, 0, 0, 0],
    weights: [1, 0, 0, 0],
  });
  // Enforce exact closed seam at c=0 and c=cols in 3D space (U stays separate)
  for (let r = 0; r <= rows; r++) {
    grid[r][cols] = { ...grid[r][0] };
  }

  return gridToPrimitive(grid, rows, cols, { uMin: 0.06, uMax: 0.94, vMin: 0.08, vMax: 0.92 });
}

/** 2. Open-Back Thigh-Slit Evening Gown (N00_902_01_EveningGown_01_CLOTH) */
function buildEveningGownMesh(body) {
  const cols = 56;
  const rows = 44;
  const grid = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(null));
  const tris = body.regions.torsoAndThighs;

  const jHips = body.jointByName.get("J_Bip_C_Hips") ?? 1;
  const jLUp = body.jointByName.get("J_Bip_L_UpperLeg") ?? 294;
  const jLLow = body.jointByName.get("J_Bip_L_LowerLeg") ?? 355;
  const jRUp = body.jointByName.get("J_Bip_R_UpperLeg") ?? 358;
  const jRLow = body.jointByName.get("J_Bip_R_LowerLeg") ?? 419;

  // Measure hip ring at y=1.14 for smooth skirt flare transition
  const hipRing = new Array(cols + 1);
  for (let c = 0; c <= cols; c++) {
    const uf = c / cols;
    const angle = (uf - 0.5) * Math.PI * 2;
    const dx = Math.sin(angle), dz = Math.cos(angle);
    const hit = raycastHorizontal(0, 1.14, 0.01, dx, dz, tris, body);
    hipRing[c] = hit ?? { x: dx * 0.165, y: 1.14, z: dz * 0.115, nx: dx, ny: 0, nz: dz, joints: [jHips, 0, 0, 0], weights: [1, 0, 0, 0] };
  }

  for (let r = 0; r <= rows; r++) {
    const vf = r / rows; // 0 = calf hem (y=0.42), 1 = halter top (y=1.52)
    const y = lerp(0.42, 1.52, vf);
    for (let c = 0; c <= cols; c++) {
      const uf = c / cols;
      const angle = (uf - 0.5) * Math.PI * 2;
      const dx = Math.sin(angle), dz = Math.cos(angle);

      if (y >= 1.14) {
        const cz = lerp(0.01, 0.045, smoothstep(1.14, 1.44, y));
        const hit = raycastHorizontal(0, y, cz, dx, dz, tris, body);
        if (hit) {
          const off = 0.006;
          grid[r][c] = {
            x: hit.x + hit.nx * off,
            y: hit.y + hit.ny * off,
            z: hit.z + hit.nz * off,
            joints: hit.joints,
            weights: hit.weights,
          };
        }
      } else {
        // Draped form-fitting evening skirt flaring smoothly from hipRing down to y=0.42
        const tDown = clamp((1.14 - y) / (1.14 - 0.42));
        const hr = hipRing[c];
        const baseX = hr.x + hr.nx * 0.006;
        const baseZ = hr.z + hr.nz * 0.006;
        const targetX = dx * (0.195 + 0.045 * tDown);
        const targetZ = -0.02 + dz * (0.145 + 0.045 * tDown);
        const pleat = 0.007 * Math.cos(angle * 10) * smoothstep(0.1, 0.9, tDown);
        const blend = smoothstep(0.0, 0.45, tDown);
        const x = lerp(baseX, targetX, blend) + dx * pleat;
        const z = lerp(baseZ, targetZ, blend) + dz * pleat;

        // Smooth leg skinning for natural walking/sitting/dancing deformation
        const legWeight = 0.62 * smoothstep(0.05, 0.75, tDown);
        const hipWeight = 1 - legWeight;
        const lr = clamp((dx + 0.25) / 0.5, 0, 1);
        const lw = legWeight * lr;
        const rw = legWeight * (1 - lr);
        const lowerFrac = smoothstep(0.55, 1.0, tDown) * 0.55;
        const joints = [jHips, lw >= rw ? jLUp : jRUp, lw >= rw ? jLLow : jRLow, lw >= rw ? jRUp : jLUp];
        const mainLeg = Math.max(lw, rw);
        const otherLeg = Math.min(lw, rw);
        const weights = [hipWeight, mainLeg * (1 - lowerFrac), mainLeg * lowerFrac, otherLeg];
        const wSum = weights.reduce((a, b) => a + b, 0) || 1;

        grid[r][c] = { x, y, z, joints, weights: weights.map((w) => w / wSum) };
      }
    }
  }
  fillGridMisses(grid, rows + 1, cols + 1, {
    x: 0, y: 1.32, z: 0.1, joints: [jHips, 0, 0, 0], weights: [1, 0, 0, 0],
  });
  for (let r = 0; r <= rows; r++) grid[r][cols] = { ...grid[r][0] };

  // Open-back cutout & high left-thigh slit mask per quad
  const slitCol = Math.round((0.5 + 0.62 / (Math.PI * 2)) * cols); // front-left thigh (~+0.62 rad)
  const skipQuad = (r, c) => {
    const y = lerp(0.42, 1.52, (r + 0.5) / rows);
    const uf = (c + 0.5) / cols;
    const angle = (uf - 0.5) * Math.PI * 2;
    const dz = Math.cos(angle);
    // Open back cutout above lower back (y > 1.24, back side) — clean strapless/corset-back gown
    if (y > 1.24 && dz < -0.15) return true;
    // Side armhole curve dipping smoothly from front bust to open back
    if (y > 1.38 && dz <= 0.25) return true;
    // Plunge front V-neckline above y=1.38
    if (y > 1.38 && dz > 0.25) {
      const plunge = 1.37 + 0.13 * Math.min(1, Math.abs(angle) / 0.55);
      if (y > plunge) return true;
    }
    // Asymmetric high left-thigh slit below y=0.96
    if (y < 0.96 && c === slitCol) return true;
    return false;
  };

  return gridToPrimitive(grid, rows, cols, { uMin: 0.04, uMax: 0.96, vMin: 0.04, vMax: 0.96, skipQuad });
}

/** 3. Sheer Thigh-High Stockings & Lace Cuffs (N00_903_01_Bottoms_01_CLOTH) */
function buildStockingsMesh(body) {
  const cols = 28;
  const rows = 26;
  const buildLeg = (tris, cx, czBase, uMin, uMax) => {
    const grid = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(null));
    for (let r = 0; r <= rows; r++) {
      const vf = r / rows;
      const y = lerp(0.14, 0.92, vf);
      const cz = lerp(-0.045, 0.0, smoothstep(0.35, 0.85, y));
      for (let c = 0; c <= cols; c++) {
        const angle = (c / cols - 0.5) * Math.PI * 2;
        const dx = Math.sin(angle), dz = Math.cos(angle);
        const hit = raycastHorizontal(cx, y, cz, dx, dz, tris, body);
        if (hit) {
          const cuffFlare = vf > 0.88 ? 0.0022 * smoothstep(0.88, 0.96, vf) : 0;
          const off = 0.0022 + cuffFlare;
          grid[r][c] = {
            x: hit.x + hit.nx * off,
            y: hit.y + hit.ny * off,
            z: hit.z + hit.nz * off,
            joints: hit.joints,
            weights: hit.weights,
          };
        }
      }
    }
    fillGridMisses(grid, rows + 1, cols + 1, {
      x: cx, y: 0.5, z: czBase,
      joints: [body.jointByName.get("J_Bip_L_UpperLeg") ?? 294, 0, 0, 0],
      weights: [1, 0, 0, 0],
    });
    for (let r = 0; r <= rows; r++) grid[r][cols] = { ...grid[r][0] };
    return gridToPrimitive(grid, rows, cols, { uMin, uMax, vMin: 0.06, vMax: 0.94 });
  };

  const left = buildLeg(body.regions.lleg, 0.072, -0.025, 0.05, 0.46);
  const right = buildLeg(body.regions.rleg, -0.072, -0.025, 0.54, 0.95);
  return mergePrimitives([left, right]);
}

/** 4. Sculpted Leather Choker & Chest Y-Harness (N00_904_01_Accessory_01_CLOTH) */
function buildChokerHarnessMesh(body) {
  // Part A: Neck Choker Collar (U: [0.06..0.94], V: [0.08..0.34])
  const cCols = 32, cRows = 6;
  const collarGrid = Array.from({ length: cRows + 1 }, () => new Array(cCols + 1).fill(null));
  for (let r = 0; r <= cRows; r++) {
    const y = lerp(1.586, 1.622, r / cRows);
    for (let c = 0; c <= cCols; c++) {
      const angle = (c / cCols - 0.5) * Math.PI * 2;
      const dx = Math.sin(angle), dz = Math.cos(angle);
      const hit = raycastHorizontal(0, y, -0.02, dx, dz, body.regions.neck, body);
      if (hit) {
        const off = 0.0032;
        collarGrid[r][c] = {
          x: hit.x + hit.nx * off,
          y: hit.y + hit.ny * off,
          z: hit.z + hit.nz * off,
          joints: hit.joints,
          weights: hit.weights,
        };
      }
    }
  }
  fillGridMisses(collarGrid, cRows + 1, cCols + 1, {
    x: 0, y: 1.60, z: 0.02,
    joints: [body.jointByName.get("J_Bip_C_Neck") ?? 73, 0, 0, 0],
    weights: [1, 0, 0, 0],
  });
  for (let r = 0; r <= cRows; r++) collarGrid[r][cCols] = { ...collarGrid[r][0] };
  const collar = gridToPrimitive(collarGrid, cRows, cCols, { uMin: 0.06, uMax: 0.94, vMin: 0.08, vMax: 0.34 });

  // Part B: Underbust Harness Band + Front Straps (U: [0.06..0.94], V: [0.44..0.92])
  const hCols = 40, hRows = 14;
  const hGrid = Array.from({ length: hRows + 1 }, () => new Array(hCols + 1).fill(null));
  for (let r = 0; r <= hRows; r++) {
    const vf = r / hRows;
    const y = lerp(1.31, 1.56, vf);
    const cz = lerp(0.03, 0.02, vf);
    for (let c = 0; c <= hCols; c++) {
      const angle = (c / hCols - 0.5) * Math.PI * 2;
      const dx = Math.sin(angle), dz = Math.cos(angle);
      const hit = raycastHorizontal(0, y, cz, dx, dz, body.regions.torsoAndThighs, body);
      if (hit) {
        const off = 0.0068;
        hGrid[r][c] = {
          x: hit.x + hit.nx * off,
          y: hit.y + hit.ny * off,
          z: hit.z + hit.nz * off,
          joints: hit.joints,
          weights: hit.weights,
        };
      }
    }
  }
  fillGridMisses(hGrid, hRows + 1, hCols + 1, {
    x: 0, y: 1.42, z: 0.1,
    joints: [body.jointByName.get("J_Bip_C_Chest") ?? 51, 0, 0, 0],
    weights: [1, 0, 0, 0],
  });
  for (let r = 0; r <= hRows; r++) hGrid[r][hCols] = { ...hGrid[r][0] };

  // Keep only the underbust band + dual front-to-collar harness straps & center vertical strap
  const skipQuad = (r, c) => {
    const vf = (r + 0.5) / hRows;
    const angle = ((c + 0.5) / hCols - 0.5) * Math.PI * 2;
    const isUnderbustBand = vf < 0.22;
    const isCenterStrap = Math.abs(angle) < 0.14 && vf >= 0.20 && vf < 0.72;
    const isDiagL = Math.abs(angle - lerp(0.08, 0.42, vf)) < 0.12 && vf >= 0.20;
    const isDiagR = Math.abs(angle + lerp(0.08, 0.42, vf)) < 0.12 && vf >= 0.20;
    return !(isUnderbustBand || isCenterStrap || isDiagL || isDiagR);
  };
  const harness = gridToPrimitive(hGrid, hRows, hCols, { uMin: 0.06, uMax: 0.94, vMin: 0.44, vMax: 0.92, skipQuad });

  return mergePrimitives([collar, harness]);
}

function gridToPrimitive(grid, rows, cols, { uMin, uMax, vMin, vMax, skipQuad = null }) {
  const vertCount = (rows + 1) * (cols + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const joints = new Uint16Array(vertCount * 4);
  const weights = new Float32Array(vertCount * 4);

  for (let r = 0; r <= rows; r++) {
    const vf = r / rows;
    const vCoord = lerp(vMax, vMin, vf); // V=0 at top in PNG, V=1 at bottom
    for (let c = 0; c <= cols; c++) {
      const uf = c / cols;
      const uCoord = lerp(uMin, uMax, uf);
      const vi = r * (cols + 1) + c;
      const pt = grid[r][c];
      positions[vi * 3] = pt.x;
      positions[vi * 3 + 1] = pt.y;
      positions[vi * 3 + 2] = pt.z;
      uvs[vi * 2] = uCoord;
      uvs[vi * 2 + 1] = vCoord;
      for (let k = 0; k < 4; k++) {
        joints[vi * 4 + k] = pt.joints[k] || 0;
        weights[vi * 4 + k] = pt.weights[k] || 0;
      }
    }
  }

  const indices = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (skipQuad && skipQuad(r, c)) continue;
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d = (r + 1) * (cols + 1) + c;
      const e = d + 1;
      indices.push(a, b, e, a, e, d);
    }
  }

  const idxArr = new Uint16Array(indices);
  const normals = recomputeNormals(positions, idxArr);
  return { positions, normals, uvs, joints, weights, indices: idxArr };
}

function mergePrimitives(list) {
  let vTot = 0, iTot = 0;
  for (const p of list) {
    vTot += p.positions.length / 3;
    iTot += p.indices.length;
  }
  const positions = new Float32Array(vTot * 3);
  const normals = new Float32Array(vTot * 3);
  const uvs = new Float32Array(vTot * 2);
  const joints = new Uint16Array(vTot * 4);
  const weights = new Float32Array(vTot * 4);
  const indices = new Uint16Array(iTot);

  let vOff = 0, iOff = 0;
  for (const p of list) {
    const vc = p.positions.length / 3;
    positions.set(p.positions, vOff * 3);
    normals.set(p.normals, vOff * 3);
    uvs.set(p.uvs, vOff * 2);
    joints.set(p.joints, vOff * 4);
    weights.set(p.weights, vOff * 4);
    for (let k = 0; k < p.indices.length; k++) indices[iOff + k] = p.indices[k] + vOff;
    vOff += vc;
    iOff += p.indices.length;
  }
  return { positions, normals, uvs, joints, weights, indices };
}

async function makePlaceholderPng(w, h, r, g, b, a = 255) {
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = r; buf[i * 4 + 1] = g; buf[i * 4 + 2] = b; buf[i * 4 + 3] = a;
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

async function run() {
  const raw = fs.readFileSync(VRM_PATH);
  const jsonLen = raw.readUInt32LE(12);
  const gltf = JSON.parse(raw.subarray(20, 20 + jsonLen).toString("utf8"));
  let bin = raw.subarray(20 + jsonLen + 8);

  // Strip any prior customWardrobe additions cleanly (idempotent)
  if (gltf.extras?.customWardrobeBaseBinLength != null) {
    bin = Buffer.from(bin.subarray(0, gltf.extras.customWardrobeBaseBinLength));
    for (const key of ["nodes", "meshes", "materials", "textures", "images", "accessors", "bufferViews"]) {
      if (Array.isArray(gltf[key])) gltf[key] = gltf[key].filter((x) => !x?.extras?.customWardrobe);
    }
    if (gltf.scenes?.[0]?.nodes) {
      gltf.scenes[0].nodes = gltf.scenes[0].nodes.filter((ni) => ni < gltf.nodes.length);
    }
    delete gltf.extras.customWardrobeBaseBinLength;
  } else {
    bin = Buffer.from(bin);
  }

  const baseBinLen = bin.length;
  gltf.extras = { ...(gltf.extras || {}), customWardrobeBaseBinLength: baseBinLen };

  const body = buildBodyRegions(gltf, bin);
  const specs = [
    {
      name: "N00_901_01_Tops_01_CLOTH",
      alphaMode: "MASK",
      alphaCutoff: 0.5,
      doubleSided: true,
      texSize: [2048, 2048],
      png: await makePlaceholderPng(1024, 1024, 24, 22, 28, 255),
      prim: buildCorsetMesh(body),
    },
    {
      name: "N00_902_01_EveningGown_01_CLOTH",
      alphaMode: "MASK",
      alphaCutoff: 0.5,
      doubleSided: true,
      texSize: [2048, 2048],
      png: await makePlaceholderPng(1024, 1024, 88, 18, 34, 255),
      prim: buildEveningGownMesh(body),
    },
    {
      name: "N00_903_01_Bottoms_01_CLOTH",
      alphaMode: "BLEND",
      alphaCutoff: null,
      doubleSided: false,
      texSize: [1024, 1024],
      png: await makePlaceholderPng(512, 512, 18, 16, 22, 140),
      prim: buildStockingsMesh(body),
    },
    {
      name: "N00_904_01_Accessory_01_CLOTH",
      alphaMode: "MASK",
      alphaCutoff: 0.5,
      doubleSided: true,
      texSize: [1024, 1024],
      png: await makePlaceholderPng(512, 512, 22, 20, 25, 255),
      prim: buildChokerHarnessMesh(body),
    },
  ];

  const extraChunks = [];
  let cursor = baseBinLen;
  const pushBufferView = (buf, target) => {
    const pad = (4 - (cursor % 4)) % 4;
    if (pad) {
      extraChunks.push(Buffer.alloc(pad, 0));
      cursor += pad;
    }
    const bvIdx = gltf.bufferViews.length;
    const bv = { buffer: 0, byteOffset: cursor, byteLength: buf.length, extras: { customWardrobe: true } };
    if (target) bv.target = target;
    gltf.bufferViews.push(bv);
    extraChunks.push(buf);
    cursor += buf.length;
    return bvIdx;
  };
  const pushAccessor = (bvIdx, componentType, count, type, min = null, max = null) => {
    const accIdx = gltf.accessors.length;
    const acc = { bufferView: bvIdx, componentType, count, type, extras: { customWardrobe: true } };
    if (min) acc.min = min;
    if (max) acc.max = max;
    gltf.accessors.push(acc);
    return accIdx;
  };

  // Find shared placeholder normal & emissive & matcap textures from existing material
  const refMat = gltf.materials.find((m) => m.name?.includes("N00_003_01_Bottoms_01_CLOTH"));
  const sharedNormalIdx = refMat?.normalTexture?.index;
  const sharedEmissiveIdx = refMat?.emissiveTexture?.index;
  const sharedMatcapIdx = refMat?.extensions?.VRMC_materials_mtoon?.matcapTexture?.index;

  const meshPrimitives = [];
  for (const spec of specs) {
    const { prim } = spec;
    const vertCount = prim.positions.length / 3;

    // Min/max for POSITION
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (let i = 0; i < vertCount; i++) {
      for (let c = 0; c < 3; c++) {
        const v = prim.positions[i * 3 + c];
        if (v < min[c]) min[c] = v;
        if (v > max[c]) max[c] = v;
      }
    }

    const posBv = pushBufferView(Buffer.from(prim.positions.buffer, prim.positions.byteOffset, prim.positions.byteLength), 34962);
    const nrmBv = pushBufferView(Buffer.from(prim.normals.buffer, prim.normals.byteOffset, prim.normals.byteLength), 34962);
    const uvBv = pushBufferView(Buffer.from(prim.uvs.buffer, prim.uvs.byteOffset, prim.uvs.byteLength), 34962);
    const jntBv = pushBufferView(Buffer.from(prim.joints.buffer, prim.joints.byteOffset, prim.joints.byteLength), 34962);
    const wgtBv = pushBufferView(Buffer.from(prim.weights.buffer, prim.weights.byteOffset, prim.weights.byteLength), 34962);
    const idxBv = pushBufferView(Buffer.from(prim.indices.buffer, prim.indices.byteOffset, prim.indices.byteLength), 34963);

    const posAcc = pushAccessor(posBv, 5126, vertCount, "VEC3", min, max);
    const nrmAcc = pushAccessor(nrmBv, 5126, vertCount, "VEC3");
    const uvAcc = pushAccessor(uvBv, 5126, vertCount, "VEC2");
    const jntAcc = pushAccessor(jntBv, 5123, vertCount, "VEC4");
    const wgtAcc = pushAccessor(wgtBv, 5126, vertCount, "VEC4");
    const idxAcc = pushAccessor(idxBv, 5123, prim.indices.length, "SCALAR");

    const imgBv = pushBufferView(spec.png);
    const imgIdx = gltf.images.length;
    gltf.images.push({ bufferView: imgBv, mimeType: "image/png", name: spec.name, extras: { customWardrobe: true } });

    const texIdx = gltf.textures.length;
    gltf.textures.push({ sampler: 0, source: imgIdx, extras: { customWardrobe: true } });

    const matIdx = gltf.materials.length;
    const matDef = {
      name: `${spec.name} (Instance)`,
      pbrMetallicRoughness: {
        baseColorTexture: { index: texIdx, texCoord: 0 },
        baseColorFactor: [1, 1, 1, 1],
        metallicFactor: 0,
        roughnessFactor: 0.9,
      },
      ...(sharedNormalIdx != null ? { normalTexture: { scale: 1, index: sharedNormalIdx, texCoord: 0 } } : {}),
      ...(sharedEmissiveIdx != null ? { emissiveTexture: { index: sharedEmissiveIdx, texCoord: 0 }, emissiveFactor: [0, 0, 0] } : {}),
      alphaMode: spec.alphaMode,
      ...(spec.alphaCutoff != null ? { alphaCutoff: spec.alphaCutoff } : {}),
      doubleSided: spec.doubleSided,
      extensions: {
        KHR_materials_unlit: {},
        VRMC_materials_mtoon: {
          specVersion: "1.0",
          transparentWithZWrite: false,
          renderQueueOffsetNumber: spec.alphaMode === "BLEND" ? 1 : 0,
          shadeColorFactor: [0.65, 0.65, 0.72],
          shadeMultiplyTexture: { index: texIdx },
          shadingShiftFactor: -0.02,
          shadingToonyFactor: 0.9,
          giEqualizationFactor: 0.9,
          matcapFactor: [1, 1, 1],
          ...(sharedMatcapIdx != null ? { matcapTexture: { index: sharedMatcapIdx } } : {}),
          parametricRimColorFactor: [0.08, 0.08, 0.1],
          rimLightingMixFactor: 1,
          parametricRimFresnelPowerFactor: 6,
          parametricRimLiftFactor: 0.1,
          outlineWidthMode: "none",
          outlineColorFactor: [0.05, 0.03, 0.05],
          outlineLightingMixFactor: 0,
        },
      },
      extras: { customWardrobe: true },
    };
    gltf.materials.push(matDef);

    meshPrimitives.push({
      attributes: { POSITION: posAcc, NORMAL: nrmAcc, TEXCOORD_0: uvAcc, JOINTS_0: jntAcc, WEIGHTS_0: wgtAcc },
      indices: idxAcc,
      material: matIdx,
      mode: 4,
    });
    console.log(`Built ${spec.name}: ${vertCount} verts, ${prim.indices.length / 3} tris`);
  }

  const meshIdx = gltf.meshes.length;
  gltf.meshes.push({ name: "Custom_Wardrobe", primitives: meshPrimitives, extras: { customWardrobe: true } });
  const nodeIdx = gltf.nodes.length;
  gltf.nodes.push({ name: "Custom_Wardrobe", mesh: meshIdx, skin: 1, extras: { customWardrobe: true } });
  gltf.scenes[0].nodes.push(nodeIdx);

  const finalBin = Buffer.concat([bin, ...extraChunks]);
  const binPad = (4 - (finalBin.length % 4)) % 4;
  const paddedBin = binPad ? Buffer.concat([finalBin, Buffer.alloc(binPad, 0)]) : finalBin;
  gltf.buffers[0].byteLength = paddedBin.length;

  let jsonBuf = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

  const totalLen = 12 + 8 + jsonBuf.length + 8 + paddedBin.length;
  const out = Buffer.alloc(totalLen);
  out.writeUInt32LE(0x46546c67, 0); // glTF
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(totalLen, 8);
  out.writeUInt32LE(jsonBuf.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16); // JSON
  jsonBuf.copy(out, 20);
  const binHdr = 20 + jsonBuf.length;
  out.writeUInt32LE(paddedBin.length, binHdr);
  out.writeUInt32LE(0x004e4942, binHdr + 4); // BIN
  paddedBin.copy(out, binHdr + 8);

  fs.writeFileSync(VRM_PATH, out);
  console.log(`Updated ${path.relative(ROOT, VRM_PATH)} (${(out.length / 1024 / 1024).toFixed(2)} MB)`);
}

await run();
