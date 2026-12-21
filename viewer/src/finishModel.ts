import {trackHem} from "./hem.ts";
import * as T from 'three';
import {refine,lineGarment} from './meshFinish.ts';
import catalog from '../../textures/albedo4k/index.json';

export function hdPath(key:string){
  const file=(catalog as Record<string,string>)[key];
  return file ? 'albedo4k/'+file : key;
}
export async function finishModel(root:T.Object3D,file:string,url:(key:string)=>string){
  const images=new Map<string,Promise<HTMLImageElement>>();
  const pending:Promise<void>[]=[];
  const seen=new Set<T.Texture>();
  root.traverse(obj=>{
    const mesh=obj as T.SkinnedMesh;
    if(!mesh.isSkinnedMesh||!mesh.geometry.index)return;
    const materials=[mesh.material].flat() as any[];
    const name=materials[0].name.split(' ')[0];
    const key=file+'/'+name;
    if(!(key in catalog))return;
    const cloth=/_CLOTH/.test(name);
    const original=mesh.geometry;
    const next=refine(original,cloth?.55:/Hair/.test(name)?.67:.38);
    if(cloth){
      lineGarment(next,/Shoe/.test(name)?.003:.006);
      trackHem(root,mesh);
    }
    mesh.geometry=next;
    original.dispose();
    const path=hdPath(key);
    if(!images.has(path))images.set(path,new T.ImageLoader().loadAsync(url(path)));
    for(const mat of materials){
      if(cloth&&!/outline/i.test(mat.name))finishCutout(mat);
      const map=mat.map as T.Texture;
      if(!map||seen.has(map))continue;
      seen.add(map);
      pending.push(images.get(path)!.then(img=>{
        map.image=img;
        map.needsUpdate=true;
        if(mat.shadeMultiplyTexture&&mat.shadeMultiplyTexture!==map){
          mat.shadeMultiplyTexture.image=img;
          mat.shadeMultiplyTexture.needsUpdate=true;
        }
      }));
    }
  });
  await Promise.all(pending);
}

// A painted cutout can end within a triangle. Shade its folded edge in map
// space as well as the physical side walls along the actual mesh boundaries.
function finishCutout(mat:T.Material){
  mat.alphaToCoverage=true;
  const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey;
  mat.customProgramCacheKey=()=>key.call(mat)+"|foldedHem";
  mat.onBeforeCompile=(shader,renderer)=>{
    prior.call(mat,shader,renderer);
    // Centre coverage at the same alpha used to construct the physical hem.
    shader.fragmentShader=shader.fragmentShader.replace("#include <alphatest_fragment>",`
      #ifdef USE_ALPHATEST
        float hemWidth = clamp(fwidth(diffuseColor.a)*0.65,0.001,0.49);
        diffuseColor.a = smoothstep(alphaTest-hemWidth,alphaTest+hemWidth,diffuseColor.a);
        if(diffuseColor.a<=0.0) discard;
      #endif
    `).replace("col += totalEmissiveRadiance;",`
      #ifdef USE_MAP
        vec2 stepUV = clamp(fwidth(mapUv)*1.25,vec2(0.001),vec2(0.004));
        vec2 dxHem = vec2(stepUV.x,0.0);
        vec2 dyHem = vec2(0.0,stepUV.y);
        float across = min(texture2D(map,mapUv+dxHem).a, texture2D(map,mapUv-dxHem).a);
        float alongHem = min(texture2D(map,mapUv+dyHem).a, texture2D(map,mapUv-dyHem).a);
        float binding = 1.0-smoothstep(0.12,0.84,min(across,alongHem));
        col *= mix(1.0,0.60,binding);
      #endif
      col += totalEmissiveRadiance;`);
  };
  mat.needsUpdate=true;
}
