import {trackHem} from "./hem.ts";
import * as T from 'three';
import {refine,lineGarment,fitGarment} from './meshFinish.ts';
import clothCatalog from '../../textures/studio-cloth/index.json';
import catalog from '../../textures/albedo4k/index.json';

export function clothPreview(key:string){
  const file=(clothCatalog as Record<string,string>)[key];
  return file && key.startsWith("wardrobe/") ? "studio-cloth/thumbs/"+file : key;
}
export function hdPath(key:string){
  const cloth=(clothCatalog as Record<string,string>)[key];
  if(cloth)return "studio-cloth/"+cloth;
  const file=(catalog as Record<string,string>)[key];
  return file ? 'albedo4k/'+file : key;
}
function portraitFile(name:string){
  if(name.includes('_Hair_00_HAIR'))return 'hair-Original';
  if(name.includes('_HairBack_00_HAIR'))return 'cap-Original';
  return name.match(/_(FaceMouth|EyeIris|EyeHighlight|Face|EyeWhite|FaceBrow|FaceEyelash|FaceEyeline|GlassesLowFrame|GlassesLowLens)_/)?.[1];
}
export async function prepareHairCuts(root:T.Object3D,file:string,url:(key:string)=>string){
  const images=new Map<string,Promise<HTMLImageElement>>();
  const pending:Promise<void>[]=[];
  const seen=new Set<T.Texture>();
  let face:T.BufferGeometry|undefined,body:T.BufferGeometry|undefined;
  root.traverse(obj=>{
    const mesh=obj as T.SkinnedMesh;
    if(!mesh.isSkinnedMesh||!mesh.geometry.index)return;
    const materials=[mesh.material].flat() as any[];
    const name=materials[0]?.name?.split(' ')[0]??"";
    const source=file==="Sylvia_bust.vrm"?'Sylvia_comfy.vrm':file;
    const key=source+'/'+name;
    if(name.startsWith("N00_000_Hair_00_HAIR")&&key in catalog){
      const original=mesh.geometry;
      const scale=root.userData.sylviaBody===175?1.02:1;
      const template=scale===1?original:scaleHair(original.clone(),1/scale);
      const fringe=layerBangs(template);
      const fitted=fringe&&scale!==1?scaleHair(template.clone(),scale):original;
      const next=refine(fitted,.67,false);
      if(fringe)featheredSources.set(next,{template,scale});
      mesh.geometry=next;
      if(next!==original)original.dispose();
    }
    const portrait=portraitFile(name);
    if(name.includes("_Body_00_SKIN"))body=mesh.geometry;
    if(portrait==="Face")face=mesh.geometry;
    if(!portrait)return;
    const path="portrait/"+portrait+".webp";
    if(!images.has(path))images.set(path,new T.ImageLoader().loadAsync(url(path)));
    for(const mat of materials){
      const map=mat.map as T.Texture|undefined;
      if(!map||seen.has(map))continue;
      seen.add(map);
      pending.push(images.get(path)!.then(img=>{
        if(portrait==="hair-Original"){
          map.wrapS=T.MirroredRepeatWrapping;
          map.anisotropy=4;
        }
        map.image=img;
        map.needsUpdate=true;
        if(mat.shadeMultiplyTexture&&mat.shadeMultiplyTexture!==map){
          mat.shadeMultiplyTexture.image=img;
          mat.shadeMultiplyTexture.needsUpdate=true;
        }
      }).catch(()=>{}));
    }
  });
  if(face&&body)markJaw(face,body);
  await Promise.all(pending);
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
    // The bust keeps Comfy's hair vertex order and skin UVs.
    const source=file==="Sylvia_bust.vrm"&&!name.includes("_CLOTH")?"Sylvia_comfy.vrm":file;
    const key=source+'/'+name;
    const portrait=portraitFile(name);
    if(!portrait&&!(key in catalog))return;
    const cloth=/_CLOTH/.test(name);
    if(key in catalog){
      const original=mesh.geometry;
      // The cut templates use the original head frame. Undo the body migration
      // around the crown before matching the strand indices and shaping locks.
      const hair=name.startsWith("N00_000_Hair_00_HAIR");
      const scale=hair && root.userData.sylviaBody===175 ? 1.02 : 1;
      const template=scale===1 ? original : scaleHair(original.clone(),1/scale);
      const fringe=hair && layerBangs(template);
      const fitted=fringe && scale!==1 ? scaleHair(template.clone(),scale) : original;
      const bakedBody=root.userData.sylviaBody===175 && name.includes("_Body_00_SKIN");
      const next=bakedBody ? original : refine(fitted,cloth?.55:/Hair/.test(name)?.67:.38,cloth);
      if(fringe) featheredSources.set(next,{template,scale});
      if(cloth){
        fitGarment(next,file,name);
        lineGarment(next,/Shoe/.test(name)?.0015:.003);
        trackHem(root,mesh);
      }
      mesh.geometry=next;
      if(name.includes('_Face_00_SKIN'))face=next;
      if(name.includes('_Body_00_SKIN'))body=next;
      if(next!==original) original.dispose();
    }
    const path=portrait?"portrait/"+portrait+".webp":hdPath(key);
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
        // Some strand UVs extend from -0.5 to 2. Clamping stretches a single column.
        if(portrait==='hair-Original'){
          map.wrapS=T.MirroredRepeatWrapping;
          map.anisotropy=4;
        }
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
        if(alphaTest < 0.05){
          if(diffuseColor.a < alphaTest) discard;
        }else diffuseColor.a = smoothstep(alphaTest-hemWidth,alphaTest+hemWidth,diffuseColor.a);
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

// The nine Sylvia exports share these fringe strips, including the back
// faces and end caps. Move both sides together before subdivision so the
// existing UVs, spring weights and expression deltas stay on each lock.
function layerBangs(geometry:T.BufferGeometry) {
  const p=geometry.attributes.position;
  if(p.count<768 || Math.abs(p.getX(350)-.064)>.001 ||
     Math.abs(p.getZ(484)-.073)>.001 || Math.abs(p.getX(624)-.076)>.001) return;
  const crown=p.getY(214);
  function lift(first:number,end:number,depth:number,sweep:number,trim:number) {
    for(let i=first;i<end;i++) {
      const drop=crown-p.getY(i);
      const weight=T.MathUtils.smoothstep(drop,.014,.091);
      const tip=T.MathUtils.smoothstep(drop,.099,.167);
      p.setXYZ(i,p.getX(i)+sweep*weight,p.getY(i)+trim*tip,p.getZ(i)+depth*weight);
    }
  }
  lift(214,354,.014,-.002,.008); // swept middle layer
  lift(354,488,.024,-.005,.023); // pointed central bang
  lift(488,628,.005,.002,0);     // temple
  addFringeLocks(geometry,crown);
  return true;
}

// Reuse the UVs and bone assignments of the central lock. Each cross-section
// has two split UV seams, a front ridge and a back ridge. Coordinates are
// millimetres from the crown (right, drop, forward).
function addFringeLocks(g:T.BufferGeometry,crown:number,locks = [
    { width:8, path:[[-23,9,43],[-34,38,86],[-32,72,119],[-19,102,124],[-10,128,113]] },
    { width:11, path:[[-24,8,38],[-17,36,87],[0,63,112],[25,86,115],[50,107,99]] },
    { width:9, path:[[-18,9,41],[3,31,77],[31,56,97],[59,82,93],[71,123,73]] },
  ], ribbon=true) {
  const start=354, count=134, base=g.attributes.position.count;
  const indices=Array.from(g.index!.array);
  const strip=indices.filter(i=>i>=start && i<start+count);
  for(const [name,attr] of Object.entries(g.attributes)){
    const size=attr.itemSize;
    const copy=new T.BufferAttribute(new Float32Array((base+count*locks.length)*size),size);
    const direct=attr instanceof T.BufferAttribute && !attr.normalized;
    if(direct)copy.array.set(attr.array);
    for(let i=direct?base:0;i<copy.count;i++){
      const source=i<base?i:start+(i-base)%count;
      for(let j=0;j<size;j++)copy.setComponent(i,j,attr.getComponent(source,j));
    }
    g.setAttribute(name,copy);
  }
  const p=g.attributes.position, normal=g.attributes.normal;
  locks.forEach(({width,path},k)=>{
    const offset=base+count*k;
    const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,-y,z)));
    for(let r=0;r<=20;r++){
      const t=r/20, center=curve.getPoint(t), tangent=curve.getTangent(t);
      const across=new T.Vector3(-tangent.y,tangent.x,0).normalize();
      if(ribbon){
        // Wrap the panel around the temple rather than presenting its
        // narrow edge in profile. Keep each cross-section perpendicular
        // to the direction of growth.
        const radial=new T.Vector3(center.x*.85,Math.max(0,80+center.y),center.z+42);
        across.crossVectors(tangent,radial).negate().normalize();
      }
      const front=across.clone().cross(tangent).negate().normalize();
      const radius=width*Math.pow(Math.sin(Math.PI*t),ribbon ? .69 : .82)*(1.3-.6*t);
      function vertex(i:number,axis:T.Vector3,scale:number){
        const v=center.clone().addScaledVector(axis,radius*scale).multiplyScalar(.001);
        p.setXYZ(offset+i,v.x,crown+v.y,v.z);
        const n=ribbon ? front.clone().addScaledVector(axis,.14*scale).normalize()
                       : axis.clone().multiplyScalar(Math.sign(scale));
        normal.setXYZ(offset+i,n.x,n.y,n.z);
      }
      vertex(2*r,across,1); vertex(105+r,across,1);
      vertex(42+r,across,-1); vertex(63+2*r,across,-1);
      vertex(2*r+1,front,ribbon ? .06 : -.48); vertex(64+2*r,front,ribbon ? .16 : .56);
      if(r===0||r===20)for(let i=0;i<4;i++)vertex((r===0?126:130)+i,front,1);
    }
    // Hair material is double-sided. A second skin under the thin ribbon
    // can poke through the front when a spring bends, especially at the tips.
    const faces=ribbon ? strip.filter(i=>i>=start+63 && i<start+126) : strip;
    indices.push(...faces.map(i=>offset+i-start));
  });
  g.setIndex(indices);
  for(const group of g.groups)if(group.start===0)group.count=indices.length;
}


// Keep the pre-subdivision strips as a template for alternative cuts.
function scaleHair(g:T.BufferGeometry,scale:number){
  const crown=g.attributes.position.getY(214);
  return g.translate(0,-crown,.025).scale(scale,scale,scale).translate(0,crown,-.025);
}
const featheredSources = new WeakMap<T.BufferGeometry,{template:T.BufferGeometry,scale:number}>();
export const layeredCuts=["Feathered","Curtain","Pixie","Short Wolf","Slant Bob","Tucked"] as const;
type Cut=typeof layeredCuts[number];
export function featheredBob(long:T.BufferGeometry,style:Cut="Feathered") {
  const source=featheredSources.get(long);
  if(!source)return null;
  const g=source.template.clone(), crown=g.attributes.position.getY(214);
  const base=g.attributes.position.count;
  // One continuous sweep per side. Keep the tips behind the glasses
  // temples and graduate the nape towards the back of the neck.
  const locks=[
    {width:29,path:[[13,-5,16],[-21,6,58],[-51,45,82],[-73,89,76],[-94,148,44]]},
    {width:20,path:[[13,0,32],[-10,26,74],[-39,65,96],[-66,100,85],[-90,153,57]]},
    {width:8,path:[[10,12,47],[-10,47,91],[-31,88,102],[-56,116,91],[-79,152,69]]},
    {width:12,path:[[10,6,40],[5,32,78],[-3,68,95],[-14,98,100],[-32,116,96]]},
    {width:9,path:[[12,8,42],[13,36,79],[12,74,97],[8,103,99],[1,116,96]]},
    {width:4,path:[[9,13,44],[8,40,85],[4,78,101],[-1,103,104],[-13,121,96]]},
    {width:25,path:[[11,-2,20],[44,12,56],[70,54,72],[85,99,61],[95,151,35]]},
    {width:13,path:[[13,4,37],[37,34,82],[59,73,91],[76,105,78],[87,152,55]]},
  ];
  for(const side of [-1,1]){
    const flip=(path:number[][])=>path.map(([x,y,z])=>[side*x,y,z]);
    locks.push(
      {width:24,path:flip([[18,3,25],[51,32,50],[74,78,44],[92,146,20],[75,223,2]])},
      {width:25,path:flip([[11,6,29],[52,37,60],[74,89,59],[86,136,42],[80,193,22]])},
      {width:18,path:flip([[37,18,38],[81,73,71],[99,123,68],[92,168,56],[77,217,28]])},
      {width:25,path:flip([[87,92,-16],[97,144,-5],[86,198,-8],[74,235,-19],[76,262+side*4,-32]])},
      {width:17,path:flip([[89,109,25],[94,155,36],[81,190,30],[73,217,16],[68,248,-5]])}
    );
  }
  if(style==="Curtain"){
    locks.splice(3,3);
    for(const side of [-1,1]){
      locks.push({width:12,path:[[0,3,39],[15*side,40,86],[50*side,91,89],[77*side,130,67],[85*side,184,49]]});
    }
  }
  if(style==="Pixie")locks.splice(4,2);
  if(style==="Short Wolf"){
    // Lift at the part, then curl the ends away from the temples.
    locks.splice(3,3,
      {width:5,path:[[-16,0,45],[-27,41,86],[-14,83,103],[8,109,107],[39,116,94]]},
      {width:2,path:[[-12,4,47],[-21,45,91],[-8,92,108],[11,116,110],[28,124,103]]});
    for(const side of [-1,1]){
      locks.push(
        {width:14,path:[[4,1,19],[36*side,-7,32],[64*side,12,51],[89*side,62,58],[98*side,99,46]]},
        {width:12,path:[[51*side,35,65],[86*side,78,74],[94*side,115,66],[111*side,144,46],[128*side,150,12]]},
        {width:9,path:[[83*side,114,32],[103*side,150,30],[96*side,190,15],[86*side,215,2],[97*side,236,-9]]});
    }
  }
  if(style==="Slant Bob"){
    locks.splice(3,5,
      {width:25,path:[[-17,-3,32],[13,14,76],[42,56,93],[66,110,91],[84,181,61]]},
      {width:13,path:[[-14,8,50],[9,36,91],[27,79,106],[51,120,102],[75,160,79]]},
      {width:3,path:[[-14,14,52],[-10,51,94],[3,91,107],[29,122,110],[43,132,105]]},
      {width:15,path:[[57,49,56],[85,97,67],[91,162,58],[80,208,43],[75,244,30]]});
  }
  if(style==="Tucked"){
    locks.push({width:8,path:[[64,54,63],[89,97,72],[94,147,65],[84,182,63],[81,223,57]]});
    locks.splice(3,3,
      {width:9,path:[[12,6,38],[-11,33,82],[-51,82,92],[-78,104,78],[-94,111,42]]},
      {width:5,path:[[15,8,39],[39,48,93],[63,95,98],[75,131,85],[72,173,74]]});
  }
  // Bridge the part above the right temple with a tapered lock.
  locks.push({width:30,path:[[5,-4,-10],[48,-1,-9],[81,21,-3],[100,58,5],[103,100,10]]});
  addFringeLocks(g,crown,locks,true);
  // Damp the borrowed fringe springs. A jaw-length lock follows the
  // head much more closely than the tips of the short bangs.
  const p=g.attributes.position, joints=g.attributes.skinIndex, weights=g.attributes.skinWeight;
  const head=joints.getX(354);
  for(let i=base;i<joints.count;i++){
    const sway=.18-.10*T.MathUtils.smoothstep(crown-p.getY(i),.11,.21);
    const influence=new Map<number,number>([[head,1-sway]]);
    for(let k=0;k<4;k++){
      const bone=joints.getComponent(i,k);
      influence.set(bone,(influence.get(bone)??0)+sway*weights.getComponent(i,k));
    }
    const sorted=[...influence].sort((a,b)=>b[1]-a[1]).slice(0,4);
    const total=sorted.reduce((sum,pair)=>sum+pair[1],0);
    for(let k=0;k<4;k++){
      joints.setComponent(i,k,sorted[k]?.[0]??head);
      weights.setComponent(i,k,(sorted[k]?.[1]??0)/total);
    }
  }
  // Retain complete side and back islands, excluding the old fringe, long
  // extensions, crown curl and the two straight face-framing panels.
  const keep=Array.from(g.index!.array).filter(i=>
    i>=base || (i>=884 && i<2486) || (i>=3596 && i<6204) || (i>=6658 && i<18802)
  );
  g.setIndex(keep);
  for(const group of g.groups)group.count=keep.length;
  for(let i=768;i<18802;i++){
    const drop=crown-p.getY(i), t=T.MathUtils.smoothstep(drop,.146,.25);
    const x=p.getX(i);
    p.setXYZ(i,x*(1-.23*t),p.getY(i)-t*(.01+.005*Math.sin(80*x)),p.getZ(i)+t*(.008-.38*p.getZ(i)));
  }
  if(style==="Curtain"||style==="Pixie"){
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), drop=crown-p.getY(i);
      const length=T.MathUtils.smoothstep(drop,.119,.282);
      if(style==="Curtain"){
        p.setY(i,p.getY(i)-.074*length);
        p.setX(i,x*(1+.12*length));
      }else{
        const back=1-T.MathUtils.smoothstep(p.getZ(i),-.09,.055);
        const crop=T.MathUtils.smoothstep(drop,.08,.30);
        p.setY(i,p.getY(i)+(.064-.022*back)*crop);
        p.setX(i,x*(1-.065*crop));
        p.setZ(i,p.getZ(i)+.022*back*crop);
      }
    }
  }
  lineBob(g,crown,head,style);
  // Shape the shell and its lining together to preserve profile coverage.
  if(style==="Short Wolf"||style==="Slant Bob"||style==="Tucked"){
    const pos=g.attributes.position, smooth=T.MathUtils.smoothstep;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),drop=crown-y;
      const lower=smooth(drop,.105,.297), front=smooth(z,-.075,.055);
      const right=smooth(x,-.06,.06);
      if(style==="Short Wolf"){
        const wave=Math.sin(45*drop-3.5+6*z)*smooth(drop,.04,.15);
        const lift=lower*(.025+.029*front);
        pos.setXYZ(i,x*(1+.05*wave),y+lift+.009*(1-smooth(drop,0,.09)),z+.004*wave);
      }else if(style==="Slant Bob"){
        const length=drop-.185;
        const slope=.034*right+.011*front;
        const trim=smooth(drop,.125,.225)*(.66*length+.004-slope);
        pos.setXYZ(i,x*(1-.025*lower),y+trim,z+.009*front*lower);
      }else{
        const tuck=(1-right)*smooth(drop,.065,.155)*smooth(z,-.08,.048);
        const lift=lower*(.062-.035*right);
        const curl=.07*Math.sin(46*drop)*right*smooth(drop,.06,.15);
        pos.setXYZ(i,x*(1+curl-.12*lower),y+lift+.013*tuck,z-.054*tuck+.018*right*front*lower);
      }
    }
  }
  return refine(source.scale===1 ? g : scaleHair(g,source.scale),.63);
}

// A continuous inner layer from temple to temple. Individual lock ribbons
// become edge-on in profile, so two-sided rendering alone leaves gaps.
// Rows are drop from crown, half width, front reach, rear reach and opening
// angle in millimetres/degrees. Keep this layer inside the visible locks.
function lineBob(g:T.BufferGeometry,crown:number,head:number,style:string){
  const curtain=style==="Curtain", short=style==="Pixie";
  const rows=[
    [1,16,20,24,0],[5,40,46,58,0],[22,71,72,84,0],[49,94,90,111,5],
    [78,102,98,122,23],[102,102,98,127,35],
    [128,104,92,129,42],[155,103,85,128,44],
    [181,100,76,122,46],[206,93,69,112,49],
    [228,84,55,102,53],[249,76,34,88,64],
    [267,68,8,78,86]
  ];
  const columns=49,base=g.attributes.position.count;
  const idx=Array.from(g.index!.array);
  for(const [name,attr] of Object.entries(g.attributes)){
    const copy=new T.BufferAttribute(new Float32Array((base+rows.length*columns)*attr.itemSize),attr.itemSize);
    copy.array.set(attr.array);
    g.setAttribute(name,copy);
  }
  const {position,normal,uv,skinIndex,skinWeight}=g.attributes;
  rows.forEach(([drop,width,front,rear,opening],r)=>{
    const length=T.MathUtils.smoothstep(drop,119,282);
    const angle=opening*Math.PI/180;
    for(let j=0;j<columns;j++){
      const i=base+r*columns+j,u=j/(columns-1);
      const theta=angle+u*(Math.PI*2-2*angle);
      const x=Math.sin(theta),z=Math.cos(theta);
      const reach=z>0?front:rear;
      const edge=Math.pow(Math.abs(2*u-1),6);
      let y=drop, w=width;
      if(curtain){y+=74*length;w*=1+.12*length}
      if(short){
        const crop=T.MathUtils.smoothstep(drop,80,300);
        y-=(53+11*z)*crop;
        w*=1-.065*crop;
      }
      y-=length*(28+8*edge+5*Math.cos(9*theta));
      position.setXYZ(i,x*w*.001,crown-y*.001,z*reach*.001);
      normal.setXYZ(i,x,0,z);
      uv.setXY(i,.52+.45*u,.02+.62*r/(rows.length-1));
      skinIndex.setX(i,head);
      skinWeight.setX(i,1);
      if(r&&j)idx.push(i-columns-1,i-columns,i,i-columns-1,i,i-1);
    }
  });
  g.setIndex(idx);
  for(const group of g.groups)group.count=idx.length;
}
