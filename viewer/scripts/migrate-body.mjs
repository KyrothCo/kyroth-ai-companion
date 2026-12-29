import fs from "node:fs";
import * as T from "three";

const { smoothstep, lerp } = T.MathUtils;
// Front-view landmarks from the 768px reference. The floor is row 730.
// Each row maps source bind height to an image row and local radii.
const profile = [
  [0,730,1.36,1.38,-.04], [.10,689,1.23,1.26,-.04],
  [.18,659,1.16,1.09,-.045], [.25,620,1.17,1.09,-.045],
  [.34,583,1.43,1.19,-.05], [.40,556,1.41,1.19,-.05],
  [.46,534,1.35,1.1,-.048], [.55,508,1.42,1.12,-.035],
  [.58,496,1.41,1.12,-.027], [.615,483,1.20,1.05,-.012],
  [.65,471,1.11,1.01,0], [.73,443,1.10,1.005,0],
  [.83,411,1.06,.985,0], [.94,377,.976,.977,0],
  [1.03,354,.956,.96,0], [1.10,334,.958,.98,0],
  [1.17,312,.972,.985,.015], [1.23,292,1,1.035,.03],
  [1.276,271,1.02,1.08,.04], [1.31,259,1.08,1.12,.045],
  [1.35,245,1.13,1.13,.04], [1.44,212,1.075,1.09,.035],
  [1.525,177,1.05,1.08,0], [1.565,157,.96,1.02,0],
  [1.60,148.71,1.02,1.02,-.025],
];

function sample(i,t,k) {
  const a=profile[i-1], b=profile[i];
  const l=profile[Math.max(0,i-2)], r=profile[Math.min(profile.length-1,i+1)];
  const h=b[0]-a[0];
  const da=h*(b[k]-l[k])/(b[0]-l[0]), db=h*(r[k]-a[k])/(r[0]-a[0]);
  return lerp(a[k],b[k],t*t*(3-2*t)) + t*(1-t)*((1-t)*da-t*db);
}

function sculpt(p) {
  const {x,y,z}=p, u=Math.abs(x), side=Math.sign(x);
  if(y>=1.60 && u<.155) return head(p);
  let i=1;
  while(i<profile.length-1 && y>profile[i][0]) i++;
  const t=(y-profile[i-1][0])/(profile[i][0]-profile[i-1][0]);
  const centre=sample(i,t,4);
  const axis=side*.076*(1-smoothstep(y,.75,.94));
  p.set(axis+(x-axis)*sample(i,t,2),(730-sample(i,t,1))/388,centre+(z-centre)*sample(i,t,3));
  // Keep the knee medial to the calf and the ankle in line with the heel.
  p.x+=side*(.008*(1-smoothstep(y,.43,.6))-.006*Math.exp(-(((y-.64)/.117)**2)));
  p.z+=.014*Math.exp(-(((y-.41)/.15)**2))-.009*Math.exp(-(((y-.65)/.09)**2));
  p.z-=.009*Math.exp(-(((y-1.068)/.13)**2))*smoothstep(-z,.02,.1);
  const arm=smoothstep(u,.087,.166)*smoothstep(y,1.44,1.49);
  if(arm>0) {
    const radius=1.135+.215*(1-smoothstep(u,.25,.39))+.16*Math.exp(-(((u-.49)/.05)**2));
    const reach=.147+(Math.min(.531,u)-.105)*1.015+1.075*Math.max(0,u-.531);
    p.x=lerp(p.x,side*reach,arm);
    p.y=lerp(p.y,1.425+(y-1.525)*radius,arm);
    p.z=lerp(p.z,-.017+(z+.017)*radius,arm);
  }
  // Blend the front of the rib cage into the upper chest. Apply the same
  // continuous field to skin, clothing and spring pivots.
  const front=smoothstep(z,.012,.089)*(1-smoothstep(u,.12,.155));
  const bell=(a,r)=>Math.exp(-((a/r)**2));
  const fullness=bell(y-1.423,.052)*bell(u-.063,.047);
  p.z+=front*(.008*fullness-.007*bell(y-1.378,.031)
    +.004*bell(y-1.477,.046)*bell(u-.055,.07));
  p.x-=x*front*(.105*bell(y-1.395,.048)+.036*bell(y-1.465,.05));
  p.y+=front*(.008*bell(y-1.386,.038)+.004*bell(y-1.429,.05))
    *smoothstep(u,.027,.116);
  // Fan out the fingertips beyond the knuckles, carrying the pivots with them.
  if (u>.59 && y>1.44) {
    const fan=smoothstep(u,.59,.68);
    p.z+=(z+.022)*.62*fan;
    p.y-=.006*fan;
  }
  return p;
}

const headScale = 1.02;
function head(p) {
  p.x *= headScale;
  p.y = (1.75) + (p.y - 1.8468926)*headScale;
  p.z = (p.z+.025)*headScale-.025;
  return p;
}
const fit = sculpt;


// Add clearance to the footwear shell independently of the foot and toe rig.
function fitShoe(p) {
  sculpt(p);
  const collar=smoothstep(p.y,.065,.159);
  const axis=Math.sign(p.x)*.083;
  p.x=axis+(p.x-axis)*lerp(1.27,1.12,collar);
  p.z=.025+(p.z-.025)*lerp(1.115,1.045,collar);
  p.y*=lerp(1.25,1.035,collar);
  return p;
}

const root = new URL("../../", import.meta.url);
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const checkpoint="5da9787710d3d0ec788f3974f6f3fc1b73ba6779";
function original(file) {
  return execFileSync("git",["show",checkpoint+":model/"+file],{cwd:root,maxBuffer:128*1024*1024});
}
function parse(bytes) {
  const length=bytes.readUInt32LE(12);
  const g=JSON.parse(bytes.toString("utf8",20,20+length));
  const bin=bytes.subarray(length+28);
  function data(i){
    const a=g.accessors[i], v=g.bufferViews[a.bufferView];
    const size={SCALAR:1,VEC2:2,VEC4:4,VEC3:3,MAT4:16}[a.type];
    const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
    assert(size && Type && !v.byteStride && !a.sparse);
    return new Type(bin.buffer,bin.byteOffset+v.byteOffset+(a.byteOffset||0),size*a.count);
  }
  const body=g.meshes[1].primitives.find(p=>g.materials[p.material].name.includes("Body_00_SKIN"));
  const names=g.skins[1].joints.map(i=>g.nodes[i].name);
  return {g,bin,data,body,names,length};
}
const donor=parse(original("Sylvia_175.vrm"));
const faces=donor.data(donor.body.indices);
const ids=[...new Set(faces)], compact=new Map(ids.map((id,i)=>[id,i]));
const donorRest=new Map(donor.names.map((name,i)=>[name,new T.Matrix4().fromArray(donor.data(donor.g.skins[1].inverseBindMatrices),16*i).invert()]));
const files=fs.readdirSync(new URL("model/",root)).filter(f=>/^Sylvia.*\.vrm$/.test(f)&&f!=="Sylvia_175.vrm");
assert.equal(files.length,9);
for(const file of files) {
  if(!process.argv.includes("--verify")) migrate(file);
  const model=parse(fs.readFileSync(new URL("model/"+file,root)));
  const {g,body,data,names}=model;
  const source=parse(original(file));
  assert.deepEqual(g.materials,source.g.materials);
  assert.deepEqual(g.extensions.VRMC_vrm.expressions,source.g.extensions.VRMC_vrm.expressions);
  assert.deepEqual(data(body.indices),Uint32Array.from(faces,id=>compact.get(id)));
  for(const [key,index] of Object.entries(donor.body.attributes)){
    const src=donor.data(index),dst=data(body.attributes[key]),n=dst.length/ids.length;
    ids.forEach((id,i)=>{
      for(let k=0;k<n;k++){
        const a=src[id*n+k],b=dst[i*n+k];
        assert(key==="JOINTS_0"?donor.names[a]===names[b]:a===b);
      }
    });
  }
  const matrices=[];
  function walk(i,parent=new T.Matrix4()){
    const node=g.nodes[i];
    const m=parent.clone().multiply(new T.Matrix4().compose(new T.Vector3(...(node.translation??[0,0,0])),new T.Quaternion(...(node.rotation??[0,0,0,1])),new T.Vector3(...(node.scale??[1,1,1]))));
    matrices[i]=m;
    for(const child of node.children??[])walk(child,m);
  }
  walk(0);
  for(const skin of g.skins) skin.joints.forEach((id,i)=>{
    const product=matrices[id].clone().multiply(new T.Matrix4().fromArray(data(skin.inverseBindMatrices),16*i));
    assert(product.elements.every((x,k)=>Math.abs(x-(k%5===0?1:0))<.00001));
  });
  console.log(file,"verified",ids.length,"vertices");
}
function migrate(file){
const bytes=original(file);
const {g,bin,data,body,names,length}=parse(bytes);
const vrm=g.extensions.VRMC_vrm;
const rise=g.nodes[vrm.humanoid.humanBones.hips.node].translation[1]-1.12102032;
function align(p){p.y-=rise*smoothstep(p.y,0,.12);return p;}
function bounds(i) {
  const box = new T.Box3().setFromArray(data(i));
  Object.assign(g.accessors[i],{min:box.min.toArray(),max:box.max.toArray()});
}
// Preserve the rest rotations. Re-express each new pivot in its parent's frame.
const matrices=[], headNodes=new Set();
function joint(id,parent=new T.Matrix4(),nextParent=parent,isHead=false) {
  const node=g.nodes[id];
  isHead ||= id===vrm.humanoid.humanBones.head.node;
  if(isHead) headNodes.add(id);
  const world=parent.clone().multiply(new T.Matrix4().compose(
    new T.Vector3(...(node.translation??[0,0,0])),
    new T.Quaternion(...(node.rotation??[0,0,0,1])),
    new T.Vector3(...(node.scale??[1,1,1]))));
  const point=new T.Vector3().setFromMatrixPosition(world);
  const next=world.clone().setPosition((isHead?head:fit)(align(point)));
  if(donorRest.has(node.name)) point.setFromMatrixPosition(donorRest.get(node.name));
  next.setPosition(point);
  node.translation=point.applyMatrix4(nextParent.clone().invert()).toArray();
  matrices[id]=next;
  for(const child of node.children??[]) joint(child,world,next,isHead);
}
joint(0);
for(const skin of g.skins) {
  const inverse=data(skin.inverseBindMatrices);
  skin.joints.forEach((id,i)=>matrices[id].clone().invert().toArray(inverse,16*i));
}
for(const collider of g.extensions.VRMC_springBone.colliders) {
  if(!headNodes.has(collider.node)) continue;
  for(const shape of Object.values(collider.shape)) {
    shape.radius*=headScale;
    for(const k of ["offset","tail"]) if(shape[k]) shape[k]=shape[k].map(x=>x*headScale);
  }
}
vrm.lookAt.offsetFromHeadBone=vrm.lookAt.offsetFromHeadBone.map(x=>x*headScale);
for(const mesh of g.meshes) {
  const first=mesh.primitives[0], attr=first.attributes;
  const xyz=data(attr.POSITION), normals=data(attr.NORMAL);
  const portrait=new Set(), shoes=new Set();
  for(const prim of mesh.primitives) {
    if(/_Shoes_/.test(g.materials[prim.material].name))
      for(const id of data(prim.indices)) shoes.add(id);
    if(prim.attributes.POSITION!==attr.POSITION) throw Error("Unexpected mesh split");
    if(mesh!==g.meshes[1] || /Glasses|HairBack/.test(g.materials[prim.material].name))
      for(const id of data(prim.indices)) portrait.add(id);
  }
  const p=new T.Vector3(), normal=new T.Vector3();
  const axes=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)];
  for(let j=0;j<xyz.length;j+=3) {
    align(p.fromArray(xyz,j));
    if(portrait.has(j/3)) head(p);
    else {
      // Transform the original smooth normals by the local inverse transpose.
      const warp=shoes.has(j/3)?fitShoe:fit;
      const d=axes.map(axis=>warp(p.clone().addScaledVector(axis,.0001))
        .sub(warp(p.clone().addScaledVector(axis,-.0001))));
      const m=new T.Matrix3().getNormalMatrix(new T.Matrix4().makeBasis(...d));
      normal.fromArray(normals,j).applyNormalMatrix(m).toArray(normals,j);
      warp(p);
    }
    p.toArray(xyz,j);
  }
  bounds(attr.POSITION);
  for(const target of first.targets??[]) {
    const delta=data(target.POSITION);
    for(let j=0;j<delta.length;j++) delta[j]*=headScale;
    bounds(target.POSITION);
  }
}
// Reuse the matching UV cuts from Sylvia's wardrobe, embedded for offline use.
const chunks=[bin];
function append(bytes){
  const start=g.buffers[0].byteLength;
  const pad=Buffer.alloc((4-bytes.length%4)%4);
  chunks.push(bytes,pad);
  g.buffers[0].byteLength+=bytes.length+pad.length;
  return g.bufferViews.push({buffer:0,byteOffset:start,byteLength:bytes.length})-1;
}
function attribute(array,type){
  const a={type,componentType:array instanceof Float32Array?5126:array instanceof Uint16Array?5123:5125,
    count:array.length/(Number(type.at(-1))||1),bufferView:append(Buffer.from(array.buffer,array.byteOffset,array.byteLength))};
  if(type==="VEC3"){
    const box=new T.Box3().setFromArray(array);
    a.min=box.min.toArray();a.max=box.max.toArray();
  }
  return g.accessors.push(a)-1;
}
body.attributes={};
for(const [key,index] of Object.entries(donor.body.attributes)){
  const src=donor.data(index),type=donor.g.accessors[index].type,n=Number(type.at(-1));
  const dst=new src.constructor(ids.length*n);
  ids.forEach((id,i)=>{
    for(let k=0;k<n;k++){
      const value=src[id*n+k];
      const mapped=key==="JOINTS_0"?names.indexOf(donor.names[value]):value;
      assert(Number.isFinite(mapped)&& (key!=="JOINTS_0"||mapped>=0));
      dst[i*n+k]=mapped;
    }
  });
  body.attributes[key]=attribute(dst,type);
}
body.indices=attribute(Uint32Array.from(faces,id=>compact.get(id)),"SCALAR");
const mat=g.materials[body.material],ref=donor.g.materials[donor.body.material];
const view=donor.g.bufferViews[donor.g.images[donor.g.textures[ref.normalTexture.index].source].bufferView];
const normalImage=g.images[g.textures[mat.normalTexture.index].source];
normalImage.bufferView=append(donor.bin.subarray(view.byteOffset,view.byteOffset+view.byteLength));
normalImage.mimeType="image/png";
g.asset.extras={...g.asset.extras,sylviaBody:175};
const json=Buffer.from(JSON.stringify(g));
const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.from(bytes.subarray(0,20)), binary=Buffer.from(bytes.subarray(20+length,28+length));
header.writeUInt32LE(28+padded.length+g.buffers[0].byteLength,8);
header.writeUInt32LE(padded.length,12);
binary.writeUInt32LE(g.buffers[0].byteLength,0);
fs.writeFileSync(new URL("model/"+file,root),Buffer.concat([header,padded,binary,...chunks]));


}
