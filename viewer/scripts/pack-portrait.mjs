import sharp from 'sharp';
import fs from 'node:fs';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..');
const dir=root+'/textures/portrait/',art=root+'/src/assets/portrait/';
fs.mkdirSync(dir,{recursive:true});
const model=fs.readFileSync(root+'/model/Sylvia.vrm');
const length=model.readUInt32LE(12),doc=JSON.parse(model.subarray(20,20+length));
const names=['FaceMouth','EyeIris','EyeHighlight','Face','EyeWhite','FaceBrow','FaceEyelash','FaceEyeline',null,'GlassesLowFrame','GlassesLowLens','HairBack','Hair'];
function original(i){
  const m=doc.materials.find(m=>m.name.includes('_'+names[i]+'_'));
  const t=doc.textures[m.pbrMetallicRoughness.baseColorTexture.index];
  const v=doc.bufferViews[doc.images[t.source].bufferView],start=28+length+(v.byteOffset||0);
  return model.subarray(start,start+v.byteLength);
}
const save=(image,name)=>image.webp({quality:96,alphaQuality:100,smartSubsample:true}).toFile(dir+name+'.webp');
function bounds(data,w,h,left,right){
  let l=right,r=left,t=h,b=0;
  for(let y=0;y<h;y++)for(let x=left;x<right;x++)if(data[(y*w+x)*4+3]>32){
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  if(l>=r||t>=b)throw Error('Empty artwork');
  return {left:l,top:t,width:r-l+1,height:b-t+1};
}
async function map(src,i,name){
  const ref=original(i);
  const {data:uv,info:{width:w,height:h}}=await sharp(ref).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const alpha=await sharp(ref).ensureAlpha().extractChannel(3).raw().toBuffer();
  if([1,5,6,7].includes(i)){
    const {data,info}=await sharp(src).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const out=Buffer.alloc(w*h*4);
    for(let side=0;side<2;side++){
      const region=bounds(data,info.width,info.height,Math.floor(side*info.width/2),Math.floor((side+1)*info.width/2));
      const box=bounds(uv,w,h,side*w/2,(side+1)*w/2);
      const pixel=await sharp(src).extract(region).ensureAlpha().resize(box.width,box.height,{fit:'fill'}).raw().toBuffer();
      for(let y=0;y<box.height;y++)pixel.copy(out,4*((y+box.top)*w+box.left),4*y*box.width,4*(y+1)*box.width);
    }
    // Extend each painted island through the UV gutter before restoring coverage.
    const q=new Int32Array(w*h);let count=0;
    for(let j=0;j<w*h;j++)if(out[j*4+3]>50)q[count++]=j;
    for(let j=0;j<count;j++){
      const k=q[j];
      for(const d of [k-1,k+1,k-w,k+w]){
        if(d<0||d>=w*h||out[d*4+3]>50)continue;
        out.copy(out,d*4,k*4,k*4+3);out[d*4+3]=255;q[count++]=d;
      }
    }
    for(let j=0;j<w*h;j++)out[4*j+3]=alpha[j];
    await save(sharp(out,{raw:{width:w,height:h,channels:4}}),name);
  }else if(i===2){
    // The highlight is painted on black. Convert its matte to straight alpha.
    const data=await sharp(src).ensureAlpha().resize(w,h,{fit:'fill'}).raw().toBuffer();
    for(let k=0;k<data.length;k+=4){
      const peak=Math.max(data[k],data[k+1],data[k+2]);
      data[k+3]=Math.round(data[k+3]*Math.max(0,peak-24)/231);
      if(peak)for(let j=k;j<k+3;j++)data[j]=Math.round(255*data[j]/peak);
    }
    await save(sharp(data,{raw:{width:w,height:h,channels:4}}),name);
  }else{
    const rgb=await sharp(src).removeAlpha().resize(w,h,{fit:'fill'}).raw().toBuffer();
    await save(sharp(rgb,{raw:{width:w,height:h,channels:3}}).joinChannel(alpha,{raw:{width:w,height:h,channels:1}}),name);
  }
}
for(const file of fs.readdirSync(art).filter(f=>f.endsWith('.png')&&(!process.argv[2]||f===process.argv[2]+'.png'))){
  const src=art+file,id=file.replace('.png','');
  if(id.startsWith('hair-')){
    const image=await sharp(src).resize(1536,1024,{fit:'fill'}).png().toBuffer();
    await save(sharp(image).extract({left:4,top:0,width:500,height:1024}).resize(512,1024,{fit:'fill'}),id);
    // Allow for drift in the cap perimeter. Keep the VRM hairline and UV alpha.
    const cap=await sharp(image).extract({left:512+132,top:158,width:760,height:686}).extend({left:132,right:132,top:158,bottom:180,extendWith:'copy'}).png().toBuffer();
    await map(cap,11,id.replace('hair-','cap-'));
  }else if(id.startsWith('iris-'))await map(src,1,id);
  else if(id.startsWith('ink-'))await save(sharp(src).trim({threshold:8}).resize(768,512,{fit:'inside'}),id);
  else await map(src,names.indexOf(id),id);
}
