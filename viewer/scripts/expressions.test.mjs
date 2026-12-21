import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {CUSTOM_EXPRESSIONS} from '../src/expressions.ts';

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
