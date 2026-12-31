import {lineGarment} from "./meshFinish.ts";

import * as T from 'three';

export const runwayNames:Record<string,string> = {
  Sylvia: 'Midnight corsage', Sylvia_bodysuit_pants: 'Eclipse unitard',
  Sylvia_bodysuit_skirt: 'Slate cascade', Sylvia_casual_short: 'Cutaway sprint',
  Sylvia_casual_skirt: 'Pearl wrap', Sylvia_casual: 'Obsidian cross',
  Sylvia_comfy: 'Sage ballet', Sylvia_dress_jacket: 'Cathedral train', Sylvia_hoodie: 'Storm bolero',
};
export const knitNames:Record<string,string>={
  Sylvia:'Smoke cable', Sylvia_bodysuit_pants:'Breton', Sylvia_bodysuit_skirt:'Nightfall',
  Sylvia_casual_short:'Salt air', Sylvia_casual_skirt:'Graphite', Sylvia_casual:'Charcoal wrap',
  Sylvia_comfy:'Cloud nine', Sylvia_dress_jacket:'Moonlight', Sylvia_hoodie:'Sugar rush',
};
// Each fabric has a full, independently sampled sRGB map.
const clothUrls = {
  Cloud: new URL('./fabrics/Cloud.webp',import.meta.url).href,
  Ribbon: new URL('./fabrics/Ribbon.webp',import.meta.url).href,
  Boxy: new URL('./fabrics/Boxy.webp',import.meta.url).href,
  Cocoon: new URL('./fabrics/Cocoon.webp',import.meta.url).href,
  Pace: new URL('./fabrics/Pace.webp',import.meta.url).href,
  Mist: new URL('./fabrics/Mist.webp',import.meta.url).href,
  Varsity: new URL('./fabrics/Varsity.webp',import.meta.url).href,
  Drift: new URL('./fabrics/Drift.webp',import.meta.url).href,
  Milk: new URL('./fabrics/Milk.webp',import.meta.url).href,
  Veil: new URL('./fabrics/Veil.webp',import.meta.url).href,
  fan: new URL('./fabrics/fan.webp',import.meta.url).href,
  stretch: new URL('./fabrics/stretch.webp',import.meta.url).href,
  diamond: new URL('./fabrics/diamond.webp',import.meta.url).href,
  jersey: new URL('./fabrics/jersey.webp',import.meta.url).href,
  pointelle: new URL('./fabrics/pointelle.webp',import.meta.url).href,
  brocade: new URL('./fabrics/brocade.webp',import.meta.url).href,
  sage: new URL('./fabrics/sage.webp',import.meta.url).href,
  herringbone: new URL('./fabrics/herringbone.webp',import.meta.url).href,
  hide: new URL('./fabrics/hide.webp',import.meta.url).href,
  champagne: new URL('./fabrics/champagne.webp',import.meta.url).href,
  net: new URL('./fabrics/net.webp',import.meta.url).href,
  metal: new URL('./fabrics/metal.webp',import.meta.url).href,
  forest: new URL('./fabrics/forest.webp',import.meta.url).href,
  midnight: new URL('./fabrics/midnight.webp',import.meta.url).href,
  suit: new URL('./fabrics/suit.webp',import.meta.url).href,
  storm: new URL('./fabrics/storm.webp',import.meta.url).href,
  cashmere: new URL('./fabrics/cashmere.webp',import.meta.url).href,
  sailor: new URL('./fabrics/sailor.webp',import.meta.url).href,
  rib: new URL('./fabrics/rib.webp',import.meta.url).href,
  oat: new URL('./fabrics/oat.webp',import.meta.url).href,
  leather: new URL('./fabrics/leather.webp',import.meta.url).href,
  tartan: new URL('./fabrics/tartan.webp',import.meta.url).href,
  satin: new URL('./fabrics/satin.webp',import.meta.url).href,
  sequin: new URL('./fabrics/sequin.webp',import.meta.url).href,
  corset: new URL('./fabrics/corset.webp',import.meta.url).href,
  velour: new URL('./fabrics/velour.webp',import.meta.url).href,
};
type Fabric=keyof typeof clothUrls;
const loaded=new Map<Fabric,T.Texture>();
export function albedo(id:Fabric){
  let map=loaded.get(id);
  if(!map){
    map=new T.TextureLoader().load(clothUrls[id]);
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
    map.anisotropy=4;
    loaded.set(id,map);
  }
  return map;
}
const knits:Fabric[]=['cashmere','sailor','rib','oat'];
const club:Fabric[]=['leather','tartan','satin','sequin'];
const details:Record<string,Fabric>={
  'Sweetheart bustier':'fan','Shoulder straps':'hide','Split fan':'suit',
  'Single leg catsuit':'stretch','Plunge bodice':'diamond','Diagonal cascade':'herringbone',
  'Side petal':'champagne','One shoulder':'jersey','High hip shorts':'hide','Thigh band':'net',
  'Ivory bandeau':'pointelle','Wrap mini':'storm','Diamond cutout':'brocade',
  'Split length tights':'stretch','Scoop knit':'sage','Ballet skirt':'champagne',
  'Corset':'fan','Opera gloves':'net','High low train':'brocade','Storm cape':'storm',
  'Low waist bike shorts':'jersey','Black petticoat':'suit','Safety shorts':'stretch',
  'Contrast seams':'champagne','Thigh highs':'net','Center clasp':'metal','Bow center':'metal',
  'Punk bustier':'leather','Camel tartan':'tartan',
  'Midnight bodice':'velour','Midnight skirt':'velour',
};
type Body=T.SkinnedMesh<T.BufferGeometry,T.Material>;
type Vertex={p:T.Vector3,n:T.Vector3,w:Map<number,number>};
type Cut=(x:number,y:number,z:number)=>number;
const {abs,min,max,sin,cos,PI}=Math;
const ink=0x292631, bone=0xf2e6d2, pearl=0xbfb7bc, teal=0x355e60, navy=0x363756;
function interpolate(a:Vertex,b:Vertex,t:number):Vertex{
  const w=new Map<number,number>();
  a.w.forEach((v,k)=>w.set(k,v*(1-t)));
  b.w.forEach((v,k)=>w.set(k,(w.get(k)||0)+t*v));
  return {p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t),w};
}

export const clubLooks:Record<string,string>={
  Riot:"Black pointed corset and layered camel tartan",
  Rosette:"Emerald corset and scalloped lace",
  Moonlight:"Midnight split nightie with lined shorts",
  Vesper:"Midnight open-back mini dress",
};

// Each panel is cut into new triangles in bind space. Keep the interpolated
// bone influences at cut edges, including where two panels meet.
// Clipping emits separate vertices per triangle. Smooth coincident positions
// together without welding UVs or changing the inherited rig weights.
function relaxShirt(g:T.BufferGeometry){
  const pos=g.attributes.position, index=g.index!.array;
  const ids=new Map<string,number>(), points:T.Vector3[]=[], links:Set<number>[]=[];
  const ref=Array.from({length:pos.count},(_,i)=>{
    const p=new T.Vector3().fromBufferAttribute(pos,i);
    const key=p.toArray().map(v=>Math.round(v*1e6)).join(',');
    if(!ids.has(key)){ids.set(key,points.length);points.push(p);links.push(new Set());}
    return ids.get(key)!;
  });
  for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
    const a=ref[index[i+j]],b=ref[index[i+(j+1)%3]];
    links[a].add(b);links[b].add(a);
  }
  for(let pass=0;pass<5;pass++){
    const next=points.map((p,i)=>{
      const mean=new T.Vector3();
      links[i].forEach(j=>mean.add(points[j]));
      return p.clone().lerp(mean.divideScalar(links[i].size),links[i].size<5?.14:.48);
    });
    next.forEach((p,i)=>points[i]=p);
  }
  ref.forEach((id,i)=>{const p=points[id];pos.setXYZ(i,p.x,p.y,p.z)});
}

export const shirtLooks:Record<string,string>={
  Cloud:'White boatneck tee', Ribbon:'Black lace cami', Boxy:'Oversized charcoal tee', Cocoon:'Off-shoulder rib knit'
};

export const portraitLooks:Record<string,string>={
  Scoop:'Dove rib scoop cami', Campus:'Black varsity micro tee',
  Sprint:'Lavender mock neck crop', Slant:'Asymmetric shrug',
  Chantilly:'White cami with lace inset', Chiffon:'Open sheer shirt',
};

export function runway(root:T.Object3D,file:string,mode="Runway",materials?:T.MeshBasicMaterial[]){
  const shirt=file==="Sylvia_bust.vrm" && Object.hasOwn(shirtLooks,mode);
  const portrait=shirt || (file==="Sylvia_bust.vrm" && Object.hasOwn(portraitLooks,mode));
  const everyday=portrait || Object.hasOwn(clubLooks,mode);
  if(!everyday && !["Knits","Midnight","Runway"].includes(mode))throw Error("Unknown outfit collection");
  const knit=mode==="Knits", fittedLook=mode!=="Runway";
  const model=file.replace(/\.vrm$/i,'');
  let body:Body;
  root.traverse(o=>{
    const m=o as Body;
    if(m.isSkinnedMesh && m.material.name?.startsWith('N00_000_00_Body_00_SKIN')&&!m.material.name.includes('Outline'))body=m;
  });
  if(!body||(!portrait&&!runwayNames[model]))throw Error('Missing runway fitting surface');
  const joint=body.skeleton.bones.findIndex(b=>b.name==='J_Bip_L_UpperArm');
  const offset=body.skeleton.boneInverses[joint].clone().invert().elements[13]-1.564;
  // Patterns were drawn on the 1.564 m shoulder rig. Preserve the knee,
  // hip, waist and shoulder stations rather than shifting the floor too.
  const stations=[[0,0],[.654,.636],[1.069,.969],[1.315,1.183],[1.564,1.426],[1.639,1.498],[1.886,1.75]];
  function height(y:number,inverse=false){
    if(portrait)return y;
    if(root.userData.sylviaBody!==175)return y+(inverse?-offset:offset);
    const a=Number(inverse), b=1-a;
    let i=1;
    while(i<stations.length-1 && stations[i][a]<y)i++;
    const lo=stations[i-1],hi=stations[i];
    return T.MathUtils.mapLinear(y,lo[a],hi[a],lo[b],hi[b]);
  }
  let source=body;
  function surface(){
  const {position,normal,skinWeight,skinIndex}=source.geometry.attributes;
  const indices=source.geometry.index!.array.subarray(0,source.geometry.userData.outerIndices);
  const vertices:Vertex[]=Array.from({length:position.count},(_,i)=>{
    const w=new Map<number,number>();
    for(let j=0;j<4;j++)if(skinWeight.getComponent(i,j)>0)w.set(skinIndex.getComponent(i,j),skinWeight.getComponent(i,j));
    const p=new T.Vector3().fromBufferAttribute(position,i);
    p.y=height(p.y,true);
    return {p,n:new T.Vector3().fromBufferAttribute(normal,i),w};
  });
  return {indices,vertices};
  }
  let {indices,vertices}=surface();
  const parts:Body[]=[];
  let fabric=0;
  function piece(name:string){
    const uv:number[]=[];
    const fabricId = fabric;
    const lace=name==="Lace waist" || name==="Lace hem" || name==="Flutter nightie";
    const cloth:Fabric=portrait ? name as Fabric : details[name] ?? (
      lace ? (mode==="Rosette"?"forest":"midnight") :
      everyday ? (mode==="Rosette"?"corset":mode==="Riot"?"hide":"velour") :
      fabricId===-2 ? "metal" : fabricId<0 ? "hide" : (knit?knits:club)[fabricId]
    );
    const xyz:number[]=[],rgb:number[]=[],ids:number[]=[],weights:number[]=[],ix:number[]=[];
    function put(p:T.Vector3,w:Map<number,number>,light:number){
      if(portrait){
        // Reserve the print for the centre front and extend plain cloth to the sleeves.
        if(name==='Varsity'){
          const mid=1.39;
          const u=.5+p.x*3.3, v=.5+(p.y-mid)*12;
          // Stay inside the unprinted border. Keep adjacent UVs continuous at the print edge.
          const border = .115;
          const across = T.MathUtils.clamp(u,border,1-border);
          const vertical = T.MathUtils.clamp(v,.06,.94);
          uv.push(across,vertical);
        }else{
          const wrap=Math.atan2(p.x,abs(p.z-.012))/Math.PI;
          if(shirt){
            const arm=T.MathUtils.smoothstep(abs(p.x),.143,.202);
            const around=Math.atan2(p.y-1.419,abs(p.z+.012))/PI;
            uv.push(.5+T.MathUtils.lerp(wrap*2.2,around*1.25,arm),
              T.MathUtils.lerp((p.y-1.15)*3.8,(.42-abs(p.x))*4,arm));
          }else uv.push(.5+wrap*2.3,p.y*15);
        }
      }else if(knit || !fittedLook){
        // Mirror the repeat at the side seams instead of flattening it in profile.
        const x=abs(p.x);
        const wrap=Math.atan2(p.x,abs(p.z-.025))/PI;
        const arm=T.MathUtils.smoothstep(x,.175,.243)*T.MathUtils.smoothstep(p.y,1.38,1.47);
        const around=Math.atan2(p.y-1.558,abs(p.z-.018))/PI;
        const u=T.MathUtils.lerp(wrap,around,arm);
        const v=T.MathUtils.lerp((p.y-1.295)*1.28,(.405-x)*1.89,arm);
        uv.push(.5+u,.5+v);
      }else{
        uv.push(.5+p.x*2.9,.5+(p.y-1.37)*3.6);
      }
      xyz.push(p.x,height(p.y),p.z);
      rgb.push(light,light,light);
      const sorted=[...w].sort((a,b)=>b[1]-a[1]).slice(0,4);
      const sum=sorted.reduce((v,k)=>v+k[1],0);
      for(let j=0;j<4;j++){ids.push(sorted[j]?.[0]??0);weights.push((sorted[j]?.[1]??0)/sum)}
      return xyz.length/3-1;
    }
    function finish(){
      if(!ix.length)throw Error('Empty garment '+name);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(ix);
      if(shirt)relaxShirt(g);
      g.computeVertexNormals();
      lineGarment(g,.0025);
      const mesh=new T.SkinnedMesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
      mesh.material.map=albedo(cloth);
      if(portrait)materials?.push(mesh.material);
      if(lace){
        mesh.material.transparent=true;
        mesh.material.depthWrite=false;
        mesh.material.opacity=.68;
        mesh.renderOrder=4;
      }
      mesh.name=(everyday || mode==="Midnight"?mode:(knit?knitNames:runwayNames)[model])+" / "+name;
      mesh.frustumCulled=false;
      mesh.bind(source.skeleton,source.bindMatrix);parts.push(mesh);
    }
    return {put,ix,finish,uv};
  }
  function panel(name:string,cut:Cut,tone:number,trim:number,lo:number,hi:number,lift=0.004){
    const {put,ix,finish,uv}=piece(name);
    const distance=(v:Vertex)=>cut(v.p.x,v.p.y,v.p.z);
    function emit(v:Vertex,d:number){
      const n=v.n.clone().normalize();
      const x=abs(v.p.x);
      const sleeve=knit && (name==='Open cardigan'||name==='Cable dress');
      const puff=sleeve?T.MathUtils.smoothstep(x,.139,.27)*(.022+.004*sin(86*x+v.p.z*14)):0;
      // Keep the inner tops inside the sleeve and waist openings of an overshirt.
      const innerLift=portrait && !shirt ? min(lift*.4,.004) : lift;
      const p=v.p.clone().addScaledVector(n,innerLift+puff);
      if(shirt){
        const y=v.p.y;
        const arm=T.MathUtils.smoothstep(x,.134,.19);
        const slip=mode==='Ribbon';
        const knitwear=mode==='Cocoon';
        const cuff=knitwear ? .409 : mode==='Cloud' ? .313 : .336;
        const trim=(lift-(slip ? .019 : knitwear ? .026 : .025))*.32;
        // Taper into close-fitting cuffs, back and hem. Keep volume only
        // in the middle of the sleeve and through the front chest panel.
        const waist=T.MathUtils.smoothstep(y,1.155,1.245);
        const sleeveRoom=1-T.MathUtils.smoothstep(x,cuff-.066,cuff-.008);
        const sleeveGap=.006+sleeveRoom*(knitwear ? .008 : .003);
        const torsoGap=.0048+waist*(slip ? .001 : .003);
        // Allow for the curved side seam under the arm, away from the openings.
        const side=T.MathUtils.smoothstep(x,.055,.1)*(1-arm);
        const chest=T.MathUtils.smoothstep(y,1.234,1.28)*(1-T.MathUtils.smoothstep(y,1.365,1.41))
          *T.MathUtils.smoothstep(v.p.z,.015,.065);
        const clearance=T.MathUtils.lerp(torsoGap,sleeveGap,arm)+trim+chest*(.002+.01*side);
        p.copy(v.p).addScaledVector(n,clearance);
        const front=T.MathUtils.smoothstep(v.p.z,.018,.081)*(1-arm);
        if(front>0){
          // Fade the continuous chest arc into the waist before the lower edge.
          const arc=Math.sqrt(max(0,1-(x/.15)**2));
          const upper=T.MathUtils.smoothstep(y,1.325,1.455);
          const depth=.041+.118*arc+clearance-upper*.111;
          const floor=max(p.z,v.p.z+clearance);
          const envelope=(depth+floor+Math.hypot(depth-floor,.012))*.5;
          const drape=T.MathUtils.smoothstep(y,1.177,1.291);
          p.z=T.MathUtils.lerp(p.z,envelope,front*drape);
          p.y=T.MathUtils.lerp(p.y,y,front*drape*(1-upper));
        }
      }
      if(portrait && !shirt && p.z>.07){
        const bridge=T.MathUtils.smoothstep(p.y,1.25,1.31)*(1-T.MathUtils.smoothstep(p.y,1.345,1.41));
        p.z+=max(0,.15+innerLift-p.z)*bridge*(1-T.MathUtils.smoothstep(x,.015,.06));
      }
      // Anchor the upper edge to the rig after the front drape has been applied.
      // The straps and neck binding need millimetres of ease, even in profile.
      if(portrait){
        const strap=mode==='Ribbon';
        const rise=!shirt ? T.MathUtils.smoothstep(v.p.y,1.333,1.38)
          : strap ? T.MathUtils.smoothstep(v.p.y,1.339,1.383)
          : T.MathUtils.smoothstep(v.p.y,1.36,1.412);
        const fit=rise*(1-T.MathUtils.smoothstep(x,shirt ? .124 : .14,shirt ? .178 : .19));
        const sideSeam=strap ? .009*T.MathUtils.smoothstep(x,.067,.101)*(1-T.MathUtils.smoothstep(v.p.y,1.375,1.401)) : 0;
        const gap=shirt ? sideSeam+(strap ? .0026 : .004)+(name==='Drift'||lift>.025 ? .0008 : 0)
          : min(innerLift,.0018);
        p.lerp(v.p.clone().addScaledVector(n,gap),fit);
      }
      const shade=shirt ? .92+.055*n.y*T.MathUtils.smoothstep(x,.132,.2)+.022*sin(133*p.x+12*p.y)*(1-T.MathUtils.smoothstep(p.y,1.19,1.33)) : 0.74+0.19*n.y+0.15*n.z+0.21*max(0,n.z*0.85-n.x*0.5)**8;
      return put(p,v.w,shade);
    }
    function clip(a:Vertex,b:Vertex,c:Vertex,depth:number){
      const da=distance(a),db=distance(b),dc=distance(c),high=max(da,db,dc);
      // Split adjacent faces equally so skinning cannot open T-junctions.
      if(depth && high> -0.055*depth){
        const ab=interpolate(a,b,.5),bc=interpolate(b,c,.5),ca=interpolate(c,a,.5);
        clip(a,ab,ca,depth-1);clip(ab,b,bc,depth-1);clip(ca,bc,c,depth-1);clip(ab,bc,ca,depth-1);return;
      }
      if(high<=0)return;
      const face:number[]=[];
      function side(u:Vertex,v:Vertex,x:number,y:number){
        if(x>=0)face.push(emit(u,x));
        if(x*y<0)face.push(emit(interpolate(u,v,x/(x-y)),0));
      }
      side(a,b,da,db);side(b,c,db,dc);side(c,a,dc,da);
      // Each clipped polygon owns its vertices. Assign the entire back face to
      // plain cloth so interpolation cannot cross the front graphic twice.
      if(portrait && name==='Varsity' && a.p.z+b.p.z+c.p.z<.075){
        for(const i of face)uv[2*i+1]=.06;
      }
      for(let i=2;i<face.length;i++)ix.push(face[0],face[i-1],face[i]);
    }
    for(let i=0;i<indices.length;i+=3){
      const a=vertices[indices[i]],b=vertices[indices[i+1]],c=vertices[indices[i+2]];
      if(max(a.p.y,b.p.y,c.p.y)<lo||min(a.p.y,b.p.y,c.p.y)>hi)continue;
      // The source mesh has already received one curved subdivision.
      clip(a,b,c,1);
    }
    finish();
  }
  // Waist rings follow ray intersections with this avatar. Pleats open
  // progressively below the hip and inherit the nearby thigh weights.
  function skirt(name:string,waist:number,length:number,flare:number,folds:number,tone:number,trim:number,hem:(a:number)=>number,start=-PI,end=PI){
    const {put,ix,finish,uv}=piece(name),cols=240,rows=40;
    // Only faces crossing a ring's height can intersect its horizontal rays.
    const slices=new Map<number,number[]>();
    const legs=[-1,1].map(sign=>body.skeleton.bones.findIndex(b=>b.name==='J_Bip_'+(sign>0?'L':'R')+'_UpperLeg'));
    const ring=(y:number,a:number)=>{
      let candidates=slices.get(y);
      if(!candidates){
        candidates=[];
        for(let i=0;i<indices.length;i+=3){
          const u=vertices[indices[i]].p.y,v=vertices[indices[i+1]].p.y,w=vertices[indices[i+2]].p.y;
          if(y>=min(u,v,w)&&y<=max(u,v,w))candidates.push(i);
        }
        slices.set(y,candidates);
      }
      const ray=new T.Ray(new T.Vector3(0,y,0.025),new T.Vector3(sin(a),0,cos(a)));
      const hit=new T.Vector3(),bc=new T.Vector3();
      let out:Vertex|undefined,far=0;
      for(const i of candidates){
        const A=vertices[indices[i]],B=vertices[indices[i+1]],C=vertices[indices[i+2]];
        if(!ray.intersectTriangle(A.p,B.p,C.p,false,hit))continue;
        const r=ray.origin.distanceTo(hit);if(r<far)continue;far=r;
        T.Triangle.getBarycoord(hit,A.p,B.p,C.p,bc);
        out=interpolate(interpolate(A,B,bc.y/max(1e-9,bc.x+bc.y)),C,bc.z);
      }
      if(!out)throw Error('Open waist ring '+y);
      return out;
    };
    for(let i=0;i<=cols;i++){
      const a=start+(end-start)*i/cols;
      const top=ring(waist,a),hip=ring(1.103,a);
      const delta=length+hem(a);
      for(let j=0;j<=rows;j++){
        const t=j/rows,h=delta*t,k=min(1,h/(waist-1.103));
        const q=interpolate(top,hip,k),wave=sin(a*folds+0.4*t);
        const petal=name==='Side petal';
        // Ease the front hip over a bent thigh without widening the waistband.
        const ease=knit?.017*sin(k*PI)*max(0,cos(a)):0;
        const r=(everyday?.023*k*k:0)+ease+(knit?.012:.009)+0.012*sin(k*PI)+0.002*sin(PI*T.MathUtils.smoothstep(t,0.93,1))+t*(flare+0.014+0.009*wave+0.0017*sin(2*a*folds+0.8*t)+0.0012*cos(3*a*folds-0.6*t))+(knit?.054:.043)*k*k*max(0,cos(a))+(petal?0.016:0);
        const thighWeight=knit
          ? T.MathUtils.smoothstep(h,waist-1.165,waist-1.005)*.96
          : T.MathUtils.smoothstep(h,waist-1.15,waist-0.958)*.83;
        // Let the free edge drape rather than rotating it rigidly with the femur.
        const follow=thighWeight*(1-.32*T.MathUtils.smoothstep(t,.56,1)*max(0,cos(a)));
        if(follow>0){
          q.w.forEach((v,id)=>q.w.set(id,v*(1-follow)));
          for(const sign of [-1,1]){
            const id=legs[sign>0?1:0];
            if(id>=0)q.w.set(id,(q.w.get(id)||0)+follow*T.MathUtils.smoothstep(sign*sin(a),-.48,.48));
          }
        }
        q.p.set(q.p.x+r*sin(a),waist-h,q.p.z+r*cos(a));
        const idx=put(q.p,q.w,0.83+0.24*wave+0.11*cos(a));
        // Unwrap pleats by ring angle to avoid projecting across the side folds.
        if(uv.length){uv[idx*2]=4*i/cols;uv[idx*2+1]=1-t}
        if(i&&j){const b=idx-rows-1;ix.push(b-1,b,idx,idx,b-1,idx-1)}
      }
    }
    finish();
  }
  const band=(low:number,high:number):Cut=>(x,y)=>min(y-low,high-y);
  const short=(waist:number,hem:number):Cut=>(x,y,z)=>min(waist-y,y-hem-0.032*abs(x)*5+0.018*z);
  if(fittedLook){
    const white=0xffffff, silver=0xc7cbd7;
    const fitted=(id:number,name:string,cut:Cut,lo:number,hi:number,lift=.005)=>{
      fabric=id;
      panel(name,cut,id===-1?ink:id===-2?silver:white,id===-2?white:0x524756,lo,hi,lift);
    };
    const crop=(id:number,base:number,slope=0)=>fitted(id,'Contour top',
      (x,y)=>min(y-base-.18*abs(x),1.487+.02*sin(26*abs(x))+slope*x-y,.153-abs(x)),base,1.56);
    const halter=(cross=false)=>fitted(-1,'Halter straps',(x,y,z)=>min(y-1.476,1.603-y,
      .009-abs(abs(x)-abs(.084-(cross?1.12:.38)*(y-1.48)))),1.47,1.61,.007);
    const shorts=(id:number,hem=.93)=>fitted(id,'Hot pants',short(1.217,hem),hem-.02,1.23);
    const mini=(id:number,folds:number,slant=0)=>{
      fabric=id;
      skirt('Club mini',1.229,.258,.043,folds,white,ink,a=>.014*cos(2*a)+slant*sin(a));
    };
    const sleeves=(id:number,end:number)=>fitted(id,'Detached sleeves',
      (x,y)=>min(abs(x)-end,.564-abs(x),y-1.44),1.43,1.66);
    const accent=(name:string,tint:number,cut:Cut,lo:number,hi:number,lift=.008)=>{
      fabric=-3;
      panel(name,cut,tint,ink,lo,hi,lift);
    };
    if(portrait){
      const top=(cloth:Fabric,cut:Cut,lift=.005,opacity=1)=>{
        panel(cloth,cut,white,ink,1.14,1.51,lift);
        const m=parts[parts.length-1];
        if(opacity<1){
          m.material.transparent=true;
          m.material.opacity=opacity;
          m.material.depthWrite=false;
          m.renderOrder=4;
        }
      };
      const cami=(cloth:Fabric,base:number,dip:number,strap:number,lift:number)=>{
        top(cloth,(x,y,z)=>{
          const u=abs(x);
          const neckline=z>0?dip+.044*(u/strap)**2:1.35+.025*(u/strap)**2;
          const edge=min(neckline,1.384-.95*max(0,u-strap));
          return min(y-base-.04*x,1.469-y,max(edge-y,.0045-abs(u-strap)));
        },lift);
      };
      switch(mode){
        case 'Cloud':
        case 'Boxy': {
          const wide=mode==='Cloud';
          const neck=(x:number)=>(wide?1.421:1.441)+.033*T.MathUtils.smoothstep(abs(x),0,wide?.128:.081)
            +.04*T.MathUtils.smoothstep(abs(x),.084,.138);
          const end=wide?.313:.336;
          const cut:Cut=(x,y)=>min(end-abs(x),neck(x)-y,y-1.153);
          top(mode,cut,.025);
          top(mode,(x,y,z)=>min(cut(x,y,z),max(y-neck(x)+.007,1.168-y,abs(x)-end+.01)),.028);
          break;
        }
        case 'Ribbon': {
          const edge=(x:number)=>1.346+.042*(x/.09)**2;
          const cut:Cut=(x,y)=>min(y-1.154,1.474-y,max(.007-abs(abs(x)-.09),min(edge(x)-y,1.39-y-.82*max(0,abs(x)-.09))));
          top('Ribbon',cut,.019);
          top('Drift',(x,y,z)=>min(cut(x,y,z),y-edge(x)+.014+.002*sin(450*x)),.022);
          break;
        }
        case 'Cocoon': {
          const edge=(x:number)=>1.401+.09*T.MathUtils.smoothstep(abs(x),.132,.22);
          const cut:Cut=(x,y)=>min(.409-abs(x),edge(x)-y,y-1.153);
          top('Cocoon',cut,.026);
          top('Cocoon',(x,y,z)=>min(cut(x,y,z),max(y-edge(x)+.033,1.178-y,abs(x)-.386)),.031);
          break;
        }
        case 'Scoop':
          cami('Mist',1.212,1.337,.095,.005);
          break;
        case 'Campus':
          top('Varsity',(x,y)=>min(.303-abs(x),1.47-y,y-1.356+.17*abs(x)),.013);
          break;
        case 'Sprint': {
          // Sweep the armholes inward, leaving the collar continuous around the neck.
          const hem=(x:number)=>1.264-.006*T.MathUtils.smoothstep(abs(x),0,.115);
          top('Pace',(x,y)=>{
            const width=max(.046,.145-.78*max(0,y-1.335));
            return min(1.498-y,width-abs(x),y-hem(x));
          },.005);
          top('Pace',(x,y)=>min(y-hem(x),hem(x)+.018-y),.007);
          top('Pace',(x,y)=>min(1.498-y,y-1.478),.008);
          break;
        }
        case 'Slant':
          top('Mist',(x,y)=>min(.278-abs(x),1.435+.145*x+.076*T.MathUtils.smoothstep(abs(x),.126,.183)-y,y-1.372+.23*abs(x)),.011,.83);
          break;
        case 'Chantilly':
          top('Drift',(x,y)=>min(.09-abs(x),y-1.29,1.341+.46*abs(x)+.002*sin(580*x)-y));
          cami('Milk',1.194,1.337,.087,.009);
          break;
        case 'Chiffon': {
          const edge=(x:number,y:number)=>abs(x)-.016-.048*T.MathUtils.smoothstep(y,1.2,1.435);
          top('Veil',(x,y,z)=>min(.417-abs(x),1.466-y,y-1.155,max(.005-z,edge(x,y))),.008,.45);
          top('Veil',(x,y,z)=>min(1.466-y,y-1.155,z-.005,.007-abs(edge(x,y))),.014);
          top('Veil',(x,y)=>min(.42-abs(x),abs(x)-.388),.014);
          break;
        }
      }
    }else if(mode==="Rosette" || mode==="Moonlight"){
      const dress=mode==="Moonlight";
      const base=dress?0x243d5e:0x1c5445;
      const trim=dress?0xc8dded:0x122d28;
      const edge=(x:number,z:number)=>1.499-.031*cos(40*x)*T.MathUtils.smoothstep(z,0,.08)
        +.003*cos(310*x);
      const seam=(x:number)=>1.355+.012*cos(35*x);
      accent("Sleep bodice",base,(x,y,z)=>min(.15-abs(x),edge(x,z)-y,y-seam(x)),1.33,1.55);
      const waistEdge=(x:number)=>dress?1.302:1.244+.49*abs(x);
      accent("Lace waist",base,(x,y)=>min(.15-abs(x),seam(x)+.003-y,y-waistEdge(x)),1.23,1.38);
      const knot=dress?1.325:1.358;
      accent("Bow loops",trim,(x,y,z)=>min(z,.036-abs(x),.007+.32*abs(x)-abs(y-knot-.21*abs(x))),knot-.03,knot+.04,.017);
      accent("Ribbon ends",trim,(x,y,z)=>min(z,knot-y,y-knot+.055,.006-abs(abs(x)-.43*(knot-y))),knot-.06,knot+.01,.017);
      accent("Bow center",0xffcb94,(x,y,z)=>min(z,.01-Math.hypot(x,y-knot)),knot-.02,knot+.02,.022);
      accent("Underbust piping",trim,(x,y)=>min(.15-abs(x),.004-abs(y-seam(x))),1.33,1.38,.012);
      accent("Neckline piping",trim,(x,y,z)=>min(.15-abs(x),.006-abs(y-edge(x,z)+.004)),1.45,1.55,.013);
      if(dress){
        accent("Nightie lining",base,(x,y,z)=>min(1.246+.24*abs(x)-y,y-1.018-.58*abs(x)+.018*z),.99,1.30);
        skirt("Flutter nightie",1.31,.353,.056,9,base,trim,
          a=>.009*cos(9*a)-.252*Math.exp(-4*(1-cos(a))),.085,2*PI-.085);
        accent("Empire band",trim,band(1.31,1.325),1.30,1.34,.014);
      }else{
        const waist=(x:number)=>1.174+.54*abs(x);
        const hem=(x:number,z:number)=>1.021+.66*abs(x)-.018*z;
        const scallop=(x:number,z:number)=>hem(x,z)-.028-.006*cos(210*x);
        accent("High cut lining",base,(x,y,z)=>min(waist(x)-y,y-hem(x,z)),.98,1.30);
        accent("Lace hem",base,(x,y,z)=>min(hem(x,z)+.004-y,y-scallop(x,z)),.94,1.17);
        accent("Chevron waistband",trim,(x,y)=>.009-abs(y-waist(x)+.006),1.16,1.30,.013);
        accent("Scalloped edge",trim,(x,y,z)=>.004-abs(y-scallop(x,z)),.94,1.17,.013);
        for(const side of [-1,1]){
          accent("Corset seam",trim,(x,y,z)=>min(z,y-waistEdge(x),edge(x,z)-y,.004-abs(x-side*(.047+.18*(y-1.29)))),1.23,1.54,.014);
        }
        accent("Center clasp",0xecc399,(x,y,z)=>min(z,.009-Math.hypot(x,y-1.451)),1.43,1.47,.016);
      }
    }else if(mode==="Riot"){
      accent("Punk bustier",0x241d29,(x,y,z)=>min(.15-abs(x),1.493-.027*cos(38*x)*T.MathUtils.smoothstep(z,0,.08)-y,y-1.272-.54*abs(x)),1.26,1.54);
      accent("Contrast seams",0xcaa16d,(x,y,z)=>min(y-1.272-.54*abs(x),1.493-.027*cos(38*x)*T.MathUtils.smoothstep(z,0,.08)-y,.005-abs(abs(x)-.044-.13*(y-1.30))),1.28,1.52,.013);
      accent("Safety shorts",0x211822,short(1.228,1.005),.98,1.24);
      skirt("Black petticoat",1.239,.332,.038,16,0x221926,0x100c15,a=>.012*cos(16*a));
      skirt("Camel tartan",1.259,.301,.062,16,0xb78d64,0x422c21,a=>.025*sin(a));
    }else if(mode==="Vesper"){
      const midnightBlue=0x213858;
      accent("Midnight bodice",midnightBlue,(x,y,z)=>min(.15-abs(x),1.49+.03*sin(26*abs(x))-y,y-1.215,max(z+.018,Math.hypot(x*.69,y-1.341)-.085)),1.21,1.54);
      skirt("Midnight skirt",1.242,.318,.013,5,midnightBlue,0x172039,a=>.022*sin(a)-.039*Math.exp(-10*(1-cos(a-.85))));
    }else if(mode==="Midnight"){
      crop(0,1.335);halter(true);mini(2,16,.025);sleeves(0,.36);
      fitted(-2,'Silver edge',(x,y)=>min(y-1.337-.18*abs(x),1.344+.18*abs(x)-y,.147-abs(x)),1.33,1.38,.008);
    }else if(knit && model!=='Sylvia_hoodie'){
      const look=(top:number,layer:number,base:number,cuff:number,skirtId:number,tilt:number)=>{
        const open=layer!==top;
        const dress=base<1.22;
        const bottom=dress?1.225:base;
        const neck:Cut=(x,y)=>1.502+.018*sin(21*abs(x))+tilt*x-y;
        // The underside of each arm continues into the side panel in bind pose.
        const outer:Cut=(x,y,z)=>{
          const a=abs(x);
          const rise=T.MathUtils.smoothstep(a,.116,.215);
          const shoulder=T.MathUtils.lerp(1.519+tilt*x,1.65,rise)-y;
          const edge=open?max(.008-z,a-.067-.11*abs(y-1.38)):1;
          return min(cuff-a, max(.171-a,y-1.44),shoulder,edge,
            y-(open?bottom-.033:bottom),open?1:max(neck(x,y,z),a-.116));
        };
        if(open){
          fitted(top,'Camisole',(x,y,z)=>min(y-bottom,neck(x,y,z),.15-abs(x)),bottom,1.56,.007);
          fitted(top,'Cami straps',(x,y)=>min(y-1.479,.005-abs(abs(x)-.084)),1.47,1.68,.006);
          fitted(layer,'Open cardigan',outer,bottom-.04,1.68,.019);
          fitted(layer,'Folded lapels',(x,y,z)=>min(outer(x,y,z),z-.02,
            .082+.11*abs(y-1.38)-abs(x)),bottom-.04,1.56,.024);
        }else{
          fitted(top,'Cable dress',outer,bottom,1.68,.009);
          fitted(top,'Folded neckline',(x,y,z)=>min(outer(x,y,z),.031-neck(x,y,z),.116-abs(x)),1.41,1.56,.015);
        }
        fitted(layer,'Turned cuffs',(x,y)=>min(abs(x)-cuff+.014,cuff+.032-abs(x),y-1.44),1.43,1.67,.019);
        if(skirtId<0)shorts(2,.916);
        else{
          fitted(skirtId,'Dance shorts',short(1.232,.988),.97,1.24,.004);
          fabric=skirtId;
          skirt('Knit hem',1.236,open?.27:.29,open?.037:.016,open?12:5,white,ink,a=>.013*cos(2*a)+tilt*.12*sin(a));
        }
      };
      switch(model){
        case 'Sylvia':look(0,0,1.205,.439,0,-.084);break;
        case 'Sylvia_bodysuit_pants':look(2,1,1.32,.508,-1,.06);break;
        case 'Sylvia_bodysuit_skirt':look(2,2,1.204,.539,2,.15);break;
        case 'Sylvia_casual_short':look(3,1,1.266,.49,-1,0);break;
        case 'Sylvia_casual_skirt':look(1,1,1.328,.51,2,-.12);break;
        case 'Sylvia_casual':look(0,2,1.306,.46,-1,.08);break;
        case 'Sylvia_comfy':look(3,3,1.203,.421,3,.06);break;
        case 'Sylvia_dress_jacket':look(3,2,1.2,.51,3,0);break;
      }
    }else if(knit && model==='Sylvia_hoodie'){
        root.traverse(o=>{
          const m=o as Body;
          if(m.isSkinnedMesh && m.material.name?.startsWith("N00_005_01_Tops")&&!m.material.name.includes("Outline"))source=m;
        });
        ({indices,vertices}=surface());
        const hem:Cut=(x,y)=>y-1.287+.009*cos(17*x);
        fitted(1,'Striped hoodie',hem,1.19,1.85);
        fitted(2,'Hem band',(x,y,z)=>min(hem(x,y,z),.022-hem(x,y,z)),1.19,1.49,.009);
        source=body;
        ({indices,vertices}=surface());
        shorts(2,.916);
    }
    // The hoodie base omits the skin under its sleeves. Retain its rigged
    // shoulders and sleeves as a cropped layer over the fitted bodice.
    if(everyday && model==="Sylvia_hoodie"){
      root.traverse(o=>{
        const m=o as Body;
        if(m.isSkinnedMesh && m.material.name?.startsWith("N00_005_01_Tops")&&!m.material.name.includes("Outline"))source=m;
      });
      ({indices,vertices}=surface());
      const tint:Record<string,number>={Riot:0x28212d,Rosette:0x1c5445,Moonlight:0x243d5e,Vesper:0x213858};
      const y2k=mode==="Riot";
      accent("Cropped shrug",tint[mode],(x,y,z)=>max(abs(x)-.155,y-1.526+.24*abs(x)
        +(y2k?.115*T.MathUtils.smoothstep(-z,0,.06):0)),1.19,1.85);
    }
    if(!knit && !everyday){
    fitted(-1,'Buckle belt',band(1.192,1.226),1.18,1.24,.022);
    fitted(-2,'Chrome frame',(x,y,z)=>min(z,.035-abs(x),.021-abs(y-1.209),
      max(abs(x)-.028,abs(y-1.209)-.014,.003-abs(x))),1.18,1.24,.026);
    fitted(-2,'Belt studs',(x,y,z)=>min(z,.006-abs(y-1.21),abs(x)-.043,.33-abs(sin(99*x))),1.19,1.23,.025);
    fitted(-1,'Thigh highs',(x,y)=>min(.788+.032*Math.sign(x)-y,y-.154),.14,.84);
    fitted(-1,'Garter',(x,y)=>min(x,y-.858,.882-y),.85,.89);
    }
   }else switch(model){
    case 'Sylvia':
      panel('Sweetheart bustier',(x,y,z)=>min(y-1.358-0.28*abs(x),1.47+0.029*sin(abs(x)*23)-y),ink,pearl,1.34,1.51);
      // Follow the shoulder over to the back of the bustier.
      panel('Shoulder straps',(x,y,z)=>min(y-1.484,
        .006-abs(abs(x)-.076-.14*max(0,1.55-y))),ink,ink,1.47,1.68,.003);
      skirt('Split fan',1.267,0.275,0.068,18,0x393444,pearl,a=>0.023*cos(2*a)-0.05*max(0,1-abs(a-.68)*4));
      break;
    case 'Sylvia_bodysuit_pants':
      panel('Single leg catsuit',(x,y,z)=>min(y-(x>0?.61:.969),1.514-y-0.23*x,0.157-abs(x)*min(1,max(0,(y-1.27)*6)),max(abs(y-1.314)-.047,.062-abs(x))),ink,0x66596e,.6,1.59);
      break;
    case 'Sylvia_bodysuit_skirt':
      panel('Plunge bodice',(x,y,z)=>min(y-1.29,1.55-y,.137-abs(x),z>0?abs(x)+.055-0.66*(y-1.44):1),teal,pearl,1.28,1.56);
      skirt('Diagonal cascade',1.277,.296,.069,9,navy,teal,a=>.055*sin(a));
      skirt('Side petal',1.27,.171,.065,7,0x9dada8,pearl,a=>.051*cos(a),-2.8,.55);
      break;
    case 'Sylvia_casual_short':
      panel('One shoulder',(x,y,z)=>min(y-1.374+.12*x,1.508-y+.55*x,.164-abs(x)),0x343953,pearl,1.33,1.61);
      panel('High hip shorts',(x,y,z)=>min(short(1.23,.934)(x,y,z),1.194+.36*abs(x)-y),ink,navy,.92,1.24);
      panel('Thigh band',(x,y)=>min(-x,y-.826,.859-y),ink,pearl,.82,.87);
      break;
    case 'Sylvia_casual_skirt':
      panel('Ivory bandeau',(x,y,z)=>min(y-1.37-.16*x,1.486-y-.16*x),bone,pearl,1.32,1.55);
      skirt('Wrap mini',1.243,.266,.046,4,0x899995,bone,a=>.039*sin(a+.6),-3.9,2.45);
      break;
    case 'Sylvia_casual':
      panel('Diamond cutout',(x,y,z)=>min(y-1.354,1.588-y,.135-abs(x),z>0?abs(x)+.72*abs(y-1.519)-.037:1),ink,0x65586b,1.35,1.60);
      panel('Split length tights',(x,y,z)=>min(y-(x<0?.89:.155),1.236-y-.18*abs(x)),0x35323b,ink,.14,1.25);
      break;
    case 'Sylvia_comfy':
      panel('Scoop knit',(x,y,z)=>min(y-1.347,1.473+.42*abs(x)-y,.13-abs(x)),0x9ba894,bone,1.34,1.54);
      skirt('Ballet skirt',1.24,.263,.076,12,0xdac7ad,bone,a=>.009*cos(12*a));
      break;
    case 'Sylvia_dress_jacket':
      panel('Corset',(x,y,z)=>min(y-1.236-.42*abs(x),1.477+.022*sin(abs(x)*29)-y),ink,bone,1.22,1.51);
      panel('Opera gloves',(x,y)=>min(abs(x)-.259,.518-abs(x),y-1.44),0x433c49,pearl,1.43,1.66);
      skirt('High low train',1.26,.35,.119,15,0x38313e,bone,a=>-.103*cos(a));
      break;
    case 'Sylvia_hoodie':
      root.traverse(o=>{
        const m=o as Body;
        if(m.isSkinnedMesh && m.material.name?.startsWith("N00_005_01_Tops")&&!m.material.name.includes("Outline"))source=m;
      });
      ({indices,vertices}=surface());
      panel('Storm cape',(x,y,z)=>y-1.304+0.136*x,0x526476,pearl,1.2,1.8);
      source=body;
      ({indices,vertices}=surface());
      panel('Low waist bike shorts',short(1.19,.829),navy,ink,.8,1.2);
      break;
  }
  for(const part of parts)body.add(part);
  return ()=>parts.forEach(m=>{m.removeFromParent();m.geometry.dispose();m.material.dispose()});
}

