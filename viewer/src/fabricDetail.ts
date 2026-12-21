import * as T from "three";
import twill from "../../src/assets/images/fabric_pearl_twill.png";
import jacquard from "../../src/assets/images/fabric_ginkgo.png";
import knit from "../../src/assets/images/fabric_cashmere.jpg";
import hide from "../../src/assets/images/fabric_calfskin_leather_1797345603053.jpg";

// Shared single-channel detail maps. Mirror each tile so opposite edges meet.
// Keeping the dye in the existing albedo preserves the artist's seams and alpha.
const maps = new Map<string,T.DataTexture>();
const size = 4096;
async function bake(url:string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  const tile = size/4;
  canvas.width = canvas.height = tile;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image,0,0,tile,tile);
  const raw = ctx.getImageData(0,0,tile,tile).data;
  const pixels = new Uint8Array(size*size);
  let sum=0, square=0;
  for(let i=0;i<raw.length;i+=4){
    const l=raw[i+1];
    sum+=l; square+=l*l;
  }
  const mean=sum/(tile*tile);
  const gain=34/Math.sqrt(Math.max(1,square/(tile*tile)-mean*mean));
  for(let y=0;y<tile;y++){
    const row=pixels.subarray(y*size,(y+1)*size);
    for(let x=0;x<tile;x++){
      const value=128+(raw[4*(y*tile+x)+1]-mean)*gain;
      row[x]=row[2*tile-1-x]=Math.max(0,Math.min(255,value));
    }
    row.set(row.subarray(0,2*tile),2*tile);
    for(const dest of [2*tile-y-1,2*tile+y,size-y-1])pixels.set(row,dest*size);
  }
  const map=new T.DataTexture(pixels,size,size,T.RedFormat);
  map.name="Fabric 4K "+url.split("/").pop();
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.anisotropy=8;
  map.needsUpdate=true;
  maps.set(url,map);
}
let ready: Promise<void>|undefined;
export function loadFabrics(){
  return ready??=(async()=>{for(const url of [twill,jacquard,knit,hide])await bake(url)})();
}

const declarations = `
varying vec3 fabricPosition;
varying vec3 fabricWeight;
`;
const sample = `
uniform sampler2D fabricMap;
uniform float fabricScale;
float fabricDetail(){
  vec3 w=fabricWeight/max(dot(fabricWeight,vec3(1.)),0.0001);
  vec3 p=fabricPosition*fabricScale;
  vec3 thread=vec3(texture2D(fabricMap,p.zy).r,texture2D(fabricMap,p.xz).r,texture2D(fabricMap,p.xy).r);
  return dot(w,thread)-0.502;
}
`;

// Bind-space projection also works on the generated pieces without UVs.
export function weave(material:T.Material,name:string,body=false){
  const url=/shoe|boot|leather|belt/i.test(name)?hide:
    /knit|hood|sleeve|sweater/i.test(name)?knit:
    /tops|onepiece|corset|cascade|bustier|train|ballet|tailoring/i.test(name)?jacquard:twill;
  const previous=material.onBeforeCompile, key=material.customProgramCacheKey;
  material.customProgramCacheKey=()=>key.call(material)+"|woven4k"+body;
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer);
    shader.uniforms.fabricMap={value:maps.get(url)};
    shader.uniforms.fabricScale={value:url===jacquard?1.55:0.97};
    shader.vertexShader=declarations+shader.vertexShader.replace(/void main\s*\(\s*\)\s*\{/, `void main(){
      fabricPosition=position;
      fabricWeight=pow(abs(normal),vec3(4.0));`);
    shader.fragmentShader=declarations+sample+shader.fragmentShader;
    if(body){
      shader.fragmentShader=shader.fragmentShader.replace("float bare = 1.0 - stocking;",`
        col *= 1.0 + fabricDetail()*stocking*0.9;
        float bare = 1.0 - stocking;`);
    }else if(material instanceof T.MeshBasicMaterial){
      shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        diffuseColor.rgb *= 1.0 + 1.45*fabricDetail();`);
    }else{
      shader.fragmentShader=shader.fragmentShader.replace("col += totalEmissiveRadiance;",`
        col *= 1.0 + 1.2*fabricDetail();
        col += totalEmissiveRadiance;`);
    }
  };
  material.needsUpdate=true;
}
