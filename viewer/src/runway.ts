import {lineGarment} from "./meshFinish.ts";
import { weave } from "./fabricDetail.ts";
import * as T from 'three';

export const runwayNames:Record<string,string> = {
  Sylvia: 'Midnight corsage', Sylvia_bodysuit_pants: 'Eclipse unitard',
  Sylvia_bodysuit_skirt: 'Violet cascade', Sylvia_casual_short: 'Cutaway sprint',
  Sylvia_casual_skirt: 'Pearl wrap', Sylvia_casual: 'Obsidian cross',
  Sylvia_comfy: 'Sage ballet', Sylvia_dress_jacket: 'Cathedral train', Sylvia_hoodie: 'Storm bolero',
};
export const raveNames:Record<string,string>={
  Sylvia:'Tartan crush', Sylvia_bodysuit_pants:'Afterhours', Sylvia_bodysuit_skirt:'Cherry bomb',
  Sylvia_casual_short:'Strobe', Sylvia_casual_skirt:'Static', Sylvia_casual:'Blackout',
  Sylvia_comfy:'Candy riot', Sylvia_dress_jacket:'Redline', Sylvia_hoodie:'Bass drop',
};
export const knitNames:Record<string,string>={
  Sylvia:'Smoke cable', Sylvia_bodysuit_pants:'Pink noise', Sylvia_bodysuit_skirt:'Nightfall',
  Sylvia_casual_short:'Strawberry milk', Sylvia_casual_skirt:'Black cherry', Sylvia_casual:'Charcoal wrap',
  Sylvia_comfy:'Cloud nine', Sylvia_dress_jacket:'Moonlight', Sylvia_hoodie:'Sugar rush',
};
let knitAtlas:T.Texture;
function wool(){
  if(!knitAtlas){
    knitAtlas=new T.TextureLoader().load(new URL('./knit.png',import.meta.url).href);
    knitAtlas.colorSpace=T.SRGBColorSpace;
    knitAtlas.anisotropy=2;
  }
  return knitAtlas;
}
let atlas:T.Texture;
function vinyl(){
  if(!atlas){
    atlas=new T.TextureLoader().load(new URL('./rave.png',import.meta.url).href);
    atlas.colorSpace=T.SRGBColorSpace;
    atlas.anisotropy=2;
  }
  return atlas;
}
type Body=T.SkinnedMesh<T.BufferGeometry,T.Material>;
type Vertex={p:T.Vector3,n:T.Vector3,w:Map<number,number>};
type Cut=(x:number,y:number,z:number)=>number;
const {abs,min,max,sin,cos,PI}=Math;
const ink=0x292631, bone=0xf2e6d2, pearl=0xbfb7bc, plum=0x594568, navy=0x363756;
function interpolate(a:Vertex,b:Vertex,t:number):Vertex{
  const w=new Map<number,number>();
  a.w.forEach((v,k)=>w.set(k,v*(1-t)));
  b.w.forEach((v,k)=>w.set(k,(w.get(k)||0)+t*v));
  return {p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t),w};
}

// Each panel is cut into new triangles in bind space. Keep the interpolated
// bone influences at cut edges, including where two panels meet.
export function runway(root:T.Object3D,file:string,mode="Runway"){
  const knit=mode==="Knits", rave=mode==="Rave" || knit;
  const model=file.replace(/\.vrm$/i,'');
  let body:Body;
  root.traverse(o=>{
    const m=o as Body;
    if(m.isSkinnedMesh && m.material.name?.startsWith('N00_000_00_Body_00_SKIN')&&!m.material.name.includes('Outline'))body=m;
  });
  if(!body||!runwayNames[model])throw Error('Missing runway fitting surface');
  const joint=body.skeleton.bones.findIndex(b=>b.name==='J_Bip_L_UpperArm');
  const offset=body.skeleton.boneInverses[joint].clone().invert().elements[13]-1.564;
  let source=body;
  function surface(){
  const {position,normal,skinWeight,skinIndex}=source.geometry.attributes;
  const indices=source.geometry.index!.array.subarray(0,source.geometry.userData.outerIndices);
  const vertices:Vertex[]=Array.from({length:position.count},(_,i)=>{
    const w=new Map<number,number>();
    for(let j=0;j<4;j++)if(skinWeight.getComponent(i,j)>0)w.set(skinIndex.getComponent(i,j),skinWeight.getComponent(i,j));
    const p=new T.Vector3().fromBufferAttribute(position,i);
    p.y-=offset;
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
    const textured=rave && fabricId>=0;
    const xyz:number[]=[],rgb:number[]=[],ids:number[]=[],weights:number[]=[],ix:number[]=[];
    const color=new T.Color();
    function put(p:T.Vector3,w:Map<number,number>,tone:number,light:number){
      if(textured){
        if(knit){
          // Mirror the repeat at the side seams instead of flattening it in profile.
          const x=abs(p.x);
          const wrap=Math.atan2(p.x,abs(p.z-.025))/PI;
          const arm=T.MathUtils.smoothstep(x,.175,.243)*T.MathUtils.smoothstep(p.y,1.38,1.47);
          const around=Math.atan2(p.y-1.558,abs(p.z-.018))/PI;
          const u=T.MathUtils.lerp(wrap,around,arm);
          const v=T.MathUtils.lerp((p.y-1.295)*1.28,(.405-x)*1.89,arm);
          uv.push(.5*(fabric%2)+.25+.476*u,(fabric<2?.5:0)+.25+.476*T.MathUtils.clamp(v,-.5,.5));
        }
        else uv.push(.5*(fabric%2)+.25+.47*T.MathUtils.clamp(p.x*1.85,-.5,.5),
          (fabric<2?.5:0)+.25+.47*T.MathUtils.clamp((p.y-1.26)*1.3-(fabric===0?.18:0),-.5,.5));
      }
      xyz.push(p.x,p.y+offset,p.z);
      color.setHex(tone).multiplyScalar(light);
      rgb.push(color.r,color.g,color.b);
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
      if(textured)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(ix);g.computeVertexNormals();
      lineGarment(g,.0025);
      const mesh=new T.SkinnedMesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
      if(textured){
        mesh.material.map=knit?wool():vinyl();
        if(!knit && fabric===0)mesh.material.color.multiplyScalar(3.5);
      }
      else if(!rave)weave(mesh.material,name);
      if (knit && textured) {
        const paint = [
          'vec3(.39,.40,.46)',
          'mix(vec3(.035,.024,.048),vec3(.79,.31,.48),stripeFill)',
          'vec3(.081,.054,.09)',
          'vec3(.96,.865,.745)',
        ][fabricId];
        const tailored = name === 'Hot pants';
        mesh.material.customProgramCacheKey = () => 'knitPaint:' + fabricId + ':' + tailored;
        mesh.material.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <map_fragment>', `
              // The twelve bands on the atlas follow the same sleeve and torso UVs.
              float stripe = sin(75.398224 * (vMapUv.y - .5));
              float width = max(fwidth(stripe)*.52,.001);
              float stripeFill = 1.-smoothstep(-width,width,stripe);
              vec4 texel = texture2D(map,vMapUv);
              diffuseColor *= vec4(${paint},texel.a);
            `)
            .replace('#include <color_fragment>', `
              float value = dot(vColor.rgb,vec3(.2126,.7152,.0722));
              float fill = mix(.73,1.,smoothstep(.695,.725,value));
              diffuseColor.rgb *= vec3(fill);
              ${tailored ? `
                float seam = abs(abs(vMapUv.x-.25)-.105);
                float seamWidth = max(.0007,fwidth(seam));
                float stitch = 1.-smoothstep(0.,seamWidth,seam);
                diffuseColor.rgb *= 1.-.46*stitch;
              ` : ''}
            `);
        };
      }
      mesh.name=(knit?knitNames:rave?raveNames:runwayNames)[model]+' / '+name;
      mesh.frustumCulled=false;
      mesh.bind(source.skeleton,source.bindMatrix);parts.push(mesh);
    }
    return {put,ix,finish};
  }
  function panel(name:string,cut:Cut,tone:number,trim:number,lo:number,hi:number,lift=0.004){
    const {put,ix,finish}=piece(name);
    const distance=(v:Vertex)=>cut(v.p.x,v.p.y,v.p.z);
    function emit(v:Vertex,d:number){
      const n=v.n.clone().normalize();
      const x=abs(v.p.x);
      const sleeve=knit && (name==='Open cardigan'||name==='Cable dress');
      const puff=sleeve?T.MathUtils.smoothstep(x,.139,.27)*(.022+.004*sin(86*x+v.p.z*14)):0;
      const p=v.p.clone().addScaledVector(n,lift+puff);
      const shade=0.74+0.19*n.y+0.15*n.z+0.21*max(0,n.z*0.85-n.x*0.5)**8;
      const edge=min(1,max(0,1-d/0.0035));
      const color=new T.Color(tone).lerp(new T.Color(trim),edge*0.68);
      return put(p,v.w,color.getHex(),shade);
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
    const {put,ix,finish}=piece(name),cols=240,rows=40;
    const ring=(y:number,a:number)=>{
      const ray=new T.Ray(new T.Vector3(0,y,0.025),new T.Vector3(sin(a),0,cos(a)));
      const hit=new T.Vector3(),bc=new T.Vector3();
      let out:Vertex|undefined,far=0;
      for(let i=0;i<indices.length;i+=3){
        const A=vertices[indices[i]],B=vertices[indices[i+1]],C=vertices[indices[i+2]];
        if(y<min(A.p.y,B.p.y,C.p.y)||y>max(A.p.y,B.p.y,C.p.y))continue;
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
        const r=ease+(knit?.012:.009)+0.012*sin(k*PI)+0.002*sin(PI*T.MathUtils.smoothstep(t,0.93,1))+t*(flare+0.014+0.009*wave+0.0017*sin(2*a*folds+0.8*t)+0.0012*cos(3*a*folds-0.6*t))+(knit?.054:.043)*k*k*max(0,cos(a))+(petal?0.016:0);
        const follow=knit
          ? T.MathUtils.smoothstep(h,waist-1.165,waist-1.005)*.96
          : T.MathUtils.smoothstep(h,waist-1.15,waist-0.958)*.83;
        if(follow>0){
          q.w.forEach((v,id)=>q.w.set(id,v*(1-follow)));
          for(const sign of [-1,1]){
            const id=body.skeleton.bones.findIndex(b=>b.name==='J_Bip_'+(sign>0?'L':'R')+'_UpperLeg');
            if(id>=0)q.w.set(id,(q.w.get(id)||0)+follow*T.MathUtils.smoothstep(sign*sin(a),-.48,.48));
          }
        }
        q.p.set(q.p.x+r*sin(a),waist-h,q.p.z+r*cos(a));
        const idx=put(q.p,q.w,knit?t>.908?0xdad1d6:tone:j===rows||j===0?trim:!knit && t<0.12?ink:tone,0.83+0.24*wave+0.11*cos(a));
        if(i&&j){const b=idx-rows-1;ix.push(b-1,b,idx,idx,b-1,idx-1)}
      }
    }
    finish();
  }
  const band=(low:number,high:number):Cut=>(x,y)=>min(y-low,high-y);
  const short=(waist:number,hem:number):Cut=>(x,y,z)=>min(waist-y,y-hem-0.032*abs(x)*5+0.018*z);
  if(rave){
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
    if(knit && model!=='Sylvia_hoodie'){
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
    }else switch(model){
      case 'Sylvia': crop(0,1.31);halter(true);mini(1,20,.034);break;
      case 'Sylvia_bodysuit_pants':
        fitted(0,'Side cut catsuit',(x,y)=>min(y-.19,1.512-y+.25*x,.175-abs(x)*T.MathUtils.smoothstep(y,1.23,1.45),
          max(abs(y-1.298)-.066,.053-abs(x))),.18,1.57);
        sleeves(2,.36);break;
      case 'Sylvia_bodysuit_skirt': crop(2,1.197);mini(2,4,-.038);sleeves(0,.26);break;
      case 'Sylvia_casual_short': crop(3,1.369);halter();shorts(0);break;
      case 'Sylvia_casual_skirt': crop(1,1.36,.21);mini(0,14);sleeves(1,.39);break;
      case 'Sylvia_casual': crop(0,1.29,-.15);halter();shorts(2,.911);sleeves(0,.303);break;
      case 'Sylvia_comfy': crop(2,1.367);halter(true);mini(1,11,-.024);sleeves(3,.43);break;
      case 'Sylvia_dress_jacket': crop(0,1.196);mini(0,3,.042);sleeves(2,.235);break;
      case 'Sylvia_hoodie':
        root.traverse(o=>{
          const m=o as Body;
          if(m.isSkinnedMesh && m.material.name?.startsWith("N00_005_01_Tops")&&!m.material.name.includes("Outline"))source=m;
        });
        ({indices,vertices}=surface());
        const hem:Cut=(x,y)=>knit?y-1.287+.009*cos(17*x):y-1.32+.12*x;
        fitted(knit?1:2,knit?'Striped hoodie':'Cropped vinyl hoodie',hem,1.19,1.85);
        fitted(knit?2:3,'Hem band',(x,y,z)=>min(hem(x,y,z),.022-hem(x,y,z)),1.19,1.49,.009);
        source=body;
        ({indices,vertices}=surface());
        shorts(knit?2:1,.916);break;
    }
    if(!knit){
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
      panel('Plunge bodice',(x,y,z)=>min(y-1.29,1.55-y,.137-abs(x),z>0?abs(x)+.055-0.66*(y-1.44):1),plum,pearl,1.28,1.56);
      skirt('Diagonal cascade',1.277,.296,.069,9,navy,plum,a=>.055*sin(a));
      skirt('Side petal',1.27,.171,.065,7,0x97879f,pearl,a=>.051*cos(a),-2.8,.55);
      break;
    case 'Sylvia_casual_short':
      panel('One shoulder',(x,y,z)=>min(y-1.374+.12*x,1.508-y+.55*x,.164-abs(x)),0x343953,pearl,1.33,1.61);
      panel('High hip shorts',(x,y,z)=>min(short(1.23,.934)(x,y,z),1.194+.36*abs(x)-y),ink,navy,.92,1.24);
      panel('Thigh band',(x,y)=>min(-x,y-.826,.859-y),ink,pearl,.82,.87);
      break;
    case 'Sylvia_casual_skirt':
      panel('Ivory bandeau',(x,y,z)=>min(y-1.37-.16*x,1.486-y-.16*x),bone,pearl,1.32,1.55);
      skirt('Wrap mini',1.243,.266,.046,4,0x918399,bone,a=>.039*sin(a+.6),-3.9,2.45);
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
      panel('Storm cape',(x,y,z)=>y-1.304+0.136*x,0x706181,pearl,1.2,1.8);
      source=body;
      ({indices,vertices}=surface());
      panel('Low waist bike shorts',short(1.19,.829),navy,ink,.8,1.2);
      break;
  }
  for(const part of parts)body.add(part);
  return ()=>parts.forEach(m=>{m.removeFromParent();m.geometry.dispose();m.material.dispose()});
}

