# VRMA Creation & Animation Workflow

This guide documents how `.vrma` (`VRMC_vrm_animation`) clips work in Sylvia VRM Studio, the exact humanoid coordinate conventions shared across the nine bundled VRM models, and how to author, index, and validate new animations.

## 1. Runtime Loading & Indexing

- Drop `.vrma` files into `animations/` (binary glTF 2.0 using `VRMC_vrm_animation` `specVersion: "1.0"`).
- `viewer/vite.config.js` dynamically lists `/animations/*.vrma` at `/animations/index.json` during dev; for static/production builds, regenerate `animations/index.json` by running:

```bash
node viewer/scripts/list-animations.mjs
# or from viewer/:
npm run animations:index
```

- `viewer/src/studio.ts` (`studio.playAnimation`) parses each clip via `@pixiv/three-vrm-animation`'s `VRMAnimationLoaderPlugin`, retargets it with `createVRMAnimationClip(vrmAnimation, vrm)`, and crossfades (`0.25 s` default).

## 2. File Structure (`VRMC_vrm_animation` glTF 2.0 Binary)

A valid `.vrma` GLB file contains:
- `extensionsUsed: ["VRMC_vrm_animation"]`
- `extensions.VRMC_vrm_animation`:
  - `specVersion: "1.0"`
  - `humanoid.humanBones`: maps each VRM humanoid bone name (`hips`, `spine`, `chest`, `upperChest`, `neck`, `head`, shoulders, arms, legs, toes, and 30 finger bones) to `{ "node": <index> }`. Note: `leftThumbMetacarpal` -> `leftThumbProximal` node, `leftThumbProximal` -> `leftThumbIntermediate`, `leftThumbDistal` -> `leftThumbDistal` (same for right thumb).
- `nodes[]`: T-pose rest hierarchy with identity rotations (`rotation` omitted) and `translation` vectors from parent to child.
- `animations[0]`:
  - `hips` has both `translation` (`VEC3`, `LINEAR`) and `rotation` (`VEC4` unit quaternion `[x, y, z, w]`, `LINEAR`).
  - All other bones animate `rotation` (`VEC4` unit quaternion) only.
  - Shared `SCALAR` timestamp accessor with explicit `min` / `max` bounds (`[0, duration]`).
  - For seamless `LoopRepeat` playback, `frame[last]` must equal `frame[0]` (recommended `30 fps`).

## 3. Humanoid Proportions & Coordinate System

### World / Rest Axes (VRM 1.0 Normalized Pose)
- `+X`: Character's **left** (`leftUpperArm` extends toward `+X`, `rightUpperArm` extends toward `-X`).
- `+Y`: **Up** (`leftUpperLeg` / `leftLowerLeg` extend toward `-Y`).
- `+Z`: **Forward** (face, chest, toes point `+Z`).

### Bundled VRM Proportions (Meter Scale)
All nine models in `model/*.vrm` share identical upper-body, arm, and leg segment lengths and differ only in shoe sole height (`leftToes` Y = `0.039 m` to `0.077 m`, shifting `hips` Y proportionally from `1.121 m` to `1.159 m`):

| Bone / Landmark | Approximate Offset / World Position (`Sylvia.vrm` T-pose) |
|---|---|
| `hips` | `[0.000, 1.159, 0.005]` (height varies `1.121–1.159 m` by footwear) |
| `chest` / `upperChest` | `y = 1.354 m` / `1.470 m`; bust front `z ≈ +0.145 m` |
| `head` | `y = 1.682 m`, `z = -0.020 m` (chin `y ≈ 1.605, z ≈ +0.055`; lips `y ≈ 1.645, z ≈ +0.075`) |
| `leftUpperArm` / `rightUpperArm` | `[±0.105, 1.564, -0.022]` |
| Arm length (`upperArm` + `forearm`) | `0.2204 m + 0.2055 m = 0.4259 m` |
| Leg length (`thigh` + `shin`) | `0.4658 m + 0.5174 m = 0.9832 m` |
| `leftFoot` / `leftToes` | `footY = 0.137 m`, `toeY = 0.077 m` (`toeVec = [0, -0.060, +0.095]`) |

### `hips.translation` Retarget Scaling
`@pixiv/three-vrm-animation` applies local bone rotations 1:1 across models, and scales `hips` translation by:

```text
scale = vrm.humanoid.normalizedRestPose.hips.position[1] / vrmAnimation.restHipsPosition.y
```

**Important:** Author `.vrma` `nodes[].translation` at meter-scale VRM proportions (`restHipsPosition.y = 1.1594 m`) rather than legacy decimeter (`0.097 m`) templates whose torso/arm aspect ratios differ (`~20%` longer arms). Matching the VRM rig proportions keeps IK contact targets (hips, chin, lips, crossed forearms, ankles) accurate within millimeters on every VRM.

## 4. Joint Axis & IK Rules

### 2-Bone Analytical Limb Conventions
Because VRM 1.0 rest arms lie along `±X` and legs along `-Y`, positive local hinge bend axes differ per limb:

| Limb | Proximal Rest Dir | Hinge Axis (`+angle` bends forward/back) | Pole Target (Typical) |
|---|---|---|---|
| Left Arm | `(+1, 0, 0)` | `(0, -1, 0)` -> forearm bends forward `+Z` | Back / out `(+0.7, -0.4, -0.7)` |
| Right Arm | `(-1, 0, 0)` | `(0, +1, 0)` -> forearm bends forward `+Z` | Back / out `(-0.7, -0.4, -0.7)` |
| Left / Right Leg | `(0, -1, 0)` (plus small `-Z` rest offset) | `(+1, 0, 0)` -> shin bends backward `-Z` | Forward `(±0.15, 0, +1.0)` |

### Hand, Fingertip & Foot Grounding Details
- **Wrist vs. Fingertips**: `leftHand` / `rightHand` is the **wrist joint**. Fingertips extend `~0.10–0.11 m` beyond the wrist along `fingerDir`. For touch poses (`blow_kiss`, `listening_nod`, `hair_flip`, `hand_on_hip`), place the wrist `8–11 cm` back from the contact point along `-fingerDir` to prevent mesh clipping.
- **Palms & Finger Curls**: In T-pose, both palms face `-Y` and thumbs point `+Z`.
  - Left fingers curl inward at **negative Z** (`z < 0`).
  - Right fingers curl inward at **positive Z** (`z > 0`).
- **Toe-Pivot Grounding**: Keep toes anchored at `TOE_REST_Y` (`0.0771 m`) and lift heels by rotating around the toe ball (`footPitch = +θ`, `toesPitch = -θ`) while solving `hips.y` from the straightest planted leg (`<= 0.996 * (thigh + shin)`).

## 5. Procedural Generator & Validation Pipeline

All 12 studio poses/dances are generated reproducibly by `viewer/scripts/generate-vrma.mjs`.

1. Edit or add a clip definition in `CLIPS` inside `viewer/scripts/generate-vrma.mjs`.
2. Regenerate clips and update `animations/index.json`:

```bash
node viewer/scripts/generate-vrma.mjs && node viewer/scripts/list-animations.mjs
```

3. Validate in headless Node with `@pixiv/three-vrm-animation` against `model/Sylvia.vrm` (checks GLB parsing, track counts, NaN freedom, `frame[0] == frame[last]` loop closure, toe Y stability, and world-space bone landmarks) before previewing in the live viewer.
