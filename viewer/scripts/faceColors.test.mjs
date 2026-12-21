import test from 'node:test';
import assert from 'node:assert/strict';
import {lipMask,faceColors} from '../src/faceColors.ts';

test('lip tint fades symmetrically without affecting surrounding skin',()=>{
  assert.equal(lipMask(240,364),1);
  assert.equal(lipMask(240,350),0);
  assert.equal(lipMask(240,377),0);
  assert.equal(lipMask(208,364),0);
  const edge=lipMask(265,364);
  assert.ok(edge>0&&edge<1);
  assert.equal(edge,lipMask(215,364));
  assert.ok(faceColors.iris.Brown);
});
