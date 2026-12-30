import * as T from 'three';

// Millimetres below the crown, positive Z toward the face.
export type EmberChain={group:string;points:T.Vector3[]; stiffness:number; dragForce:number};
export function emberBob(rig:EmberChain[]=[]){
  const pos:number[]=[],rgb:number[]=[],uv:number[]=[],ix:number[]=[];
  const V=T.Vector3, {sin,cos,PI}=Math;
  const strips:{start:number;end:number;bone:number;distance:number[]}[]=[];
  const sections=new Map<string,number[]>();
  let group="Inner shell";
  // Fit the surface and spring pivots in the same head space.
  function fit(p:T.Vector3){
    const s=T.MathUtils.smoothstep;
    const front=s(p.z,35,113)*(1-s(Math.abs(p.x),54,92));
    // Project the upper silhouettes onto one continuous ellipsoid. Keep some
    // radial variation for overlapping locks without flattening the crown.
    const x=p.x*(.923+.05*s(p.y,124,205));
    const z=p.z-15*front*s(p.y,16,110)-12*front*s(p.y,94,161)+9*s(-p.z,45,135);
    const y=133-p.y+5*s(p.y,125,177);
    const r=Math.hypot(x/109,y/124,(z+12)/(z>-12?109:128));
    const blend=(1-s(p.y,92,152))*s(r,.68,.9);
    // Keep the fine outer tier clear of the compressed crown surface.
    const tier=group.includes("layers") && group!=="Back layers";
    const clearance=group==="Mantle" ? .042*s(p.y,0,45)*(1-s(p.y,104,168)) : tier ? .008*s(p.y,5,54)*(1-s(p.y,116,174)):0;
    const scale=1+clearance+blend*(1/Math.max(.65,r)-1)*.83;
    const fitted=new V(x*scale*.001,1.639+y*scale*.001,((z+12)*scale-12)*.001);
    // Sweep the short side behind the ear before sampling the spring chain.
    if(["Inner shell","Crown","Mantle","Back layers","Temple layers R","Lower bob","Red nape","Nape wisps"].includes(group)){
      const turn=.56*s(-x,46,87)*s(p.y,80,174)*s(z,-105,12);
      const a=fitted.x,b=fitted.z+.012;
      fitted.x=a*cos(turn)-b*sin(turn);
      fitted.z=a*sin(turn)+b*cos(turn)-.012;
    }
    return fitted;
  }
  function grid(n:number,m:number,sample:(u:number,t:number)=>[T.Vector3,T.Color]){
    if(!sections.has(group))sections.set(group,[]);
    const faces=sections.get(group)!;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [p,c]=sample(i/n,j/m),k=pos.length/3;
      pos.push(...p.toArray());
      rgb.push(Math.min(1,c.r),Math.min(1,c.g),Math.min(1,c.b));uv.push(i/n,j/m);
      if(i&&j)faces.push(k-n-2,k-1,k,k-n-2,k,k-n-1);
    }
  }
  const smooth=T.MathUtils.smoothstep;
  const charcoal=new T.Color('#393544'),red=new T.Color('#d74556');
  const curve=(points:number[][])=>new T.CatmullRomCurve3(points.map(p=>new V(...p)));
  const profile=curve([[0,0,6],[52,57,17],[87,92,46],[105,112,88],[107,116,132],[95,104,177],[76,87,211],[59,64,236]]);
  grid(80,36,(u,t)=>{
    const {x,y,z}=profile.getPoint(t);
    const gap=.97*smooth(z,80,142)+.53*smooth(z,146,226);
    const ear=.59*smooth(z,126,174)+.27*smooth(z,182,228);
    const jaw=.76*smooth(z,180,238);
    const a=gap+jaw+u*(2*PI-2*gap-ear-jaw);
    return [fit(new V(x*sin(a),z+4,-14+y*cos(a))),charcoal.clone().multiplyScalar(.74+.10*Math.cos(18*a+.8*t))];
  });
  // Lenticular cross sections with a narrow edge shadow and a broad satin reflection.
  function lock(path:T.CatmullRomCurve3,normal:T.Vector3,pigment=charcoal,tip=.69){
    // A fixed root and two moving sections follow this lock's centre line.
    const lower=pigment===red;
    const width=.0125,thick=.0027;
    const phase=sin(rig.length*2.4);
    const bone=1+rig.length*2;
    // Measure along the fitted mesh rows so short and long locks have
    // the same flexible length, regardless of control point spacing.
    const rows=32;
    const params=Array.from({length:rows+1},(_,i)=>{
      const t=i/rows;
      return t>.88?1-(1-t)**2/.12:t;
    });
    const centers=params.map(t=>fit(path.getPoint(t)));
    const distance=new Array<number>(rows+1).fill(0);
    for(let i=rows-1;i>=0;i--)distance[i]=distance[i+1]+centers[i].distanceTo(centers[i+1]);
    const pointAt=(d:number)=>{
      const i=distance.findIndex(v=>v<=d);
      if(i===0)return centers[0].clone();
      return centers[i].clone().lerp(centers[i-1],(d-distance[i])/(distance[i-1]-distance[i]));
    };
    const points=[.072,.036,0].map(pointAt);
    rig.push({group,points,stiffness:2.4,dragForce:.4});
    const start=pos.length/3;
    grid(16,rows,(u,v)=>{
      const row=Math.round(v*rows),t=params[row];
      const p=path.getPoint(t);
      const dir=centers[Math.min(rows,row+1)].clone().sub(centers[Math.max(0,row-1)]).normalize();
      // Keep the ribbon width tangent to the skull as the ends turn outward.
      const skirt=group==="Lower bob"||group==="Red nape"||group==="Nape wisps";
      const axis=new V(normal.x,-normal.y,normal.z);
      const across=skirt?new V(normal.z,0,-normal.x):axis.cross(dir).normalize();
      const out=dir.clone().cross(across).normalize();
      const a=2*PI*u,b=sin(a),h=cos(a);
      // Feather the sides into a small rounded tip.
      const blunt=group==="Bangs";
      const startRound=blunt?.75:tip+(1-tip)*.21;
      const end=Math.max(0,(t-startRound)/(1-startRound));
      const curl=group==="Cheek curl"?1-.48*smooth(t,.42,.84):1;
      const taper=curl*(.09+.91*smooth(t,0,.32))*(1-(blunt ? .46 : .52)*smooth(t,tip,1))*
        Math.pow(Math.max(0,1-end*end),blunt?.49:lower?.78:.67);
      const band=(p.y-74-.17*p.x+3*b+phase*2)/11;
      const edge=smooth(Math.abs(b),.72,1);
      const silk=.065*cos(8*b+phase)+.045*sin(23*b+t*2);
      const sheen=Math.exp(-band*band)*(1.64+.29*cos(b*11)+.17*phase);
      const value=(.79+.27*h+silk-.5*edge+.08*phase)*
        (.91+.26*sin(PI*t)+(lower?0:sheen))*(1-.46*smooth(t,.68,1));
      return [centers[row].clone().addScaledVector(across,b*width*taper).addScaledVector(out,h*thick*taper),pigment.clone().multiplyScalar(value).multiplyScalar(lower?1:1+.09*sheen)];
    });
    strips.push({start,end:pos.length/3,bone,distance});
  }
  for(let i=0;i<12;i++){
    const a=1.82+i*(2*PI-3.57)/11+.04*sin(i*7);
    const radial=new V(sin(a),0,cos(a));
    const ring=(r:number,y:number,turn:number)=>[r*sin(a+turn),y,-13+(r+9)*cos(a+turn)];
    group="Red nape";
    lock(curve([ring(66,155,0),ring(81,196,.02),ring(90,232,.035*sin(i)),ring(110,253+6*cos(i*2.6),.14*sin(i*1.7))]),radial,red,.52);
    group="Lower bob";
    lock(curve([ring(82,118,0),ring(101,160,.02),ring(101,204,.10),ring(121+6*cos(i*2),223+7*sin(i*2.3),.26)]),radial,charcoal,.61);
  }
  for(let i=0;i<18;i++){
    group="Back layers";
    const a=i===0?.92:1.08+i*(2*PI-2.36)/17;
    const points=[0,.17,.32,.49,.64,.78,.91].map((t,k)=>{
      const p=profile.getPoint(t),angle=i===0?.87+.15*sin(PI*t):a-.29+.48*sin(PI*t)-.14*cos(i)*t;
      return [(p.x+5)*sin(angle),p.z-5-(k===6?8+8*cos(i*2):0),-14+(p.y+6)*cos(angle)];
    });
    lock(curve(points),new V(sin(a),-.42,cos(a)),charcoal,.48);
  }
  // Centre-back overlap covers the part when the outer panels swing apart.
  for(const sign of [-1,1]){
    lock(curve([[0,26,-70],[sign*15,74,-128],[sign*25,134,-143],[-sign*1,177,-129+sign*4],[-sign*39,208+8*sign,-110]]),
      new V(0,-.18,-1),charcoal,.47);
  }
  group="Crown";
  // A shorter offset crown tier breaks up the long panels across the back.
  for(let i=0;i<9;i++){
    const a=i===0?1.41:1.16+i*.477;
    const points=[0,.14,.27,.43,.58,.72].map((t,k)=>{
      const p=profile.getPoint(t),turn=a+.1-.24*sin(PI*t)+.23*t*t;
      const lift=(i===0?6:11)*smooth(t,0,.34);
      return [(p.x+lift)*sin(turn),p.z-4+(k===5?13*cos(i*2.2):0),-14+(p.y+lift)*cos(turn)];
    });
    lock(curve(points),new V(sin(a),-.36,cos(a)),charcoal,.44);
  }
  // Interleave a continuous fan along both temples and the entire rear arc.
  // Match the angular spacing to the fringe and stagger the ends by layer.
  for(let i=0;i<24;i++){
    const a=.9+i*(2*PI-1.8)/23;
    const side=Math.abs(sin(a)),alternate=i%2===0;
    group=a<1.94?"Temple layers L":a>4.34?"Temple layers R":"Occipital layers";
    const drop=(alternate?165:194)-20*side+8*sin(2.1*i);
    const points=[0,.17,.33,.49,.65,.82,1].map(t=>{
      const y=drop*t;
      const turn=a+.165*sin(PI*t)-.08*t+.11*smooth(t,.72,1)*cos(a);
      const outer=Math.sqrt(Math.max(.12,1-((y-129)/131)**2));
      const lift=(alternate?5:3)*sin(PI*t);
      const radius=outer*(114+lift);
      const x=radius*sin(turn);
      const z=(cos(turn)>0?111:137)*outer*cos(turn)-13;
      return [x,Math.max(6,y),z];
    });
    lock(curve(points),new V(sin(a),-.28,cos(a)),charcoal,.54);
  }
  group="Nape wisps";
  for(let i=0;i<10;i++){
    const a=1.95+i*.268;
    const arc=(r:number,y:number,b:number)=>[r*sin(a+b),y,(r+12)*cos(a+b)-12];
    lock(curve([arc(97,144,-.1),arc(106,177,0),arc(99,205,.07),
      arc(117,226+6*sin(i*4),.24)]),new V(sin(a),0,cos(a)),charcoal,.47);
  }
  // Overlapping locks meet at the crown and curl inward over the finer layer.
  group="Mantle";
  for(let i=0;i<19;i++){
    const a=1.23+i*3.86/18;
    const sweep=i<10?-1:1;
    const length=163+18*sin(i*2.3)-9*Math.cos(a);
    const path=[0,.15,.32,.53,.72,.88,1].map(t=>{
      const y=length*t;
      const angle=a+sweep*(.065*sin(t*PI)-.18*t*t);
      const r=Math.sqrt(Math.max(0,1-((y-128)/128)**2));
      const rise=smooth(t,.01,.35)*(1-.38*smooth(t,.79,1));
      return [(112+6*rise)*r*sin(angle),y+3,(cos(angle)>0?116:138+7*rise)*r*cos(angle)-12];
    });
    lock(curve(path),new V(sin(a),-.36,cos(a)),charcoal,.56);
  }
  group="Bangs";
  const front=new V(0,-.22,1);
  // Sweep each narrow lock along its own arc. Let the forehead show
  // between the length groups instead of filling it with a single panel.
  function bang(root:number,arch:number,bend:number,end:number,length:number,lift:number,tip:number){
    const reach=(x:number)=>111-.0058*x*x+lift;
    const path=curve([[root*.1,7,8],[root,20,54-.006*root*root],
      [arch,61,reach(arch)-9],[bend,length*.77,reach(bend)],
      [end,length-5,reach(end)-4]]);
    lock(path,new V(arch*.008,-.18,1),charcoal,tip+.085);
  }
  // Root, arch, lower bend, tip, drop, depth offset, taper.
  // Offset part with two opposing sweeps and a longer lock near the bridge.
  // Stagger the short side above the frame so the tips do not converge.
  bang(-22,-43,-60,-85,153,3,.47);
  bang(-12,-24,-47,-64,162,2,.44);
  bang(-3,-7,-30,-55,158,3,.45);
  bang(6,9,-13,-39,151,3,.43);
  bang(15,22,5,-24,143,2,.45);
  bang(25,39,50,67,156,2,.45);
  bang(34,52,65,73,172,2,.49);
  bang(41,66,76,63,184,1,.52);
  group="Swept fringe";
  bang(-25,-53,-71,-88,149,7,.47);
  bang(-9,-18,-39,-78,150,9,.46);
  bang(6,8,-17,-48,159,10,.45);
  bang(16,19,-2,-32,172,11,.45);
  bang(22,29,14,-12,190,14,.43);
  bang(28,42,54,74,175,9,.48);
  group="Part accents";
  bang(13,9,-25,-81,140,15,.45);
  bang(20,26,3,-35,157,16,.45);
  bang(27,37,43,65,154,11,.44);
  group="Short temple";
  // Parallel arcs tuck over the ear. The cheek curl stays clear of the lens.
  lock(curve([[12,5,5],[-40,25,66],[-78,84,86],[-92,128,67],[-105,145,29],[-105,139,-9]]),new V(-1,-.2,.55),charcoal,.60);
  lock(curve([[6,5,5],[-48,25,56],[-91,83,67],[-102,123,49],[-111,135,14],[-106,145,-28]]),new V(-1,-.2,.32),charcoal,.58);
  lock(curve([[-12,8,3],[-68,37,42],[-104,92,44],[-112,119,18],[-112,140,-22],[-100,172,-44]]),new V(-1,-.16,.17),charcoal,.60);
  lock(curve([[-48,26,52],[-84,91,59],[-94,140,39],[-89,174,27],[-85,196,34]]),new V(-1,-.12,.15),charcoal,.52);
  group="Cheek curl";
  lock(curve([[4,6,4],[-49,29,61],[-83,82,82],[-93,135,59],[-90,175,47],[-80,201,51],[-67,225,62],[-64,238,53]]),new V(-1,-.12,.42),charcoal,.45);
  group="Long temple";
  // Keep the temple ribbons broad in profile as they turn in under the cheek.
  lock(curve([[0,6,0],[53,27,62],[86,85,81],[95,152,70],[85,208,52],[64,247,64]]),new V(1,-.15,.34),charcoal,.68);
  lock(curve([[0,6,0],[61,27,54],[96,86,65],[103,151,54],[94,199,35],[75,239,45]]),new V(1,-.15,.22),charcoal,.64);
  lock(curve([[5,8,0],[72,37,35],[105,93,42],[108,151,35],[98,188,18],[82,218,26]]),new V(1,-.12,.11),charcoal,.62);
  lock(curve([[20,11,22],[73,59,73],[81,128,90],[70,179,89]]),front);
  group="Fringe edges";
  bang(38,59,75,54,202,10,.49);
  const g=new T.BufferGeometry(),n=pos.length/3;
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const joints=new Uint16Array(4*n),weights=new Float32Array(4*n);
  for(let i=0;i<n;i++){weights[i*4]=1}
  for(const {start,end,bone,distance} of strips){
    for(let i=start;i<end;i++){
      const d=distance[Math.round(uv[i*2+1]*(distance.length-1))];
      const amount=.5*(1-smooth(d,.008,.072)),tip=1-smooth(d,0,.036);
      joints[i*4+1]=bone;
      weights[i*4]=1-amount;
      weights[i*4+1]=amount*(1-tip);
      joints[i*4+2]=bone+1;
      weights[i*4+2]=amount*tip;
    }
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
  g.userData.sections=[...sections.keys()];
  for(const faces of sections.values()){
    g.addGroup(ix.length,faces.length,g.groups.length);
    for(const index of faces)ix.push(index);
  }
  g.setIndex(ix);g.computeVertexNormals();
  return g;
}
