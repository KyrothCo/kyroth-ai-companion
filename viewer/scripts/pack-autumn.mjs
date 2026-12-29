import fs from 'node:fs'
import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url))
const wardrobe=JSON.parse(fs.readFileSync(root+'wardrobe.json','utf8'))
const looks={
 Sylvia:{'002_01_Tops':'wine'},
 Sylvia_bodysuit_pants:{Onepiece:'merino',Bottoms:'denim'},
 Sylvia_bodysuit_skirt:{Onepiece:'merino'},
 Sylvia_casual_short:{Tops:'olive',Onepiece:'midnight'},
 Sylvia_casual_skirt:{'003_01_Tops':'cocoa',Onepiece:'midnight'},
 Sylvia_casual:{Tops:'chestnut',Bottoms:'denim'},
 Sylvia_comfy:{Onepiece:'midnight'},
 Sylvia_dress_jacket:{'005_01_Tops':'mocha'},
 Sylvia_hoodie:{Tops:'oat'}
}
const labels={wine:'Wine cable knit',merino:'Black merino',denim:'Faded denim',olive:'Olive ribbon',cocoa:'Cocoa cable knit',midnight:'Midnight rib',chestnut:'Chestnut knit',mocha:'Mocha check',oat:'Oat knit'}
fs.mkdirSync(root+'textures/autumn',{recursive:true})
for(const [model,parts] of Object.entries(looks)){
 const file=model+'.vrm',config=wardrobe.models[file]
 const b=fs.readFileSync(root+'model/'+file),end=20+b.readUInt32LE(12)
 const g=JSON.parse(b.toString('utf8',20,end))
 for(const [name,list] of Object.entries(config.textureVariants)){
  config.textureVariants[name]=list.filter(v=>v.collection!=='Autumn')
  const id=Object.entries(parts).find(([part])=>name.includes(part))?.[1]
  if(!id||list.some(v=>v.replaces))continue
  const mat=g.materials.find(m=>m.name.split(' ')[0]===name)
  const image=g.images[g.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source]
  const view=g.bufferViews[image.bufferView],offset=end+8+(view.byteOffset||0)
  const original=sharp(b.subarray(offset,offset+view.byteLength))
  const {width,height}=await original.metadata()
  const map='autumn/'+id+'.webp'
  // Preserve the source VRM's alpha byte for byte. All RGB comes from one complete ImageGen export.
  const alpha=await original.ensureAlpha().extractChannel(3).raw().toBuffer()
  const rgb=await sharp(root+'src/assets/autumn/'+id+'.png').removeAlpha().resize(width,height,{fit:'fill'}).raw().toBuffer()
  await sharp(rgb,{raw:{width,height,channels:3}}).joinChannel(alpha,{raw:{width,height,channels:1}}).webp({quality:93,alphaQuality:100}).toFile(root+'textures/'+map)
  const check=await sharp(root+'textures/'+map).ensureAlpha().extractChannel(3).raw().toBuffer()
  if(!alpha.equals(check))throw Error('Alpha mismatch: '+map)
  config.textureVariants[name].push({label:labels[id],collection:'Autumn',default:true,map,shadeMultiply:map})
  console.log(file,id)
 }
}
fs.writeFileSync(root+'wardrobe.json',JSON.stringify(wardrobe,null,2)+'\n')
