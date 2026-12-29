import fs from 'node:fs';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';


const root=resolve(import.meta.dirname,'../..');
const dir=root+'/textures/studio-cloth/';
const src=root+'/src/assets/wardrobe-uv/';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const jobs=read(src+'materials.json');
const index=read(dir+'index.json');
fs.mkdirSync(dir+'thumbs',{recursive:true});
const catalog=read(root+'/textures/albedo4k/index.json');

const hash=buf=>createHash('sha256').update(buf).digest('hex');

function bounds(data,w,h,stride){
  let left=w,top=h,right=-1,bottom=-1;
  for(let i=0;i<w*h;i++)if(data[(i+1)*stride-1]>32){
    const x=i%w,y=Math.floor(i/w);
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
  }
  assert.ok(right>left && bottom>top,'Empty UV art');
  return {left,top,width:right-left+1,height:bottom-top+1};
}

// Bleed only generated RGB into registration gaps and the texture gutter.
// Coverage is copied from the VRM, including antialiased edges.
function bleed(data,w,h){
  const q=new Int32Array(w*h);
  let count=0;
  for(let j=0;j<w*h;j++)if(data[j*4+3]>=64)q[count++]=j;
  assert.ok(count);
  for(let j=0;j<count;j++){
    const k=q[j];
    function fill(d){
      if(data[d*4+3]>=64)return;
      data[d*4]=data[k*4];data[d*4+1]=data[k*4+1];data[d*4+2]=data[k*4+2];data[d*4+3]=255;
      q[count++]=d;
    }
    if(k%w)fill(k-1);
    if(k%w<w-1)fill(k+1);
    if(k>=w)fill(k-w);
    if(k<w*(h-1))fill(k+w);
  }
}

async function pack({keys,source:painting},art){
  const source=sharp(root+'/textures/albedo4k/'+catalog[keys[0]]);
  const {width:w,height:h}=await source.metadata();
  const alpha=await source.ensureAlpha().extractChannel('alpha').raw().toBuffer();
  const box=bounds(alpha,w,h,1);
  const {data,info}=await sharp(art).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const area=bounds(data,info.width,info.height,4);
  const pixels=await sharp(art).ensureAlpha().extract(area).resize(box.width,box.height,{fit:'fill'}).raw().toBuffer();
  let total=0,hit=0;
  for(let y=0;y<box.height;y++)for(let x=0;x<box.width;x++){
    if(alpha[(y+box.top)*w+x+box.left]<=32)continue;
    total++;
    if(pixels[(y*box.width+x)*4+3]>=64)hit++;
  }
  bleed(pixels,box.width,box.height);
  const out=Buffer.alloc(w*h*4);
  for(let y=0;y<box.height;y++)pixels.copy(out,((y+box.top)*w+box.left)*4,y*box.width*4,(y+1)*box.width*4);
  for(let k=0;k<alpha.length;k++)out[4*k+3]=alpha[k];
  const file='uv-'+hash(out).slice(0,16)+'.webp';
  await sharp(out,{raw:{width:w,height:h,channels:4}}).webp({quality:95,alphaQuality:100,smartSubsample:true,effort:2}).toFile(dir+file);
  const check=await sharp(dir+file).ensureAlpha().extractChannel('alpha').raw().toBuffer();
  assert.ok(alpha.equals(check),file);
  if(keys.some(k=>k.startsWith('wardrobe/')))await sharp(dir+file).resize(256,256,{fit:'inside'}).webp({quality:92}).toFile(dir+'thumbs/'+file);
  for(const key of keys)index[key]=file;
  console.log(painting,file,'coverage before bleed:',(100*hit/total).toFixed(1)+'%');
}

for(const job of jobs){
  await pack(job,fs.readFileSync(src+job.source));
}
assert.equal(new Set(jobs.map(job=>index[job.keys[0]])).size,jobs.length,'Duplicate garment paintings');
fs.writeFileSync(dir+'index.json',JSON.stringify(index,null,2)+'\n');
