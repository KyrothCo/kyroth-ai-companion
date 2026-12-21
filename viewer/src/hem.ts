import * as T from 'three';

// March a uniform barycentric grid on each face. Neighboring faces share the
// same edge samples, even when they differ substantially in UV area.
export function cutWalls(g:T.BufferGeometry, pixels:Uint8ClampedArray, w:number,h:number, threshold=128){
  const {position:p,uv,skinIndex:ids,skinWeight:weights}=g.attributes;
  const N=p.count/2, index=g.index!.array;
  const xyz:number[]=[], rgb:number[]=[], bones:number[]=[], influence:number[]=[], faces:number[]=[];
  const steps=10, stride=steps+1;
  const values=new Float32Array(stride*stride);
  const offset=(u:number,v:number)=>4*(Math.min(h-1,Math.max(0,Math.floor(v*h)))*w+Math.min(w-1,Math.max(0,Math.floor(u*w))));
  // Match GPU texel centres and bilinear filtering at the cutout threshold.
  const sample=(u:number,v:number)=>{
    const x=Math.max(0,Math.min(w-1,u*w-.5)),y=Math.max(0,Math.min(h-1,v*h-.5));
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const t=4*(j*w+i)+3,dx=i+1<w?4:0,dy=j+1<h?4*w:0;
    return (1-b)*((1-a)*pixels[t]+a*pixels[t+dx])
      + b*((1-a)*pixels[t+dy]+a*pixels[t+dx+dy])-threshold;
  };
  const col=new T.Color();
  const P=new T.Vector3(),Q=new T.Vector3(),tmp=new T.Vector3();
  for(let t=0;t<g.userData.outerIndices;t+=3){
    const tri=[index[t],index[t+1],index[t+2]];
    const [a,b,c]=tri;
    const u=uv.getX(a),v=uv.getY(a),ux=uv.getX(b)-u,uy=uv.getX(c)-u,vx=uv.getY(b)-v,vy=uv.getY(c)-v;
    let inside=false,outside=false;
    for(let j=0;j<=steps;j++)for(let i=0;i<=steps-j;i++){
      const value=sample(u+(ux*i+uy*j)/steps,v+(vx*i+vy*j)/steps);
      values[j*stride+i]=value;
      if(value>=0)inside=true;else outside=true;
    }
    if(!inside||!outside)continue;
    function crossing(left:number,right:number){
      if(values[left]<0)[left,right]=[right,left];
      let x=(left%stride)/steps,y=Math.floor(left/stride)/steps;
      let ex=(right%stride)/steps,ey=Math.floor(right/stride)/steps;
      for(let k=0;k<10;k++){
        const mx=(x+ex)/2,my=(y+ey)/2;
        if(sample(u+ux*mx+uy*my,v+vx*mx+vy*my)>=0){x=mx;y=my}else{ex=mx;ey=my}
      }
      // Follow the alpha gradient into opaque cloth. Edge texels contain
      // bleed from the transparent background, particularly on dark straps.
      const U=u+ux*x+uy*y,V=v+vx*x+vy*y;
      let du=sample(U+2/w,V)-sample(U-2/w,V);
      let dv=sample(U,V+2/h)-sample(U,V-2/h);
      const length=Math.hypot(du,dv)||1;
      du/=length*w;dv/=length*h;
      let pixel=offset(U,V);
      for(const shift of [5,3,1]){
        const id=offset(U+du*shift,V+dv*shift);
        if(pixels[id+3]>=245){pixel=id;break}
      }
      col.setRGB(pixels[pixel]/255,pixels[pixel+1]/255,pixels[pixel+2]/255,T.SRGBColorSpace);
      const coeff=[1-x-y,x,y],mix=new Map<number,number>();
      P.setScalar(0);Q.setScalar(0);
      for(let k=0;k<3;k++){
        const id=tri[k];
        P.addScaledVector(tmp.fromBufferAttribute(p,id),coeff[k]);
        Q.addScaledVector(tmp.fromBufferAttribute(p,id+N),coeff[k]);
        for(let j=0;j<4;j++){
          const joint=ids.getComponent(id,j);
          mix.set(joint,(mix.get(joint)??0)+coeff[k]*weights.getComponent(id,j));
        }
      }
      const top=[...mix].sort((a,b)=>b[1]-a[1]).slice(0,4);
      const total=top.reduce((s,x)=>s+x[1],0)||1;
      // Turn the lip inward onto the outer panel, covering subpixel
      // differences between the sampled contour and the filtered cutout.
      const det=ux*vy-uy*vx;
      const inset=new T.Vector3();
      if(Math.abs(det)>1e-10){
        const dx=(du*vy-dv*uy)/det,dy=(dv*ux-du*vx)/det;
        inset.fromBufferAttribute(p,b).multiplyScalar(dx)
          .addScaledVector(tmp.fromBufferAttribute(p,c),dy)
          .addScaledVector(tmp.fromBufferAttribute(p,a),-dx-dy);
        inset.setLength(Math.min(.000625,P.distanceTo(Q)*.21));
      }
      // A light fold at the outside lip and a darker lining.
      for(const [depth,light,fold] of [[-.025,.99,1],[-.018,.93,0],[.22,.74,0],[1.008,.38,0],[1.012,.45,1]]){
        tmp.lerpVectors(P,Q,depth).addScaledVector(inset,fold);
        xyz.push(tmp.x,tmp.y,tmp.z);
        rgb.push(col.r*light,col.g*light,col.b*light);
        for(let j=0;j<4;j++){bones.push(top[j]?.[0]??0);influence.push((top[j]?.[1]??0)/total)}
      }
    }
    function cell(i:number,j:number,k:number){
      const x=values[i]>=0,y=values[j]>=0,z=values[k]>=0;
      if(x===y&&y===z)return;
      const base=xyz.length/3;
      if(x!==y)crossing(i,j);
      if(y!==z)crossing(j,k);
      if(z!==x)crossing(k,i);
      for(let b=base;b<base+4;b++)faces.push(b,b+1,b+5,b+5,b+1,b+6);
    }
    for(let y=0;y<steps;y++)for(let x=0;x<steps-y;x++){
      const i=y*stride+x;
      cell(i,i+1,i+stride);
      if(x+y<steps-1)cell(i+1,i+stride+1,i+stride);
    }
  }
  const out=new T.BufferGeometry();
  out.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  out.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  out.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  out.setAttribute('skinWeight',new T.Float32BufferAttribute(influence,4));
  out.setIndex(faces);
  return out;
}

const garments=new WeakMap<T.Object3D,Set<T.SkinnedMesh>>();
const edges=new WeakMap<T.SkinnedMesh,{map:T.Texture,wall:T.SkinnedMesh}>();
export function trackHem(root:T.Object3D,mesh:T.SkinnedMesh){
  if(!garments.has(root))garments.set(root,new Set());
  garments.get(root)!.add(mesh);
}
export function syncHems(root:T.Object3D){
  for(const mesh of garments.get(root)??[]){
    const mat=[mesh.material].flat()[0] as T.MeshBasicMaterial;
    const map=mat.map,prior=edges.get(mesh);
    if(prior)prior.wall.visible=!!map&&mat.visible;
    if(!mesh.visible||!mat.visible||!map?.image||prior?.map===map)continue;
    const source=map.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap;
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,4096/Math.max(source.width,source.height));
    const w=canvas.width=Math.max(1,Math.round(scale*source.width));
    const h=canvas.height=Math.max(1,Math.round(scale*source.height));
    const ctx=canvas.getContext('2d')!;
    if(map.flipY){ctx.translate(0,h);ctx.scale(1,-1)}
    ctx.drawImage(source,0,0,w,h);
    const boundary=mesh.userData.cutBoundary;
    if(boundary?.image&&boundary!==map){
      ctx.globalCompositeOperation='destination-in';
      ctx.drawImage(boundary.image,0,0,w,h);
    }
    const geometry=cutWalls(mesh.geometry,ctx.getImageData(0,0,w,h).data,w,h,Math.max(1,Math.round(255*(mat.alphaTest||.5))));
    canvas.width=canvas.height=1;
    if(prior){prior.wall.geometry.dispose();prior.wall.geometry=geometry;prior.map=map;continue}
    const wall=new T.SkinnedMesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));

    wall.name='Bound hem '+mat.name;
    wall.bind(mesh.skeleton,mesh.bindMatrix);
    wall.frustumCulled=false;
    mesh.add(wall);edges.set(mesh,{map,wall});
  }
}

