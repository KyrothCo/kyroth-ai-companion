import test from 'node:test';
import assert from 'node:assert/strict';
import {deleteLook, saveLook, suggestedLookName, updateLook} from '../src/looks.ts';

test('look presets support basic CRUD', () => {
  let looks = {};
  looks = saveLook(looks, 'Noir', {exposure: 1});
  assert.equal(looks.Noir.exposure, 1);

  looks = saveLook(looks, 'Soft', {exposure: 2});
  looks = updateLook(looks, 'Noir', 'Noir', {exposure: 1.5});
  assert.equal(looks.Noir.exposure, 1.5);

  looks = updateLook(looks, 'Noir', 'Gothic', {exposure: 1.5});
  assert.equal(looks.Noir, undefined);
  assert.equal(looks.Gothic.exposure, 1.5);

  looks = deleteLook(looks, 'Soft');
  assert.deepEqual(Object.keys(looks), ['Gothic']);
});

test('look preset names are validated and collisions rejected', () => {
  const looks = {A: {x: 1}, B: {x: 2}};
  assert.throws(() => saveLook(looks, '   ', {}), /Enter a look name/);
  assert.throws(() => updateLook(looks, 'A', 'B', {}), /already exists/);
  assert.throws(() => deleteLook(looks, 'Missing'), /not found/);
  assert.equal(suggestedLookName({A: {}, B: {}, 'Look 3': {}}), 'Look 4');
});
