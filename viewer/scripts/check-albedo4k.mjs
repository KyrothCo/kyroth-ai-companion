import sharp from 'sharp';
import fs from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(import.meta.dirname,'../..'), dir=root+'/textures/albedo4k/';
const catalog=JSON.parse(fs.readFileSync(dir+'index.json'));
const rows=['Source,Color map,Resolution,Alpha coverage error'];
const seen=new Set();
for(const [key,file] of Object.entries(catalog)){
  const dst=dir+file;
  const {width:w,height:h}=await sharp(dst).metadata();
  assert.equal(Math.max(w,h),4096,key);
  let error='';
  if(key.startsWith('wardrobe/')&&!seen.has(file)){
    const src=root+'/textures/'+key;
    const {width,height}=await sharp(src).metadata();
    assert.equal(width*h,height*w,key);
    const alpha=async f=>sharp(f).resize(192,192,{fit:'fill'}).ensureAlpha().extractChannel('alpha').raw().toBuffer();
    const [a,b]=await Promise.all([alpha(src),alpha(dst)]);
    error=a.reduce((sum,val,i)=>sum+Math.abs(val-b[i]),0)/(255*a.length);
    assert.ok(error<.01,key+' mask error '+error);
  }
  seen.add(file);
  rows.push([key,file,w+'x'+h,error].join(','));
}
fs.writeFileSync(resolve(import.meta.dirname,'../out/albedo4k.csv'),rows.join('\n'));
console.log(seen.size,'unique images',rows.length-1,'bindings');
