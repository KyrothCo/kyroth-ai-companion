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
  {
    name: "walk",
    duration: 1.0,
    fps: 60,
    allowFootLift: true,
    sample(u) {
      const ph = u * TAU;
      const halfStride = 1.05 * 0.25; // Match room cruise speed over a half-cycle.

      // Helper for one foot over phase t in [0, 1):
      // [0.0, 0.5] = stance (contact -> flat -> push-off), [0.5, 1.0] = swing forward
      const evalFoot = (tRaw, sideSign) => {
        const t = ((tRaw % 1) + 1) % 1;
        const xBase = sideSign * 0.046; // Narrow track with clearance for both shoes.
        if (t < 0.5) {
          const s = t / 0.5; // 0..1 stance
          const z = 0.085 + lerp(halfStride, -halfStride, s);
          // Heel-strike (-10°) -> flat (0°) -> toe push-off (+26°)
          let footPitch = 0;
          if (s < 0.22) {
            footPitch = lerp(-10, 0, smoothstep(s / 0.22));
          } else if (s > 0.62) {
            footPitch = lerp(0, 26, smoothstep((s - 0.62) / 0.38));
          }
          const x = xBase; // Keep the planted foot fixed laterally.
          return {
            toe: [x, TOE_REST_Y, z],
            footPitch,
            toesPitch: -footPitch,
          };
        }
        const s = (t - 0.5) / 0.5; // 0..1 swing
        const sEase = smoothstep(s);
        const z = 0.085 + lerp(-halfStride, halfStride, sEase);
        const lift = Math.sin(s * Math.PI) ** 1.35 * 0.057;
        // Relaxed plantarflexion leaving floor -> neutral mid-swing -> slight heel-strike prep
        let footPitch = 0;
        if (s < 0.42) {
          footPitch = lerp(26, 6, smoothstep(s / 0.42));
        } else {
          footPitch = lerp(6, -10, smoothstep((s - 0.42) / 0.58));
        }
        const x = xBase + sideSign * Math.sin(s * Math.PI) ** 2 * 0.011;
        return {
          toe: [x, TOE_REST_Y + lift, z],
          footPitch,
          toesPitch: -footPitch,
        };
      };

      const leftF = evalFoot(u, 1);
      const rightF = evalFoot(u + 0.5, -1);

      // Weight shift over planted foot (left planted ~u=0.25 -> +X, right planted ~u=0.75 -> -X)
      const weightShift = Math.sin(ph);
      const doubleBob = 0.5 + 0.5 * Math.cos(ph * 2); // peak near contact/passing compression

      // Opposite arm swing (when left leg is forward at u=0, right arm swings forward)
      const lArmSwing = -Math.cos(ph - 0.17);
      const rArmSwing = -lArmSwing;

      return buildPoseFrame({
        hipsXZ: [weightShift * 0.041, 0],
        hipDip: 0.006 + doubleBob * 0.006,
        hipsRot: [
          1.6 + Math.cos(ph * 2) * 0.65,
          -Math.cos(ph) * 9.5, // pelvis twists left-forward when left leg leads
          Math.sin(ph - 0.12) * 5.8, // Raise the supporting hip, release the swing side.
        ],
        spineRot: [-1.0, Math.cos(ph) * 5.1, -weightShift * 3.2],
        chestRot: [-1.2, Math.cos(ph) * 4.1, -weightShift * 2.4],
        upperChestRot: [-0.6, Math.cos(ph) * 3.2, -weightShift * 1.3],
        neckRot: [0.8, -Math.cos(ph) * 1.8, weightShift * 0.55],
        headRot: [0.8 + Math.cos(ph * 2) * 0.42, -Math.cos(ph) * 1.4, weightShift * 0.55],
        leftShoulderRot: [1.5, -lArmSwing * 4.5, -1.5],
        rightShoulderRot: [1.5, rArmSwing * 4.5, 1.5],

        leftToe: leftF.toe,
        rightToe: rightF.toe,
        leftFootPitch: leftF.footPitch,
        rightFootPitch: rightF.footPitch,
        leftToesPitch: leftF.toesPitch,
        rightToesPitch: rightF.toesPitch,
        leftFootYaw: 4,
        rightFootYaw: -4,
        leftMinKnee: 0.06,
        rightMinKnee: 0.06,

        leftHandTarget: ({ lSock, hipsPos }) => [
          lSock[0] + 0.069 + Math.abs(lArmSwing) * 0.012,
          hipsPos[1] - 0.025 + Math.max(0, lArmSwing) * 0.048 + Math.max(0, -lArmSwing) * 0.022,
          hipsPos[2] + lArmSwing * 0.163,
        ],
        rightHandTarget: ({ rSock, hipsPos }) => [
          rSock[0] - 0.069 - Math.abs(rArmSwing) * 0.012,
          hipsPos[1] - 0.025 + Math.max(0, rArmSwing) * 0.048 + Math.max(0, -rArmSwing) * 0.022,
          hipsPos[2] + rArmSwing * 0.163,
        ],
        leftElbowPole: [0.40, -0.45, -0.82],
        rightElbowPole: [-0.40, -0.45, -0.82],
        leftFingerDir: [0.06, -0.88, clamp(lArmSwing * 0.32 + 0.14, -0.35, 0.58)],
        rightFingerDir: [-0.06, -0.88, clamp(rArmSwing * 0.32 + 0.14, -0.35, 0.58)],
        leftPalmDir: [-0.92, -0.25, 0.1],
        rightPalmDir: [0.92, -0.25, 0.1],
        leftHandPose: "relaxed",
        rightHandPose: "relaxed",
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

  const maxAllowedToeY = clip.allowFootLift ? TOE_REST_Y + 0.14 : TOE_REST_Y + 0.015;
  if (minToeY < TOE_REST_Y - 0.008 || maxToeY > maxAllowedToeY) {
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
