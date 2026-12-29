import { MathUtils, Quaternion, Vector3 } from "three";
import type { VRM } from "@pixiv/three-vrm";

// Work in upper-chest coordinates after mixing so fades and scrubbing get
// the same protection as authored keys. Never move the joint origins.
export function armClearance(vrm: VRM) {
  const athletic = vrm.meta?.metaVersion === "1" && (vrm.meta.name === "Sylvia 175" || vrm.scene.userData.sylviaBody === 175);
  const hips = athletic ? vrm.humanoid.getNormalizedBoneNode("hips") : null;
  const arms = (["left","right"] as const).flatMap(side => {
    const bone = (part: "Shoulder"|"UpperArm"|"LowerArm"|"Hand") =>
      vrm.humanoid.getNormalizedBoneNode(`${side}${part}`);
    const shoulder=bone("Shoulder"), upper=bone("UpperArm"), lower=bone("LowerArm"), hand=bone("Hand");
    if (!shoulder || !upper || !lower || !hand) return [];
    const sign = Math.sign(lower.position.x);
    const scale = athletic ? 1.10 : lower.position.length()/.22;
    const origin=new Vector3(), elbow=new Vector3(), wrist=new Vector3();
    const from=new Vector3(), to=new Vector3(), point=new Vector3();
    const parent=new Quaternion(), turn=new Quaternion(), palm=new Quaternion();
    const fingers = athletic ? (["Index","Middle","Ring","Little"] as const).flatMap((finger,i)=>
      (["Proximal","Intermediate"] as const).map((joint,j)=>({
        node:vrm.humanoid.getNormalizedBoneNode(`${side}${finger}${joint}`),
        curl:-sign*(.09+.034*i+.045*j)
      })).filter(f=>f.node)) : [];
    const saved=[upper,lower,hand,...fingers.map(f=>f.node!)].map(node=>({node,rotation:new Quaternion()}));
    function aim(start:Vector3,end:Vector3,original:Vector3,rotation:Quaternion) {
      from.subVectors(original,start).normalize();
      to.subVectors(end,start).normalize();
      turn.setFromUnitVectors(from,to);
      rotation.premultiply(turn).premultiply(parent.invert());
      parent.invert().multiply(rotation);
      end.copy(to).multiplyScalar(original.distanceTo(start)).add(start);
    }
    const original=new Vector3(), pelvis=new Vector3();
    return [{
      apply(){
        for(const {node,rotation} of saved) rotation.copy(node.quaternion);
        parent.copy(shoulder.quaternion);
        origin.copy(upper.position).applyQuaternion(parent).add(shoulder.position);
        upper.quaternion.premultiply(parent);
        lower.quaternion.premultiply(upper.quaternion);
        palm.multiplyQuaternions(lower.quaternion,hand.quaternion);
        elbow.copy(lower.position).applyQuaternion(upper.quaternion).add(origin);
        wrist.copy(hand.position).applyQuaternion(lower.quaternion).add(elbow);
        original.copy(elbow);
        // Only settle hanging arms. Preserve intentional reaches, gestures and rolls.
        const rest = athletic ? MathUtils.smoothstep(origin.y-wrist.y,.41,.50)
          * (1-MathUtils.smoothstep(Math.abs(wrist.z-origin.z),.10,.23))
          * (1-MathUtils.smoothstep(sign*wrist.x,.32,.43)) : 0;
        if(rest && hips && shoulder.parent) {
          shoulder.parent.worldToLocal(hips.getWorldPosition(pelvis));
        }
        elbow.x=MathUtils.lerp(elbow.x,pelvis.x*.48+sign*.205,.86*rest);
        elbow.z=MathUtils.lerp(elbow.z,origin.z-.033,.65*rest);
        const reach = MathUtils.smoothstep(elbow.y/scale,-.08,.12);
        const width = .175*scale*(1-reach);
        elbow.x = sign*Math.max(sign*elbow.x,width*(1-MathUtils.smoothstep(elbow.z/scale,.08,.21)));
        aim(origin,elbow,original,upper.quaternion);
        original.copy(wrist).sub(elbow).setLength(hand.position.length()).add(elbow);
        wrist.copy(original);
        wrist.x=MathUtils.lerp(wrist.x,pelvis.x+sign*.232,.96*rest);
        wrist.z=MathUtils.lerp(wrist.z,pelvis.z+.027,.72*rest);
        // Route the forearm around the chest, allowing overhead and behind-back motion.
        for(let i=1;i<=8;i++){
          const t=i/8;
          point.lerpVectors(elbow,wrist,t).divideScalar(scale);
          const front=MathUtils.smoothstep(point.z,-.015,.125);
          const depth=MathUtils.lerp(.155,.215,MathUtils.smoothstep(point.y,-.2,-.04));
          const gap=1-Math.hypot(point.x/.176,(point.z-.018)/depth);
          if(gap<=0) continue;
          const push=gap*scale*.19*(1-MathUtils.smoothstep(point.y,.025,.142));
          wrist.x+=sign*(1-front)*push;
          wrist.z+=front*push;
        }
        aim(elbow,wrist,original,lower.quaternion);
        hand.quaternion.copy(parent).invert().multiply(palm);
        if(rest>0) {
          hand.quaternion.slerp(turn.identity(),.58*rest);
          for(const {node,curl} of fingers) {
            const relaxed=1-MathUtils.smoothstep(node!.quaternion.angleTo(turn.identity()),.10,.42);
            node!.rotateZ(curl*rest*relaxed);
          }
        }
        // Limit flexion independently of forearm roll, retaining palm orientation.
        from.set(sign,0,0);
        to.copy(from).applyQuaternion(hand.quaternion);
        const angle=from.angleTo(to);
        const limit=MathUtils.degToRad(63);
        if(angle>limit) {
          turn.setFromUnitVectors(to,from);
          turn.slerp(parent.identity(),limit/angle);
          hand.quaternion.premultiply(turn);
        }
      },
      restore(){ for(const {node,rotation} of saved) node.quaternion.copy(rotation); }
    }];
  });
  return arms;
}
