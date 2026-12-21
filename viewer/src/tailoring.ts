import {lineGarment} from "./meshFinish.ts";
import { weave } from "./fabricDetail.ts";
import * as T from "three";

type Skin = T.SkinnedMesh<T.BufferGeometry,T.Material>;
type Point = [number,number,number];
type Weight = [number,number][];
const {sin,cos,PI,abs} = Math;
const tau = PI*2;
const ink=0x201e29, velvet=0x3c3948,  silver=0xb6afba;
const cache = new WeakMap<T.Object3D, {key:string,parts:Skin[]}>();

// Bind the additions to the same rest-space skeleton as the selected garment.
function fabric(source:Skin) {
  const xyz:number[]=[],rgb:number[]=[],tri:number[]=[],bones:number[]=[],weights:number[]=[];
  const color = new T.Color();
  function grid(cols:number,rows:number,draw:(u:number,v:number)=>[Point,Weight,number,number]) {
    const start = xyz.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const [p,w,tint,light]=draw(i/cols,j/rows);
      xyz.push(...p);
      color.setHex(tint).multiplyScalar(light);
      rgb.push(color.r,color.g,color.b);
      for(let k=0;k<4;k++){bones.push(w[k]?.[0]??0); weights.push(w[k]?.[1]??0);}
      const a=start+j*(cols+1)+i, b=a+cols+1;
      if(i<cols && j<rows)tri.push(a,b,a+1,b,b+1,a+1);
    }
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    geo.setAttribute("skinIndex",new T.Uint16BufferAttribute(bones,4));
    geo.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
    geo.setIndex(tri);
    geo.computeVertexNormals();
    lineGarment(geo,.002);
    const part=new T.SkinnedMesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    weave(part.material,"Tailoring");
    part.name="Tailoring";
    part.frustumCulled=false;
    part.bind(source.skeleton,source.bindMatrix);
    source.add(part);
    return part;
  }
  return {grid,finish};
}

// Sample the real arm at each stitch. Each vertex carries the barycentric
// skin weights of the triangle it touches, including the elbow transition.
function fittedSleeve(body:Skin,start:number,end:number,tint:number,sides:number[]){
  const {grid,finish}=fabric(body);
  const {position,skinIndex,skinWeight}=body.geometry.attributes;
  const index=body.geometry.index!.array;
  const ray=new T.Ray(),hit=new T.Vector3(),bar=new T.Vector3();
  for(const sign of sides){
    const joint=(part:string)=>{
      const id=body.skeleton.bones.findIndex(b=>b.name==='J_Bip_'+(sign>0?'L':'R')+'_'+part);
      return new T.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[id].clone().invert());
    };
    const elbow=joint("LowerArm"),wrist=joint("Hand");
    const faces=[];
    for(let i=0;i<index.length;i+=3){
      const ids=[index[i],index[i+1],index[i+2]];
      if(ids.every(j=>sign*position.getX(j)<start-0.006)||ids.every(j=>sign*position.getX(j)>end+0.006))continue;
      const tri=new T.Triangle().setFromAttributeAndIndices(position,ids[0],ids[1],ids[2]);
      faces.push({ids,tri});
    }
    grid(84,96,(u,v)=>{
      const axis=start+(end-start)*v;
      ray.origin.lerpVectors(elbow,wrist,(sign*axis-elbow.x)/(wrist.x-elbow.x));
      ray.direction.set(0,cos(tau*u),sin(tau*u));
      let dist=Infinity;
      const influences=new Map<number,number>();
      for(const {ids,tri} of faces){
        if(!ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit))continue;
        const d=hit.distanceTo(ray.origin);
        if(d>=dist)continue;
        dist=d;
        influences.clear();
        tri.getBarycoord(hit,bar);
        ids.forEach((i,j)=>{
          for(let k=0;k<4;k++){
            const bone=skinIndex.getComponent(i,k);
            influences.set(bone,(influences.get(bone)??0)+bar.getComponent(j)*skinWeight.getComponent(i,k));
          }
        });
      }
      if(!isFinite(dist))throw Error('Sleeve beyond arm mesh at '+axis);
      const weights=Array.from(influences).sort((a,b)=>b[1]-a[1]).slice(0,4);
      const sum=weights.reduce((t,w)=>t+w[1],0);
      const cuff=v<0.0625||v>0.91;
      const p=ray.at(dist+(cuff?0.003:0.0045),hit).toArray() as Point;
      const relief=0.95+0.2*cos(tau*u)+0.045*cos(tau*u*16);
      return [p,weights.map(([i,w])=>[i,w/sum]),tint,relief*(cuff?0.79:1)];
    });
  }
  return finish();
}

// Smooth weights sampled from the body. Use the closest four
// influences for straps that cross multiple triangles.
function sampler(mesh:Skin,minY=0.87,maxY=1.45) {
  const {position:p,skinIndex:ids,skinWeight:w}=mesh.geometry.attributes;
  const outer=mesh.geometry.index!.array.subarray(0,mesh.geometry.userData.outerIndices);
  const indices=Array.from(new Set(outer)).filter(i=>p.getY(i)>minY && p.getY(i)<maxY);
  return (point:Point):Weight=>{
    const [x,y,z]=point;
    const scores=new Map<number,number>();
    let nearest=Infinity;
    for(const i of indices){
      const d=(p.getX(i)-x)**2+(p.getY(i)-y)**2+(p.getZ(i)-z)**2;
      nearest=Math.min(nearest,d);
    }
    for(const i of indices){
      const d=(p.getX(i)-x)**2+(p.getY(i)-y)**2+(p.getZ(i)-z)**2;
      if(d>nearest+0.006)continue;
      for(let k=0;k<4;k++){
        const id=ids.getComponent(i,k);
        scores.set(id,(scores.get(id)??0)+w.getComponent(i,k)/(0.0006+d-nearest)**2);
      }
    }
    const top=Array.from(scores).sort((a,b)=>b[1]-a[1]).slice(0,4);
    const total=top.reduce((v,i)=>v+i[1],0);
    return top.map(([i,v])=>[i,v/total]);
  };
}

function neckline(body:Skin,gothic:boolean){
  const {grid,finish}=fabric(body), skin=sampler(body,1.4,1.66);
  const neck=skin([0,1.585,0.016]);
  grid(112,10,(u,v)=>{
    const a=tau*u,r=0.048-0.003*sin(v*PI);
    return [[r*sin(a),1.569+v*0.034,-0.019+r*cos(a)],neck,
      gothic && v===1 ? silver : ink,0.95+0.22*cos(3*a)];
  });
  // Drape the panels from the collar to the bodysuit on its actual rest surface.
  const {position:p}=body.geometry.attributes, index=body.geometry.index!.array;
  const faces:T.Triangle[]=[];
  for(let i=0;i<index.length;i+=3){
    const tri=new T.Triangle().setFromAttributeAndIndices(p,index[i],index[i+1],index[i+2]);
    if([tri.a,tri.b,tri.c].some(q=>q.y>1.41&&q.y<1.61&&abs(q.x)<0.14&&q.z>0))faces.push(tri);
  }
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,0,-1)),hit=new T.Vector3();
  function front(x:number,y:number):Point{
    ray.origin.set(x,y,0.25);
    let z=0.014;
    for(const tri of faces)if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit))z=Math.max(z,hit.z);
    return [x,y,z+0.009];
  }
  if(!gothic)for(const sign of [-1,1]){
    grid(18,42,(u,v)=>{
      const inner=0.037*sin(PI*v),outer=0.032+0.048*v;
      const p=front(sign*(inner+(outer-inner)*u),1.581-v*(0.122-0.036*sin(u*1.7)));
      return [p,skin(p),u===0||u===1?velvet:0x302932,0.88+0.17*sin(PI*u)];
    });
  }
  if(gothic){
    for(const drop of [0.041,0.066]){
      for(let i=-13;i<=13;i++){
        const s=i/13;
        const at=front(s*0.067,1.559-drop*(1-s*s)),w=skin(at);
        const r=i===0&&drop>0.05?0.008:0.0027;
        grid(20,14,(u,v)=>[[at[0]+r*cos(tau*u)*sin(PI*v),at[1]+r*cos(PI*v),at[2]+r*sin(tau*u)*sin(PI*v)],w,
          silver,0.6+0.36*cos(PI*v)+0.37*sin(tau*u)*sin(PI*v)]);
      }
    }
  }
  return finish();
}

function straps(body:Skin,low:number){
  const {grid,finish}=fabric(body), skin=sampler(body,1.17,1.41);
  const {position:p}=body.geometry.attributes;
  const index=body.geometry.index!.array;
  const ray=new T.Ray(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3();
  const faces=[];
  for(let i=0;i<index.length;i+=3) {
    const ids=index.slice(i,i+3);
    if(ids.some(k=>p.getY(k)>low-0.02) && ids.some(k=>p.getY(k)<1.39)) faces.push(ids);
  }
  for(const sign of [-1,1])grid(160,4,(u,v)=>{
    const angle=tau*u;
    const y=low+(1.373-low)*(0.5+sign*0.49*sin(angle))+(v-0.5)*0.014;
    ray.origin.set(0,y,0.037);
    ray.direction.set(sin(angle),0,cos(angle));
    let dist=Infinity;
    for(const [i,j,k] of faces){
      if(ray.intersectTriangle(a.fromBufferAttribute(p,i),b.fromBufferAttribute(p,j),c.fromBufferAttribute(p,k),false,hit))
        dist=Math.min(dist,hit.distanceTo(ray.origin));
    }
    const q=ray.at((isFinite(dist)?dist:0.095)+0.006+0.001*sign,hit).toArray() as Point;
    return [q,skin(q),ink,0.8+0.26*sin(v*PI)];
  });
  return finish();
}

export function syncTailoring(root:T.Object3D,model:string,selected:Map<string,string>){
  const key=JSON.stringify([...selected]);
  const last=cache.get(root);
  if(last?.key===key)return;
  last?.parts.forEach(m=>{m.removeFromParent();m.geometry.dispose();m.material.dispose()});
  const parts:Skin[]=[];
  cache.set(root,{key,parts});
  const meshes=new Map<string,Skin>();
  root.traverse(o=>{
    const m=o as Skin;
    if(!m.isSkinnedMesh || !m.material?.name || m.material.name.includes('Outline'))return;
    meshes.set(m.material.name.split(" ")[0],m);
  });
  const body=meshes.get("N00_000_00_Body_00_SKIN");
  for(const [name,mode] of selected){
    const source=meshes.get(name);
    if(!source||!body)continue;
    if(mode==="Noir"){
      if(model==="Sylvia_bodysuit_skirt.vrm" && name.includes("Onepiece"))
        parts.push(neckline(body,false));
      if((model==="Sylvia.vrm" && name.includes("003_01_Tops")) ||
         (model==="Sylvia_comfy.vrm" && name.includes("Onepiece")))
        parts.push(straps(body,model==="Sylvia.vrm"?1.302:1.224));
    }
    if(mode==="Gothic"){
      if(model==="Sylvia_bodysuit_pants.vrm" && name.includes("Onepiece"))
        parts.push(neckline(body,true));
      if(model==="Sylvia_bodysuit_skirt.vrm" && name.includes("Onepiece"))
        parts.push(fittedSleeve(body,0.26,0.513,ink,[-1,1]));
      if(model==="Sylvia_casual_short.vrm" && name.includes("003_01_Tops"))
        parts.push(fittedSleeve(body,0.33,0.51,velvet,[-1]));
    }
    if(mode==="Soft" && model==="Sylvia.vrm" && name.includes("003_01_Tops"))
      parts.push(fittedSleeve(body,0.219,0.516,0xa0ab98,[-1,1]));
  }
}
