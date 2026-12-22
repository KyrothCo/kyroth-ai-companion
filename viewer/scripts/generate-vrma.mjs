import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const animDir = path.join(root, "animations");
const templatePath = path.join(animDir, "idle.vrma");

// ---------------------------------------------------------------------------
// 3D Math Helpers (Vec3 & Quaternion)
// ---------------------------------------------------------------------------
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
const easeInOutCubic = (t) => {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};
const easeInOutQuint = (t) => {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 16 * c * c * c * c * c : 1 - Math.pow(-2 * c + 2, 5) / 2;
};
/**
 * Ease-in-out speed ramp: blends cubic and quintic S-curves so every keyframe
 * eases smoothly out of expressive holds and decelerates softly into the next pose.
 */
const speedRamp = (t, ramp = 0.7) => lerp(easeInOutCubic(t), easeInOutQuint(t), clamp(ramp, 0, 1));
const mixVal = (a, b, w) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], w)) : lerp(a, b, w));
function evalKeyframes(u, keys, ramp = 0.7) {
  const t = clamp(u, 0, 1);
  let k0 = keys[0];
  let k1 = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i].t && t <= keys[i + 1].t) {
      k0 = keys[i];
      k1 = keys[i + 1];
      break;
    }
  }
  const span = Math.max(1e-6, k1.t - k0.t);
  const w = speedRamp((t - k0.t) / span, k1.ramp ?? ramp);
  const out = {};
  for (const key of Object.keys(k0)) {
    if (key === "t" || key === "ramp") continue;
    out[key] = mixVal(k0[key], k1[key], w);
  }
  return out;
}
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const v3Add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const v3Sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const v3Scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const v3Dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const v3Cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const v3Len = (a) => Math.hypot(a[0], a[1], a[2]);
const v3Norm = (a, fallback = [0, 1, 0]) => {
  const l = v3Len(a);
  return l > 1e-8 ? [a[0] / l, a[1] / l, a[2] / l] : fallback.slice();
};
const v3Lerp = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const qId = () => [0, 0, 0, 1];
const qNorm = (q) => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]);
  return l > 1e-8 ? [q[0] / l, q[1] / l, q[2] / l, q[3] / l] : [0, 0, 0, 1];
};
const qConj = (q) => [-q[0], -q[1], -q[2], q[3]];
const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const qRotV3 = (q, v) => {
  const qv = [v[0], v[1], v[2], 0];
  const r = qMul(qMul(q, qv), qConj(q));
  return [r[0], r[1], r[2]];
};
const qAxisAngle = (axis, rad) => {
  const a = v3Norm(axis);
  const h = rad * 0.5;
  const s = Math.sin(h);
  return qNorm([a[0] * s, a[1] * s, a[2] * s, Math.cos(h)]);
};
const qEulerDeg = (xDeg, yDeg, zDeg) => {
  const qx = qAxisAngle([1, 0, 0], xDeg * DEG);
  const qy = qAxisAngle([0, 1, 0], yDeg * DEG);
  const qz = qAxisAngle([0, 0, 1], zDeg * DEG);
  return qMul(qy, qMul(qx, qz));
};

function qFromMat3(c0, c1, c2) {
  const m00 = c0[0], m01 = c1[0], m02 = c2[0];
  const m10 = c0[1], m11 = c1[1], m12 = c2[1];
  const m20 = c0[2], m21 = c1[2], m22 = c2[2];
  const tr = m00 + m11 + m22;
  let x, y, z, w;
  if (tr > 0) {
    const S = Math.sqrt(tr + 1.0) * 2;
    w = 0.25 * S;
    x = (m21 - m12) / S;
    y = (m02 - m20) / S;
    z = (m10 - m01) / S;
  } else if (m00 > m11 && m00 > m22) {
    const S = Math.sqrt(1.0 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / S;
    x = 0.25 * S;
    y = (m01 + m10) / S;
    z = (m02 + m20) / S;
  } else if (m11 > m22) {
    const S = Math.sqrt(1.0 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / S;
    x = (m01 + m10) / S;
    y = 0.25 * S;
    z = (m12 + m21) / S;
  } else {
    const S = Math.sqrt(1.0 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / S;
    x = (m02 + m20) / S;
    y = (m12 + m21) / S;
    z = 0.25 * S;
  }
  return qNorm([x, y, z, w]);
}

function quatFromBasis(uRest, hRest, uTarget, hTarget) {
  const ur = v3Norm(uRest);
  const hr0 = v3Sub(hRest, v3Scale(ur, v3Dot(hRest, ur)));
  const hr = v3Norm(hr0);
  const wr = v3Cross(ur, hr);

  const ut = v3Norm(uTarget);
  let ht0 = v3Sub(hTarget, v3Scale(ut, v3Dot(hTarget, ut)));
  if (v3Len(ht0) < 1e-5) {
    const alt = Math.abs(ut[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    ht0 = v3Sub(alt, v3Scale(ut, v3Dot(alt, ut)));
  }
  const ht = v3Norm(ht0);
  const wt = v3Cross(ut, ht);

  const col = (e) => {
    const cx = v3Dot(ur, e);
    const cy = v3Dot(hr, e);
    const cz = v3Dot(wr, e);
    return v3Add(v3Add(v3Scale(ut, cx), v3Scale(ht, cy)), v3Scale(wt, cz));
  };
  return qFromMat3(col([1, 0, 0]), col([0, 1, 0]), col([0, 0, 1]));
}

// ---------------------------------------------------------------------------
// Meter-Scale VRoid Humanoid Proportions (matched to Sylvia.vrm normalized rig)
// Clones node topology + VRMC_vrm_animation extension from idle.vrma and
// updates humanoid core offsets to exact meter-scale VRM proportions so all
// 9 studio VRMs receive 1:1 anatomical IK targets.
// ---------------------------------------------------------------------------
const VRM_REST_OFFSETS = {
  hips: [0.0, 1.1594, 0.0045],
  spine: [0.0, 0.0705, 0.0148],
  chest: [0.0, 0.1237, 0.0046],
  upperChest: [0.0, 0.1164, -0.0157],
  neck: [0.0, 0.1330, -0.0386],
  head: [0.0, 0.0785, 0.0102],

  leftShoulder: [0.0214, 0.1062, -0.0301],
  leftUpperArm: [0.0836, -0.0125, 0.0],
  leftLowerArm: [0.2204, 0.0, 0.0],
  leftHand: [0.2055, 0.0, 0.0],

  rightShoulder: [-0.0214, 0.1062, -0.0301],
  rightUpperArm: [-0.0836, 0.0125 - 0.025, 0.0], // wait: exact symmetry (-0.0125)!
  rightLowerArm: [-0.2204, 0.0, 0.0],
  rightHand: [-0.2055, 0.0, 0.0],

  leftUpperLeg: [0.0734, -0.0400, -0.0037],
  leftLowerLeg: [0.0, -0.4656, -0.0122],
  leftFoot: [-0.0001, -0.5166, -0.0291],
  leftToes: [0.0, -0.0601, 0.0951],

  rightUpperLeg: [-0.0734, -0.0400, -0.0037],
  rightLowerLeg: [0.0, -0.4656, -0.0122],
  rightFoot: [0.0001, -0.5166, -0.0291],
  rightToes: [0.0, -0.0601, 0.0951],
};
VRM_REST_OFFSETS.rightUpperArm = [-0.0836, -0.0125, 0.0];

function loadTemplate() {
  const buf = fs.readFileSync(templatePath);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString("utf8"));

  // Scale template bone translations into VRM meter scale first, then apply exact VRM_REST_OFFSETS
  const origHipsY = gltf.nodes[69].translation[1];
  const scaleFactor = VRM_REST_OFFSETS.hips[1] / origHipsY;

  const nodes = gltf.nodes.map((n) => {
    const exact = VRM_REST_OFFSETS[n.name];
    return {
      name: n.name,
      translation: exact
        ? [...exact]
        : n.translation
        ? n.translation.map((v) => Number((v * scaleFactor).toFixed(6)))
        : [0, 0, 0],
      children: n.children ? [...n.children] : undefined,
    };
  });

  const byName = new Map();
  nodes.forEach((n, i) => {
    if (n.name && n.name !== "ENDSITE") byName.set(n.name, i);
  });

  const channels = gltf.animations[0].channels.map((c) => ({
    nodeIdx: c.target.node,
    nodeName: nodes[c.target.node].name,
    path: c.target.path,
  }));

  return { gltf, nodes, byName, channels };
}

const TPL = loadTemplate();
const idx = (name) => TPL.byName.get(name);
const tRest = (name) => TPL.nodes[idx(name)].translation;
const lenBone = (name) => v3Len(tRest(name));

// Exact meter-scale VRM metrics
const HIPS_REST = tRest("hips");
const LEFT_UPPER_LEG_OFF = tRest("leftUpperLeg");
const RIGHT_UPPER_LEG_OFF = tRest("rightUpperLeg");
const THIGH_VEC = tRest("leftLowerLeg"); // [0, -0.4656, -0.0122]
const SHIN_VEC = tRest("leftFoot");      // [-0.0001, -0.5166, -0.0291]
const TOE_VEC = tRest("leftToes");       // [0, -0.0601, 0.0951]
const THIGH_LEN = v3Len(THIGH_VEC);
const SHIN_LEN = v3Len(SHIN_VEC);
const THIGH_DIR_REST = v3Norm(THIGH_VEC);
const SHIN_DIR_REST = v3Norm(SHIN_VEC);

const FOOT_REST_Y = HIPS_REST[1] + LEFT_UPPER_LEG_OFF[1] + THIGH_VEC[1] + SHIN_VEC[1]; // ~0.1372m
const TOE_REST_Y = FOOT_REST_Y + TOE_VEC[1]; // ~0.0771m

const L_UPPER_ARM_LEN = lenBone("leftLowerArm"); // 0.2204m
const L_FORE_ARM_LEN = lenBone("leftHand");      // 0.2055m
const R_UPPER_ARM_LEN = lenBone("rightLowerArm");
const R_FORE_ARM_LEN = lenBone("rightHand");

// ---------------------------------------------------------------------------
// Toe-Pivot Foot Helper: lifts heel accurately while keeping toes on floor!
// ---------------------------------------------------------------------------
function ankleFromToePivot(toePos, pitchDeg, yawDeg = 0) {
  const pitch = pitchDeg * DEG;
  const yaw = yawDeg * DEG;
  // Vector from toes up/back to ankle in rest: [-TOE_VEC.x, -TOE_VEC.y, -TOE_VEC.z]
  const dx = 0;
  const dy = -TOE_VEC[1] * Math.cos(pitch) + TOE_VEC[2] * Math.sin(pitch);
  const dz = -TOE_VEC[1] * Math.sin(pitch) - TOE_VEC[2] * Math.cos(pitch);
  // Rotate around yaw (Y)
  const rx = dx * Math.cos(yaw) + dz * Math.sin(yaw);
  const rz = -dx * Math.sin(yaw) + dz * Math.cos(yaw);
  return [toePos[0] + rx, toePos[1] + dy, toePos[2] + rz];
}

// ---------------------------------------------------------------------------
// Analytical 2-Bone IK (Exact VRM 1.0 Normalized Bone Axes + Rest Offsets)
// ---------------------------------------------------------------------------
function solveTwoBoneIK(rootPos, targetPos, poleDir, L1, L2, uRest1, uRest2, hingeRest, minBend = 0.05) {
  const delta = v3Sub(targetPos, rootPos);
  const rawDist = v3Len(delta);
  const maxDist = (L1 + L2) * Math.cos(minBend * 0.5);
  const minDist = Math.abs(L1 - L2) + 0.02;
  const d = clamp(rawDist, minDist, maxDist);
  const dir = v3Norm(delta, uRest1);

  let hingeWorld = v3Cross(poleDir, dir);
  if (v3Len(hingeWorld) < 1e-5) {
    hingeWorld = v3Cross([0, 0, 1], dir);
    if (v3Len(hingeWorld) < 1e-5) hingeWorld = [1, 0, 0];
  }
  hingeWorld = v3Norm(hingeWorld);

  const cosAlpha = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const alpha = Math.acos(cosAlpha);
  const cosGamma = clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
  const interior = Math.acos(cosGamma);
  const desiredBend = Math.max(minBend, Math.PI - interior);

  // Rest-pose angle between uRest1 and uRest2 around hingeRest (near 0 for arms, ~1.7 deg for legs)
  const restDot = clamp(v3Dot(uRest1, uRest2), -1, 1);
  const restCrossSign = v3Dot(v3Cross(uRest1, uRest2), hingeRest) >= 0 ? 1 : -1;
  const restBend = Math.acos(restDot) * restCrossSign;

  const qTilt = qAxisAngle(hingeWorld, -alpha);
  const uDir = v3Norm(qRotV3(qTilt, dir));

  const qProxWorld = quatFromBasis(uRest1, hingeRest, uDir, hingeWorld);
  const qDistLocal = qAxisAngle(hingeRest, desiredBend - restBend);
  const qDistWorld = qMul(qProxWorld, qDistLocal);

  const midPos = v3Add(rootPos, v3Scale(qRotV3(qProxWorld, uRest1), L1));
  const fDir = v3Norm(qRotV3(qDistWorld, uRest2));
  const endPos = v3Add(midPos, v3Scale(fDir, L2));

  return { qProxWorld, qDistLocal, qDistWorld, midPos, endPos, fDir, bendAngle: desiredBend };
}

// ---------------------------------------------------------------------------
// Frame Builder: Computes Full-Body IK/FK & Body Landmarks
// ---------------------------------------------------------------------------
function buildPoseFrame(spec) {
  const rot = {};
  for (const ch of TPL.channels) {
    if (ch.path === "rotation") rot[ch.nodeName] = qId();
  }

  const qHips = qEulerDeg(...(spec.hipsRot || [0, 0, 0]));
  const qSpine = qEulerDeg(...(spec.spineRot || [0, 0, 0]));
  const qChest = qEulerDeg(...(spec.chestRot || [0, 0, 0]));
  const qUpperChest = qEulerDeg(...(spec.upperChestRot || [0, 0, 0]));
  const qNeck = qEulerDeg(...(spec.neckRot || [0, 0, 0]));
  const qHead = qEulerDeg(...(spec.headRot || [0, 0, 0]));
  const qLSh = qEulerDeg(...(spec.leftShoulderRot || [0, 0, 0]));
  const qRSh = qEulerDeg(...(spec.rightShoulderRot || [0, 0, 0]));

  rot.hips = qHips;
  rot.spine = qSpine;
  rot.chest = qChest;
  rot.upperChest = qUpperChest;
  rot.neck = qNeck;
  rot.head = qHead;
  rot.leftShoulder = qLSh;
  rot.rightShoulder = qRSh;

  // Foot targets: compute from toe positions + pitch/yaw so toes stay anchored on floor (TOE_REST_Y)
  const lFootYaw = spec.leftFootYaw ?? 7;
  const rFootYaw = spec.rightFootYaw ?? -7;
  const lFootPitch = spec.leftFootPitch ?? 0;
  const rFootPitch = spec.rightFootPitch ?? 0;

  const lToeTarget = spec.leftToe || [0.085, TOE_REST_Y, 0.055];
  const rToeTarget = spec.rightToe || [-0.085, TOE_REST_Y, 0.055];
  const lAnkleTarget = spec.leftAnkle || ankleFromToePivot(lToeTarget, lFootPitch, lFootYaw);
  const rAnkleTarget = spec.rightAnkle || ankleFromToePivot(rToeTarget, rFootPitch, rFootYaw);

  const hipsXZ = spec.hipsXZ || [0, 0];
  const lSockOffset = qRotV3(qHips, LEFT_UPPER_LEG_OFF);
  const rSockOffset = qRotV3(qHips, RIGHT_UPPER_LEG_OFF);

  const solveMaxHipY = (sockOff, ankle, bendMin = 0.08) => {
    const maxReach = (THIGH_LEN + SHIN_LEN) * Math.cos(bendMin * 0.5);
    const dx = hipsXZ[0] + sockOff[0] - ankle[0];
    const dz = hipsXZ[1] + sockOff[2] - ankle[2];
    const horizSq = dx * dx + dz * dz;
    const availY = Math.sqrt(Math.max(0.001, maxReach * maxReach - horizSq));
    return ankle[1] + availY - sockOff[1];
  };

  const maxHipYL = solveMaxHipY(lSockOffset, lAnkleTarget, spec.leftMinKnee ?? 0.08);
  const maxHipYR = solveMaxHipY(rSockOffset, rAnkleTarget, spec.rightMinKnee ?? 0.08);
  const autoHipY = Math.min(maxHipYL, maxHipYR) - (spec.hipDip ?? 0.015);
  const hipsPos = [hipsXZ[0], autoHipY, hipsXZ[1]];

  // Solve Legs
  const lLegSocket = v3Add(hipsPos, lSockOffset);
  const rLegSocket = v3Add(hipsPos, rSockOffset);

  const lLeg = solveTwoBoneIK(
    lLegSocket,
    lAnkleTarget,
    spec.leftKneePole || [0.16, 0.0, 1.0],
    THIGH_LEN,
    SHIN_LEN,
    THIGH_DIR_REST,
    SHIN_DIR_REST,
    [1, 0, 0],
    spec.leftMinKnee ?? 0.08
  );
  const rLeg = solveTwoBoneIK(
    rLegSocket,
    rAnkleTarget,
    spec.rightKneePole || [-0.16, 0.0, 1.0],
    THIGH_LEN,
    SHIN_LEN,
    THIGH_DIR_REST,
    SHIN_DIR_REST,
    [1, 0, 0],
    spec.rightMinKnee ?? 0.08
  );

  rot.leftUpperLeg = qNorm(qMul(qConj(qHips), lLeg.qProxWorld));
  rot.leftLowerLeg = qNorm(lLeg.qDistLocal);
  rot.rightUpperLeg = qNorm(qMul(qConj(qHips), rLeg.qProxWorld));
  rot.rightLowerLeg = qNorm(rLeg.qDistLocal);

  // Foot & Toes local rotations
  const computeFootAndToes = (pitchDeg, yawDeg, rollDeg, shinWorld, toesBendDeg) => {
    const qFootWorld = qEulerDeg(pitchDeg, yawDeg, rollDeg);
    const qFootLocal = qNorm(qMul(qConj(shinWorld), qFootWorld));
    const qToesLocal = qEulerDeg(toesBendDeg, 0, 0);
    const qToesWorld = qMul(qFootWorld, qToesLocal);
    return { qFootLocal, qToesLocal, qToesWorld };
  };

  const lf = computeFootAndToes(
    lFootPitch,
    lFootYaw,
    spec.leftFootRoll ?? 0,
    lLeg.qDistWorld,
    spec.leftToesPitch ?? -lFootPitch
  );
  const rf = computeFootAndToes(
    rFootPitch,
    rFootYaw,
    spec.rightFootRoll ?? 0,
    rLeg.qDistWorld,
    spec.rightToesPitch ?? -rFootPitch
  );
  rot.leftFoot = lf.qFootLocal;
  rot.leftToes = lf.qToesLocal;
  rot.rightFoot = rf.qFootLocal;
  rot.rightToes = rf.qToesLocal;

  const lToePosActual = v3Add(lLeg.endPos, qRotV3(qMul(lLeg.qDistWorld, lf.qFootLocal), TOE_VEC));
  const rToePosActual = v3Add(rLeg.endPos, qRotV3(qMul(rLeg.qDistWorld, rf.qFootLocal), TOE_VEC));

  // Forward kinematics up spine to anatomical body landmarks (in meters!)
  const wSpinePos = v3Add(hipsPos, qRotV3(qHips, tRest("spine")));
  const qWSpine = qMul(qHips, qSpine);
  const wChestPos = v3Add(wSpinePos, qRotV3(qWSpine, tRest("chest")));
  const qWChest = qMul(qWSpine, qChest);
  const wUChestPos = v3Add(wChestPos, qRotV3(qWChest, tRest("upperChest")));
  const qWUChest = qMul(qWChest, qUpperChest);

  const wNeckPos = v3Add(wUChestPos, qRotV3(qWUChest, tRest("neck")));
  const qWNeck = qMul(qWUChest, qNeck);
  const wHeadPos = v3Add(wNeckPos, qRotV3(qWNeck, tRest("head")));
  const qWHead = qMul(qWNeck, qHead);

  const wLShPos = v3Add(wUChestPos, qRotV3(qWUChest, tRest("leftShoulder")));
  const qWLSh = qMul(qWUChest, qLSh);
  const wLArmSocket = v3Add(wLShPos, qRotV3(qWLSh, tRest("leftUpperArm")));

  const wRShPos = v3Add(wUChestPos, qRotV3(qWUChest, tRest("rightShoulder")));
  const qWRSh = qMul(qWUChest, qRSh);
  const wRArmSocket = v3Add(wRShPos, qRotV3(qWRSh, tRest("rightUpperArm")));

  // Anatomical body surface landmarks in local frame of their parent bone:
  const lm = {
    hipsPos, qHips,
    wSpinePos, qWSpine,
    wChestPos, qWChest,
    wUChestPos, qWUChest,
    wNeckPos, qWNeck,
    wHeadPos, qWHead,
    lSock: wLArmSocket,
    rSock: wRArmSocket,
    leftHipCrest: v3Add(hipsPos, qRotV3(qHips, [0.165, 0.045, 0.015])),
    rightHipCrest: v3Add(hipsPos, qRotV3(qHips, [-0.165, 0.045, 0.015])),
    waistCenter: v3Add(wSpinePos, qRotV3(qWSpine, [0.0, 0.02, 0.12])),
    sternumFront: v3Add(wChestPos, qRotV3(qWChest, [0.0, 0.03, 0.145])),
    rightCollarbone: v3Add(wUChestPos, qRotV3(qWUChest, [-0.065, 0.08, 0.085])),
    chinPos: v3Add(wHeadPos, qRotV3(qWHead, [0.0, -0.075, 0.075])),
    lipsPos: v3Add(wHeadPos, qRotV3(qWHead, [0.0, -0.035, 0.095])),
    rightEarPos: v3Add(wHeadPos, qRotV3(qWHead, [-0.095, 0.015, -0.015])),
  };

  // Fold from the elbow. A distant wrist goal would straighten the whole arm
  // across the ribcage before the forearm can wrap around it.
  function fold(side, upper, fore) {
    const socket = side === "left" ? wLArmSocket : wRArmSocket;
    const pole = qRotV3(qWUChest, v3Norm(upper));
    const elbow = v3Add(socket, v3Scale(pole, L_UPPER_ARM_LEN));
    spec[side+"HandTarget"] = v3Add(elbow, v3Scale(qRotV3(qWUChest,v3Norm(fore)),L_FORE_ARM_LEN));
    spec[side+"ElbowPole"] = pole;
  }
  if (spec.foldLeft) fold("left", ...spec.foldLeft);
  if (spec.foldRight) fold("right", ...spec.foldRight);

  const resolveArmTarget = (target, def) => (typeof target === "function" ? target(lm) : target || def);

  const lTarget = resolveArmTarget(
    spec.leftHandTarget,
    v3Add(hipsPos, qRotV3(qHips, [0.22, -0.06, 0.05]))
  );
  const rTarget = resolveArmTarget(
    spec.rightHandTarget,
    v3Add(hipsPos, qRotV3(qHips, [-0.22, -0.06, 0.05]))
  );

  const lElbowPole = typeof spec.leftElbowPole === "function"
    ? spec.leftElbowPole(lm)
    : spec.leftElbowPole || [0.55, -0.45, -0.75];
  const rElbowPole = typeof spec.rightElbowPole === "function"
    ? spec.rightElbowPole(lm)
    : spec.rightElbowPole || [-0.55, -0.45, -0.75];

  const lArm = solveTwoBoneIK(
    wLArmSocket,
    lTarget,
    lElbowPole,
    L_UPPER_ARM_LEN,
    L_FORE_ARM_LEN,
    [1, 0, 0],
    [1, 0, 0],
    [0, -1, 0],
    spec.leftMinElbow ?? 0.16
  );
  const rArm = solveTwoBoneIK(
    wRArmSocket,
    rTarget,
    rElbowPole,
    R_UPPER_ARM_LEN,
    R_FORE_ARM_LEN,
    [-1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    spec.rightMinElbow ?? 0.16
  );

  rot.leftUpperArm = qNorm(qMul(qConj(qWLSh), lArm.qProxWorld));
  rot.leftLowerArm = qNorm(lArm.qDistLocal);
  rot.rightUpperArm = qNorm(qMul(qConj(qWRSh), rArm.qProxWorld));
  rot.rightLowerArm = qNorm(rArm.qDistLocal);

  const resolveVec = (fnOrVal, arm, fallback) =>
    typeof fnOrVal === "function" ? fnOrVal(arm, lm) : fnOrVal || fallback;

  const lFingerDir = resolveVec(spec.leftFingerDir, lArm, lArm.fDir);
  const lPalmDir = resolveVec(spec.leftPalmDir, lArm, [-0.92, -0.35, 0.15]);
  const qLHandWorld = quatFromBasis([1, 0, 0], [0, -1, 0], lFingerDir, lPalmDir);
  rot.leftHand = qNorm(qMul(qConj(lArm.qDistWorld), qLHandWorld));

  const rFingerDir = resolveVec(spec.rightFingerDir, rArm, rArm.fDir);
  const rPalmDir = resolveVec(spec.rightPalmDir, rArm, [0.92, -0.35, 0.15]);
  const qRHandWorld = quatFromBasis([-1, 0, 0], [0, -1, 0], rFingerDir, rPalmDir);
  rot.rightHand = qNorm(qMul(qConj(rArm.qDistWorld), qRHandWorld));

  applyFingerPose(rot, "left", spec.leftHandPose || "relaxed");
  applyFingerPose(rot, "right", spec.rightHandPose || "relaxed");

  if (spec.eyeRot) {
    const qE = qEulerDeg(...spec.eyeRot);
    rot.leftEye = qE;
    rot.rightEye = qE;
  }

  return {
    hipsPos,
    rot,
    expressions: spec.expressions || {},
    debug: {
      lToeY: lToePosActual[1],
      rToeY: rToePosActual[1],
      lKneeBend: lLeg.bendAngle,
      rKneeBend: rLeg.bendAngle,
      lElbowBend: lArm.bendAngle,
      rElbowBend: rArm.bendAngle,
      lHandPos: lArm.endPos,
      rHandPos: rArm.endPos,
      headPos: wHeadPos,
    },
  };
}

function applyFingerPose(rot, side, preset) {
  const s = side === "left" ? -1 : 1;
  const presets = {
    relaxed: { idx: [12, 16, 12], mid: [16, 20, 14], rng: [22, 26, 16], lit: [28, 32, 18], th: [10, 14, 10] },
    graceful: { idx: [6, 10, 8], mid: [12, 16, 10], rng: [18, 22, 14], lit: [24, 28, 18], th: [8, 12, 8] },
    hipGrip: { idx: [24, 28, 18], mid: [28, 32, 20], rng: [32, 36, 22], lit: [36, 40, 24], th: [14, 16, 10] },
    open: { idx: [4, 5, 4], mid: [5, 6, 5], rng: [6, 8, 6], lit: [8, 10, 8], th: [5, 8, 5] },
    softFist: { idx: [36, 46, 32], mid: [40, 50, 34], rng: [44, 54, 36], lit: [46, 56, 38], th: [18, 22, 16] },
    peace: { idx: [4, 5, 4], mid: [4, 5, 4], rng: [62, 76, 52], lit: [66, 80, 56], th: [30, 36, 26], idxSpread: 14, midSpread: -12 },
    catPaw: { idx: [42, 64, 48], mid: [44, 66, 50], rng: [46, 68, 52], lit: [48, 70, 54], th: [22, 26, 20] },
    heart: { idx: [34, 46, 36], mid: [38, 50, 38], rng: [42, 54, 40], lit: [46, 58, 42], th: [-6, -8, -6] },
    poke: { idx: [4, 6, 4], mid: [56, 70, 48], rng: [60, 74, 50], lit: [64, 78, 52], th: [26, 32, 22] },
  };
  const p = presets[preset] || presets.relaxed;
  const setChain = (finger, degs, spreadY = 0) => {
    rot[`${side}${finger}Proximal`] = qEulerDeg(0, s * spreadY, s * degs[0]);
    rot[`${side}${finger}Intermediate`] = qEulerDeg(0, 0, s * degs[1]);
    rot[`${side}${finger}Distal`] = qEulerDeg(0, 0, s * degs[2]);
  };
  setChain("Index", p.idx, p.idxSpread || 0);
  setChain("Middle", p.mid, p.midSpread || 0);
  setChain("Ring", p.rng);
  setChain("Little", p.lit);
  const ts = side === "left" ? 1 : -1;
  rot[`${side}ThumbProximal`] = qEulerDeg(0, ts * p.th[0], -ts * (p.th[0] * 0.45));
  rot[`${side}ThumbIntermediate`] = qEulerDeg(0, ts * p.th[1], -ts * (p.th[1] * 0.4));
  rot[`${side}ThumbDistal`] = qEulerDeg(0, ts * p.th[2], -ts * (p.th[2] * 0.4));
}

function windowBell(u, t0, t1, ramp = 0.24) {
  if (u <= t0 || u >= t1) return 0;
  const local = (u - t0) / (t1 - t0);
  if (local < ramp) return smoothstep(local / ramp);
  if (local > 1 - ramp) return smoothstep((1 - local) / ramp);
  return 1;
}

// ---------------------------------------------------------------------------
// 12 Anatomically Refined, Smoothly Looping VRMA Clips (30 fps, meter scale)
// ---------------------------------------------------------------------------
const CLIPS = [
  // 1. catwalk_pose.vrma — Editorial runway contrapposto stance & poised hip weight shift
  {
    name: "catwalk_pose",
    duration: 8.0,
    fps: 30,
    sample(u) {
      const ph = u * TAU;
      const sway = Math.sin(ph);        // -1 (weight right) .. +1 (weight left)
      const sway2 = Math.sin(ph * 2);
      const breath = Math.sin(ph * 2 + 0.5);

      return buildPoseFrame({
        hipsXZ: [sway * 0.068, Math.cos(ph * 2) * 0.012],
        hipDip: 0.014 + Math.abs(sway) * 0.012,
        hipsRot: [3, -sway * 11, sway * 7.5],
        spineRot: [-1.5, sway * 4.5, -sway * 3.5],
        chestRot: [-2 + breath * 1.2, sway * 4, -sway * 3],
        upperChestRot: [-1.5, sway * 2, -sway * 2],
        neckRot: [2, -sway * 4, sway * 1.5],
        headRot: [3.5 + breath * 1.0, -sway * 6, sway * 3.5],
        leftShoulderRot: [0, 0, -2 + sway * 1.5],
        rightShoulderRot: [0, 0, 2 + sway * 1.5],

        leftToe: [0.075, TOE_REST_Y, 0.055 + sway * 0.012],
        rightToe: [-0.075, TOE_REST_Y, 0.055 - sway * 0.012],
        leftFootPitch: Math.max(0, -sway) * 16,
        rightFootPitch: Math.max(0, sway) * 16,
        leftFootYaw: 9,
        rightFootYaw: -9,

        // Left wrist cleanly hugs left hip crest curve; fingers wrap forward
        leftHandTarget: ({ leftHipCrest }) => [
          leftHipCrest[0] + 0.008,
          leftHipCrest[1] + 0.015 + sway * 0.006,
          leftHipCrest[2] + 0.002,
        ],
        leftElbowPole: [0.92, -0.15, -0.45],
        leftFingerDir: [0.12, -0.82, 0.56],
        leftPalmDir: [-0.95, -0.2, 0.15],
        leftHandPose: "hipGrip",

        rightHandTarget: ({ hipsPos }) => [
          hipsPos[0] - 0.21 - sway * 0.015,
          hipsPos[1] - 0.07 + sway2 * 0.012,
          hipsPos[2] + 0.065 - sway * 0.025,
        ],
        rightElbowPole: [-0.65, -0.35, -0.75],
        rightFingerDir: [-0.15, -0.92, 0.35],
        rightPalmDir: [0.92, -0.2, 0.2],
        rightHandPose: "graceful",
      });
    },
  },

  // 2. hand_on_hip.vrma — Confident sassy hand-on-hip editorial stance
  {
    name: "hand_on_hip",
    duration: 7.2,
    fps: 30,
    sample(u) {
      const ph = u * TAU;
      const breath = Math.sin(ph * 2);
      const shift = Math.sin(ph);
      const glance = Math.sin(ph + 0.4);

      return buildPoseFrame({
        hipsXZ: [0.062 + shift * 0.014, 0.006],
        hipDip: 0.022,
        hipsRot: [3.5, -10 + shift * 3, 7.5 + shift * 1.5],
        spineRot: [-2, 4, -3.5],
        chestRot: [-2 + breath * 1.3, 4, -3],
        upperChestRot: [-1.5, 2, -2],
        neckRot: [2.5, -5 + glance * 3, 1.5],
        headRot: [3.5 + breath * 0.9, -6 + glance * 5, 3.5 + glance * 2],
        leftShoulderRot: [0, 0, -2.5],
        rightShoulderRot: [0, 0, 3],

        leftToe: [0.080, TOE_REST_Y, 0.055],
        rightToe: [-0.095, TOE_REST_Y, 0.072],
        leftFootYaw: 6,
        rightFootYaw: -15,
        rightFootPitch: 15,

        leftHandTarget: ({ leftHipCrest }) => [
          leftHipCrest[0] + 0.006,
          leftHipCrest[1] + 0.018,
          leftHipCrest[2] + 0.004,
        ],
        leftElbowPole: [0.96, -0.1, -0.42],
        leftFingerDir: [0.1, -0.84, 0.53],
        leftPalmDir: [-0.96, -0.18, 0.15],
        leftHandPose: "hipGrip",

        rightHandTarget: ({ hipsPos }) => [
          hipsPos[0] - 0.215,
          hipsPos[1] - 0.075 + breath * 0.01,
          hipsPos[2] + 0.065 + shift * 0.015,
        ],
        rightElbowPole: [-0.7, -0.3, -0.7],
        rightFingerDir: [-0.15, -0.92, 0.35],
        rightPalmDir: [0.88, -0.25, 0.22],
        rightHandPose: "graceful",
      });
    },
  },

  // 3. hair_flip.vrma — Smooth hair tuck & flip behind right temple/ear
  {
    name: "hair_flip",
    duration: 5.0,
    fps: 30,
    sample(u) {
      const ph = u * TAU;
      const lift = windowBell(u, 0.10, 0.90, 0.28);
      const brushBack = Math.sin(clamp((u - 0.34) / 0.36, 0, 1) * TAU * 0.5) * lift;
      const sway = Math.sin(ph) * 0.4 + lift * 0.6;

      return buildPoseFrame({
        hipsXZ: [0.045 - sway * 0.025, 0],
        hipDip: 0.020 + lift * 0.008,
        hipsRot: [2, -6 + lift * 8, 4.5 - lift * 5.5],
        spineRot: [-1.5, 3 - lift * 4, -2.5 + lift * 3],
        chestRot: [-2 + lift * 2, 2 - lift * 5, -1.5 + lift * 3],
        upperChestRot: [-1.5, -lift * 4, lift * 3],
        neckRot: [1, lift * 6, lift * 4],
        headRot: [2 - lift * 4 + brushBack * 4, lift * 11 - brushBack * 14, lift * 10 - brushBack * 12],
        rightShoulderRot: [0, lift * 6, -lift * 16],
        leftShoulderRot: [0, 0, -2],

        leftToe: [0.082, TOE_REST_Y, 0.055],
        rightToe: [-0.082, TOE_REST_Y, 0.045],
        rightFootPitch: lift * 10,
        leftFootYaw: 8,
        rightFootYaw: -10,

        leftHandTarget: ({ leftHipCrest }) => [
          leftHipCrest[0] + 0.03,
          leftHipCrest[1] - 0.06,
          leftHipCrest[2] + 0.05,
        ],
        leftElbowPole: [0.7, -0.3, -0.75],
        leftHandPose: "graceful",

        // Wrist hovers ~11cm outside/below right temple so fingers sweep cleanly past ear/hair!
        rightHandTarget: ({ hipsPos, rightEarPos }) => {
          const rest = [hipsPos[0] - 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06];
          const templeWrist = [
            rightEarPos[0] - 0.085 - brushBack * 0.018,
            rightEarPos[1] - 0.045 + brushBack * 0.035,
            rightEarPos[2] + 0.07 - brushBack * 0.065,
          ];
          const wrist = v3Lerp(rest, templeWrist, lift);
          wrist[2] += 0.18 * Math.sin(Math.PI * lift);
          return wrist;
        },
        rightElbowPole: [
          lerp(-0.6, -0.95, lift),
          lerp(-0.4, 0.22, lift),
          lerp(-0.75, 0.15, lift),
        ],
        rightFingerDir: v3Norm(v3Lerp([-0.15, -0.9, 0.3], [0.45, 0.72, -0.52], lift)),
        rightPalmDir: v3Norm(v3Lerp([0.9, -0.2, 0.15], [0.82, -0.35, 0.35], lift)),
        rightHandPose: lift > 0.3 ? "graceful" : "relaxed",
      });
    },
  },

  // 4. blow_kiss.vrma — Fingers meet right in front of lips, then blow kiss outward
  {
    name: "blow_kiss",
    duration: 4.8,
    fps: 30,
    sample(u) {
      const toLips = windowBell(u, 0.06, 0.75, 0.26);
      const sendOut = windowBell(u, 0.42, 0.90, 0.34);
      const active = clamp(toLips + sendOut, 0, 1);
      const breath = Math.sin(u * TAU);

      return buildPoseFrame({
        hipsXZ: [0.036 * active, -0.01 * active],
        hipDip: 0.018 + active * 0.010,
        hipsRot: [2, -5 + active * 7, 4 * active],
        spineRot: [-1, 3 * active, -2 * active],
        chestRot: [-2 + sendOut * 4.5, 4 * active, -2 * active],
        upperChestRot: [-1.5 + sendOut * 3, 2 * active, 0],
        neckRot: [2 + toLips * 3 - sendOut * 2, -4 * active, 2 * active],
        headRot: [2 + toLips * 3 - sendOut * 3, -6 * active, 7 * active + breath * 1.2],
        rightShoulderRot: [0, -sendOut * 8, -active * 8],

        leftToe: [0.082, TOE_REST_Y, 0.055],
        rightToe: [-0.082, TOE_REST_Y, 0.045],
        rightFootPitch: active * 10,
        leftFootYaw: 8,
        rightFootYaw: -10,

        leftHandTarget: ({ leftHipCrest }) => [
          leftHipCrest[0] + 0.01,
          leftHipCrest[1] + 0.012,
          leftHipCrest[2] + 0.01,
        ],
        leftElbowPole: [0.9, -0.18, -0.45],
        leftFingerDir: [0.1, -0.84, 0.52],
        leftPalmDir: [-0.95, -0.2, 0.15],
        leftHandPose: active > 0.25 ? "hipGrip" : "relaxed",

        // Lips wrist sits ~9cm below-in-front of lips so fingertips kiss lips without face clipping!
        rightHandTarget: ({ hipsPos, lipsPos }) => {
          const rest = [hipsPos[0] - 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06];
          const atLipsWrist = [lipsPos[0] - 0.03, lipsPos[1] - 0.085, lipsPos[2] + 0.075];
          const blownWrist = [lipsPos[0] - 0.055, lipsPos[1] - 0.075, lipsPos[2] + 0.25];
          let p = v3Lerp(rest, atLipsWrist, toLips);
          p[2] += .105 * Math.sin(Math.PI * toLips);
          p = v3Lerp(p, blownWrist, sendOut);
          return p;
        },
        rightElbowPole: [
          lerp(-0.6, -0.82, active),
          lerp(-0.4, -0.45, active),
          lerp(-0.75, -0.25, active),
        ],
        rightFingerDir: v3Norm(
          v3Lerp(
            v3Lerp([-0.15, -0.9, 0.3], [0.22, 0.85, -0.42], toLips),
            [-0.08, 0.18, 0.98],
            sendOut
          )
        ),
        rightPalmDir: v3Norm(
          v3Lerp(
            v3Lerp([0.9, -0.2, 0.2], [-0.15, 0.45, -0.88], toLips),
            [0.0, 0.94, 0.32],
            sendOut
          )
        ),
        rightHandPose: sendOut > 0.35 ? "open" : "graceful",
      });
    },
  },

  // 5. shy_sway.vrma — Coy side-to-side sway with softly clasped hands in front of pelvis
  {
    name: "shy_sway",
    duration: 6.4,
    fps: 30,
    sample(u) {
      const ph = u * TAU;
      const sway = Math.sin(ph);
      const bob = Math.cos(ph * 2);

      return buildPoseFrame({
        hipsXZ: [sway * 0.048, -0.005],
        hipDip: 0.026 + (1 - bob) * 0.008,
        hipsRot: [3, sway * 6, sway * 3.5],
        spineRot: [2, -sway * 3, -sway * 2],
        chestRot: [3 + bob * 1.1, -sway * 4, -sway * 2],
        upperChestRot: [2, -sway * 2, 0],
        neckRot: [4, sway * 5, -sway * 4],
        headRot: [6.5, sway * 7, -sway * 6.5],
        leftShoulderRot: [4, 6, 3],
        rightShoulderRot: [4, -6, -3],

        leftToe: [0.068, TOE_REST_Y, 0.055],
        rightToe: [-0.068, TOE_REST_Y, 0.055],
        leftKneePole: [0.04, 0, 1.0],
        rightKneePole: [-0.04, 0, 1.0],
        leftFootYaw: -6,
        rightFootYaw: 6,

        // Hands softly clasped at lower waist (~16cm forward, natural soft elbow bend)
        leftHandTarget: ({ hipsPos }) => [
          hipsPos[0] + 0.058 + sway * 0.014,
          hipsPos[1] + 0.035 + bob * 0.008,
          hipsPos[2] + 0.165,
        ],
        rightHandTarget: ({ hipsPos }) => [
          hipsPos[0] - 0.058 + sway * 0.014,
          hipsPos[1] + 0.032 + bob * 0.008,
          hipsPos[2] + 0.165,
        ],
        leftElbowPole: [0.8, -0.4, -0.6],
        rightElbowPole: [-0.8, -0.4, -0.6],
        leftFingerDir: [-0.55, -0.76, 0.3],
        rightFingerDir: [0.55, -0.76, 0.3],
        leftPalmDir: [-0.25, -0.5, -0.82],
        rightPalmDir: [0.25, -0.5, -0.82],
        leftHandPose: "graceful",
        rightHandPose: "graceful",
      });
    },
  },

  // 6. wave_hello.vrma — Friendly welcoming right-hand wave
  {
    name: "wave_hello",
    duration: 4.5,
    fps: 30,
    sample(u) {
      const raise = windowBell(u, 0.06, 0.94, 0.24);
      const waveOsc = Math.sin((u - 0.22) * TAU * 3.0) * raise;
      const sway = Math.sin(u * TAU) * 0.5;

      return buildPoseFrame({
        hipsXZ: [0.036 * raise + sway * 0.015, 0],
        hipDip: 0.018,
        hipsRot: [1.5, -4 + sway * 3, 3.5 * raise],
        spineRot: [-1, 2, -2 * raise],
        chestRot: [-2, 2, -2 * raise],
        upperChestRot: [-1.5, 1, -1.5 * raise],
        neckRot: [1, -3 * raise, -2 * raise],
        headRot: [2, -4 * raise, -6 * raise + waveOsc * 1.5],
        rightShoulderRot: [0, 0, -14 * raise],
        leftShoulderRot: [0, 0, -2],

        leftToe: [0.082, TOE_REST_Y, 0.055],
        rightToe: [-0.082, TOE_REST_Y, 0.055],
        leftFootYaw: 8,
        rightFootYaw: -8,

        leftHandTarget: ({ leftHipCrest }) => [
          leftHipCrest[0] + 0.03,
          leftHipCrest[1] - 0.065,
          leftHipCrest[2] + 0.045,
        ],
        leftElbowPole: [0.75, -0.3, -0.7],
        leftHandPose: "graceful",

        rightHandTarget: ({ hipsPos, rSock }) => {
          const rest = [hipsPos[0] - 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06];
          const raised = [
            rSock[0] - 0.175 + waveOsc * 0.055,
            rSock[1] + 0.175 + Math.abs(waveOsc) * 0.012,
            rSock[2] + 0.135,
          ];
          return v3Lerp(rest, raised, raise);
        },
        rightElbowPole: [
          lerp(-0.6, -0.88, raise),
          lerp(-0.4, -0.58, raise),
          lerp(-0.75, -0.1, raise),
        ],
        rightFingerDir: v3Norm(
          v3Lerp([-0.15, -0.9, 0.3], [-0.15 + waveOsc * 0.35, 0.94, 0.18], raise)
        ),
        rightPalmDir: v3Norm(v3Lerp([0.9, -0.2, 0.2], [0.0, -0.08, 0.98], raise)),
        rightHandPose: raise > 0.3 ? "open" : "relaxed",
      });
    },
  },

  // 7. stretch_yawn.vrma — Big morning overhead stretch with sleepy yawn expression
  {
    name: "stretch_yawn",
    duration: 6.0,
    fps: 30,
    sample(u) {
      const k = evalKeyframes(u, [
        { t: 0.00, stretch: 0.0, yawn: 0.0, tilt: 0.0 },
        { t: 0.25, stretch: 1.0, yawn: 0.85, tilt: 1.0, ramp: 0.78 },
        { t: 0.52, stretch: 1.0, yawn: 1.0, tilt: -0.8, ramp: 0.65 },
        { t: 0.75, stretch: 0.75, yawn: 0.25, tilt: -0.3, ramp: 0.72 },
        { t: 1.00, stretch: 0.0, yawn: 0.0, tilt: 0.0, ramp: 0.78 },
      ]);
      const stretch = k.stretch;
      const tilt = k.tilt * stretch;

      return buildPoseFrame({
        hipsXZ: [-tilt * 0.025, 0.018 * stretch],
        hipDip: lerp(0.024, 0.006, stretch),
        hipsRot: [-3 * stretch, tilt * 4, -tilt * 3],
        spineRot: [-3 * stretch, 0, tilt * 5],
        chestRot: [-4 * stretch, 0, tilt * 5],
        upperChestRot: [-3 * stretch, 0, tilt * 4],
        neckRot: [-4 * stretch, 0, tilt * 3],
        headRot: [-6 * stretch, tilt * 5, tilt * 3],
        leftShoulderRot: [-4 * stretch, 0, 24 * stretch],
        rightShoulderRot: [-4 * stretch, 0, -24 * stretch],

        leftToe: [0.085, TOE_REST_Y, 0.055],
        rightToe: [-0.085, TOE_REST_Y, 0.055],
        leftFootPitch: 8 * stretch,
        rightFootPitch: 8 * stretch,
        leftFootYaw: 9,
        rightFootYaw: -9,

        leftHandTarget: ({ hipsPos, lSock }) => {
          const rest = [hipsPos[0] + 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06];
          const up = [lSock[0] + 0.11 + tilt * 0.018, lSock[1] + 0.35, lSock[2] + 0.14];
          const wrist = v3Lerp(rest, up, stretch);
          wrist[2] += 0.25 * Math.sin(Math.PI * stretch);
          return wrist;
        },
        rightHandTarget: ({ hipsPos, rSock }) => {
          const rest = [hipsPos[0] - 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06];
          const up = [rSock[0] - 0.11 + tilt * 0.018, rSock[1] + 0.35, rSock[2] + 0.14];
          const wrist = v3Lerp(rest, up, stretch);
          wrist[2] += 0.25 * Math.sin(Math.PI * stretch);
          return wrist;
        },
        leftElbowPole: [lerp(0.65, 0.85, stretch), lerp(-0.4, 0.05, stretch), lerp(-0.7, -0.35, stretch)],
        rightElbowPole: [lerp(-0.65, -0.85, stretch), lerp(-0.4, 0.05, stretch), lerp(-0.7, -0.35, stretch)],
        leftFingerDir: v3Norm(v3Lerp([0.08, -0.94, 0.28], [-0.18, 0.96, 0.20], stretch)),
        rightFingerDir: v3Norm(v3Lerp([-0.08, -0.94, 0.28], [0.18, 0.96, 0.20], stretch)),
        leftPalmDir: v3Norm(v3Lerp([-0.95, -0.15, 0.15], [-0.65, -0.25, 0.72], stretch)),
        rightPalmDir: v3Norm(v3Lerp([0.95, -0.15, 0.15], [0.65, -0.25, 0.72], stretch)),
        leftHandPose: stretch > 0.35 ? "open" : "relaxed",
        rightHandPose: stretch > 0.35 ? "open" : "relaxed",
        expressions: {
          blink: 0.92 * k.yawn,
          oh: 0.44 * k.yawn,
          aa: 0.14 * k.yawn,
          relaxed: 0.35 * stretch * (1 - k.yawn),
        },
      });
    },
  },

  // 8. groove_dance.vrma — Rhythmic 4-beat groove bounce & hip/shoulder pop
  {
    name: "groove_dance",
    duration: 4.8,
    fps: 30,
    sample(u) {
      const ph = u * TAU;
      const beat = Math.sin(ph * 4);
      const bounce = (1 - Math.cos(ph * 4)) * 0.5;
      const sway = Math.sin(ph * 2);
      const phrase = Math.sin(ph);

      return buildPoseFrame({
        hipsXZ: [sway * 0.062, Math.sin(ph * 4) * 0.012],
        hipDip: 0.026 + bounce * 0.036,
        hipsRot: [3 + bounce * 3, -sway * 10, sway * 7],
        spineRot: [-1 + bounce * 2, sway * 5, -sway * 4],
        chestRot: [-2 + bounce * 2.5, sway * 7, -sway * 3.5],
        upperChestRot: [-1, sway * 4, -sway * 2],
        neckRot: [1 - bounce * 2, -sway * 5, sway * 2],
        headRot: [3 + beat * 3.5, -sway * 6 + phrase * 5, sway * 3.5],
        leftShoulderRot: [0, 0, Math.max(-4, sway * 8)],
        rightShoulderRot: [0, 0, Math.min(4, sway * 8)],

        leftToe: [0.09, TOE_REST_Y, 0.055 + sway * 0.01],
        rightToe: [-0.09, TOE_REST_Y, 0.055 - sway * 0.01],
        leftFootPitch: Math.max(0, -sway) * 10,
        rightFootPitch: Math.max(0, sway) * 10,
        leftFootYaw: 12,
        rightFootYaw: -12,

        leftHandTarget: ({ wChestPos }) => [
          wChestPos[0] + 0.195 + sway * 0.035,
          wChestPos[1] - 0.03 + bounce * 0.025,
          wChestPos[2] + 0.175 - sway * 0.02,
        ],
        rightHandTarget: ({ wChestPos }) => [
          wChestPos[0] - 0.195 + sway * 0.035,
          wChestPos[1] - 0.03 - bounce * 0.025,
          wChestPos[2] + 0.175 + sway * 0.02,
        ],
        leftElbowPole: [0.75, -0.5, -0.6],
        rightElbowPole: [-0.75, -0.5, -0.6],
        leftFingerDir: v3Norm([-0.25 + sway * 0.2, 0.15 + beat * 0.15, 0.95]),
        rightFingerDir: v3Norm([0.25 + sway * 0.2, 0.15 - beat * 0.15, 0.95]),
        leftPalmDir: [-0.85, -0.45, 0.1],
        rightPalmDir: [0.85, -0.45, 0.1],
        leftHandPose: "softFist",
        rightHandPose: "softFist",
      });
    },
  },

  // 9. hip_sway_dance.vrma — Sensual slow figure-8 hip sway with poised collarbone hand
  {
    name: "hip_sway_dance",
    duration: 6.4,
    fps: 30,
    sample(u) {
      const ph = u * TAU;
      const sx = Math.sin(ph);
      const s2 = Math.sin(ph * 2);
      const c2 = Math.cos(ph * 2);

      return buildPoseFrame({
        hipsXZ: [sx * 0.078, s2 * 0.018],
        hipDip: 0.024 + (1 - c2) * 0.008,
        hipsRot: [3 + c2 * 2, -sx * 13, sx * 10],
        spineRot: [-2, sx * 7, -sx * 6],
        chestRot: [-2.5 - c2 * 1.5, sx * 6, -sx * 5],
        upperChestRot: [-1.5, sx * 3, -sx * 3],
        neckRot: [2, -sx * 5, sx * 3],
        headRot: [3.5, -sx * 8, sx * 5.5],
        leftShoulderRot: [0, 0, -2 + sx * 3],
        rightShoulderRot: [0, 0, 2 + sx * 3],

        leftToe: [0.082, TOE_REST_Y, 0.055],
        rightToe: [-0.082, TOE_REST_Y, 0.055],
        leftFootPitch: Math.max(0, -sx) * 14,
        rightFootPitch: Math.max(0, sx) * 14,
        leftFootYaw: 10,
        rightFootYaw: -10,

        leftHandTarget: ({ leftHipCrest }) => [
          leftHipCrest[0] + 0.008,
          leftHipCrest[1] + 0.016 + sx * 0.008,
          leftHipCrest[2] + 0.004,
        ],
        leftElbowPole: [0.95, -0.15, -0.45],
        leftFingerDir: [0.1, -0.84, 0.52],
        leftPalmDir: [-0.95, -0.18, 0.15],
        leftHandPose: "hipGrip",

        // Wrist hovers ~9cm below-in-front of right collarbone so fingertips trace collarbone cleanly
        rightHandTarget: ({ rightCollarbone }) => [
          rightCollarbone[0] - 0.045 - sx * 0.015,
          rightCollarbone[1] - 0.075,
          rightCollarbone[2] + 0.055,
        ],
        rightElbowPole: [-0.85, -0.45, -0.3],
        rightFingerDir: [0.58, 0.72, -0.36],
        rightPalmDir: [0.35, -0.4, -0.84],
        rightHandPose: "graceful",
      });
    },
  },

  // 10. curtsy_bow.vrma — Graceful stepped-back curtsy dip & sweeping arms
  {
    name: "curtsy_bow",
    duration: 5.2,
    fps: 30,
    sample(u) {
      const dip = windowBell(u, 0.10, 0.90, 0.30);

      return buildPoseFrame({
        hipsXZ: [0.032 * dip, -0.04 * dip],
        hipDip: 0.018 + dip * 0.115,
        hipsRot: [4 * dip, 8 * dip, 2 * dip],
        spineRot: [4.5 * dip, -4 * dip, 0],
        chestRot: [5.5 * dip, -3 * dip, 0],
        upperChestRot: [4 * dip, 0, 0],
        neckRot: [3 * dip, 0, 0],
        headRot: [4.5 * dip, -4 * dip, 5 * dip],
        leftShoulderRot: [0, 0, -4 * dip],
        rightShoulderRot: [0, 0, 4 * dip],

        leftToe: [0.070, TOE_REST_Y, 0.055 + 0.035 * dip],
        rightToe: [lerp(-0.082, 0.025, dip), TOE_REST_Y, lerp(0.055, -0.155, dip)],
        rightFootPitch: dip * 22,
        leftFootYaw: 10,
        rightFootYaw: -14,

        leftHandTarget: ({ hipsPos }) => [
          hipsPos[0] + lerp(0.20, 0.245, dip),
          hipsPos[1] + lerp(-0.045, 0.035, dip),
          hipsPos[2] + lerp(0.08, 0.125, dip),
        ],
        rightHandTarget: ({ hipsPos }) => [
          hipsPos[0] - lerp(0.20, 0.245, dip),
          hipsPos[1] + lerp(-0.045, 0.035, dip),
          hipsPos[2] + lerp(0.08, 0.125, dip),
        ],
        leftElbowPole: [0.7, -0.3, -0.75],
        rightElbowPole: [-0.7, -0.3, -0.75],
        leftFingerDir: v3Norm([0.55 * dip + 0.15, -0.82, 0.35]),
        rightFingerDir: v3Norm([-0.55 * dip - 0.15, -0.82, 0.35]),
        leftPalmDir: [-0.7, -0.65, 0.2],
        rightPalmDir: [0.7, -0.65, 0.2],
        leftHandPose: "graceful",
        rightHandPose: "graceful",
      });
    },
  },

  // 11. listening_nod.vrma — Attentive listening pose with hand resting lightly under chin
  {
    name: "listening_nod",
    duration: 5.6,
    fps: 30,
    sample(u) {
      const ph = u * TAU;
      const breath = Math.sin(ph);
      const nod1 = windowBell(u, 0.18, 0.42, 0.45);
      const nod2 = windowBell(u, 0.62, 0.86, 0.45);
      const nodPitch = (nod1 + nod2) * 8.0;
      const headTilt = Math.sin(ph + 0.5) * 4.0;

      return buildPoseFrame({
        hipsXZ: [0.048, 0],
        hipDip: 0.020,
        hipsRot: [2, -6, 4.5],
        spineRot: [-1, 3, -2],
        chestRot: [-1.5 + breath * 1.1, 3, -2],
        upperChestRot: [1, 2, -1],
        neckRot: [2 + nodPitch * 0.35, -3, 2],
        headRot: [3 + nodPitch, -4 + Math.sin(ph) * 3, 5 + headTilt],
        rightShoulderRot: [0, 5, -3],

        leftToe: [0.078, TOE_REST_Y, 0.055],
        rightToe: [-0.082, TOE_REST_Y, 0.062],
        rightFootPitch: 8,
        leftFootYaw: 8,
        rightFootYaw: -10,

        foldLeft: [[.055,-.15,.15],[-.18,.005,.10]],
        leftFingerDir: [-.94,.12,-.11],
        leftPalmDir: [-0.2, -0.55, -0.8],
        leftHandPose: "relaxed",

        foldRight: [[-.066,-.17,.132],[.128,.165 - nodPitch*.001,.018]],
        rightFingerDir: [0.3, 0.7, -0.65],
        rightPalmDir: [0.55, -0.35, -0.75],
        rightHandPose: "graceful",
      });
    },
  },

  // 12. arms_crossed_attitude.vrma — Confident folded arms clearly in front of bust/ribcage
  {
    name: "arms_crossed_attitude",
    duration: 7.0,
    fps: 30,
    sample(u) {
      const ph = u * TAU;
      const breath = Math.sin(ph * 2);
      const sway = Math.sin(ph);

      return buildPoseFrame({
        hipsXZ: [0.058 + sway * 0.015, 0],
        hipDip: 0.022,
        hipsRot: [2.5, -9 + sway * 3, 6.5 + sway * 1.5],
        spineRot: [-1.5, 4, -3],
        chestRot: [-2 + breath * 1.2, 4, -3],
        upperChestRot: [-1, 2, -1.5],
        neckRot: [2, -4 + sway * 2, 1.5],
        headRot: [2.5 + breath * 0.8, -5 + sway * 4, 3 + sway * 2],
        leftShoulderRot: [4, 7, 1],
        rightShoulderRot: [4, -7, -1],

        leftToe: [0.080, TOE_REST_Y, 0.055],
        rightToe: [-0.088, TOE_REST_Y, 0.068],
        rightFootPitch: 12,
        leftFootYaw: 7,
        rightFootYaw: -14,

        foldLeft: [[.058,-.173,.125],[-.16,.018 + breath*.004,.135]],
        foldRight: [[-.065,-.126,.17],[.18,.034 + breath*.004,.115]],
        leftFingerDir: [-0.92, 0.02, -0.36],
        rightFingerDir: [0.92, -0.03, -0.34],
        leftPalmDir: [0.1, -0.35, -0.92],
        rightPalmDir: [-0.1, -0.35, -0.92],
        leftHandPose: "relaxed",
        rightHandPose: "relaxed",
      });
    },
  },

  // 13. double_peace.vrma — Energetic asymmetric e-girl double peace sign with bouncy hip pop
  {
    name: "double_peace",
    duration: 5.2,
    fps: 30,
    sample(u) {
      const k = evalKeyframes(u, [
        { t: 0.00, lift: 0.0, hipX: 0.02, dip: 0.014, headTilt: 4, headYaw: -3, bounce: 0.0, heelR: 0, heelL: 0 },
        { t: 0.18, lift: 1.0, hipX: 0.072, dip: 0.042, headTilt: 16, headYaw: -12, bounce: 1.0, heelR: 16, heelL: 0, ramp: 0.80 },
        { t: 0.36, lift: 1.0, hipX: 0.058, dip: 0.022, headTilt: 13, headYaw: -8, bounce: 0.25, heelR: 12, heelL: 0, ramp: 0.72 },
        { t: 0.56, lift: 1.0, hipX: -0.068, dip: 0.044, headTilt: -15, headYaw: 11, bounce: 1.0, heelR: 0, heelL: 16, ramp: 0.80 },
        { t: 0.76, lift: 1.0, hipX: -0.052, dip: 0.024, headTilt: -12, headYaw: 8, bounce: 0.3, heelR: 0, heelL: 12, ramp: 0.72 },
        { t: 1.00, lift: 0.0, hipX: 0.02, dip: 0.014, headTilt: 4, headYaw: -3, bounce: 0.0, heelR: 0, heelL: 0, ramp: 0.78 },
      ]);
      return buildPoseFrame({
        hipsXZ: [k.hipX, k.bounce * 0.015],
        hipDip: k.dip,
        hipsRot: [3, k.hipX * -120, k.hipX * 115],
        spineRot: [-2, k.hipX * 55, -k.hipX * 45],
        chestRot: [-3 + k.bounce * 2.5, k.hipX * 40, -k.hipX * 30],
        upperChestRot: [-1.5, 0, 0],
        neckRot: [2, k.headYaw * 0.4, k.headTilt * 0.35],
        headRot: [4 - k.bounce * 3.5, k.headYaw, k.headTilt],
        leftShoulderRot: [3, 4, k.lift * 6],
        rightShoulderRot: [3, -4, -k.lift * 6],
        leftToe: [0.092, TOE_REST_Y, 0.048],
        rightToe: [-0.092, TOE_REST_Y, 0.055],
        leftFootPitch: k.heelL,
        rightFootPitch: k.heelR,
        leftFootYaw: -8,
        rightFootYaw: 8,
        leftElbowPole: [0.75, -0.55, -0.30],
        rightElbowPole: [-0.75, -0.55, -0.30],
        leftHandTarget: ({ hipsPos, chinPos }) =>
          v3Lerp(
            [hipsPos[0] + 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06],
            [chinPos[0] + 0.125, chinPos[1] + 0.055 + k.bounce * 0.016, chinPos[2] + 0.115],
            k.lift
          ),
        rightHandTarget: ({ hipsPos, chinPos }) =>
          v3Lerp(
            [hipsPos[0] - 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06],
            [chinPos[0] - 0.130, chinPos[1] + 0.015 - k.bounce * 0.010, chinPos[2] + 0.125],
            k.lift
          ),
        leftFingerDir: v3Norm(v3Lerp([0.08, -0.94, 0.28], [-0.26, 0.90, 0.34], k.lift)),
        rightFingerDir: v3Norm(v3Lerp([-0.08, -0.94, 0.28], [0.24, 0.88, 0.40], k.lift)),
        leftPalmDir: v3Norm(v3Lerp([-0.95, -0.15, 0.15], [0.12, -0.18, 0.97], k.lift)),
        rightPalmDir: v3Norm(v3Lerp([0.95, -0.15, 0.15], [-0.14, -0.18, 0.97], k.lift)),
        leftHandPose: k.lift > 0.35 ? "peace" : "relaxed",
        rightHandPose: k.lift > 0.35 ? "peace" : "relaxed",
        expressions: {
          happy: 0.58 * k.lift,
          blinkLeft: windowBell(u, 0.18, 0.42, 0.25),
          blink: windowBell(u, 0.68, 0.78, 0.4),
        },
      });
    },
  },

  // 14. heart_hands.vrma — Lively two-handed heart with chest pop & bouncy sway
  {
    name: "heart_hands",
    duration: 5.6,
    fps: 30,
    sample(u) {
      const k = evalKeyframes(u, [
        { t: 0.00, form: 0.0, sway: 0.0, dip: 0.015, headTilt: 3, heelR: 0 },
        { t: 0.22, form: 1.0, sway: 0.055, dip: 0.036, headTilt: 13, heelR: 14, ramp: 0.80 },
        { t: 0.50, form: 1.0, sway: 0.0, dip: 0.020, headTilt: -6, heelR: 4, ramp: 0.72 },
        { t: 0.76, form: 1.0, sway: -0.055, dip: 0.036, headTilt: -13, heelR: 12, ramp: 0.80 },
        { t: 1.00, form: 0.0, sway: 0.0, dip: 0.015, headTilt: 3, heelR: 0, ramp: 0.78 },
      ]);
      return buildPoseFrame({
        hipsXZ: [k.sway, 0],
        hipDip: k.dip,
        hipsRot: [3, k.sway * -110, k.sway * 105],
        spineRot: [-2, k.sway * 45, -k.sway * 40],
        chestRot: [-3, k.sway * 35, -k.sway * 25],
        neckRot: [2, 0, k.headTilt * 0.35],
        headRot: [4, -k.sway * 110, k.headTilt],
        leftShoulderRot: [3, 5, k.form * 4],
        rightShoulderRot: [3, -5, -k.form * 4],
        leftToe: [0.084, TOE_REST_Y, 0.048],
        rightToe: [-0.084, TOE_REST_Y, 0.056],
        rightFootPitch: k.heelR,
        leftFootYaw: -6,
        rightFootYaw: 6,
        leftHandTarget: ({ hipsPos, sternumFront }) =>
          v3Lerp(
            [hipsPos[0] + 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06],
            [sternumFront[0] + 0.080, sternumFront[1] + 0.045, sternumFront[2] + 0.175],
            k.form
          ),
        rightHandTarget: ({ hipsPos, sternumFront }) =>
          v3Lerp(
            [hipsPos[0] - 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06],
            [sternumFront[0] - 0.080, sternumFront[1] + 0.045, sternumFront[2] + 0.175],
            k.form
          ),
        leftElbowPole: [0.80, -0.52, -0.28],
        rightElbowPole: [-0.80, -0.52, -0.28],
        leftFingerDir: v3Norm(v3Lerp([0.08, -0.94, 0.28], [-0.70, 0.68, 0.22], k.form)),
        rightFingerDir: v3Norm(v3Lerp([-0.08, -0.94, 0.28], [0.70, 0.68, 0.22], k.form)),
        leftPalmDir: v3Norm(v3Lerp([-0.95, -0.15, 0.15], [-0.22, -0.12, 0.97], k.form)),
        rightPalmDir: v3Norm(v3Lerp([0.95, -0.15, 0.15], [0.22, -0.12, 0.97], k.form)),
        leftHandPose: k.form > 0.35 ? "heart" : "relaxed",
        rightHandPose: k.form > 0.35 ? "heart" : "relaxed",
        expressions: {
          happy: 0.62 * k.form,
          blink: windowBell(u, 0.45, 0.56, 0.4),
        },
      });
    },
  },

  // 15. cat_paw_nya.vrma — Energetic cat-paw curl hands near cheeks with bouncy sway & heel pops
  {
    name: "cat_paw_nya",
    duration: 5.2,
    fps: 30,
    sample(u) {
      const k = evalKeyframes(u, [
        { t: 0.00, paw: 0.0, sway: 0.0, dip: 0.014, headTilt: 0, lOff: 0, rOff: 0, heelL: 0, heelR: 0 },
        { t: 0.20, paw: 1.0, sway: 0.062, dip: 0.042, headTilt: 16, lOff: 0.040, rOff: -0.022, heelL: 0, heelR: 15, ramp: 0.80 },
        { t: 0.45, paw: 1.0, sway: -0.062, dip: 0.040, headTilt: -15, lOff: -0.022, rOff: 0.040, heelL: 15, heelR: 0, ramp: 0.75 },
        { t: 0.70, paw: 1.0, sway: 0.056, dip: 0.038, headTilt: 14, lOff: 0.035, rOff: -0.018, heelL: 0, heelR: 14, ramp: 0.75 },
        { t: 1.00, paw: 0.0, sway: 0.0, dip: 0.014, headTilt: 0, lOff: 0, rOff: 0, heelL: 0, heelR: 0, ramp: 0.78 },
      ]);
      return buildPoseFrame({
        hipsXZ: [k.sway, 0],
        hipDip: k.dip,
        hipsRot: [3, k.sway * -125, k.sway * 115],
        spineRot: [-2, k.sway * 45, -k.sway * 40],
        chestRot: [-3, k.sway * 35, -k.sway * 30],
        neckRot: [2, 0, k.headTilt * 0.35],
        headRot: [4, -k.sway * 115, k.headTilt],
        leftShoulderRot: [4, 4, k.paw * 6],
        rightShoulderRot: [4, -4, -k.paw * 6],
        leftToe: [0.088, TOE_REST_Y, 0.048],
        rightToe: [-0.088, TOE_REST_Y, 0.048],
        leftFootPitch: k.heelL,
        rightFootPitch: k.heelR,
        leftFootYaw: -7,
        rightFootYaw: 7,
        leftHandTarget: ({ hipsPos, chinPos }) =>
          v3Lerp(
            [hipsPos[0] + 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06],
            [chinPos[0] + 0.115, chinPos[1] + 0.015 + k.lOff, chinPos[2] + 0.125],
            k.paw
          ),
        rightHandTarget: ({ hipsPos, chinPos }) =>
          v3Lerp(
            [hipsPos[0] - 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06],
            [chinPos[0] - 0.115, chinPos[1] + 0.015 + k.rOff, chinPos[2] + 0.125],
            k.paw
          ),
        leftElbowPole: [0.75, -0.55, -0.30],
        rightElbowPole: [-0.75, -0.55, -0.30],
        leftFingerDir: v3Norm(v3Lerp([0.08, -0.94, 0.28], [-0.18, 0.55, 0.81], k.paw)),
        rightFingerDir: v3Norm(v3Lerp([-0.08, -0.94, 0.28], [0.18, 0.55, 0.81], k.paw)),
        leftPalmDir: v3Norm(v3Lerp([-0.95, -0.15, 0.15], [-0.15, -0.68, 0.72], k.paw)),
        rightPalmDir: v3Norm(v3Lerp([0.95, -0.15, 0.15], [0.15, -0.68, 0.72], k.paw)),
        leftHandPose: k.paw > 0.3 ? "catPaw" : "relaxed",
        rightHandPose: k.paw > 0.3 ? "catPaw" : "relaxed",
        expressions: {
          happy: 0.55 * k.paw,
          blinkRight: windowBell(u, 0.40, 0.62, 0.3),
        },
      });
    },
  },

  // 16. shy_pout.vrma — Bashful inward-toed stance, fidgeting hands & tilted pout
  {
    name: "shy_pout",
    duration: 7.0,
    fps: 30,
    sample(u) {
      const k = evalKeyframes(u, [
        { t: 0.00, shy: 0.2, sway: 0.0, headTilt: 5, headPitch: 5 },
        { t: 0.28, shy: 1.0, sway: 0.028, headTilt: 13, headPitch: 9, ramp: 0.75 },
        { t: 0.55, shy: 0.85, sway: -0.025, headTilt: -10, headPitch: 8, ramp: 0.70 },
        { t: 0.80, shy: 1.0, sway: 0.020, headTilt: 11, headPitch: 10, ramp: 0.72 },
        { t: 1.00, shy: 0.2, sway: 0.0, headTilt: 5, headPitch: 5, ramp: 0.75 },
      ]);
      return buildPoseFrame({
        hipsXZ: [k.sway, 0],
        hipDip: 0.026,
        hipsRot: [3, k.sway * -70, k.sway * 60],
        spineRot: [2, 0, -k.sway * 25],
        chestRot: [2, 0, -k.sway * 20],
        neckRot: [3, 0, k.headTilt * 0.3],
        headRot: [k.headPitch, -k.sway * 100, k.headTilt],
        leftShoulderRot: [6, 8, 4 * k.shy],
        rightShoulderRot: [6, -8, -4 * k.shy],
        leftToe: [0.068, TOE_REST_Y, 0.058],
        rightToe: [-0.068, TOE_REST_Y, 0.058],
        leftFootYaw: -14,
        rightFootYaw: 14,
        leftHandTarget: ({ waistCenter }) => [
          waistCenter[0] + 0.055,
          waistCenter[1] - 0.04 + k.shy * 0.015,
          waistCenter[2] + 0.135,
        ],
        rightHandTarget: ({ waistCenter }) => [
          waistCenter[0] - 0.055,
          waistCenter[1] - 0.05 + k.shy * 0.012,
          waistCenter[2] + 0.145,
        ],
        leftElbowPole: [0.82, -0.45, -0.30],
        rightElbowPole: [-0.82, -0.45, -0.30],
        leftFingerDir: [-0.45, -0.85, 0.25],
        rightFingerDir: [0.45, -0.85, 0.25],
        leftPalmDir: [-0.45, -0.35, -0.82],
        rightPalmDir: [0.45, -0.35, -0.82],
        leftHandPose: "softFist",
        rightHandPose: "graceful",
        expressions: {
          sad: 0.35 * k.shy,
          ou: 0.28 * k.shy,
          blink: windowBell(u, 0.35, 0.46, 0.4),
        },
      });
    },
  },

  // 17. cheek_poke.vrma — Cute index-finger cheek poke with hip pop (ease-in-out speed ramp)
  {
    name: "cheek_poke",
    duration: 6.0,
    fps: 30,
    sample(u) {
      const k = evalKeyframes(u, [
        { t: 0.00, poke: 0.0, sway: 0.02, headTilt: 3 },
        { t: 0.25, poke: 1.0, sway: 0.055, headTilt: 14, ramp: 0.80 },
        { t: 0.55, poke: 1.0, sway: 0.045, headTilt: 16, ramp: 0.65 },
        { t: 0.78, poke: 0.85, sway: 0.035, headTilt: 11, ramp: 0.72 },
        { t: 1.00, poke: 0.0, sway: 0.02, headTilt: 3, ramp: 0.80 },
      ]);
      return buildPoseFrame({
        hipsXZ: [k.sway, 0],
        hipDip: 0.022,
        hipsRot: [2, -8, 6 * (k.sway / 0.055)],
        spineRot: [-1, 3, -2],
        chestRot: [-2, 3, -2],
        neckRot: [2, -3, k.headTilt * 0.3],
        headRot: [3, -6, k.headTilt],
        leftShoulderRot: [2, 3, 1],
        rightShoulderRot: [4, -5, -4 * k.poke],
        leftToe: [0.082, TOE_REST_Y, 0.045],
        rightToe: [-0.088, TOE_REST_Y, 0.062],
        rightFootPitch: 10,
        leftFootYaw: 6,
        rightFootYaw: -12,
        leftHandTarget: ({ leftHipCrest }) => [
          leftHipCrest[0] + 0.025,
          leftHipCrest[1] + 0.015,
          leftHipCrest[2] + 0.015,
        ],
        rightHandTarget: ({ hipsPos, chinPos }) =>
          v3Lerp(
            [hipsPos[0] - 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06],
            [chinPos[0] - 0.105, chinPos[1] - 0.045, chinPos[2] + 0.075],
            k.poke
          ),
        leftElbowPole: [0.88, -0.25, -0.40],
        rightElbowPole: [-0.75, -0.55, -0.30],
        leftFingerDir: [0.1, -0.84, 0.52],
        rightFingerDir: v3Norm(v3Lerp([-0.08, -0.94, 0.28], [0.52, 0.72, -0.45], k.poke)),
        leftPalmDir: [-0.95, -0.2, 0.15],
        rightPalmDir: v3Norm(v3Lerp([0.95, -0.15, 0.15], [0.65, -0.25, -0.72], k.poke)),
        leftHandPose: "hipGrip",
        rightHandPose: k.poke > 0.35 ? "poke" : "relaxed",
        expressions: {
          happy: 0.45 * k.poke,
          ou: 0.22 * k.poke,
          blinkRight: windowBell(u, 0.28, 0.55, 0.28),
        },
      });
    },
  },

  // 18. streamer_wave.vrma — Bubbly two-handed streamer greeting with speed-ramped bounce
  {
    name: "streamer_wave",
    duration: 5.5,
    fps: 30,
    sample(u) {
      const k = evalKeyframes(u, [
        { t: 0.00, raise: 0.0, wave: 0.0, sway: 0.0, dip: 0.014, headTilt: 0 },
        { t: 0.20, raise: 1.0, wave: 1.0, sway: 0.040, dip: 0.030, headTilt: 10, ramp: 0.78 },
        { t: 0.40, raise: 1.0, wave: -1.0, sway: -0.040, dip: 0.022, headTilt: -10, ramp: 0.72 },
        { t: 0.60, raise: 1.0, wave: 1.0, sway: 0.040, dip: 0.030, headTilt: 10, ramp: 0.72 },
        { t: 0.80, raise: 1.0, wave: -0.8, sway: -0.030, dip: 0.022, headTilt: -8, ramp: 0.72 },
        { t: 1.00, raise: 0.0, wave: 0.0, sway: 0.0, dip: 0.014, headTilt: 0, ramp: 0.78 },
      ]);
      return buildPoseFrame({
        hipsXZ: [k.sway, 0],
        hipDip: k.dip,
        hipsRot: [2, k.sway * -95, k.sway * 85],
        spineRot: [-1.5, 0, -k.sway * 30],
        chestRot: [-2, 0, -k.sway * 20],
        neckRot: [2, 0, k.headTilt * 0.3],
        headRot: [2, k.wave * 6, k.headTilt],
        leftShoulderRot: [2, 4, k.raise * 6],
        rightShoulderRot: [2, -4, -k.raise * 6],
        leftToe: [0.085, TOE_REST_Y, 0.045],
        rightToe: [-0.085, TOE_REST_Y, 0.045],
        leftFootYaw: -6,
        rightFootYaw: 6,
        leftHandTarget: ({ hipsPos, lSock }) =>
          v3Lerp(
            [hipsPos[0] + 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06],
            [lSock[0] + 0.14 + k.wave * 0.045, lSock[1] + 0.18, lSock[2] + 0.14],
            k.raise
          ),
        rightHandTarget: ({ hipsPos, rSock }) =>
          v3Lerp(
            [hipsPos[0] - 0.21, hipsPos[1] - 0.075, hipsPos[2] + 0.06],
            [rSock[0] - 0.14 + k.wave * 0.045, rSock[1] + 0.18, rSock[2] + 0.14],
            k.raise
          ),
        leftElbowPole: [0.78, -0.50, -0.28],
        rightElbowPole: [-0.78, -0.50, -0.28],
        leftFingerDir: v3Norm(v3Lerp([0.08, -0.94, 0.28], [0.25 + k.wave * 0.25, 0.92, 0.2], k.raise)),
        rightFingerDir: v3Norm(v3Lerp([-0.08, -0.94, 0.28], [-0.25 + k.wave * 0.25, 0.92, 0.2], k.raise)),
        leftPalmDir: v3Norm(v3Lerp([-0.95, -0.15, 0.15], [0.0, -0.2, 0.98], k.raise)),
        rightPalmDir: v3Norm(v3Lerp([0.95, -0.15, 0.15], [0.0, -0.2, 0.98], k.raise)),
        leftHandPose: k.raise > 0.3 ? "open" : "relaxed",
        rightHandPose: k.raise > 0.3 ? "open" : "relaxed",
        expressions: {
          happy: 0.62 * k.raise,
          blink: windowBell(u, 0.45, 0.55, 0.4),
        },
      });
    },
  },
];

// ---------------------------------------------------------------------------
// GLB (.vrma) Binary Writer + Sanity Checks
// ---------------------------------------------------------------------------
function writeVRMA(clip) {
  const frameCount = Math.round(clip.duration * clip.fps) + 1;
  const times = new Float32Array(frameCount);
  const frameData = [];

  let minToeY = Infinity;
  let maxToeY = -Infinity;
  let maxKnee = 0;
  let minKnee = Infinity;
  let maxElbow = 0;
  let minElbow = Infinity;

  for (let i = 0; i < frameCount; i++) {
    const u = i / (frameCount - 1);
    times[i] = Number((u * clip.duration).toFixed(6));
    const pose = clip.sample(i === frameCount - 1 ? 0 : u);
    frameData.push(pose);

    minToeY = Math.min(minToeY, pose.debug.lToeY, pose.debug.rToeY);
    maxToeY = Math.max(maxToeY, pose.debug.lToeY, pose.debug.rToeY);
    minKnee = Math.min(minKnee, pose.debug.lKneeBend, pose.debug.rKneeBend);
    maxKnee = Math.max(maxKnee, pose.debug.lKneeBend, pose.debug.rKneeBend);
    minElbow = Math.min(minElbow, pose.debug.lElbowBend, pose.debug.rElbowBend);
    maxElbow = Math.max(maxElbow, pose.debug.lElbowBend, pose.debug.rElbowBend);
  }

  if (minToeY < TOE_REST_Y - 0.006 || maxToeY > TOE_REST_Y + 0.015) {
    throw new Error(`${clip.name}: toe Y drifted [${minToeY.toFixed(4)}, ${maxToeY.toFixed(4)}] vs ${TOE_REST_Y.toFixed(4)}`);
  }
  if (minKnee < 0.04 || maxKnee > 2.4) {
    throw new Error(`${clip.name}: knee bend out of range [${minKnee.toFixed(2)}, ${maxKnee.toFixed(2)}]`);
  }
  if (minElbow < 0.04 || maxElbow > 2.65) {
    throw new Error(`${clip.name}: elbow bend out of range [${minElbow.toFixed(2)}, ${maxElbow.toFixed(2)}]`);
  }

  const chunks = [];
  const bufferViews = [];
  const accessors = [];
  let byteOffset = 0;

  const pushTyped = (typedArray, type, componentType, includeMinMax = false, comps = 1) => {
    const raw = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const pad = (4 - (raw.length % 4)) % 4;
    chunks.push(raw);
    if (pad > 0) chunks.push(Buffer.alloc(pad));

    const bvIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: raw.length,
    });
    byteOffset += raw.length + pad;

    const acc = {
      bufferView: bvIndex,
      componentType,
      count: typedArray.length / comps,
      type,
    };
    if (includeMinMax) {
      const min = new Array(comps).fill(Infinity);
      const max = new Array(comps).fill(-Infinity);
      for (let i = 0; i < typedArray.length; i++) {
        const c = i % comps;
        if (typedArray[i] < min[c]) min[c] = typedArray[i];
        if (typedArray[i] > max[c]) max[c] = typedArray[i];
      }
      acc.min = min;
      acc.max = max;
    }
    const accIndex = accessors.length;
    accessors.push(acc);
    return accIndex;
  };

  const timeAcc = pushTyped(times, "SCALAR", 5126, true, 1);

  const samplers = [];
  const animChannels = [];

  for (const ch of TPL.channels) {
    if (ch.path === "translation") {
      const arr = new Float32Array(frameCount * 3);
      for (let i = 0; i < frameCount; i++) {
        const p = frameData[i].hipsPos;
        arr[i * 3] = p[0];
        arr[i * 3 + 1] = p[1];
        arr[i * 3 + 2] = p[2];
      }
      const outAcc = pushTyped(arr, "VEC3", 5126, false, 3);
      const sIdx = samplers.length;
      samplers.push({ input: timeAcc, interpolation: "LINEAR", output: outAcc });
      animChannels.push({ sampler: sIdx, target: { node: ch.nodeIdx, path: "translation" } });
    } else {
      const arr = new Float32Array(frameCount * 4);
      for (let i = 0; i < frameCount; i++) {
        const q = qNorm(frameData[i].rot[ch.nodeName] || qId());
        arr[i * 4] = q[0];
        arr[i * 4 + 1] = q[1];
        arr[i * 4 + 2] = q[2];
        arr[i * 4 + 3] = q[3];
      }
      const outAcc = pushTyped(arr, "VEC4", 5126, false, 4);
      const sIdx = samplers.length;
      samplers.push({ input: timeAcc, interpolation: "LINEAR", output: outAcc });
      animChannels.push({ sampler: sIdx, target: { node: ch.nodeIdx, path: "rotation" } });
    }
  }

  // Collect and emit VRMC_vrm_animation facial expression tracks
  const exprNames = new Set();
  for (const f of frameData) {
    if (f.expressions) {
      for (const k of Object.keys(f.expressions)) exprNames.add(k);
    }
  }

  const outNodes = TPL.nodes.map((n) => ({ ...n }));
  const outScenes = JSON.parse(JSON.stringify(TPL.gltf.scenes));
  const outExtensions = JSON.parse(JSON.stringify(TPL.gltf.extensions));

  if (exprNames.size > 0) {
    const presetMap = {};
    for (const exprName of exprNames) {
      const exprNodeIdx = outNodes.length;
      outNodes.push({ name: `expr_${exprName}`, translation: [0, 0, 0] });
      outScenes[0].nodes.push(exprNodeIdx);
      presetMap[exprName] = { node: exprNodeIdx };

      const arr = new Float32Array(frameCount * 3);
      for (let i = 0; i < frameCount; i++) {
        const w = clamp(frameData[i].expressions?.[exprName] ?? 0, 0, 1);
        arr[i * 3] = w;
        arr[i * 3 + 1] = 0;
        arr[i * 3 + 2] = 0;
      }
      const outAcc = pushTyped(arr, "VEC3", 5126, false, 3);
      const sIdx = samplers.length;
      samplers.push({ input: timeAcc, interpolation: "LINEAR", output: outAcc });
      animChannels.push({ sampler: sIdx, target: { node: exprNodeIdx, path: "translation" } });
    }
    outExtensions.VRMC_vrm_animation.expressions = { preset: presetMap };
  }

  const binBuf = Buffer.concat(chunks);
  const gltfOut = {
    asset: { generator: "Sylvia Procedural VRMA Generator", version: "2.0" },
    extensionsUsed: ["VRMC_vrm_animation"],
    extensions: outExtensions,
    scene: 0,
    scenes: outScenes,
    nodes: outNodes,
    animations: [
      {
        name: clip.name,
        channels: animChannels,
        samplers,
      },
    ],
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuf.length }],
  };

  let jsonBuf = Buffer.from(JSON.stringify(gltfOut), "utf8");
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad > 0) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

  const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonBuf.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4);

  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binBuf.length, 0);
  binHdr.writeUInt32LE(0x004e4942, 4);

  const glb = Buffer.concat([header, jsonHdr, jsonBuf, binHdr, binBuf]);
  const outPath = path.join(animDir, `${clip.name}.vrma`);
  fs.writeFileSync(outPath, glb);

  return {
    file: `${clip.name}.vrma`,
    bytes: glb.length,
    frames: frameCount,
    duration: clip.duration,
    toeYRange: [Number(minToeY.toFixed(4)), Number(maxToeY.toFixed(4))],
    kneeRange: [Number(minKnee.toFixed(2)), Number(maxKnee.toFixed(2))],
    elbowRange: [Number(minElbow.toFixed(2)), Number(maxElbow.toFixed(2))],
  };
}

const results = CLIPS.map(writeVRMA);
console.table(results);
