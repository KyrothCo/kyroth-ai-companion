import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {CUSTOM_EXPRESSIONS,FACE_ANGLES,blinkMix,protectsLids} from '../src/expressions.ts';

test('all Sylvia models support every expression target',()=>{
  const root=new URL('../../model/',import.meta.url);
  for(const file of readdirSync(root).filter(f=>/^Sylvia.*\.vrm$/.test(f))){
    const b=readFileSync(new URL(file,root));
    const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
    const targets=new Set(j.meshes.flatMap(m=>m.extras?.targetNames??[]));
    for(const [name,recipe] of Object.entries(CUSTOM_EXPRESSIONS)){
      for(const [key,value] of Object.entries(recipe)){
        assert.ok(targets.has(key),file+' '+name+' '+key);
        assert.ok(value>0&&value<=1);
      }
    }
  }
});
test('Flirty keeps an open gaze and avoids a puckered mouth',()=>{
  const f=CUSTOM_EXPRESSIONS.flirty;
  assert.ok(!f.Fcl_EYE_Close&&!f.Fcl_MTH_U);
  assert.ok(f.Fcl_EYE_Fun+f.Fcl_EYE_Joy_L<.35);
});

test('each expression has a restrained, distinct head pose',()=>{
  const poses=Object.keys(CUSTOM_EXPRESSIONS).map(name=>FACE_ANGLES[name]);
  for(const pose of poses)assert.ok(pose.length===3&&pose.every(angle=>Math.abs(angle)<=8));
  assert.equal(new Set(poses.map(p=>p.join(','))).size,poses.length);
});

test('held winks and closed smiles keep control of their lids',()=>{
  for(const pose of ['wink','wink_left','teasing','air_kiss','laugh','bashful','crying']){
    assert.ok(protectsLids(pose),pose);
  }
  assert.deepEqual(blinkMix(1,1,1,0,1),{both:0,left:0,right:0,room:1});
  assert.equal(protectsLids('flirty'),false);
});

test('automatic and clip blinks share the remaining eyelid movement',()=>{
  assert.deepEqual(blinkMix(1,0,0,0,0),{both:1,left:0,right:0,room:0});
  assert.deepEqual(blinkMix(0,0,0,0,0),{both:0,left:0,right:0,room:1});
  for(const held of [0,.2,.5,.9,1]){
    const m=blinkMix(.85,.6,.75,.5,held);
    assert.ok(m.room>=0 && m.both+Math.max(m.left,m.right)<=1);
  }
});
