import * as T from "three";

const presets:Record<string,string[]>={
  Studio:["#121316"],Black:["#000000"],White:["#ffffff"],Green:["#00ff00"],
  Dusk:["#25213d","#856f9e","#e7b1ac"],Sky:["#6196d2","#c6e4f6","#fff4da"],
  Lilac:["#756797","#dccfeb","#b8b5d4"],Clear:[]
};

export function backgroundControls(scene:T.Scene,grid:T.GridHelper,canvas:HTMLCanvasElement,gridToggle:HTMLInputElement,save:()=>void){
  const box=document.getElementById("backdrops")!;
  const tint=document.querySelector<HTMLInputElement>("#bg-tint")!;
  const file=document.querySelector<HTMLInputElement>("#bg-file")!;
  const open=document.getElementById("bg-open")!;
  const png=document.querySelector<HTMLButtonElement>("#bg-png")!;
  const note=document.getElementById("bg-note")!;
  let mode="White",photo:T.Texture|null=null,queued=false;
  const gradients=new Map<string,T.Texture>();
  function gradient(name:string){
    if(!gradients.has(name)){
      const c=document.createElement("canvas");c.width=4;c.height=1024;
      const ctx=c.getContext("2d")!,fill=ctx.createLinearGradient(0,0,0,c.height);
      presets[name].forEach((color,i)=>fill.addColorStop(i/2,color));
      ctx.fillStyle=fill;ctx.fillRect(0,0,c.width,c.height);
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
      gradients.set(name,tex);
    }
    return gradients.get(name)!;
  }
  function resize(){
    if(!photo||!canvas.clientHeight||!canvas.clientWidth)return;
    const img=photo.image as HTMLImageElement;
    const ratio=canvas.clientWidth*img.height/(canvas.clientHeight*img.width);
    photo.repeat.set(Math.min(1,ratio),Math.min(1,1/ratio));
    photo.offset.set((1-photo.repeat.x)/2,(1-photo.repeat.y)/2);
  }
  function apply(name:string){
    mode=name;
    const clear=mode==="Clear";
    const colors=presets[name];
    scene.background=clear?null:name==="Image"?photo:name==="Color"?new T.Color(tint.value):
      colors.length===1?new T.Color(colors[0]):gradient(name);
    canvas.classList.toggle("bg-clear",clear);
    gridToggle.disabled=clear;
    grid.visible=!clear&&gridToggle.checked;
    for(const b of box.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.textContent===mode));
    tint.parentElement!.classList.toggle("bg-active",mode==="Color");
    open.classList.toggle("bg-active",mode==="Image");
    note.textContent=clear?"Transparent PNG · Grid and post effects off":mode==="Image"?"Local image · This session only":"";
  }
  for(const [name,colors] of Object.entries(presets)){
    const b=document.createElement("button"),sample=document.createElement("span");
    b.type="button";b.textContent=name;
    if(colors.length)sample.style.background=colors.length===1?colors[0]:"linear-gradient("+colors.join(",")+")";
    else sample.className="bg-clear";
    b.prepend(sample);b.onclick=()=>{apply(name);save()};box.append(b);
  }
  tint.oninput=()=>{apply("Color");save()};
  tint.parentElement!.onclick=()=>{apply("Color");save()};
  open.onclick=()=>file.click();
  file.onchange=async()=>{
    const selected=file.files?.[0];if(!selected)return;
    file.value="";
    const url=URL.createObjectURL(selected);
    try{
      const img=new Image();img.src=url;await img.decode();
      const tex=new T.Texture(img);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
      photo?.dispose();photo=tex;resize();apply("Image");save();
    }catch{note.textContent="Could not load image. Try PNG, JPEG or WebP."}
    finally{URL.revokeObjectURL(url)}
  };
  png.onclick=()=>{queued=true;png.disabled=true};
  apply(mode);
  return {
    resize,reapply:()=>apply(mode),transparent:()=>mode==="Clear",
    snapshot:()=>({mode:mode==="Image"?"Studio":mode,tint:tint.value,grid:gridToggle.checked}),
    restore(value?:{mode:string,tint:string,grid:boolean}){
      if(!value)return;
      if(/^#[0-9a-f]{6}$/i.test(value.tint))tint.value=value.tint;
      if(typeof value.grid==="boolean")gridToggle.checked=value.grid;
      apply(Object.hasOwn(presets,value.mode)||value.mode==="Color"?value.mode:"Studio");
    },
    afterRender(){
      if(!queued)return;
      queued=false;
      canvas.toBlob(blob=>{
        png.disabled=false;
        if(!blob){note.textContent="Could not save PNG.";return}
        const a=document.createElement("a");
        a.href=URL.createObjectURL(blob);a.download="Sylvia.png";a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      });
    }
  };
}
