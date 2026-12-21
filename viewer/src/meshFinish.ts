import * as T from 'three';

type Attr=T.BufferAttribute|T.InterleavedBufferAttribute;

// One curved subdivision step in bind space. Retain the original vertices and
// UV splits. New vertices inherit every expression delta and up to four joints.
export function refine(g:T.BufferGeometry,curve:number){
  const index=g.index!.array, count=g.attributes.position.count;
  const edges=new Map<number,number>(), pairs:number[]=[], triangles:number[]=[];
  function midpoint(a:number,b:number){
    const key=Math.min(a,b)*count+Math.max(a,b);
    let id=edges.get(key);
    if(id===undefined){id=count+pairs.length/2;edges.set(key,id);pairs.push(a,b)}
    return id;
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    const d=midpoint(a,b),e=midpoint(b,c),f=midpoint(c,a);
    triangles.push(a,d,f,d,b,e,f,e,c,d,e,f);
  }
  function expand(src:Attr){
    const n=src.itemSize;
    const attr=new T.BufferAttribute(new Float32Array((count+edges.size)*n),n);
    attr.name=src.name;
    for(let i=0;i<count;i++)for(let k=0;k<n;k++)attr.setComponent(i,k,src.getComponent(i,k));
    for(let j=0;j<pairs.length;j+=2)for(let k=0;k<n;k++){
      attr.setComponent(count+j/2,k,(src.getComponent(pairs[j],k)+src.getComponent(pairs[j+1],k))*.5);
    }
    return attr;
  }
  const src=g.attributes;
  const out=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(src))out.setAttribute(name,expand(attr));
  const p=out.attributes.position,n=out.attributes.normal;
  const a=new T.Vector3(),b=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
  for(let j=0;j<pairs.length;j+=2){
    const l=pairs[j],r=pairs[j+1],i=count+j/2;
    const weights=new Map<number,number>();
    for(const id of [l,r])for(let k=0;k<4;k++){
      const bone=src.skinIndex.getComponent(id,k);
      weights.set(bone,(weights.get(bone)??0)+src.skinWeight.getComponent(id,k));
    }
    const top=[...weights].sort((x,y)=>y[1]-x[1]).slice(0,4);
    const total=top.reduce((sum,t)=>sum+t[1],0)||1;
    for(let k=0;k<4;k++){
      out.attributes.skinIndex.setComponent(i,k,top[k]?.[0]??0);
      out.attributes.skinWeight.setComponent(i,k,(top[k]?.[1]??0)/total);
    }
    a.fromBufferAttribute(p,l);b.fromBufferAttribute(p,r).sub(a);
    u.fromBufferAttribute(n,l);v.fromBufferAttribute(n,r);
    if(u.dot(v)>.45){
      const d=u.multiplyScalar(-b.dot(u)).addScaledVector(v,b.dot(v)).multiplyScalar(curve/8).clampLength(0,.0012);
      a.fromBufferAttribute(p,i).add(d);p.setXYZ(i,a.x,a.y,a.z);
    }
    a.fromBufferAttribute(n,i).normalize();n.setXYZ(i,a.x,a.y,a.z);
  }
  out.setAttribute('skinIndex',new T.Uint16BufferAttribute(out.attributes.skinIndex.array,4));
  out.morphTargetsRelative=g.morphTargetsRelative;
  for(const [name,list] of Object.entries(g.morphAttributes))out.morphAttributes[name]=list.map(expand);
  out.setIndex(triangles);
  for(const group of g.groups)out.addGroup(group.start*4,group.count*4,group.materialIndex);
  return out;
}

// Extrude a lined shell and stitch open borders. Match by position to avoid
// inner walls along UV seams and duplicated triangle vertices.
export function lineGarment(g:T.BufferGeometry,depth=.0026){
  const p=g.attributes.position,n=g.attributes.normal,N=p.count;
  const keys=new Map<string,number>(), ids:number[]=[], normals:T.Vector3[]=[];
  const tmp=new T.Vector3();
  for(let i=0;i<N;i++){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e5)).join(',');
    if(!keys.has(key)){keys.set(key,keys.size);normals.push(new T.Vector3())}
    ids[i]=keys.get(key)!;
    normals[ids[i]].add(tmp.fromBufferAttribute(n,i));
  }
  normals.forEach(v=>v.normalize());
  const old=g.index!.array,ix=Array.from(old),rim=new Map<number,number>();
  g.userData.outerIndices=old.length;
  function edge(i:number,j:number){
    const a=ids[i],b=ids[j],k=Math.min(a,b)*N+Math.max(a,b);
    if(rim.has(k))rim.delete(k);else rim.set(k,i*N+j);
  }
  for(let i=0;i<old.length;i+=3){
    const a=old[i],b=old[i+1],c=old[i+2];
    ix.push(c+N,b+N,a+N);edge(a,b);edge(b,c);edge(c,a);
  }
  for(const pair of rim.values()){
    const a=Math.floor(pair/N),b=pair%N;
    ix.push(a,a+N,b,b,a+N,b+N);
  }
  for(const [name,attr] of Object.entries(g.attributes)){
    const A=attr.array,values=new (A.constructor as any)(A.length*2);
    values.set(A);values.set(A,A.length);
    if(name==='normal'||name==='color')for(let k=A.length;k<values.length;k++)values[k]*=name==='normal'?-1:.65;
    g.setAttribute(name,new T.BufferAttribute(values,attr.itemSize,attr.normalized));
  }
  for(let i=0;i<N;i++){
    const dir=normals[ids[i]];
    tmp.fromBufferAttribute(p,i).addScaledVector(dir,-depth*.26);
    g.attributes.position.setXYZ(i+N,tmp.x,tmp.y,tmp.z);
    tmp.addScaledVector(dir,depth);
    g.attributes.position.setXYZ(i,tmp.x,tmp.y,tmp.z);
  }
  g.setIndex(ix);
  for(const group of g.groups)if(group.start===0&&group.count===old.length)group.count=ix.length;
  g.boundingBox=null;g.boundingSphere=null;
}
