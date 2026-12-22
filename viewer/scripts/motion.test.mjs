import {test} from "node:test";
import assert from "node:assert/strict";
import {AnimationClip, QuaternionKeyframeTrack,Quaternion} from "three";
import {smoothMotion,closeLoop,faceBeat} from "../src/motion.ts";
import fs from "node:fs";

test("face performances ease in and release fully",()=>{
  for(const name of ["wink","air_kiss","laugh","flirty","dreamy","startled","smile"]){
    let last=0,peak=0;
    for(let i=0;i<=400;i++){
      const v=faceBeat(name,i/100);
      assert.ok(v>=0 && v<=1 && Math.abs(v-last)<.1);
      last=v;
      peak=Math.max(v,peak);
    }
    assert.equal(last,0);
    assert.ok(peak>.9);
  }
});

test("library gestures avoid sudden rotation steps and loop jumps",()=>{
  const root=new URL("../../animations/",import.meta.url);
  const q=new Quaternion(),r=new Quaternion();
  let worst=0,which="";
  for(const file of fs.readdirSync(root).filter(f=>f.endsWith(".vrma"))){
    const b=fs.readFileSync(new URL(file,root)), end=20+b.readUInt32LE(12);
    const g=JSON.parse(b.subarray(20,end)),anim=g.animations[0];
    const data=(id,size)=>{
      const a=g.accessors[id],v=g.bufferViews[a.bufferView];
      return new Float32Array(b.buffer,b.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*size).slice();
    };
    const tracks=anim.channels.filter(c=>c.target.path==="rotation").map(c=>{
      const s=anim.samplers[c.sampler];
      return new QuaternionKeyframeTrack(c.target.node+".quaternion",data(s.input,1),data(s.output,4));
    });
    const clip=new AnimationClip(file,-1,tracks);
    smoothMotion(clip);
    closeLoop(clip);
    for(const {values:v} of tracks){
      assert.ok(q.fromArray(v).angleTo(r.fromArray(v,v.length-4))<.061,file);
      for(let i=4;i<v.length;i+=4){
        const deg=q.fromArray(v,i).angleTo(r.fromArray(v,i-4))*180/Math.PI;
        if(deg>worst){worst=deg;which=file}
      }
    }
  }
  assert.ok(worst<18,which+" "+worst);
});
import { Object3D, Vector3 } from "three";
import { armClearance } from "../src/armClearance.ts";

test("folded elbows stay outside the ribs and wrists retain their range",()=>{
  const bones={};
  for(const side of ["left","right"]){
    const d=side==="left"?1:-1;
    let parent=new Object3D();
    for(const [part,x,y,z] of [["Shoulder",.021,.106,-.03],["UpperArm",.084,-.012,0],["LowerArm",.22,0,0],["Hand",.205,0,0]]){
      const node=new Object3D();
      node.position.set(x*d,y,z);
      bones[side+part]=node;
      parent.add(node);
      parent=node;
    }
    bones[side+"UpperArm"].rotation.z=-d*1.82;
    bones[side+"Hand"].rotation.y=d*2;
  }
  const arms=armClearance({humanoid:{getNormalizedBoneNode:name=>bones[name]}});
  const before=Object.values(bones).map(b=>b.quaternion.clone());
  for(const arm of arms)arm.apply();
  for(const side of ["left","right"]){
    const elbow=bones[side+"LowerArm"].getWorldPosition(new Vector3());
    assert.ok(Math.abs(elbow.x)>.16);
    const palm=new Vector3(1,0,0).applyQuaternion(bones[side+"Hand"].quaternion);
    assert.ok(Math.acos(palm.x)<1.1);
  }
  for(const arm of arms)arm.restore();
  Object.values(bones).forEach((b,i)=>assert.ok(b.quaternion.equals(before[i])));
});
