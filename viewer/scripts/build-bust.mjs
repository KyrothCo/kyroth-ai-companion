import fs from 'node:fs';
import sharp from 'sharp';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..');
const source=fs.readFileSync(root+'/model/Sylvia_comfy.vrm');
const size=source.readUInt32LE(12),doc=JSON.parse(source.subarray(20,20+size));
const blocks=doc.bufferViews.map(v=>source.subarray(28+size+(v.byteOffset||0),28+size+(v.byteOffset||0)+v.byteLength));
const width={MAT4:16,SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function read(id){
  const a=doc.accessors[id],n=width[a.type],block=blocks[a.bufferView];
  const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  if(!Type||a.sparse||doc.bufferViews[a.bufferView].byteStride)throw Error('Unexpected layout '+id);
  const values=new Type(block.buffer,block.byteOffset+(a.byteOffset||0),n*a.count);
  return Array.from({length:a.count},(_,i)=>Array.from(values.subarray(i*n,(i+1)*n)));
}
function write(id,rows){
  const a=doc.accessors[id],Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  const data=new Type(rows.flat());
  const bufferView=blocks.push(Buffer.from(data.buffer))-1;
  doc.bufferViews.push({buffer:0,byteOffset:0,byteLength:data.byteLength});
  Object.assign(a,{bufferView,byteOffset:0,count:rows.length});
  if(a.min||a.max){
    a.min=rows[0].map(()=>Infinity);a.max=a.min.map(()=>-Infinity);
    data.forEach((v,i)=>{const j=i%a.min.length;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v)});
  }
}
// Slice in bind space. Split triangles at each plane and keep the four strongest influences.
function trim(primitives,planes){
  const attrs=primitives[0].attributes;
  const fields=Object.entries(attrs).map(([key,id])=>[key,read(id)]);
  const vertices=fields[0][1].map((_,i)=>Object.fromEntries(fields.map(([key,rows])=>[key,rows[i]])));
  const used=new Map(),kept=[];
  const index=v=>{if(!used.has(v))used.set(v,used.size);return used.get(v)};
  function split(a,b,t){
    const v={},bones=new Map();
    for(const [key] of fields)v[key]=a[key].map((x,j)=>x+(b[key][j]-x)*t);
    for(const [p,w] of [[a,1-t],[b,t]])p.JOINTS_0.forEach((k,j)=>bones.set(k,(bones.get(k)||0)+w*p.WEIGHTS_0[j]));
    const best=[...bones].sort((a,b)=>b[1]-a[1]).slice(0,4);
    while(best.length<4)best.push([0,0]);
    const sum=best.reduce((s,b)=>s+b[1],0);
    v.JOINTS_0=best.map(b=>b[0]);v.WEIGHTS_0=best.map(b=>b[1]/sum);
    const len=Math.hypot(...v.NORMAL)||1;v.NORMAL=v.NORMAL.map(x=>x/len);
    return v;
  }
  for(const p of primitives){
    const ids=read(p.indices).flat(),out=[];
    for(let i=0;i<ids.length;i+=3){
      let poly=ids.slice(i,i+3).map(j=>vertices[j]);
      for(const plane of planes){
        const next=[];
        poly.forEach((a,j)=>{
          const b=poly[(j+1)%poly.length],da=plane(a.POSITION),db=plane(b.POSITION);
          if(da>=0)next.push(a);
          if(da*db<0)next.push(split(a,b,da/(da-db)));
        });
        poly=next;
      }
      for(let j=2;j<poly.length;j++)out.push(index(poly[0]),index(poly[j-1]),index(poly[j]));
    }
    if(out.length){write(p.indices,out.map(x=>[x]));kept.push(p)}
  }
  for(const [key,id] of Object.entries(attrs))write(id,[...used.keys()].map(v=>v[key]));
  return kept;
}
const torso=doc.meshes[1],planes=[([,y])=>y-1.14,([x])=>.42-x,([x])=>.42+x];
torso.primitives=[...trim(torso.primitives.slice(0,1),planes),...trim(torso.primitives.slice(1),planes)];
// Keep the original tapered ends, compressing the length below the nape.
const hair=doc.meshes[2].primitives[0].attributes.POSITION;
write(hair,read(hair).map(([x,y,z])=>[x,y<1.51?1.51+(y-1.51)*.38:y,z]));
const top=torso.primitives.at(-1).attributes;
const positions=read(top.POSITION);
const strap=new Set(read(torso.primitives.at(-1).indices).flat());
for(const i of strap){
  const p=positions[i],ease=Math.max(0,Math.min(1,(p[1]-1.32)/.065));
  p[2]*=1+.043*ease;
  p[1]+=.001*ease;
}
// Ease the trapezius below the choker, fading out before the jaw and arm.
function smooth(a,b,v){
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)));
  return t*t*(3-2*t);
}
function shoulder([x,y,z]){
  const u=Math.abs(x);
  const blend=smooth(1.37,1.455,y)*(1-smooth(1.485,1.507,y));
  const neck=blend*(1-smooth(.041,.12,u));
  const slope=blend*(.68+.32*smooth(.025,.078,u))*(1-smooth(.075,.198,u));
  return [x*(1-.085*neck),y-.010*slope,z*(1-.055*neck-.027*slope)];
}
const skin=torso.primitives[0].attributes.POSITION;
const rest=read(skin);
// Shape a vertical neck with continuous cross sections. Keep the jaw,
// shoulder straps, bind weights and painted band at their original heights.
function shapeNeck(points,indices,normals){
  const lookup=new Map(),nodes=[];
  const ids=points.map((p,i)=>{
    const key=p.map(v=>Math.round(v*1e6)).join(',');
    if(!lookup.has(key)){
      lookup.set(key,nodes.length);
      nodes.push({p,axis:normals[i],neighbors:new Set(),normal:[0,0,0]});
    }
    return lookup.get(key);
  });
  for(const node of nodes){
    const [x,y,z]=node.p;
    // The jaw seam rises toward the nape. End the straight section at
    // that sloping boundary instead of flaring at a single horizontal row.
    const jaw=1.515+.032*smooth(.005,.072,-z);
    const w=smooth(1.442,1.46,y)*(1-smooth(jaw-.005,jaw,y))*(1-smooth(.045,.064,Math.abs(x)));
    if(!w)continue;
    const center=-.021,radiusX=.034,radiusZ=.039;
    const scale=Math.hypot(x/radiusX,(z-center)/radiusZ);
    if(scale<.5)continue;
    node.w=w;
    const factor=1+w*(1/scale-1);
    node.p=[x*factor,y,center+(z-center)*factor];
  }
  // Round only the collar junction, pinning all rows under the band.
  for(let i=0;i<indices.length;i+=3){
    const tri=indices.slice(i,i+3).map(j=>nodes[ids[j]]);
    for(const a of tri)for(const b of tri)if(a!==b)a.neighbors.add(b);
  }
  const collar=nodes.filter(({p:[x,y]})=>y>1.442&&y<1.46&&Math.abs(x)<.066);
  for(let step=0;step<8;step++){
    for(const n of collar){
      const [x,y]=n.p;
      const weight=smooth(1.442,1.46,y)*(1-smooth(1.454,1.46,y))*(1-smooth(.044,.066,Math.abs(x)));
      let shift=0;
      for(const q of n.neighbors)for(let k=0;k<3;k++)shift+=(q.p[k]-n.p[k])*n.axis[k];
      n.next=n.p.map((v,k)=>v+.5*weight*shift*n.axis[k]/n.neighbors.size);
      n.w=Math.max(n.w||0,weight);
    }
    for(const n of collar)n.p=n.next;
  }
  for(let i=0;i<indices.length;i+=3){
    const tri=indices.slice(i,i+3).map(j=>nodes[ids[j]]);
    const [a,b,c]=tri.map(n=>n.p);
    const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]);
    for(const n of tri)for(let k=0;k<3;k++){
      const j=(k+1)%3,l=(k+2)%3;
      n.normal[k]+=u[j]*v[l]-u[l]*v[j];
    }
  }
  ids.forEach((id,i)=>{
    const {normal,w}=nodes[id],len=Math.hypot(...normal);
    if(!w||!len)return;
    const n=normals[i].map((v,k)=>v*(1-w)+normal[k]*w/len);
    normals[i]=n.map(v=>v/Math.hypot(...n));
  });
  return ids.map(id=>nodes[id].p);
}
const bodyNormal=torso.primitives[0].attributes.NORMAL;
const normals=read(bodyNormal);
// Shorten the visible neck by 6 mm without shifting the head or hair rig.
// Use the same lift on the garment so the straps stay seated.
function liftShoulders([x,y,z]){
  const lift=.006*smooth(1.36,1.43,y)*(1-smooth(1.46,1.51,y))*(1-smooth(.12,.21,Math.abs(x)));
  return [x,y+lift,z];
}
write(skin,shapeNeck(rest.map(shoulder),read(torso.primitives[0].indices).flat(),normals).map(liftShoulders));
write(bodyNormal,normals);
for(const i of strap){
  const p=positions[i]=shoulder(positions[i]);
  // Lift the inset cup-to-band seam clear of the skin on both sides.
  const side=smooth(.082,.11,Math.abs(p[0]));
  const seam=Math.exp(-(((p[2]-.056)/.034)**2+((p[1]-1.344)/.041)**2));
  p[0]+=Math.sign(p[0])*.011*side*seam;
}
write(top.POSITION,positions.map(liftShoulders));
const m=doc.materials.find(m=>m.name.includes('_EyeHighlight_'));
const img=doc.images[doc.textures[m.pbrMetallicRoughness.baseColorTexture.index].source];
blocks[img.bufferView]=await sharp(root+'/textures/portrait/EyeHighlight.webp').png().toBuffer();
img.mimeType='image/png';
doc.extensions.VRMC_vrm.meta.name='Sylvia Bust';
const ember=process.argv.includes('--ember');
if(ember){
  const {emberBob}=await import('../src/emberBob.ts');
  const {Matrix4,Vector3}=await import('three');
  const p=doc.meshes[2].primitives[0];
  const skin=doc.skins[doc.nodes.find(n=>n.mesh===2).skin];
  const rig=[],g=emberBob(rig);
  const head=doc.extensions.VRMC_vrm.humanoid.humanBones.head.node;
  const inverse=read(skin.inverseBindMatrices)[skin.joints.indexOf(head)];
  const local=new Matrix4().fromArray(inverse);
  const matrices=[inverse],ids=[head];
  for(const [i,chain] of rig.entries()){
    let parent=head,previous=new Vector3();
    const joints=chain.points.map((point,k)=>{
      const position=point.clone().applyMatrix4(local);
      const node=doc.nodes.push({name:'Ember_'+i+'_'+k,translation:position.clone().sub(previous).toArray()})-1;
      (doc.nodes[parent].children??=[]).push(node);
      parent=node;previous=position;
      if(k<2){
        ids.push(node);
        matrices.push(new Matrix4().makeTranslation(-position.x,-position.y,-position.z).multiply(local).toArray());
      }
      return {node,stiffness:chain.stiffness,dragForce:chain.dragForce,gravityPower:0,hitRadius:0};
    });
    doc.extensions.VRMC_springBone.springs.push({name:chain.group+' '+i,joints});
  }
  const ibm=doc.accessors.push({type:'MAT4',componentType:5126})-1;
  write(ibm,matrices);
  doc.nodes.find(n=>n.mesh===2).skin=doc.skins.push({joints:ids,inverseBindMatrices:ibm})-1;
  p.attributes.COLOR_0=doc.accessors.push({type:'VEC3',componentType:5126})-1;
  for(const [key,name] of Object.entries({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',COLOR_0:'color',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'})){
    const {count,itemSize,array}=g.attributes[name];
    write(p.attributes[key],Array.from({length:count},(_,i)=>Array.from(array.slice(i*itemSize,(i+1)*itemSize))));
  }
  doc.meshes[2].primitives=g.groups.map(({start,count},i)=>{
    const indices=i?doc.accessors.push({type:'SCALAR',componentType:5125})-1:p.indices;
    write(indices,Array.from(g.index.array.slice(start,start+count),x=>[x]));
    const material=i?doc.materials.length:p.material;
    const name='Ember Bob - '+g.userData.sections[i];
    doc.materials[material]={name,doubleSided:true,extensions:{KHR_materials_unlit:{}},
      pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:1}};
    return {...p,attributes:{...p.attributes},indices,material};
  });
  if(!doc.extensionsUsed.includes('KHR_materials_unlit'))doc.extensionsUsed.push('KHR_materials_unlit');
  const cap=doc.materials.find(m=>m.name.includes('_HairBack_'));
  const capImage=doc.images[doc.textures[cap.pbrMetallicRoughness.baseColorTexture.index].source];
  blocks[capImage.bufferView]=await sharp(root+'/textures/portrait/cap-Onyx.webp').png().toBuffer();
  capImage.mimeType='image/png';
  doc.extensions.VRMC_vrm.meta.name='Sylvia Bust Ember';
}
// Retain the humanoid skeleton and facial morph bindings. Drop unused binary geometry.
const access=new Set();
for(const mesh of doc.meshes)for(const p of mesh.primitives){
  access.add(p.indices);Object.values(p.attributes).forEach(x=>access.add(x));
  for(const t of p.targets||[])Object.values(t).forEach(x=>access.add(x));
}
for(const s of doc.skins)access.add(s.inverseBindMatrices);
if(doc.animations?.length)throw Error('Unexpected animation tracks');
const order=[...access],remap=i=>order.indexOf(i);
doc.accessors=order.map(i=>doc.accessors[i]);
for(const mesh of doc.meshes)for(const p of mesh.primitives){
  p.indices=remap(p.indices);
  for(const t of [p.attributes,...(p.targets||[])])for(const k in t)t[k]=remap(t[k]);
}
for(const s of doc.skins)s.inverseBindMatrices=remap(s.inverseBindMatrices);
const views=[],parts=[],seen=new Map();let length=0;
for(const item of [...doc.images,...doc.accessors,...doc.accessors.flatMap(a=>a.sparse?[a.sparse.indices,a.sparse.values]:[])]){
  const id=item.bufferView;if(id===undefined)continue;
  if(!seen.has(id)){
    const b=blocks[id],pad=Buffer.alloc((4-b.length%4)%4);
    seen.set(id,views.length);views.push({...doc.bufferViews[id],byteOffset:length,byteLength:b.length});
    parts.push(b,pad);length+=b.length+pad.length;
  }
  item.bufferView=seen.get(id);
}
doc.bufferViews=views;doc.buffers[0].byteLength=length;
const json=Buffer.from(JSON.stringify(doc)),padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const header=Buffer.from(source.subarray(0,20)),bin=Buffer.alloc(8);
header.writeUInt32LE(28+padded.length+length,8);header.writeUInt32LE(padded.length,12);
bin.writeUInt32LE(length);bin.write('BIN\0',4);
fs.writeFileSync(ember?root+'/viewer/out/Sylvia_Ember.vrm':root+'/model/Sylvia_bust.vrm',Buffer.concat([header,padded,bin,...parts]));
