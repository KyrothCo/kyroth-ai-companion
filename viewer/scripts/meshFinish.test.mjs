import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {refine,lineGarment} from '../src/meshFinish.ts';

function swatch(){
  const g=new T.PlaneGeometry(1,1);
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute([0,1,2,3,4,5,6,7,0,1,2,3,4,5,6,7],4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(Array(16).fill(.25),4));
  return g;
}
test('curved subdivision keeps UVs, expressions and normalized joint weights',()=>{
  const g=swatch();
  const delta=g.attributes.position.clone();
  delta.name='Smile';
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[delta];
  g.addGroup(0,6,0);
  const out=refine(g,.5);
  assert.equal(out.attributes.position.count,9);
  assert.equal(out.index.count,24);
  assert.equal(out.groups[0].count,24);
  assert.equal(out.morphAttributes.position[0].name,'Smile');
  assert.equal(out.morphAttributes.position[0].count,9);
  assert.equal(out.attributes.uv.count,9);
  for(let i=0;i<9;i++){
    const weights=new T.Vector4().fromBufferAttribute(out.attributes.skinWeight,i);
    assert.ok(Math.abs(weights.manhattanLength()-1)<1e-6);
  }
});
test('lining closes each open edge and maintains cloth thickness',()=>{
  const g=refine(swatch(),.5);
  lineGarment(g,.0032);
  assert.equal(g.attributes.position.count,18);
  const sides=new Map();
  for(let i=0;i<g.index.count;i+=3)for(let j=0;j<3;j++){
    const a=g.index.getX(i+j),b=g.index.getX(i+(j+1)%3);
    const edge=[a,b].sort().join('/');
    sides.set(edge,(sides.get(edge)||0)+1);
  }
  for(const count of sides.values())assert.equal(count,2);
  for(let i=0;i<9;i++)assert.ok(Math.abs(g.attributes.position.getZ(i)-g.attributes.position.getZ(i+9)-.0032)<1e-6);
});

import {cutWalls} from '../src/hem.ts';
test('a texture cut across a continuous panel has a full-depth skinned wall',()=>{
  const g=refine(swatch(),.5);
  lineGarment(g,.006);
  const mask=new Uint8ClampedArray(64*64*4).fill(255);
  assert.equal(cutWalls(g,mask,64,64).index.count,0);
  for(let y=0;y<64;y++)for(let x=32;x<64;x++)mask[(64*y+x)*4+3]=0;
  const wall=cutWalls(g,mask,64,64);
  assert.ok(wall.index.count>0);
  wall.computeBoundingBox();
  const span=wall.boundingBox.getSize(new T.Vector3());
  assert.ok(span.z>=.006&&span.x<.005&&span.y>.99);
  assert.equal(wall.attributes.position.count,wall.attributes.skinIndex.count);
});
test('lining tapers at tight opposing folds and cannot be applied twice',()=>{
  const g=new T.PlaneGeometry(.001,1);
  const {normal:n,position:p}=g.attributes;
  for(let i=0;i<p.count;i++)n.setXYZ(i,p.getX(i)<0?1:-1,0,0);
  lineGarment(g,.003);
  assert.ok(g.attributes.position.getX(0)<g.attributes.position.getX(1));
  assert.ok(g.attributes.position.getX(0)>p.getX(0));
  lineGarment(g,.003);
  assert.equal(g.attributes.position.count,8);
  assert.equal(g.userData.outerIndices,6);
});

test('UV seam midpoints coincide even when the shading normals differ',()=>{
  const g=swatch().toNonIndexed();
  g.setIndex([0,1,2,3,4,5]);
  const n=g.attributes.normal;
  n.setXYZ(1,.5,0,.866);
  n.setXYZ(2,-.5,0,.866);
  const r=refine(g,.55,true);
  const p=r.attributes.position;
  const mid=(index)=>new T.Vector3().fromBufferAttribute(p,r.index.getX(index));
  // PlaneGeometry shares the second edge of its first face with the
  // closing edge of the second face.
  assert.ok(mid(5).distanceTo(mid(14))<1e-7);
  assert.notEqual(r.index.getX(5),r.index.getX(14));
});

test('lining keeps the orientation of long narrow triangles',()=>{
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.1,0,0,.05,.0004,0],3));
  g.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,-.6,.8],3));
  g.setIndex([0,1,2]);
  lineGarment(g,.003);
  for(const d of [0,3]){
    const t=new T.Triangle().setFromAttributeAndIndices(g.attributes.position,d,d+1,d+2);
    assert.ok(t.getNormal(new T.Vector3()).z>.79);
  }
});
