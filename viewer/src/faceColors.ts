import * as T from 'three';

const neutrals={Black:'#101016',Charcoal:'#26262c',Espresso:'#33201e',Onyx:'#302637',Brown:'#77462f',Taupe:'#947467',Ash:'#847d94',Auburn:'#a65c45'};
export const faceColors={
  makeup:{'Idol rose':'#de6687','Idol peach':'#ed8761','Soft mauve':'#bc658f'},
  iris:{Black:'#17151a',Obsidian:'#201e2b',Midnight:'#182746',Coffee:'#48291c',Jadeite:'#14534b',Brown:'#99532a',Hazel:'#ab863d',Amber:'#e99828',Jade:'#36b68b',Olive:'#92a34f',Ice:'#80cde5',Ocean:'#367cdb',Teal:'#299fac',Violet:'#9063db',Lilac:'#bd98ef',Slate:'#8897b4',Graphite:'#494358'},
  brow:{...neutrals,Blonde:'#d3a979',Lilac:'#9578bc',Silver:'#b6b2c7'},
  liner:{...neutrals,Plum:'#603956',Navy:'#344277'},
  lips:{'Black cherry':'#542033',Mulberry:'#733451',Latte:'#aa7264',Nude:'#c08975',Peach:'#ee947a',Rose:'#d35f7e',Mauve:'#ad657f',Berry:'#9a345e',Coral:'#ea6755',Plum:'#79365a',Cocoa:'#98584e'}
};
type Region=Exclude<keyof typeof faceColors,'makeup'>;
const parts:Record<string,Region>={FaceBrow:'brow',FaceEyelash:'liner',FaceEyeline:'liner',Face:'lips'};

// The shared face atlas has a 480-unit design grid. Fade at the outer lip
// contour and preserve the dark mouth line and small lower-lip reflections.
export function lipMask(x:number,y:number){
  const u=Math.abs(x-240)/31;
  if(u>=1)return 0;
  const edge=363.4-.6*u*u;
  const height=y<edge?8+2*Math.exp(-(((u-.26)/.19)**2)):12;
  const radius=u*u+((y-edge)/height)**2;
  return 1-T.MathUtils.smoothstep(radius,.32,1);
}

function recolor(source:T.Texture,part:Region,hex:string,eyeline:boolean,makeup?:string){
  const canvas=document.createElement('canvas');
  const image=source.image as HTMLImageElement;
  const w=canvas.width=image.width,h=canvas.height=image.height;
  const ctx=canvas.getContext('2d')!;
  ctx.drawImage(image,0,0);
  const lip=part==='lips';
  const left=lip?Math.floor(w*.43):0,top=lip?Math.floor(h*.73):0;
  const raw=ctx.getImageData(left,top,lip?Math.ceil(w*.14):w,lip?Math.ceil(h*.065):h);
  const d=raw.data,tint=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  for(let i=0;hex&&i<d.length;i+=4){
    if(!d[i+3])continue;
    const l=(.27*d[i]+.60*d[i+1]+.13*d[i+2])/255;
    const shine=T.MathUtils.smoothstep(Math.min(d[i],d[i+1],d[i+2]),206,251);
    // The eyeliner atlas also contains skin, lid creases and painted lash glints.
    const ink=eyeline?1-T.MathUtils.smoothstep(l,.10,.59):1;
    const mask=lip?.84*lipMask((left+i/4%raw.width+.5)*480/w,(top+Math.floor(i/4/raw.width)+.5)*480/h)*(1-shine):ink;
    if(!mask)continue;
    for(let k=0;k<3;k++){
      let value=tint[k]*(.27+.87*l);
      if(eyeline)value=Math.max(16,tint[k])*(.86+.55*l)+l*52;
      if(lip)value=tint[k]*l/.76;
      d[i+k]=T.MathUtils.lerp(d[i+k],value,mask);
    }
  }
  if(hex)ctx.putImageData(raw,left,top);
  if(lip){
    ctx.save();
    ctx.scale(w/480,h/480);
    ctx.globalCompositeOperation='source-atop';
    function wash(x:number,y:number,rx:number,ry:number,color:string,opacity:number,angle=0){
      ctx.save();
      ctx.translate(x,y);ctx.rotate(angle);ctx.scale(rx,ry);
      const fade=ctx.createRadialGradient(0,0,0,0,0,1);
      fade.addColorStop(0,color);fade.addColorStop(1,color+"00");
      ctx.globalAlpha=opacity;ctx.fillStyle=fade;ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    // Bake soft planes into the face albedo before any optional makeup.
    for(const side of [-1,1]){
      wash(240+side*116,245,36,61,"#aa6662",.09);
      wash(240+side*90,324,55,24,"#a85e57",.14,-side*.43);
      wash(240+side*73,299,43,13,"#fff2df",.16,-side*.16);
      wash(240+side*12,295,9,29,"#b5796a",.095,-side*.12);
      wash(240+side*66,376,54,21,"#ad6a60",.09,-side*.64);
    }
    wash(240,378,19,6,"#a45554",.11);
    wash(240,389,23,11,"#fff3e7",.16);
    if(makeup){
    for(const side of [-1,1]){
      wash(240+side*96,308,62,29,makeup,.19);
      wash(240+side*84,247,51,16,"#965866",.15);
      wash(240+side*70,289,27,5,"#fff2df",.23);
    }
    wash(240,364,26,7,makeup,hex?.16:.46);
    wash(240,367,9,1.8,"#fff7ec",.32);
    }
    ctx.restore();
  }
  const result=source.clone();

  result.source=new T.Source(canvas);
  result.name='Sylvia '+part+' '+hex;
  result.needsUpdate=true;
  return result;
}

export function facePainter(root:T.Object3D){
  const paints=new Map<T.Material,(settings:Record<Region|'makeup',string>)=>void>();
  root.traverse(o=>{
    const mesh=o as T.Mesh;
    if(!mesh.isMesh)return;
    for(const m of [mesh.material].flat() as any[]){
      const part=parts[m.name.split('_')[3]];
      if(!part||!m.map?.image||paints.has(m))continue;
      const original=m.map,shade=m.shadeMultiplyTexture,color=m.color?.clone();
      let generated:T.Texture|undefined,last=part==='lips'?'':'Original';
      paints.set(m,settings=>{
        const makeup=part==='lips'?faceColors.makeup[settings.makeup]:undefined;
        const name=settings[part]+(makeup??'');
        if(last===name)return;
        const hex=faceColors[part][settings[part]];
        const previous=generated;
        generated=hex||part==='lips'?recolor(original,part,hex??"",m.name.includes("FaceEyeline"),makeup):undefined;
        m.map=generated??original;
        if(shade)m.shadeMultiplyTexture=generated??shade;
        if(color&&part==='liner')m.color.copy(hex?new T.Color(0xffffff):color);
        for(const k of ['map','shadeMultiplyTexture'])if(m.uniforms?.[k])m.uniforms[k].value=m[k];
        if(color&&m.uniforms?.diffuse)m.uniforms.diffuse.value.copy(m.color);
        m.needsUpdate=true;
        previous?.dispose();
        last=name;
      });
    }
  });
  return (settings:Record<Region|'makeup',string>)=>paints.forEach(paint=>paint(settings));
}



