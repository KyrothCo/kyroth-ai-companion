import * as T from 'three';

type Attr=T.BufferAttribute|T.InterleavedBufferAttribute;

// One curved subdivision step in bind space. Retain the original vertices and
// UV splits. New vertices inherit every expression delta and up to four joints.
export function refine(g:T.BufferGeometry,curve:number,stitch=false){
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
  // UV splits can have different normals on the two sides of a crease.
  // Keep separate UVs but put both new seam vertices on the same chord.
  if(stitch){
    // Keep a curved midpoint close to its chord on sliver triangles.
    const tri=new T.Triangle();
    for(let i=0;i<index.length;i+=3){
      tri.setFromAttributeAndIndices(p,index[i],index[i+1],index[i+2]);
      const longest=Math.max(tri.a.distanceTo(tri.b),tri.b.distanceTo(tri.c),tri.c.distanceTo(tri.a));
      const limit=.18*tri.getArea()/(longest||1);
      if(limit>=.0012)continue;
      for(const j of [1,5,2]){
        const mid=triangles[4*i+j],edge=2*(mid-count);
        a.fromBufferAttribute(p,pairs[edge]).lerp(b.fromBufferAttribute(p,pairs[edge+1]),.5);
        b.fromBufferAttribute(p,mid).sub(a).clampLength(0,limit).add(a);
        p.setXYZ(mid,b.x,b.y,b.z);
      }
    }
    const positions=new Map<string,number>();
    const ids=new Uint32Array(count);
    for(let i=0;i<count;i++){
      const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);
      if(!positions.has(key))positions.set(key,positions.size);
      ids[i]=positions.get(key)!;
    }
    const first=new Map<number,number>();
    for(let j=0;j<pairs.length;j+=2){
      const l=pairs[j],r=pairs[j+1],u=ids[l],v=ids[r];
      const key=Math.min(u,v)*count+Math.max(u,v),i=count+j/2;
      const other=first.get(key);
      if(other===undefined){first.set(key,i);continue}
      a.fromBufferAttribute(p,l).lerp(b.fromBufferAttribute(p,r),.5);
      p.setXYZ(i,a.x,a.y,a.z);
      p.setXYZ(other,a.x,a.y,a.z);
    }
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
export function lineGarment(g:T.BufferGeometry,depth=.0013){
  if(g.userData.outerIndices!==undefined)return;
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
  const thickness=new Float32Array(normals.length).fill(depth);
  const delta=new T.Vector3();
  const old=g.index!.array,ix=Array.from(old),rim=new Map<number,number>();
  g.userData.outerIndices=old.length;
  function edge(i:number,j:number){
    const a=ids[i],b=ids[j],k=Math.min(a,b)*N+Math.max(a,b);
    if(a===b)return;
    // Bound relative displacement at sharp bends, including split UVs.
    const bend=normals[a].distanceTo(normals[b]);
    if(bend>1e-5){
      const limit=.55*delta.fromBufferAttribute(p,i).distanceTo(tmp.fromBufferAttribute(p,j))/bend;
      thickness[a]=Math.min(thickness[a],limit);
      thickness[b]=Math.min(thickness[b],limit);
    }
    if(rim.has(k))rim.delete(k);else rim.set(k,i*N+j);
  }
  for(let i=0;i<old.length;i+=3){
    const a=old[i],b=old[i+1],c=old[i+2];
    ix.push(c+N,b+N,a+N);edge(a,b);edge(b,c);edge(c,a);
  }
  // Short edges alone miss long, narrow triangles. Check the signed area
  // on both sides and taper only the vertices involved in a fold-over.
  const ab=new T.Vector3(),ac=new T.Vector3(),face=new T.Vector3();
  const start=new T.Vector3(),end=new T.Vector3();
  for(let pass=0;pass<12;pass++){
    let changed=false;
    for(let i=0;i<old.length;i+=3){
      const a=old[i],b=old[i+1],c=old[i+2],u=ids[a],v=ids[b],w=ids[c];
      tmp.fromBufferAttribute(p,a);
      ab.fromBufferAttribute(p,b).sub(tmp);
      ac.fromBufferAttribute(p,c).sub(tmp);
      face.crossVectors(ab,ac);
      const area=face.lengthSq();
      if(!area)continue;
      for(const scale of [.74,-.26]){
        start.copy(ab).addScaledVector(normals[v],scale*thickness[v]).addScaledVector(normals[u],-scale*thickness[u]);
        end.copy(ac).addScaledVector(normals[w],scale*thickness[w]).addScaledVector(normals[u],-scale*thickness[u]);
        const projected=delta.crossVectors(start,end).dot(face);
        if(projected>=.12*area && projected*projected>=.64*area*delta.lengthSq())continue;
        thickness[u]*=.5;thickness[v]*=.5;thickness[w]*=.5;
        changed=true;
        break;
      }
    }
    if(!changed)break;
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
    const width=thickness[ids[i]];
    tmp.fromBufferAttribute(p,i).addScaledVector(dir,-width*.26);
    g.attributes.position.setXYZ(i+N,tmp.x,tmp.y,tmp.z);
    tmp.addScaledVector(dir,width);
    g.attributes.position.setXYZ(i,tmp.x,tmp.y,tmp.z);
  }
  g.setIndex(ix);
  for(const group of g.groups)if(group.start===0&&group.count===old.length)group.count=ix.length;
  g.boundingBox=null;g.boundingSphere=null;
}

export function fitGarment(next:T.BufferGeometry,file:string,name:string){
  // The inner blouse clips at the lower front in a relaxed shoulder pose.
  // Move the ribbon with it so the two layers keep their original spacing.
  if(file==='Sylvia_dress_jacket.vrm' && /^N00_(002_01_Tops|010_01_Onepiece_00_CLOTH_03)/.test(name)){
    const p=next.attributes.position;
    const ribbon=name.includes('Onepiece');
    for(let i=0;i<p.count;i++){
      const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
      const blend=T.MathUtils.smoothstep(z,.035,.11)
        * (1-T.MathUtils.smoothstep(x,.11,.17))
        * (1-T.MathUtils.smoothstep(Math.abs(y-1.42),.04,.135));
      p.setZ(i,z+blend*(ribbon?.009:.005));
    }
  }
  // Ease the low point between the two leg openings into the inseam.
  if(name.startsWith('N00_001_02_Bottoms')){
    const p=next.attributes.position;
    const rise=file==='Sylvia_comfy.vrm'?.014:.008;
    for(let i=0;i<p.count;i++){
      const x=Math.abs(p.getX(i)),y=p.getY(i);
      const blend=(1-T.MathUtils.smoothstep(x,0,.047))
        * (1-T.MathUtils.smoothstep(y,.974,1.064));
      p.setY(i,y+rise*blend);
    }
  }
}
