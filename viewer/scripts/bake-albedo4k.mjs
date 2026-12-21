import sharp from 'sharp';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..'), dir=root+'/textures/albedo4k/',art=root+'/src/assets/images/';
fs.mkdirSync(dir,{recursive:true});
const manifest={},jobs=new Map(),models=JSON.parse(fs.readFileSync(root+'/wardrobe.json')).models;
function add(key,name,b){
 const type=/Face_00_SKIN/.test(name)?'face':/HairBack/.test(name)?'cap':/Hair_00/.test(name)?'hair':/Body_00_SKIN/.test(name)?'body':/Shoes/.test(name)?'leather':/Tops|Onepiece/.test(name)?'ginkgo':'twill';
 const id=type+'-'+createHash('sha256').update(b).digest('hex').slice(0,16)+'.webp';
 manifest[key]=id;jobs.set(id,{type,b});
}
for(const [file,config] of Object.entries(models)){
 const b=fs.readFileSync(root+'/model/'+file),len=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+len));
 for(const m of g.materials){
  const name=m.name.split(' ')[0];
  if(!/_SKIN|_HAIR|_CLOTH/.test(name))continue;
  const v=g.bufferViews[g.images[g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source].bufferView];
  const start=28+len+(v.byteOffset||0);
  add(file+'/'+name,name,b.subarray(start,start+v.byteLength))
 }
}
for(const config of Object.values(models))for(const [name,vs] of Object.entries(config.textureVariants))for(const v of vs)add(v.map,name,fs.readFileSync(root+'/textures/'+v.map));
fs.writeFileSync(dir+'index.json',JSON.stringify(manifest,null,2));
const tiles={};
for(const [type,file] of Object.entries({hair:'strand-detail.png',body:'skin-detail.png',leather:'fabric_calfskin_leather_1797345603053.jpg',ginkgo:'fabric_ginkgo.png',twill:'fabric_pearl_twill.png'})){
 const tile=await sharp(art+file).resize(1024,1024).removeAlpha().greyscale().raw().toBuffer();
 const avg=tile.reduce((a,b)=>a+b,0)/tile.length;
 tiles[type]={tile,avg}
}
const tasks=[...jobs];let done=0;
async function worker(){
 while(tasks.length){
  const [id,{type,b}]=tasks.shift();
  if(fs.existsSync(dir+id))continue;
  const {data,info}=await sharp(b).resize(4096,4096,{fit:'inside'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:w,height:h}=info;
  const portrait=['face','hair','cap'].includes(type);
  const paint=portrait?await sharp(art+(type==='face'?'face':'hair')+'-paint.png').resize(w,h,{fit:'fill'}).removeAlpha().raw().toBuffer():null;
  const {tile,avg}=tiles[type==='cap'?'hair':type==='face'?'body':type];
  const strength=type==='body'||type==='face'?.32:type==='hair'||type==='cap'?.46:.39;
  const mix=type==='cap'?.47:type==='face'?.85:.93;
  for(let y=0;y<h;y++){
   const row=((y&1024)?1023-(y&1023):y&1023)*1024;
   for(let x=0;x<w;x++){
    const j=y*w+x,i=j*4;
    if(!data[i+3])continue;
    const noise=(tile[row+((x&1024)?1023-(x&1023):x&1023)]-avg)*strength;
    for(let k=0;k<3;k++){
     const c=paint?data[i+k]*(1-mix)+paint[j*3+k]*mix:data[i+k];
     data[i+k]=Math.max(0,Math.min(255,Math.round(c+noise*(.22+.78*c/255))));
    }
   }
  }
  await sharp(data,{raw:info}).webp({quality:94,alphaQuality:100,effort:0}).toFile(dir+id);
  console.log(++done,jobs.size,id)
 }
}
await Promise.all([worker(),worker(),worker()]);
