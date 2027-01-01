import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {Object3D, Vector3} from "three";
import {ROOM_SPOTS} from "../src/room.ts";
import {createWander} from "../src/wander.ts";

test("all room destinations preserve avatar offsets and resolve arrival clips", () => {
  const root = new Object3D();
  root.position.set(.02,-.8,.04);
  const origin = root.position.clone();
  const clips = [];
  const walker = createWander(root, name => clips.push(name), () => {});
  for (const spot of ROOM_SPOTS) {
    walker.move(spot.id);
    for (let i=0;i<400;i++) walker.step(1/30,false);
    assert.ok(root.position.distanceTo(new Vector3(...spot.position).add(origin)) < .001);
    assert.ok(spot.poses.includes(clips.at(-1)));
    for (const name of [...spot.poses,"walk.vrma"])
      assert.ok(existsSync(new URL("../../animations/"+name,import.meta.url)),name);
  }
  walker.reset();
  assert.deepEqual(root.position,origin);
  assert.equal(clips.at(-1),"idle.vrma");
});

test("wandering only starts after the enabled wait and reset stops the walk", () => {
  const root = new Object3D();
  const clips = [];
  const walker = createWander(root,name=>clips.push(name),()=>{});
  for(let i=0;i<300;i++) walker.step(1/30,false);
  assert.equal(clips.length,0);
  for(let i=0;i<200;i++) walker.step(1/30,true);
  assert.equal(clips[0],"walk.vrma");
  walker.reset();
  walker.step(1/30,false);
  assert.equal(root.position.length(),0);
});

test("only walk and quiet idles are scheduled",()=>{
  for(const spot of ROOM_SPOTS) assert.deepEqual(spot.poses,["idle.vrma","idle_5.vrma"]);
});
