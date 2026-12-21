import sharp from 'sharp';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..');
const wardrobe=JSON.parse(await readFile(resolve(root,'wardrobe.json'),'utf8'));
const path=f=>resolve(root,'textures',f);
const clamp=v=>Math.max(0,Math.min(255,Math.round(v)));
for(const [model,config] of Object.entries(wardrobe.models)){
 for(const [slot,options] of Object.entries(config.textureVariants)){
  const noir=options.find(v=>v.label.startsWith('Noir'));
  const gothic=options.find(v=>v.label.startsWith('Gothic'));
  if(!noir||!gothic||!(/Shoes/.test(slot)||['Gothic · Corset','Gothic · Satin ribbon'].includes(gothic.label)))continue;
  if(!/Shoes/.test(slot)&&!['Sylvia_casual_skirt.vrm','Sylvia_dress_jacket.vrm'].includes(model))continue;
  const {data,info}=await sharp(path(noir.map)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:w,height:h}=info;
  const n=await sharp(path(noir.normalMap)).removeAlpha().raw().toBuffer();
  const pattern=await sharp(resolve(root,'src/assets/images/fabric_ginkgo.png')).resize(w,h,{fit:'cover'}).greyscale().raw().toBuffer();
  const seed=createHash('sha256').update(model+slot).digest();
  const at=(x,y)=>pattern[((y+seed[0]+h)%h)*w+(x+seed[1]+w)%w];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=y*w+x,i=j*4;
    if(!data[i+3])continue;
    const relief=(/004_01_Shoes/.test(slot)?.24:1)*Math.max(-.5,Math.min(1,(at(x,y)-178)/62));
    const dark=1-Math.min(1,data[i]/175);
    for(let c=0;c<3;c++)data[i+c]=clamp(data[i+c]*(.92+.24*relief)+dark*([9,7,17][c]+[20,19,26][c]*relief));
    const nx=n[3*j]-128+.47*(at(x-1,y)-at(x+1,y));
    const ny=n[3*j+1]-128+.47*(at(x,y+1)-at(x,y-1));
    const nz=n[3*j+2]-128,scale=127/Math.max(1,Math.hypot(nx,ny,nz));
    n[3*j]=clamp(128+nx*scale);n[3*j+1]=clamp(128+ny*scale);n[3*j+2]=clamp(128+nz*scale);
  }
  const write=(pixels,channels,file)=>sharp(pixels,{raw:{width:w,height:h,channels}}).png().toFile(path(file));
  await write(data,4,gothic.map);await write(n,3,gothic.normalMap);
  console.log(model,gothic.label);
 }
}

