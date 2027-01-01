import fs from 'node:fs';
import crypto from 'node:crypto';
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
const torso=doc.meshes[1];
// The apartment needs the original legs and footwear. Keep the old
// portrait-only clipping path available for standalone bust builds.
const cropped=process.argv.includes('--cropped') || process.argv.includes('--ember');
const BUST_CUT=cropped ? .74 : -.1;
const bodyPlanes=[([,y])=>y-BUST_CUT];
const clothesPlanes=[([,y])=>y-BUST_CUT,([x])=>.42-x,([x])=>.42+x];
if(cropped) torso.primitives=[...trim(torso.primitives.slice(0,1),bodyPlanes),...trim(torso.primitives.slice(1),clothesPlanes)];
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

// Port upper-body garments from the sibling VRMs. Each shares the 175 rig and
// base body; remap joints by bone name, trim to the bust volume and copy the
// garment material with its embedded maps.
{
  const garmentDir=root+'/viewer/scripts/garments';
  const garments=fs.readdirSync(garmentDir).filter(f=>f.endsWith('.json')).sort().flatMap(f=>{
    const spec=JSON.parse(fs.readFileSync(garmentDir+'/'+f,'utf8'));
    return (spec.items||[]).map(item=>({...item,model:spec.model}));
  });
  const Typed={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
  const Width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
  const srcCache=new Map(),samplerCache=new Map();
  const albedoMaps=JSON.parse(fs.readFileSync(root+'/textures/albedo4k/index.json','utf8'));
  function loadSource(file){
    if(srcCache.has(file))return srcCache.get(file);
    const raw=fs.readFileSync(root+'/model/'+file);
    const size=raw.readUInt32LE(12),srcDoc=JSON.parse(raw.subarray(20,20+size).toString('utf8'));
    const base=28+size;
    const srcBlocks=srcDoc.bufferViews.map(v=>raw.subarray(base+(v.byteOffset||0),base+(v.byteOffset||0)+v.byteLength));
    const src={doc:srcDoc,blocks:srcBlocks,texMap:new Map()};
    srcCache.set(file,src);
    return src;
  }
  function srcRead(src,id){
    const a=src.doc.accessors[id],n=Width[a.type],T=Typed[a.componentType];
    const block=src.blocks[a.bufferView];
    const bytes=a.count*n*T.BYTES_PER_ELEMENT;
    const copy=Buffer.alloc(bytes);
    block.copy(copy,0,a.byteOffset||0,(a.byteOffset||0)+bytes);
    const view=new T(copy.buffer,copy.byteOffset,a.count*n);
    return Array.from({length:a.count},(_,i)=>Array.from(view.subarray(i*n,(i+1)*n)));
  }
  const bustSkin=doc.skins[doc.nodes.find(n=>n.mesh===1).skin];
  const bustSlot=new Map(bustSkin.joints.map((node,slot)=>[doc.nodes[node].name||'',slot]));
  const hipsSlot=bustSlot.get('J_Bip_C_Hips')??0;
  function jointMapFor(src){
    const skin=src.doc.skins[src.doc.nodes.find(n=>n.mesh===1).skin];
    const parent=new Map();
    src.doc.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parent.set(c,i)));
    return skin.joints.map(node=>{
      let cur=node;
      while(cur!==undefined){
        const name=src.doc.nodes[cur].name;
        if(name&&bustSlot.has(name))return bustSlot.get(name);
        cur=parent.get(cur);
      }
      return hipsSlot;
    });
  }
  function importTexture(src,index,label,override){
    if(src.texMap.has(index))return src.texMap.get(index);
    const tex=src.doc.textures[index];
    const image=src.doc.images[tex.source];
    const bytes=override?Buffer.from(override.bytes):Buffer.from(src.blocks[image.bufferView]);
    const bufferView=blocks.push(bytes)-1;
    doc.bufferViews.push({buffer:0,byteOffset:0,byteLength:bytes.length});
    const imageIndex=doc.images.push({name:label,mimeType:override?override.mimeType:(image.mimeType??'image/png'),bufferView})-1;
    let samplerIndex=0;
    if(tex.sampler!==undefined&&src.doc.samplers?.[tex.sampler]){
      const key=JSON.stringify(src.doc.samplers[tex.sampler]);
      if(!samplerCache.has(key))samplerCache.set(key,doc.samplers.push({...src.doc.samplers[tex.sampler]})-1);
      samplerIndex=samplerCache.get(key);
    }
    const newIndex=doc.textures.push({sampler:samplerIndex,source:imageIndex,name:label})-1;
    src.texMap.set(index,newIndex);
    return newIndex;
  }
  function importMaterial(src,index,name,override){
    const clone=JSON.parse(JSON.stringify(src.doc.materials[index]));
    clone.name=name+' (Instance)';
    const baseTex=clone.pbrMetallicRoughness?.baseColorTexture?.index;
    (function remap(node){
      if(!node||typeof node!=='object')return;
      if(!Array.isArray(node)&&typeof node.index==='number'){
        node.index=importTexture(src,node.index,name+'_'+node.index,node.index===baseTex?override:null);
      }
      for(const v of Object.values(node))if(v&&typeof v==='object')remap(v);
    })(clone);
    return doc.materials.push(clone)-1;
  }
  function addAccessor(rows,type,componentType,minmax){
    const a={type,componentType,count:rows.length};
    if(minmax){a.min=[];a.max=[];}
    const id=doc.accessors.push(a)-1;
    write(id,rows);
    return id;
  }
  const unit=(v)=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const garmentPlanes=[
    p=>p[1]-BUST_CUT,
    p=>.42-p[0],
    p=>.42+p[0],
  ];
  const seenGeometry=new Set();
  for(const item of garments){
    const model=item.model,sourceMat=item.source,targetName=item.name;
    const src=loadSource(model);
    let prim=null,matIndex=-1;
    for(const mesh of src.doc.meshes)for(const p of mesh.primitives){
      const nm=(src.doc.materials[p.material].name||'').replace(/\s*\(Instance\)\s*$/,'');
      if(nm===sourceMat){prim=p;matIndex=p.material;break;}
    }
    if(!prim)throw Error('Missing garment source '+model+' '+sourceMat);
    const rawIndex=srcRead(src,prim.indices).map(r=>r[0]);
    const rawPos=srcRead(src,prim.attributes.POSITION);
    const geoKey=crypto.createHash('md5').update(JSON.stringify([rawPos,rawIndex])).digest('hex');
    if(seenGeometry.has(geoKey))continue;
    seenGeometry.add(geoKey);
    const jointMap=jointMapFor(src);
    const pos=srcRead(src,prim.attributes.POSITION),nor=srcRead(src,prim.attributes.NORMAL),uv=srcRead(src,prim.attributes.TEXCOORD_0);
    const ji=srcRead(src,prim.attributes.JOINTS_0),jw=srcRead(src,prim.attributes.WEIGHTS_0);
    const indices=rawIndex;
    let nextId=0;
    const vcache=new Map();
    function vertex(data){data.id=nextId++;return data;}
    const verts=pos.map((p,i)=>{
      const acc=new Map();
      for(let k=0;k<4;k++){
        const slot=jointMap[ji[i][k]]??hipsSlot;
        acc.set(slot,(acc.get(slot)||0)+jw[i][k]);
      }
      const top=[...acc].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4);
      const total=top.reduce((sum,x)=>sum+x[1],0)||1;
      const j=[0,0,0,0],w=[0,0,0,0];
      top.forEach((x,k)=>{j[k]=x[0];w[k]=x[1]/total});
      return vertex({p,n:unit(nor[i]),uv:uv[i],j,w});
    });
    function blend(a,b,t){
      const acc=new Map();
      for(let k=0;k<4;k++)if(a.w[k]>0)acc.set(a.j[k],(acc.get(a.j[k])||0)+a.w[k]*(1-t));
      for(let k=0;k<4;k++)if(b.w[k]>0)acc.set(b.j[k],(acc.get(b.j[k])||0)+b.w[k]*t);
      const top=[...acc].filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]).slice(0,4);
      const total=top.reduce((sum,x)=>sum+x[1],0)||1;
      const j=[0,0,0,0],w=[0,0,0,0];
      top.forEach((x,k)=>{j[k]=x[0];w[k]=x[1]/total});
      return {p:mix(a.p,b.p,t),n:unit(mix(a.n,b.n,t)),uv:mix(a.uv,b.uv,t),j,w};
    }
    function split(a,b,t){
      const flip=a.id>b.id;
      const key=(flip?`${b.id}:${a.id}:${(1-t).toFixed(6)}`:`${a.id}:${b.id}:${t.toFixed(6)}`);
      if(vcache.has(key))return vcache.get(key);
      const v=vertex(flip?blend(b,a,1-t):blend(a,b,t));
      vcache.set(key,v);
      return v;
    }
    const outVerts=[],outIndex=[],outMap=new Map();
    function push(v){
      if(outMap.has(v.id))return outMap.get(v.id);
      const id=outMap.size;
      outMap.set(v.id,id);
      outVerts.push(v);
      return id;
    }
    for(let i=0;i<indices.length;i+=3){
      let poly=[verts[indices[i]],verts[indices[i+1]],verts[indices[i+2]]];
      for(const plane of garmentPlanes){
        const next=[];
        for(let k=0;k<poly.length;k++){
          const a=poly[k],b=poly[(k+1)%poly.length];
          const da=plane(a.p),db=plane(b.p);
          if(da>=0)next.push(a);
          if(da*db<0)next.push(split(a,b,da/(da-db)));
        }
        poly=next;
        if(poly.length<3)break;
      }
      if(poly.length<3)continue;
      for(let k=2;k<poly.length;k++)outIndex.push(push(poly[0]),push(poly[k-1]),push(poly[k]));
    }
    if(!outIndex.length)continue;
    const rows={
      POSITION:outVerts.map(v=>{const p=liftShoulders(shoulder(v.p));return p}),
      NORMAL:outVerts.map(v=>v.n),
      TEXCOORD_0:outVerts.map(v=>v.uv),
      JOINTS_0:outVerts.map(v=>v.j),
      WEIGHTS_0:outVerts.map(v=>v.w),
    };
    let override=null;
    const baked=albedoMaps[model+'/'+sourceMat];
    const fallback=item.fallbackMap||null;
    const file=fallback?root+'/textures/'+fallback:(baked?root+'/textures/albedo4k/'+baked:null);
    if(file&&fs.existsSync(file)){
      const bytes=await sharp(file).resize(1024,1024,{fit:'inside',withoutEnlargement:true}).webp({quality:82,alphaQuality:90}).toBuffer();
      override={bytes,mimeType:'image/webp'};
    }
    const material=importMaterial(src,matIndex,targetName,override);
    doc.meshes[1].primitives.push({
      attributes:{
        POSITION:addAccessor(rows.POSITION,'VEC3',5126,true),
        NORMAL:addAccessor(rows.NORMAL,'VEC3',5126,false),
        TEXCOORD_0:addAccessor(rows.TEXCOORD_0,'VEC2',5126,false),
        JOINTS_0:addAccessor(rows.JOINTS_0,'VEC4',5123,false),
        WEIGHTS_0:addAccessor(rows.WEIGHTS_0,'VEC4',5126,false),
      },
      indices:addAccessor(outIndex.map(i=>[i]),'SCALAR',5125,false),
      material,
    });
  }
}

// Add projection to the upper cups, easing the inner slopes into the neckline.
function projection(x,y,z,skinSurface){
  const front=smooth(.055,.098,z);
  const volume=.0065*Math.exp(-((x/.093)**2+((y-1.346)/.058)**2));
  const inset=skinSurface ? (.008+.013*smooth(1.294,1.353,y))*Math.exp(-((x/.021)**2+((y-1.338)/.054)**2)):0;
  // Increase cup projection symmetrically without widening the ribcage.
  const radius=Math.hypot((Math.abs(x)-.078)*1.08,y-1.315);
  const cup=Math.exp(-(((Math.abs(x)-.060)/.070)**2+((y-1.329)/.060)**2));
  const contour=skinSurface
    ? .0017*Math.exp(-((radius/.016)**2))+.0022/(1+(radius/.0058)**3)
    : .005*Math.exp(-((radius/.034)**2));
  // Soften the short flat ledge below the neckline at the midline.
  const valley=.007*Math.exp(-((x/.012)**2+((y-1.311)/.035)**2));
  const inner=.004*Math.exp(-(((Math.abs(x)-.030)/.022)**2+((y-1.31)/.04)**2));
  return front*(volume+inset+.014*cup+contour+inner-valley);
}

// Distribute fullness below the apex. The fold rolls back into the torso
// as depth decreases, leaving the ribcage and shoulder anchors fixed.
function lowerCup(x,y,z){
  const lateral=Math.exp(-(((x*x-.059**2)/.010)**2));
  const weight=lateral*smooth(.078,.133,z)*smooth(1.235,1.279,y);
  const down=-.009*weight*Math.exp(-(((y-1.291)/.046)**2));
  const out=.013*weight*Math.exp(-(((y-1.305)/.052)**2));
  // Round the lower arc, fading to zero above the apex and at the ribs.
  const roll=weight*Math.exp(-(((y-1.292)/.027)**2));
  // Carry the outer arc around the flank rather than concentrating
  // all the added projection near the front of the cup.
  const flank=smooth(.034,.102,Math.abs(x))*(1-smooth(.106,.148,Math.abs(x)));
  const wrap=.011*flank*smooth(.045,.110,z)*Math.exp(-(((y-1.310)/.051)**2));
  return [down-.006*roll,out+.0045*roll+wrap];
}
// Round the outer silhouette in the projected frame. Leave the inner
// neckline and the arm sockets fixed, tapering back towards the apex.
function sideArc(x,y,z){
  const side=smooth(.054,.096,Math.abs(x))*(1-smooth(.134,.161,Math.abs(x)));
  const arc=Math.exp(-(((z-.160)/.038)**2+((y-1.310)/.054)**2));
  return Math.sign(x)*.011*side*arc*smooth(.062,.103,z);
}
// Garments share the broad increase only. Transform normals by the inverse
// transpose of the local deformation so UV seams keep their original shading.
const shaped=new Set();
for(const {attributes:a} of torso.primitives){
  if(shaped.has(a.POSITION))continue;
  shaped.add(a.POSITION);
  const points=read(a.POSITION),directions=read(a.NORMAL);
  function delta(x,y,z){
    const [down,out]=lowerCup(x,y,z);
    const taper=.0035*smooth(.061,.084,Math.abs(x))*smooth(.118,.149,z)
      *Math.exp(-(((y-1.320)/.036)**2));
    const depth = out + projection(x,y,z,a.POSITION===skin) - taper;
    // Roll the underside into the band in projected space. The same
    // displacement field keeps the fitted top outside the body.
    const Y = y + down, Z = z + depth;
    const lower = smooth(1.221,1.252,Y) * (1-smooth(1.270,1.305,Y))
      * (1-smooth(.085,.144,Math.abs(x)));
    const drop = .014 * lower * smooth(.095,.129,Z) * (1-smooth(.136,.185,Z));
    const fill = .007 * lower * smooth(.093,.134,Z) * (1-smooth(.148,.186,Z));
    // Clearance for the knit over the lower arc during idle motion.
    const knit = a.POSITION === top.POSITION
      ? lower * smooth(.125,.157,Z) : 0;
    return [down-drop-.003*knit,depth+fill+.002*knit];
  }
  let changed=false;
  points.forEach(([x,y,z],i)=>{
    const [down,out]=delta(x,y,z);
    const Y=y+down,Z=z+out,side=sideArc(x,Y,Z);
    if(Math.abs(out)+Math.abs(down)+Math.abs(side)<1e-7)return;
    changed=true;
    const h=.00001;
    function derivative(dx,dy,dz){
      const plus=delta(x+dx,y+dy,z+dz),minus=delta(x-dx,y-dy,z-dz);
      return plus.map((d,k)=>(d-minus[k])/(2*h));
    }
    const [yx,zx]=derivative(h,0,0);
    const [yy,zy]=derivative(0,h,0);
    const [yz,zz]=derivative(0,0,h);
    const det=(1+yy)*(1+zz)-yz*zy;
    if(!(det>0))throw Error('Folded bust deformation at '+points[i]);
    const [u,v,w]=directions[i];
    const ny=((1+zz)*v-zy*w)/det,nz=((1+yy)*w-yz*v)/det;
    // Apply the second inverse transpose in the new coordinate frame.
    const xx=(sideArc(x+h,Y,Z)-sideArc(x-h,Y,Z))/(2*h);
    const xy=(sideArc(x,Y+h,Z)-sideArc(x,Y-h,Z))/(2*h);
    const xz=(sideArc(x,Y,Z+h)-sideArc(x,Y,Z-h))/(2*h);
    if(!(1+xx>0))throw Error('Folded side arc at '+points[i]);
    const nx=(u-ny*yx-nz*zx)/(1+xx);
    const n=[nx,ny-nx*xy,nz-nx*xz],len=Math.hypot(...n);
    points[i][0]+=side;
    if(len)directions[i]=n.map(c=>c/len);
    points[i][1]+=down;
    points[i][2]+=out;
  });
  if(changed){write(a.POSITION,points);write(a.NORMAL,directions)}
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
fs.writeFileSync(ember?root+'/viewer/out/Sylvia_Ember.vrm':process.argv.includes('--cropped')?root+'/model/Sylvia_portrait.vrm':root+'/model/Sylvia_bust.vrm',Buffer.concat([header,padded,bin,...parts]));
