import {createJewelry,chokers,necklaces,jewelryIcon} from "./jewelry.ts";
import {attachEmber} from "./emberRig.ts";
import {sweepBob} from "./sweepBob.ts";
import { featheredBob, layeredCuts } from "./finishModel";
import {installPortraitMaterial} from "./flatFace";
import { faceColors, facePainter } from './faceColors.ts';
import { setLayerMask } from "./skinGloss.ts";
import layersUrl from "../../src/assets/images/sylvia-layers.png";
import { contourBody, softenBustCreases, applyLayers, placements, layerOptions, preview as previewCanvas, skinSource, tattooArt } from "./baseLayers.ts";
import * as T from "three";

const shades = {Ink:"#302b3d", Ivory:"#ede1ce", Plum:"#715574", Sage:"#94a890", Navy:"#414267", Mocha:"#806151"};
const runway:Record<string,string>={Sylvia:"Ink",Sylvia_bodysuit_pants:"Ink",Sylvia_bodysuit_skirt:"Sage",Sylvia_casual_short:"Navy",Sylvia_casual_skirt:"Ivory",Sylvia_casual:"Ink",Sylvia_comfy:"Sage",Sylvia_dress_jacket:"Ink",Sylvia_hoodie:"Navy"};
const colors = {Onyx:"#251e22",Black:"#131217",Midnight:"#202134",Espresso:"#583931",Raven:"#292534",Honey:"#d89f62",Rose:"#de93aa",Lilac:"#a790de",Silver:"#adbbd6",Pearl:"#f5e9e6",Sakura:"#f1a3b8",Copper:"#be684d",Merlot:"#87344e",Denim:"#607ba4",Mint:"#8ac4b8"};
const highlights=["Matte","Silk","Pearl","Rose gold"];
const settings = {choker:"Original",necklace:"None",highlight:"Silk",makeup:"Original",iris:"Original",brow:"Original",liner:"Original",lips:"Original",placement:"Waist",bra:"Original",brief:"Original",tattoo:"Original",stock:"Original",base:"Match outfit",hair:"Onyx",cut:"Feathered",frames:"Original"};
const storageKey="sylvia.appearance.v1";
try {
  const saved=JSON.parse(localStorage.getItem(storageKey)??"{}");
  for(const k of Object.keys(settings))if(typeof saved?.[k]==="string")settings[k]=saved[k];
  if(!saved?.featheredAvailable){ settings.cut="Feathered";settings.hair="Onyx"; }
} catch {}
const saved=new WeakMap<T.Object3D,ReturnType<typeof setup>>();

export function getAppearanceSettings(){
  return {...settings};
}

export function applyAppearanceSettings(savedSettings:Record<string,unknown>){
  if(!savedSettings||typeof savedSettings!=="object")return;
  const target=settings as Record<string,string>;
  for(const key of Object.keys(settings)){
    const value=savedSettings[key];
    if(typeof value==="string")target[key]=value;
  }
  try{localStorage.setItem(storageKey,JSON.stringify({...settings,featheredAvailable:true}))}catch{}
}

function glasses(body:T.SkinnedMesh,style:string){
  const index=body.skeleton.bones.findIndex(b=>b.name==="J_Bip_C_Head");
  const head=body.skeleton.bones[index];
  const mount=new T.Group();
  // Frame centres sit just below the iris on the head's rest axis.
  mount.position.setFromMatrixPosition(body.skeleton.boneInverses[index].clone().invert());
  mount.position.add(new T.Vector3(0,.052,.112));
  mount.updateMatrix();
  mount.applyMatrix4(body.skeleton.boneInverses[index]);
  head.add(mount);
  const round=style==="Gold round";
  const metal=new T.MeshStandardMaterial({color:round?0xe6bd7e:0x211d2a,roughness:0.36,metalness:0.28});
  const lens=new T.MeshBasicMaterial({color:round?0xe6d2bd:0x595272,transparent:true,opacity:round?0.10:0.34,side:T.DoubleSide,depthWrite:false});
  installPortraitMaterial(metal);
  installPortraitMaterial(lens);
  function wire(points:T.Vector3[],closed=false){
    const path=new T.CatmullRomCurve3(points,closed);
    mount.add(new T.Mesh(new T.TubeGeometry(path,closed?64:18,round?0.00115:0.0022,8,closed),metal));
  }
  for(const side of [-1,1]){
    const points=Array.from({length:48},(_,i)=>{
      const t=i*Math.PI/24, x=Math.cos(t), y=Math.sin(t);
      const dx=round?0.032*x:0.035*Math.sign(x)*Math.pow(Math.abs(x),0.7);
      return new T.Vector3(side*(0.041+dx),round?0.031*y:0.021*y+0.008*x+0.006*x*x,-0.23*dx);
    });
    wire(points,true);
    const geom=new T.BufferGeometry().setFromPoints([new T.Vector3(side*0.041,0,0),...points]);
    geom.setIndex(points.flatMap((_,i)=>[0,i+1,(i+1)%48+1]));
    mount.add(new T.Mesh(geom,lens));
    wire([points[0],new T.Vector3(side*0.087,0.004, -0.038),new T.Vector3(side*0.088,-0.005,-0.135)]);
  }
  wire([new T.Vector3(-0.009,0.002,0.007),new T.Vector3(0,0.007,0.01),new T.Vector3(0.009,0.002,0.007)]);
  return ()=>{mount.removeFromParent();mount.children.forEach((c:T.Mesh)=>c.geometry.dispose());metal.dispose();lens.dispose()};
}

// Keep complete strand islands and both MToon draw groups.
function bob(source:T.BufferGeometry){
  const g=source.clone(),pos=g.attributes.position,idx=g.index!.array;
  const parent=Array.from({length:pos.count},(_,i)=>i);
  function root(i:number){while(parent[i]!==i)i=parent[i];return i}
  for(let i=0;i<idx.length;i+=3){
    parent[root(idx[i+1])]=root(idx[i]);parent[root(idx[i+2])]=root(idx[i]);
  }
  const ends=new Map<number,number>();
  let highest=-Infinity;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i), k=root(i);
    highest=Math.max(highest,y);ends.set(k,Math.min(ends.get(k)??Infinity,y));
  }
  const keep=Array.from(idx).filter(i=>ends.get(root(i))!>highest-0.425);
  g.setIndex(keep);g.groups.forEach(group=>{group.start=0;group.count=keep.length});
  return g;
}

function dye(map:T.Texture,hex:string,model:string,clean?:HTMLImageElement[],layers=settings){
  const image=map.image as HTMLImageElement;
  const canvas=document.createElement('canvas');
  const w=canvas.width=image.width,h=canvas.height=image.height;
  const ctx=canvas.getContext("2d")!;
  ctx.drawImage(image,0,0);
  if(model==="Sylvia_bust"&&layers.bra==="Original")softenBustCreases(ctx,w,h);
  const raw=ctx.getImageData(0,0,w,h), data=raw.data;
  const tint=[1,3,5].map(i=>parseInt((hex??"#302b3d").slice(i,i+2),16));
  const hoodie=model==="Sylvia_hoodie";
  if(hex)for(let y=Math.floor(h*0.12);y<h*0.633;y++)for(let x=Math.ceil(w*0.24);x<w*0.76;x++){
    const u=x/w,v=y/h,i=4*(y*w+x);
    if(data[i+3]<128)continue;
    const bottom=v>(model==="Sylvia"?0.488:0.464) && (v<0.53 || Math.abs(u-.5)<0.064-(v-.53)*0.53);
    const top=model==="Sylvia" && v<0.31 && (v>0.225||Math.abs(u-.5)<0.103)
      || model==="Sylvia_casual" && v>.205 && v<.343
      || model==="Sylvia_dress_jacket" && v<.397;
    if(!bottom&&!top)continue;
    const r=data[i],g=data[i+1],b=data[i+2],lum=(r+2*g+b)/4;
    if(hoodie ? !(bottom && b>g+3 && r-g<36) : Math.max(r,g,b)>124)continue;
    const gain=hoodie?lum/162:0.76+lum/155;
    for(let c=0;c<3;c++)data[i+c]=tint[c]*gain;
  }
  if(model==="Sylvia_bust"&&!clean)contourBody(raw);
  ctx.putImageData(raw,0,0);
  const mask=clean?new T.CanvasTexture(applyLayers(canvas,clean,layers,hex??shades.Ink,model,raw)):null;
  if(mask)mask.flipY=map.flipY;
  const result=new T.CanvasTexture(canvas);
  result.anisotropy=map.anisotropy;result.colorSpace=map.colorSpace;result.flipY=map.flipY;
  result.wrapS=map.wrapS;result.wrapT=map.wrapT;
  return {result,mask};
}

// Commit paired maps together, even if the user switches while decoding.
function paintSelector(materials:Iterable<any>,base:string,kind:(name:string)=>string){
  const entries=Array.from(materials).filter(m=>m.map).map(m=>({
    m,original:m.map as T.Texture,shade:m.shadeMultiplyTexture
  }));
  let selected='Original';
  return async (name:string)=>{
    if(selected===name)return;
    selected=name;
    const images=new Map<string,Promise<HTMLImageElement>>();
    try{
      const ready=await Promise.all(entries.map(({m})=>{
        if(name==='Original')return null;
        const path=base+kind(m.name)+'-'+name+'.webp';
        if(!images.has(path))images.set(path,new T.ImageLoader().loadAsync(path));
        return images.get(path)!;
      }));
      if(selected!==name)return;
      entries.forEach(({m,original,shade},i)=>{
        const image=ready[i],previous=m.map;
        const map=image?original.clone():original;
        if(image){
          map.source=new T.Source(image);
          map.needsUpdate=true;
        }
        m.map=map;
        if(shade)m.shadeMultiplyTexture=image?map:shade;
        if(m.uniforms?.map)m.uniforms.map.value=map;
        if(m.uniforms?.shadeMultiplyTexture)m.uniforms.shadeMultiplyTexture.value=m.shadeMultiplyTexture;
        if(previous!==original)previous.dispose();
      });
    }catch(error){
      if(selected===name)selected='';
      console.error(error);
    }
  };
}
function placementFor(model:string){
  return model==="Sylvia_bust"&&settings.placement!=="Back"?"Collarbone":settings.placement;
}
function setup(root:T.Object3D,model:string,baseUrl:string){
  let body:T.SkinnedMesh,hair:T.SkinnedMesh;
  const eyes=new Set<any>();
  const hairs=new Set<any>(),frames:T.Object3D[]=[];
  root.traverse(obj=>{
    const mesh=obj as T.SkinnedMesh;
    if(!mesh.isSkinnedMesh)return;
    const materials:any[]=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    for(const m of materials){
      if(m.name.includes('Body_00_SKIN')&&!m.name.includes('Outline'))body=mesh;
      if(m.name.includes('Accessory_Glasses')&&!frames.includes(mesh))frames.push(mesh);
      if(m.name.includes('_EyeIris_'))eyes.add(m);
      if(m.name.includes('_Hair_00_HAIR'))hair=mesh;
      if(/_HAIR/.test(m.name))hairs.add(m);
    }
  });
  const mat:any=Array.isArray(body.material)?body.material[0]:body.material;
  const original=mat.map,shade=mat.shadeMultiplyTexture;
  const paintHair=paintSelector(hairs,baseUrl,n=>n.includes('_HairBack_')?'cap':'hair');
  const paintEyes=paintSelector(eyes,baseUrl,()=>'iris');
  const paintFace=facePainter(root);
  let detachEmber:(()=>void)|undefined;
  const stockHair=hair.material;
  let emberMaterial:T.MeshBasicMaterial|undefined;
  const cuts=new Map<string,T.BufferGeometry>();
  const long=hair.geometry,short=model==="Sylvia_hoodie"?null:bob(long);
  let activeMask:T.Texture,active:T.Texture,removeFrames:()=>void,prevBase="",prevFrames="";
  const jewelry=model==="Sylvia_bust"?createJewelry(body):null;
  function update(base:string,source:string,bra=settings.bra){
    jewelry?.(settings.choker,settings.necklace);
    const signature=[base,bra,settings.brief,settings.tattoo,placementFor(model),settings.stock].join("/");
    if(prevBase!==signature){
      prevBase=signature;
      const swap=(clean?:HTMLImageElement[])=>{
        if(prevBase!==signature)return;
        const prev=active;
        const baked=clean||shades[base]||model==="Sylvia_bust"?dye(original,shades[base],model,clean,{...settings,bra,placement:placementFor(model)}):null;
        active=baked?.result;
        setLayerMask(mat,baked?.mask??null);
        activeMask?.dispose();activeMask=baked?.mask;
        mat.map=active??original;
        mat.shadeMultiplyTexture=active??shade;
        if(mat.uniforms?.map)mat.uniforms.map.value=mat.map;
        if(mat.uniforms?.shadeMultiplyTexture)mat.uniforms.shadeMultiplyTexture.value=mat.shadeMultiplyTexture;
        mat.needsUpdate=true;prev?.dispose();
      };
      if(bra==="Original"&&Object.keys(layerOptions).every(k=>settings[k]==="Original"))swap();
      else Promise.all([source,layersUrl,source.replace("Sylvia_comfy/images","Sylvia/images")].map(skinSource).concat(tattooArt(settings.tattoo))).then(swap).catch(e=>{prevBase="";console.error(e)});
    }
    const ember=settings.cut==="Ember Bob";
    if(ember){
      emberMaterial??=new T.MeshBasicMaterial({name:"Ember Bob",vertexColors:true,side:T.DoubleSide});
      hair.material=emberMaterial;
      detachEmber??=attachEmber(hair,root,long.attributes.skinIndex.getX(354));
    }else{
      detachEmber?.();detachEmber=undefined;
      hair.material=stockHair;
    }
    const cut=settings.cut==="Sweep Bob"?"Sweep Bob":layeredCuts.find(style=>style===settings.cut);
    if(cut){
      if(!cuts.has(cut)){
        // Bound the GPU cache when browsing the full hairstyle gallery.
        if(cuts.size>=2){
          const oldest=cuts.keys().next().value!;
          const previous=cuts.get(oldest);
          if(previous!==long)previous?.dispose();
          cuts.delete(oldest);
        }
        const joint=long.attributes.skinIndex.getX(354);
        cuts.set(cut,cut==="Sweep Bob"?sweepBob(joint):featheredBob(long,cut)??long);
      }
      hair.geometry=cuts.get(cut)!;
    }else if(!ember)hair.geometry=settings.cut==="Bob"&&short?short:long;
    void paintHair(ember?"Onyx":settings.hair);
    void paintEyes(settings.iris);
    for(const m of hairs) (m.userData.hairSheen ??= {value:1}).value=highlights.indexOf(settings.highlight);
    paintFace(settings);
    if(prevFrames!==settings.frames){
      removeFrames?.();removeFrames=null;
      frames.forEach(m=>m.visible=settings.frames==="Original");
      if(!["Original","None"].includes(settings.frames))removeFrames=glasses(body,settings.frames);
      prevFrames=settings.frames;
    }
  }
  return {short,update};
}

export function styleControls(host:HTMLElement,root:T.Object3D,file:string,mode:string,textureBase:string,ivoryTop=false){
  const model=file.replace(/\.vrm$/i,"");
  const bust=model==="Sylvia_bust";
  if(!bust&&!runway[model])return;
  if(!saved.has(root))saved.set(root,setup(root,model,textureBase.replace(/\/?$/, "/")+"portrait/"));
  const state=saved.get(root)!;
  const match=mode==="Runway"?runway[model]:mode==="Originals"?"Original":mode==="Seoul"?"Mocha":mode==="Atelier"?"Mocha":"Ink";
  const pigment=()=>settings.base==="Match outfit"?match:settings.base;
  const effectiveBra=()=>ivoryTop && settings.base==="Match outfit" && settings.bra==="Original" ? "Braless" : settings.bra;
  function refresh(){state.update(pigment(),textureBase.replace(/\/?$/, "/")+"vrm-layers/Sylvia_comfy/images/011__10.png",effectiveBra())}
  const box=document.createElement("div");box.className="style-options";
  const tiles: Array<() => void> = [];
  function field(key:keyof typeof settings,title:string,options:string[]){
    if(!options.includes(settings[key])&&!(bust&&key==="placement"))settings[key]=options[0];
    const group=document.createElement("section");
    group.setAttribute("aria-label",title);
    group.dataset.appearance = ["hair","highlight","cut"].includes(key) ? "hair"
      : ["frames","choker","necklace"].includes(key) ? "accessories"
      : ["makeup","iris","brow","liner","lips"].includes(key) ? "face" : "skin";
    const heading=document.createElement("strong");
    heading.className="outfit-texture-name";
    heading.textContent=title;
    const gallery=document.createElement("div");
    gallery.className="texture-gallery";
    for(const text of options){
      const tile=document.createElement("button");
      tile.type="button";
      tile.className="texture-gallery-tile";
      tile.setAttribute("aria-label",title+" · "+text);
      const label=document.createElement("span");
      label.textContent=text;
      const preview=document.createElement("div");
      preview.className="style-preview";
      preview.setAttribute("aria-hidden","true");
      tile.append(preview,label);
      tiles.push(()=>{
        const active=(key==="bra"?effectiveBra():key==="placement"?placementFor(model):settings[key])===text;
        tile.classList.toggle("is-selected",active);
        tile.setAttribute("aria-pressed",String(active));
        const shade=text==="Match outfit"?match:text;
        tile.title=text==="Match outfit"?text+" · "+match:text;
        if(key==="choker"||key==="necklace"){preview.innerHTML=jewelryIcon(key,text)}else if(key==="placement"){
          preview.innerHTML=placementIcon(text);
        }else if(key in layerOptions){
          const dye=shades[pigment()]??shades.Ink;
          if(preview.dataset.dye!==dye){
            preview.dataset.dye=dye;
            preview.replaceChildren(previewCanvas(key,text,dye));
          }
        }else if(key==="highlight"){
          const tint=["transparent","#b09cba","#fff6f1","#ffb39c"][highlights.indexOf(text)];
          preview.style.background="linear-gradient(165deg,#291e29 20%,"+tint+" 43%,#3b2a37 62%),#291e29";
        }else if(key in faceColors){
          const tint=faceColors[key][text];
          const art=key==="iris"?'<circle cx="40" cy="28" r="20"/><circle cx="40" cy="28" r="9" fill="#181420"/><circle cx="47" cy="19" r="4" fill="white"/>':
            key==="brow"?'<path d="M8 34Q34 8 68 23L73 32Q39 19 8 34"/>':
            key==="liner"?'<path d="M6 18L18 23Q43 11 71 37Q40 21 17 32Z"/>':
            '<path d="M7 28Q24 12 40 20Q55 12 73 28Q42 56 7 28"/><path d="M10 28Q40 32 70 28" stroke="#371529" fill="none"/>';
          preview.innerHTML=tint?'<svg viewBox="0 0 80 56" fill="'+tint+'">'+art+'</svg>':"↺";
        }else if(key==="hair"||key==="base"){
          const color=key==="hair"?colors[text]:shades[shade];
          preview.style.setProperty("--tint",color??(key==="hair"?"#eedfd0":"#767482"));
          preview.className="style-preview "+(key==="hair"?"hair-tone":"fabric-tone");
          preview.textContent=text==="Match outfit"?"✦":key==="base"&&!color?"↺":"";
        }else{
          preview.style.setProperty("--tint",colors[settings.hair]??"#f0ded1");
          preview.innerHTML=styleIcon(key==="cut"?(text==="Original"?"Long":text):model==="Sylvia_hoodie"&&text==="Original"?"None":text);
        }
      });
      tile.onclick=()=>{
        settings[key]=text;
        if(key==="placement"&&["Original","None"].includes(settings.tattoo))settings.tattoo="Botanical";
        refresh();
        tiles.forEach(update=>update());
        try{localStorage.setItem(storageKey,JSON.stringify({...settings,featheredAvailable:true}))}catch{}
      };
      gallery.append(tile);
    }
    if(key==="hair"||key==="highlight")tiles.push(()=>{
      group.hidden=settings.cut==="Ember Bob";
    });
    group.append(heading,gallery);
    box.append(group);
  }
  const reset=document.createElement("button");
  reset.type="button";
  reset.className="btn-secondary";
  reset.dataset.appearance="skin";
  reset.textContent="Restore original skin";
  reset.onclick=()=>{
    Object.assign(settings,{placement:"Waist",base:"Original",bra:"Original",brief:"Original",stock:"Original",tattoo:"Original"});
    refresh();tiles.forEach(update=>update());
    try{localStorage.setItem(storageKey,JSON.stringify({...settings,featheredAvailable:true}))}catch{}
  };
  box.append(reset);
  field("base","Underwear",["Match outfit","Original",...Object.keys(shades)]);
  if(model!=="Sylvia_hoodie")field("bra","Bra",["Original","Braless",...layerOptions.bra]);
  if(bust){field("choker","Choker",chokers);field("necklace","Necklace",necklaces)}
  if(!bust)field("brief","Bottoms",["Original",...layerOptions.brief]);
  field("tattoo","Tattoo",["Original",...layerOptions.tattoo]);
  field("placement","Tattoo placement",bust?["Collarbone","Back"]:placements);
  if(!bust)field("stock","Stockings",["Original",...layerOptions.stock]);
  field("makeup","Makeup",["Original",...Object.keys(faceColors.makeup)]);
  field("iris","Eye color",["Original",...Object.keys(faceColors.iris)]);
  field("brow","Eyebrows",["Original",...Object.keys(faceColors.brow)]);
  field("liner","Eyeliner & lashes",["Original",...Object.keys(faceColors.liner)]);
  field("lips","Lip color",["Original",...Object.keys(faceColors.lips)]);
  field("hair","Hair color",["Original",...Object.keys(colors)]);
  field("highlight","Hair highlights",highlights);
  field("cut","Hair style",["Original",...(state.short?["Bob"]:[]),...layeredCuts,"Sweep Bob","Ember Bob"]);
  field("frames","Glasses",["Original","None","Gold round","Cat eye"]);
  host.append(box);tiles.forEach(update=>update());refresh();
}

function styleIcon(style:string){
  const art:Record<string,string>={
    Long:'<path fill="var(--tint)" d="M20 52Q26 44 25 22C24 -2 56 -2 55 22Q54 44 60 52L48 48L46 35L44 51H35L32 35L31 48Z"/><path fill="#22242c" d="M29 22Q39 20 43 12L51 23Q40 48 29 22"/>',
    "Short Wolf":'<path fill="var(--tint)" d="M40 7Q27 0 21 17L14 28L20 26L15 35L24 31L22 44L32 39L28 24L40 14L52 24L48 39L58 44L56 31L65 35L60 26L66 28L59 16Q52 0 40 7Z"/>',
    "Ember Bob":'<path fill="#db394d" d="M19 34H58L61 43L18 45Z"/><path fill="#38323c" d="M20 37Q6 5 40 5Q71 6 56 47L50 23L31 22L27 17Z"/>',
    "Sweep Bob":'<path fill="var(--tint)" d="M19 40Q9 5 42 5Q67 4 61 45L52 39L48 22L43 14Q32 30 24 29L28 40Z"/>',
    "Slant Bob":'<path fill="var(--tint)" d="M19 36Q14 4 37 5Q63 3 60 46L48 42L46 25L36 13Q32 22 29 24L30 36Z"/>',
    Tucked:'<path fill="var(--tint)" d="M29 35Q19 31 20 20Q21 5 39 5Q63 4 60 32L55 40L47 36L52 23L42 13Q35 20 25 22L32 32Z"/>',
    Curtain:'<path fill="#b67481" d="M40 8C26 0 17 15 21 29L15 47L32 44L28 28Q39 20 40 11Q42 21 52 28L48 44L65 47L59 29C63 15 54 0 40 8Z"/>',
    Pixie:'<path fill="#837595" d="M20 29Q14 5 41 6Q65 5 58 36L52 29L49 18L38 27L40 20L25 35Z"/>',
    Feathered:'<path fill="#30252b" d="M45 6C34 0 19 10 22 23L16 29L23 27Q17 35 28 43L25 48L36 43Q25 32 32 22Q44 15 44 10Q47 20 53 24Q57 34 46 46L57 42L62 45Q55 34 61 27L65 29Q60 24 60 19Q58 5 45 6Z"/><path d="M44 9Q39 21 27 24M46 10Q49 20 57 22"/>',
    Bob:'<path fill="var(--tint)" d="M21 36Q23 31 23 21C23 -3 57 -3 57 21Q57 31 59 36L48 40L50 22L45 24L42 16L41 24L30 23L33 40Z"/><path stroke="var(--tint)" d="M30 24Q40 44 50 24"/>',
    None:'<circle cx="40" cy="28" r="14"/><path d="M30 38L50 18"/>',
    Original:'<path fill="#9aa5d8" fill-opacity=".55" d="M7 22L36 21L34 33Q14 41 9 31ZM73 22L44 21L46 33Q66 41 71 31Z"/><path d="M36 25Q40 22 44 25"/>',
    "Gold round":'<g stroke="#efc683"><circle cx="23" cy="29" r="13"/><circle cx="57" cy="29" r="13"/><path d="M36 28Q40 24 44 28M6 25H10M70 25H74"/></g>',
    "Cat eye":'<path stroke="#14141b" stroke-width="4" fill="#9486bb" d="M6 17Q27 14 37 25C38 44 10 42 6 17ZM74 17Q53 14 43 25C42 44 70 42 74 17ZM37 26H43"/>'
  };
  return '<svg viewBox="0 0 80 56" fill="none" stroke="#c2c6d4" stroke-width="1.7" stroke-linejoin="round">'+art[style]+'</svg>';
}

function placementIcon(name:string){
  const [x,y]=({Waist:[40,28],Collarbone:[44,13],Hip:[47,32],Thigh:[45,43],Forearm:[21,25],Back:[40,19]})[name];
  return '<svg viewBox="0 0 80 56"><path fill="#808899" d="M36 4h8v5l10 3 11 20-4 2-10-15-3 9 4 10-2 15h-8l-2-14-2 14h-8l-2-15 4-10-3-9-10 15-4-2 11-20 10-3Z"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="#f5dcc1" stroke="#151822"/></svg>';
}


