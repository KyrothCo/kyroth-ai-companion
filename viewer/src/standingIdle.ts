import { Quaternion, Vector3, type AnimationAction, type AnimationClip } from "three";
import type { VRM } from "@pixiv/three-vrm";

// Retarget the bent-knee idle to the longer shins. Only the pose sent to
// the raw rig changes, so scrubbing and crossfades don't accumulate offsets.
export function standingIdle(vrm: VRM) {
  const hips = vrm.humanoid.getNormalizedBoneNode("hips")!;
  const spine = vrm.humanoid.getNormalizedBoneNode("spine")!;
  const hipRotation = new Quaternion(), spineRotation = new Quaternion();
  const roll = new Quaternion(), forward = new Vector3(0,0,1);
  const clips = new WeakSet<AnimationClip>();
  const legs = (["left","right"] as const).map(side => {
    const upper = vrm.humanoid.getNormalizedBoneNode(`${side}UpperLeg`)!;
    const knee = vrm.humanoid.getNormalizedBoneNode(`${side}LowerLeg`)!;
    const foot = vrm.humanoid.getNormalizedBoneNode(`${side}Foot`)!;
    const saved = [upper,knee,foot].map(node=>({node,q:new Quaternion()}));
    const sole = new Vector3(), delta = new Quaternion(), axis = new Vector3(1,0,0);
    return {
      upper,
      height: () => foot.getWorldPosition(sole).y,
      straighten(weight:number) {
        for (const {node,q} of saved) q.copy(node.quaternion);
        const bend = Math.max(0,knee.rotation.x-.08)*.66*weight;
        // Split the knee correction about the leg midpoint. Conjugating
        // the knee rotation keeps the original world-space foot angle.
        delta.setFromAxisAngle(axis,bend*.5);
        upper.quaternion.multiply(delta);
        foot.quaternion.premultiply(delta);
        delta.invert();
        knee.quaternion.premultiply(delta).multiply(delta);
      },
      restore() { for (const {node,q} of saved) node.quaternion.copy(q); }
    };
  });
  let originalY:number|undefined;
  function influence(action:AnimationAction|null) {
    return action && clips.has(action.getClip()) ? action.getEffectiveWeight() : 0;
  }
  return {
    clips,
    apply(current:AnimationAction|null, retiring:Map<AnimationAction,number>) {
      let weight = influence(current);
      for (const action of retiring.keys()) weight += influence(action);
      if (!weight) return;
      originalY = hips.position.y;
      hipRotation.copy(hips.quaternion);
      spineRotation.copy(spine.quaternion);
      const left = legs[0].height(), right = legs[1].height();
      for (const leg of legs) leg.straighten(Math.min(1,weight));
      // Unequal knee bends require different amounts of lift at each hip.
      // Roll the pelvis, compensating at the spine and thigh roots.
      const liftL = left-legs[0].height(), liftR = right-legs[1].height();
      const span = legs[0].upper.position.x-legs[1].upper.position.x;
      const tilt = Math.max(-.12,Math.min(.12,(liftL-liftR)/span));
      roll.setFromAxisAngle(forward,tilt);
      hips.quaternion.multiply(roll);
      roll.invert();
      spine.quaternion.premultiply(roll);
      for (const leg of legs) leg.upper.quaternion.premultiply(roll);
      hips.position.y += Math.max(left-legs[0].height(),right-legs[1].height());
    },
    restore() {
      if (originalY === undefined) return;
      for (const leg of legs) leg.restore();
      hips.position.y = originalY;
      hips.quaternion.copy(hipRotation);
      spine.quaternion.copy(spineRotation);
      originalY = undefined;
    }
  };
}
