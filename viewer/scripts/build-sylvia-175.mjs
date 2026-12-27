import fs from "node:fs";
import sharp from "sharp";
import { nap } from "./lib/textiles.mjs";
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
const bytes = fs.readFileSync(new URL("model/Sylvia_comfy.vrm",root));
const length = bytes.readUInt32LE(12);
const g = JSON.parse(bytes.toString("utf8",20,20+length));
const bin = bytes.subarray(length+28);
const vrm = g.extensions.VRMC_vrm;
vrm.meta.name = "Sylvia 175";
function data(i) {
  const a=g.accessors[i], v=g.bufferViews[a.bufferView];
  const size={SCALAR:1,VEC2:2,VEC4:4,VEC3:3,MAT4:16}[a.type];
  const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
  if(!size || !Type || v.byteStride || a.sparse) throw Error("Unexpected Comfy layout");
  return new Type(bin.buffer,bin.byteOffset+v.byteOffset+(a.byteOffset||0),size*a.count);
}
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
  const next=world.clone().setPosition((isHead?head:fit)(point));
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
    p.fromArray(xyz,j);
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
// Bake curved subdivision into the skinned body. Reuse the viewer's seam
// stitching and joint interpolation, leaving facial expression indices intact.
{
  const {refine}=await import("../src/meshFinish.ts");
  const parts=g.meshes[1].primitives;
  const attrs=parts[0].attributes;
  const names={POSITION:"position",NORMAL:"normal",TEXCOORD_0:"uv",JOINTS_0:"skinIndex",WEIGHTS_0:"skinWeight"};
  const geo=new T.BufferGeometry();
  for(const [key,id] of Object.entries(attrs))
    geo.setAttribute(names[key],new T.BufferAttribute(data(id),Number(g.accessors[id].type.at(-1))));
  geo.setIndex(parts.flatMap(pr=>Array.from(data(pr.indices))));
  const fine=refine(geo,.92,true);
  const p=fine.attributes.position, n=fine.attributes.normal;
  const tris=fine.index.array;
  const adjacent=new Map();
  const bodyEnd=g.accessors[parts[0].indices].count*4;
  // Weld neighbors across UV splits for fairing only. Project the correction
  // onto the surface normal to avoid sliding UVs or moving joint pivots.
  const keys=Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)].join(","));
  for(let j=0;j<bodyEnd;j+=3)for(let k=0;k<3;k++){
    const key=keys[tris[j+k]];
    if(!adjacent.has(key)) adjacent.set(key,new Set());
    adjacent.get(key).add(tris[j+(k+1)%3]).add(tris[j+(k+2)%3]);
  }
  const offset=new Map(), v=new T.Vector3(), avg=new T.Vector3(), normal=new T.Vector3();
  for(let j=0;j<bodyEnd;j++){
    const i=tris[j], key=keys[i];
    if(!offset.has(key)){
      v.fromBufferAttribute(p,i);
      const {x,y}=v;
      const amount=smoothstep(y,.19,.30)*(1-smoothstep(y,1.46,1.5))*
        (y<.82?.66:Math.abs(x)>.57?.20:.46);
      const ids=adjacent.get(key);
      avg.setScalar(0);
      for(const id of ids)avg.add(normal.fromBufferAttribute(p,id));
      avg.divideScalar(ids.size).sub(v);
      normal.fromBufferAttribute(n,i);
      offset.set(key,normal.clone().multiplyScalar(T.MathUtils.clamp(avg.dot(normal)*amount,-.0025,.0025)));
    }
  }
  for(const i of new Set(tris.subarray(0,bodyEnd))){
    v.fromBufferAttribute(p,i).add(offset.get(keys[i]));
    p.setXYZ(i,v.x,v.y,v.z);
  }
  // Fair each layer separately, sharing corrections across coincident UVs.
  let startIndex=0;
  for(const part of parts) {
    const end=startIndex+4*g.accessors[part.indices].count;
    const faces=tris.subarray(startIndex,end);
    startIndex=end;
    if(!/Body_00_SKIN|Onepiece_00_CLOTH_02/.test(g.materials[part.material].name)) continue;
    const region=new Map();
    for(const i of new Set(faces)){
      const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
      const blend=smoothstep(z,.018,.072)*(1-smoothstep(x,.117,.148))*
        smoothstep(y,1.198,1.263)*(1-smoothstep(y,1.396,1.46));
      if(!blend) continue;
      if(!region.has(keys[i])) region.set(keys[i],{ids:[],near:new Set(),blend,delta:new T.Vector3()});
      region.get(keys[i]).ids.push(i);
    }
    for(let j=0;j<faces.length;j+=3)for(let k=0;k<3;k++){
      region.get(keys[faces[j+k]])?.near.add(faces[j+(k+1)%3]).add(faces[j+(k+2)%3]);
    }
    // Preserve open neckline edges and strap seams.
    for(const entry of region.values()) {
      if(entry.near.size<5) entry.blend*=.16;
    }
    for(let step=0;step<6;step++){
      for(const {ids,near,blend,delta} of region.values()){
        delta.setScalar(0);
        for(const i of near)delta.add(v.fromBufferAttribute(p,i));
        delta.divideScalar(near.size).sub(v.fromBufferAttribute(p,ids[0]))
          .multiplyScalar(.45*blend).clampLength(0,.00085);
      }
      for(const {ids,delta} of region.values())for(const i of ids){
        v.fromBufferAttribute(p,i).add(delta);
        p.setXYZ(i,v.x,v.y,v.z);
      }
    }
    for(const {ids,delta} of region.values())delta.setScalar(0);
    const edge=new T.Vector3();
    for(let j=0;j<faces.length;j+=3){
      const [a,b,c]=faces.subarray(j,j+3);
      v.fromBufferAttribute(p,a);
      normal.fromBufferAttribute(p,b).sub(v).cross(edge.fromBufferAttribute(p,c).sub(v));
      for(const i of [a,b,c])region.get(keys[i])?.delta.add(normal);
    }
    for(const {ids,delta,blend} of region.values())for(const i of ids){
      normal.fromBufferAttribute(n,i).lerp(delta.normalize(),blend*.85).normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);
    }
  }
  function replace(id,array){
    const a=g.accessors[id], bytes=Buffer.from(array.buffer,array.byteOffset,array.byteLength);
    const old=g.bufferViews[a.bufferView];
    a.count=array.length/(Number(a.type.at(-1))||1);
    a.byteOffset=0;
    a.bufferView=g.bufferViews.push({...old,byteOffset:g.buffers[0].byteLength,byteLength:bytes.length})-1;
    chunks.push(bytes);
    g.buffers[0].byteLength+=bytes.length;
    if(a.type==="VEC3" && a.min){
      const box=new T.Box3().setFromArray(array);
      a.min=box.min.toArray();a.max=box.max.toArray();
    } else {delete a.min;delete a.max;}
  }
  for(const [key,id] of Object.entries(attrs))replace(id,fine.attributes[names[key]].array);
  // Bake warm joint and knuckle tones into the portable skin material.
  const tint=new Float32Array(p.count*3).fill(1);
  for(const i of new Set(tris.subarray(0,bodyEnd))){
    const u=Math.abs(p.getX(i)), y=p.getY(i);
    const spot=(d,r)=>Math.exp(-(d*d)/(r*r));
    const warmth=spot(y-.63,.055)*smoothstep(p.getZ(i),-.04,.045)
      +spot(y-1.41,.06)*(spot(u-.355,.049)+.65*spot(u-.63,.045)+.6*spot(u-.147,.05));
    tint[i*3+1]-=.135*warmth;
    tint[i*3+2]-=.105*warmth;
  }
  const color=g.accessors.push({type:"VEC3",componentType:5126,bufferView:g.accessors[attrs.NORMAL].bufferView})-1;
  parts[0].attributes.COLOR_0=color;
  replace(color,tint);
  let start=0;
  for(const pr of parts){
    const end=start+4*g.accessors[pr.indices].count;
    replace(pr.indices,new Uint32Array(tris.subarray(start,end)));
    start=end;
  }
}

for(const [index,style] of [[13,"soft"],[14,"seoul"],[15,"soft"]]) {
  const material=g.materials[index];
  const name=material.name.split(" ")[0];
  const pattern=fs.readFileSync(new URL("textures/wardrobe/Sylvia_comfy/"+style+"_"+name+".png",root));
  // Bake a pearl jersey material on the wardrobe panel UVs. Carry the cut
  // coverage in alpha so MToon importers can render it without studio assets.
  const {data:coverage,info}=await sharp(pattern).extractChannel(3).raw().toBuffer({resolveWithObject:true});
  const {width,height}=info;
  const panels=index===13 ? await sharp(pattern).extractChannel(0).raw().toBuffer() : null;
  const rgba=Buffer.alloc(width*height*4);
  for(let i=0;i<coverage.length;i++) {
    const x=i%width, y=Math.floor(i/width);
    const rib = Math.cos(x*1.1)*2 + nap(x,y)*6;
    const fold = index===14 ? 5*Math.cos(x*.078+y*.012) : 0;
    const value=panels ? 179 + panels[i]*.29 + nap(x,y)*3 : (index===13?222:index===14?239:246)+rib+fold;
    rgba.set([value,value-2,value+1,coverage[i]],4*i);
  }
  const png=await sharp(rgba,{raw:{width,height,channels:4}}).png({palette:true,colours:96}).toBuffer();
  const image=g.images[g.textures[material.pbrMetallicRoughness.baseColorTexture.index].source];
  const view=g.bufferViews[image.bufferView];
  view.byteOffset=g.buffers[0].byteLength;
  view.byteLength=png.length;
  chunks.push(png, Buffer.alloc((4-png.length%4)%4));
  g.buffers[0].byteLength+=png.length+chunks.at(-1).length;

}
{
  // Blend a fine tangent-space relief into the existing face and body normals.
  for(const material of [g.materials[3],g.materials[8]]) {
    const texture=g.textures[material.normalTexture.index];
    const image=g.images[texture.source];
    const view=g.bufferViews[image.bufferView];
    const source=bin.subarray(view.byteOffset,view.byteOffset+view.byteLength);
    const {data:rgb,info}=await sharp(source).removeAlpha().raw().toBuffer({resolveWithObject:true});
    const {width,height}=info;
    for(let i=0;i<width*height;i++) {
      const x=i%width,y=Math.floor(i/width);
      const nx=(rgb[i*3]-128+5*(nap(x+1,y)-nap(x-1,y)))/127;
      const ny=(rgb[i*3+1]-128+5*(nap(x,y+1)-nap(x,y-1)))/127;
      const nz=(rgb[i*3+2]-128)/127;
      const scale=127/(Math.hypot(nx,ny,nz)||1);
      rgb[i*3]=Math.round(128+nx*scale);
      rgb[i*3+1]=Math.round(128+ny*scale);
      rgb[i*3+2]=Math.round(128+nz*scale);
    }
    const png=await sharp(rgb,{raw:{width,height,channels:3}}).png().toBuffer();
    image.mimeType="image/png";
    view.byteOffset=g.buffers[0].byteLength;
    view.byteLength=png.length;
    chunks.push(png,Buffer.alloc((4-png.length%4)%4));
    g.buffers[0].byteLength+=png.length+chunks.at(-1).length;
  }
}
const json=Buffer.from(JSON.stringify(g));
const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.from(bytes.subarray(0,20)), binary=Buffer.from(bytes.subarray(20+length,28+length));
header.writeUInt32LE(28+padded.length+g.buffers[0].byteLength,8);
header.writeUInt32LE(padded.length,12);
binary.writeUInt32LE(g.buffers[0].byteLength,0);
fs.writeFileSync(new URL("model/Sylvia_175.vrm",root),Buffer.concat([header,padded,binary,...chunks]));

