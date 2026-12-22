import {trackHem} from "./hem.ts";
import * as T from 'three';
import {refine,lineGarment,fitGarment} from './meshFinish.ts';
import catalog from '../../textures/albedo4k/index.json';

export function hdPath(key:string){
  const file=(catalog as Record<string,string>)[key];
  return file ? 'albedo4k/'+file : key;
}
export async function finishModel(root:T.Object3D,file:string,url:(key:string)=>string){
  const images=new Map<string,Promise<HTMLImageElement>>();
  const pending:Promise<void>[]=[];
  const seen=new Set<T.Texture>();
  let face:T.BufferGeometry,body:T.BufferGeometry;
  root.traverse(obj=>{
    const mesh=obj as T.SkinnedMesh;
    if(!mesh.isSkinnedMesh||!mesh.geometry.index)return;
    const materials=[mesh.material].flat() as any[];
    const name=materials[0].name.split(' ')[0];
    const key=file+'/'+name;
    if(!(key in catalog))return;
    const cloth=/_CLOTH/.test(name);
    const original=mesh.geometry;
    const next=refine(original,cloth?.55:/Hair/.test(name)?.67:.38,cloth);
    if(cloth){
      fitGarment(next,file,name);
      lineGarment(next,/Shoe/.test(name)?.0015:.003);
      trackHem(root,mesh);
    }
    mesh.geometry=next;
    if(name.includes('_Face_00_SKIN'))face=next;
    if(name.includes('_Body_00_SKIN'))body=next;
    original.dispose();
    const path=hdPath(key);
    if(!images.has(path))images.set(path,new T.ImageLoader().loadAsync(url(path)));
    for(const mat of materials){
      const map=mat.map as T.Texture;
      if(cloth&&!/outline/i.test(mat.name)){
        // These exports extend beyond the finished lapels and leg openings.
        const guard=name.startsWith('N00_011_03_Bottoms') || /^Sylvia_dress_jacket\.vrm\/N00_00[25]_01_Tops|^Sylvia_(casual_short|hoodie)\.vrm\/N00_001_02_Bottoms/.test(key);
        if(guard)mesh.userData.cutBoundary=map;
        finishCutout(mat,guard?map:undefined);
      }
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
  if(face&&body)markJaw(face,body);
  await Promise.all(pending);
}

// Measure in rest space so the blend follows skinning and facial expressions.
function markJaw(face:T.BufferGeometry,body:T.BufferGeometry){
  const f=face.attributes.position,b=body.attributes.position;
  const point=new T.Vector3(),seam:T.Vector3[]=[];
  const ids=new Set(face.index!.array);
  let chin=Infinity;
  for(const i of ids)chin=Math.min(chin,f.getY(i));
  const key=(p:T.Vector3)=>[p.x,p.y,p.z].map(x=>Math.round(x*1e5)).join(',');
  const jaw=new Set<string>();
  for(const i of ids)if(f.getY(i)<chin+.048)jaw.add(key(point.fromBufferAttribute(f,i)));
  for(const i of new Set(body.index!.array)){
    if(b.getY(i)<chin||b.getY(i)>chin+.048)continue;
    point.fromBufferAttribute(b,i);
    if(jaw.has(key(point)))seam.push(point.clone());
  }
  for(const g of [face,body]){
    const p=g.attributes.position,blend=new Float32Array(p.count);
    for(const i of new Set(g.index!.array)){
      if(p.getY(i)<chin-.025||p.getY(i)>chin+.073)continue;
      point.fromBufferAttribute(p,i);
      let distance=.025**2;
      for(const q of seam)distance=Math.min(distance,point.distanceToSquared(q));
      blend[i]=1-Math.sqrt(distance)/.025;
    }
    g.setAttribute('jawBlend',new T.BufferAttribute(blend,1));
  }
}

// A painted cutout can end within a triangle. Shade its folded edge in map
// space as well as the physical side walls along the actual mesh boundaries.
function finishCutout(mat:T.Material,boundary?:T.Texture){
  mat.alphaToCoverage=true;
  const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey;
  mat.customProgramCacheKey=()=>key.call(mat)+"|foldedHem"+!!boundary;
  mat.onBeforeCompile=(shader,renderer)=>{
    prior.call(mat,shader,renderer);
    if(boundary){
      shader.uniforms.cutBoundary={value:boundary};
      shader.fragmentShader='uniform sampler2D cutBoundary;\n'+shader.fragmentShader;
    }
    // Centre coverage at the same alpha used to construct the physical hem.
    shader.fragmentShader=shader.fragmentShader.replace("#include <alphatest_fragment>",`
      #ifdef USE_ALPHATEST
        ${boundary?'diffuseColor.a=min(diffuseColor.a,texture2D(cutBoundary,mapUv).a);':''}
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
