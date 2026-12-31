import * as T from "three";

export const chokers=["Original","Halo","Velvet","Crystal","Locket","Studs","Suede","Sweetheart","Crescent","Bell bow"];
export const necklaces=["None","Heart","Pearls","Star","Cross","Orbit","Duet","Twin hearts","Lariat"];
const silver="#dce6ff", gold="#ffcd83", rose="#ffa9b6";
const metal=(name:string)=>name==="Locket"||["Star","Duet","Lariat"].includes(name)?gold:name==="Heart"||name==="Velvet"?rose:silver;

export function jewelryIcon(key:string,name:string){
  const band=key==="choker",color=metal(name),y=band?29:35;
  const paths:Record<string,string>={
    Heart:"M0 7 C-18 -4 -5 -12 0 -5 C5 -12 18 -4 0 7Z",
    Star:"M0 -9 L2 -2 7 0 2 2 0 10 -2 2 -7 0 -2 -2Z",
    Cross:"M0 -6V10 M-5 -1H5",
    Crystal:"M0 -7L5 0 0 7 -5 0Z",
  };
  paths.Sweetheart=paths.Heart;
  paths.Crescent="M4 -6 A7 7 0 1 0 4 7 A8 8 0 0 1 4 -6Z";
  paths["Bell bow"]="M0 0Q-15 -11 -11 2L0 0L11 2Q15 -11 0 0M0 0L-7 9M0 0L7 9M-3 5A3 3 0 1 0 3 5A3 3 0 1 0 -3 5";
  paths.Suede="M-28 -4Q0 7 28 -4";
  paths.Duet="M-27 -26Q0 4 27 -26";
  paths.Lariat="M0 0V13M-2 11L0 16L2 11Z";
  paths["Twin hearts"]="M0 2C-10 -4 -4 -8 0 -5C4 -8 10 -4 0 2V9C-10 4 -4 0 0 4C4 0 10 4 0 9";
  const detail=paths[name]?'<path d="'+paths[name]+'"/>':
    name==="Studs"||name==="Pearls"||name==="Original"?"":'<circle r="6" fill="'+(name==="Locket"?"#78223c":"none")+'"/>';
  return `<svg viewBox="0 0 80 54" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round">
  ${name==="None"?'<path d="M32 27H48"/>':band?
    '<path d="M9 17Q40 29 71 17V27Q40 39 9 27Z" fill="#12111b" stroke="#73717e" stroke-width=".7"/><path d="M11 22Q40 34 69 22" stroke-dasharray="'+(name==="Studs"?"1 6":"0 90")+'" stroke-width="4"/>':
    '<path d="M10 8Q18 32 40 35Q62 32 70 8" '+(name==="Pearls"?'stroke-dasharray="1 6" stroke-width="5"':'')+'/>'}
  <g transform="translate(40 ${y})">${detail}</g></svg>`;
}

// Trace the collar on the unposed bust, retaining its bone influences for animation.
function collar(body:T.SkinnedMesh,yAt:(angle:number)=>number,offset:number,drop=false){
  const g=body.geometry,p=g.attributes.position,index=g.index;
  const triangles:T.Triangle[]=[],ids:number[]=[];
  for(let i=0;i<(index?.count??p.count);i+=3){
    const a=index?index.getX(i):i;
    if(Math.abs(p.getX(a))>.11||p.getY(a)<(drop?1.365:1.40)||p.getY(a)>1.51)continue;
    triangles.push(new T.Triangle().setFromAttributeAndIndices(p,a,index?index.getX(i+1):i+1,index?index.getX(i+2):i+2));
    ids.push(a);
  }
  const ray=new T.Ray(),hit=new T.Vector3();
  return Array.from({length:drop?17:128},(_,i)=>{
    const a=drop?0:i*Math.PI/64,y=yAt(drop?i:a);
    ray.origin.set(0,y,-.021);
    ray.direction.set(Math.sin(a),0,Math.cos(a));
    let distance=0,id=0;
    triangles.forEach((tri,j)=>{
      if(!ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit))return;
      const d=hit.distanceTo(ray.origin);
      if(d>distance&&d<(drop?.18:.125)){distance=d;id=ids[j]}
    });
    return {point:ray.at((distance||.039)+offset,new T.Vector3()),id};
  });
}

export function createJewelry(body:T.SkinnedMesh){
  const band=collar(body,()=>1.489,.0017);
  const chain=collar(body,a=>1.479-.055*Math.max(0,Math.cos(a))**1.65,.004);
  // Bridge small hollows along the clavicle like a tensioned chain.
  for(let pass=0;pass<14;pass++){
    const points=chain.map(({point},i)=>point.clone().multiplyScalar(.5)
      .addScaledVector(chain[(i+127)%128].point,.25).addScaledVector(chain[(i+1)%128].point,.25));
    chain.forEach((a,i)=>a.point=points[i]);
  }
  const dropPath=collar(body,i=>chain[0].point.y-i*.0025,.005,true);
  dropPath[0]=chain[0];
  const upper=collar(body,a=>1.48-.019*Math.max(0,Math.cos(a))**2,.003);
  const {skinIndex,skinWeight}=body.geometry.attributes;
  let previous="",mesh:T.SkinnedMesh<T.BufferGeometry,T.MeshBasicMaterial>|undefined;
  return (choker:string,necklace:string)=>{
    if(previous===choker+"/"+necklace)return;
    previous=choker+"/"+necklace;
    if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=undefined}
    const pos:number[]=[],colors:number[]=[],indices:number[]=[],bones:number[]=[],weights:number[]=[];
    function add(g:T.BufferGeometry,color:string,anchor=band[0],loop?:typeof band){
      const start=pos.length/3,c=new T.Color(color),{position:p,normal:n}=g.attributes;
      for(let i=0;i<p.count;i++){
        const id=loop?loop[Math.floor(i/9)%loop.length].id:anchor.id;
        pos.push(p.getX(i),p.getY(i),p.getZ(i));
        const light=Math.max(0,.8*n.getZ(i)+.55*n.getY(i)-.22*n.getX(i));
        const shade=.31+.57*light+.55*light**12;
        colors.push(c.r*shade,c.g*shade,c.b*shade);
        for(let j=0;j<4;j++){bones.push(skinIndex.getComponent(id,j));weights.push(skinWeight.getComponent(id,j))}
      }
      if(g.index)for(const k of g.index.array)indices.push(start+k);
      else for(let i=0;i<p.count;i++)indices.push(start+i);
      g.dispose();
    }
    function strand(loop:typeof band,r:number,color:string,dy=0){
      const curve=new T.CatmullRomCurve3(loop.map(a=>a.point),true);
      // Use uniform parameter samples so each ring maps to its own skin anchor.
      curve.getPointAt=curve.getPoint;
      curve.getTangentAt=curve.getTangent;
      add(new T.TubeGeometry(curve,loop.length,r,8,true).translate(0,dy,0),color,loop[0],loop);
    }
    function bead(anchor:typeof band[number],r:number,color:string){
      const {x,y,z}=anchor.point;
      add(new T.SphereGeometry(r,12,8).translate(x,y,z),color,anchor);
    }
    if(choker==="Studs")band.forEach((a,i)=>{if(i%8===0)bead(a,.002,silver)});
    if(choker==="Velvet"||choker==="Crystal"){
      for(const dy of [-.003,.003])strand(band,.00055,metal(choker),dy);
    }
    if(necklace==="Pearls"){
      strand(chain,.0008,"#fbefe4");
      const curve=new T.CatmullRomCurve3(chain.map(a=>a.point),true);
      const count=Math.round(curve.getLength()/.0057);
      for(let i=0;i<count;i++){
        const point=curve.getPointAt(i/count);
        const closest=chain.reduce((a,b)=>a.point.distanceToSquared(point)<b.point.distanceToSquared(point)?a:b);
        bead({...closest,point},.00275,"#fff5eb");
      }
    }else if(necklace!=="None")strand(chain,.00095,metal(necklace));
    function pendant(name:string,anchor:typeof band[number],drop:number){
      const {x,y,z}=anchor.point,color=metal(name);
      function part(g:T.BufferGeometry,tint=color){
        add(g.rotateX(anchor===chain[0]?-.69:0).translate(x,y-drop,z+(anchor===chain[0]?drop*.95:.002)),tint,anchor);
      }
      if(drop)part(new T.TorusGeometry(.002,.0007,8,24).translate(0,drop,0));
      if(name==="Heart"||name==="Sweetheart"||name==="Twin hearts"){
        const points=Array.from({length:48},(_,i)=>{
          const t=i*Math.PI/24;
          return new T.Vector3(.008*Math.sin(t)**3,.0005*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)),0);
        });
        part(new T.TubeGeometry(new T.CatmullRomCurve3(points,true),64,.0011,8,true));
      }else if(name==="Crescent"){
        const moon=new T.Shape();
        moon.moveTo(.005,.008);
        moon.bezierCurveTo(-.013,.012,-.013,-.012,.005,-.008);
        moon.bezierCurveTo(-.005,-.005,-.005,.005,.005,.008);
        part(new T.ExtrudeGeometry(moon,{depth:.001,bevelThickness:.0003,bevelSize:.0003,bevelSegments:2}));
      }else if(name==="Bell bow"){
        for(const side of [-1,1]){
          part(new T.SphereGeometry(.006,16,10).scale(1.45,.85,.42).rotateZ(side*.32).translate(side*.008,.003,0),"#352837");
          part(new T.BoxGeometry(.004,.018,.001).rotateZ(side*.62).translate(side*.006,-.006,0),"#291d2b");
        }
        part(new T.SphereGeometry(.003,12,8).translate(0,0,.003));
        part(new T.SphereGeometry(.005,20,14).translate(0,-.008,.004));
        part(new T.TorusGeometry(.005,.00045,6,24).rotateX(Math.PI/2).translate(0,-.008,.004));
      }else if(name==="Cross"){
        part(new T.BoxGeometry(.003,.021,.0025).translate(0,-.003,0));
        part(new T.BoxGeometry(.013,.003,.0027).translate(0,.002,0));
      }else if(name==="Crystal"||name==="Star"){
        part(new T.OctahedronGeometry(.006).scale(.72,1.35,.6));
        if(name==="Star")part(new T.OctahedronGeometry(.006).scale(1.2,.38,.65));
        else part(new T.OctahedronGeometry(.004).scale(.72,1.35,.6).translate(0,0,.002),"#6ecaff");
      }else{
        part(new T.TorusGeometry(.006,.0011,10,36));
        if(name==="Locket")part(new T.SphereGeometry(.005,16,12).scale(1,1,.6),"#d02b58");
        if(name==="Orbit")part(new T.SphereGeometry(.003,16,12),"#fff6e5");
      }
    }
    if(["Suede","Sweetheart","Crescent","Bell bow"].includes(choker)){
      const halfHeight=choker==="Suede"?.010:.0055;
      const ribbon=new T.TubeGeometry(new T.CatmullRomCurve3(band.map(a=>a.point),true),128,.001,8,true);
      ribbon.translate(0,-1.489,0).scale(1,halfHeight/.001,1).translate(0,1.489,0);
      add(ribbon,"#201922",band[0],band);

      if(choker==="Sweetheart"){
        for(const i of [7,121])bead(band[i],.0023,silver);
        pendant(choker,band[0],0);
      }
      if(choker==="Bell bow")pendant(choker,band[0],.002);
      if(choker==="Crescent"){
        const p=band[0].point;
        for(let i=0;i<4;i++)add(new T.TorusGeometry(.0016,.00045,6,16).rotateY(i%2*.9).translate(0,p.y-.003-i*.0025,p.z+.002),silver);
        pendant(choker,band[0],.018);
      }
    }else if(!["Original","Studs"].includes(choker))pendant(choker,band[0],.004);
    if(necklace==="Duet"||necklace==="Lariat"){
      strand(upper,.00065,gold);
      upper.forEach((a,i)=>{if(i%8===0)bead(a,.00145,"#fff0cf")});
    }
    if(necklace==="Lariat"||necklace==="Twin hearts"){
      const twin=necklace==="Twin hearts";
      const path=new T.CatmullRomCurve3(dropPath.map(a=>a.point));
      path.getPointAt=path.getPoint;
      add(new T.TubeGeometry(path,16,twin?.0011:.00075,8,false),metal(necklace),chain[0],dropPath);
      dropPath.forEach((a,i)=>{if(i%4===0)bead(a,twin?.0016:.002,twin?silver:gold)});
      if(twin){
        pendant(necklace,chain[0],0);
        pendant(necklace,dropPath[16],0);
      }else{
        const p=dropPath[16].point;
        add(new T.OctahedronGeometry(.004).scale(.85,1.65,.85).translate(p.x,p.y,p.z),gold,dropPath[16]);
      }
    }else if(!["None","Pearls","Duet"].includes(necklace))pendant(necklace,chain[0],.007);
    if(!pos.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.setAttribute("skinIndex",new T.Uint16BufferAttribute(bones,4));
    g.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
    g.setIndex(indices);
    mesh=new T.SkinnedMesh(g,new T.MeshBasicMaterial({vertexColors:true}));
    mesh.name="Sylvia jewelry";
    mesh.bind(body.skeleton,body.bindMatrix);
    mesh.frustumCulled=false;
    body.add(mesh);
  };
}
