import {test} from "node:test";
import assert from "node:assert/strict";
import {Group,Mesh,PerspectiveCamera,BoxGeometry,Vector3} from "three";
import {roomSightline} from "../src/roomCamera.ts";

test("room cutaways follow the camera and preserve hidden prop state",()=>{
  const room=new Group(), camera=new PerspectiveCamera();
  const face=new Vector3(0,1.6,0);
  const add=(x,y,z)=>{
    const prop=new Mesh(new BoxGeometry(.3,.3,.3));
    prop.position.set(x,y,z);
    room.add(prop);
    return prop;
  };
  const wall=add(0,1.6,1), lamp=add(0,1.6,2), back=add(0,1.6,-1);
  const side=add(2,1.6,0), floor=add(0,-.1,1);
  lamp.visible=false;
  const clear=roomSightline(room);
  camera.position.set(0,1.6,2);
  clear(camera,face);
  assert.equal(wall.layers.test(camera.layers),false);
  assert.equal(lamp.layers.test(camera.layers),false);
  assert.ok(back.layers.test(camera.layers)&&side.layers.test(camera.layers)&&floor.layers.test(camera.layers));
  camera.position.set(2,1.6,0);
  clear(camera,face);
  assert.ok(wall.layers.test(camera.layers)&&lamp.layers.test(camera.layers));
  assert.equal(lamp.visible,false);
  assert.equal(side.layers.test(camera.layers),false);
  side.position.z=1;
  clear(camera,face);
  assert.ok(side.layers.test(camera.layers));
});
