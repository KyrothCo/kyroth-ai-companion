import sharp from 'sharp';
import fs from 'node:fs';
import { resolve } from 'node:path';

const dir=resolve(import.meta.dirname,'../../textures/studio-cloth');
const index=JSON.parse(fs.readFileSync(dir+'/index.json','utf8'));
fs.mkdirSync(dir+'/thumbs',{recursive:true});
for(const file of new Set(Object.entries(index).filter(([key])=>key.startsWith('wardrobe/')).map(([,file])=>file))){
  await sharp(dir+'/'+file).resize(256,256,{fit:'inside'}).webp({quality:87}).toFile(dir+'/thumbs/'+file);
}
