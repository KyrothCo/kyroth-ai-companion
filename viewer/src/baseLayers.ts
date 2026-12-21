export const bras=['Bandeau','Balconette','Triangle','Halter','Sport','Keyhole','Longline','Wrap','Strappy','Sweetheart'];
export const briefs=['Classic','Hipster','High rise','High leg','V front','Double hip','Boyshort','Scallop','Cross hip','Retro'];
export const tattoos=['None','Ornament','Crescent','Butterfly','Stars','Botanical','Moth','Lotus'];
export const hosiery=['Bare','Ankle','Crew','Knee','Over knee','Thigh','Lace top','Sheer','Stripe'];
export const layerOptions={bra:bras,brief:briefs,tattoo:tattoos,stock:hosiery};
type C=CanvasRenderingContext2D;
type Choice=Record<keyof typeof layerOptions,string> & {placement:string};
export const placements=["Waist","Collarbone","Hip","Thigh","Forearm","Back"];
const anchors:Record<string,number[]>={Waist:[275,216,0.95,0],Collarbone:[299,89,0.57,0.26],Hip:[325,234,0.65,-0.35],Thigh:[454,328,0.92,-0.24],Forearm:[453,222,0.64,1.32],Back:[391,195,0.7,0.4]};
const assets=new Map<string,Promise<HTMLImageElement>>();
export function skinSource(url:string){
  if(!assets.has(url))assets.set(url,new Promise((resolve,reject)=>{
    const img=new Image();img.onload=()=>resolve(img);
    img.onerror=()=>{assets.delete(url);reject(Error('Cannot load skin source '+url))};img.src=url;
  }));
  return assets.get(url)!;
}

// The nine VRoid body atlases share this normalized 550-unit drafting grid.
// Front center is x=275. The side seams continue into the back near x=350.
function draw(c:C,key:string,name:string,color:string){
  const dark='#211c2a',light='#eadfcc';
  function line(d:string,width=1,tint=light){
    c.strokeStyle=tint;c.lineWidth=width;c.stroke(new Path2D(d));
  }
  function fill(d:string,tint=color){
    c.fillStyle=tint;c.fill(new Path2D(d));
  }
  function dot(x:number,y:number,r:number,tint=light){
    c.fillStyle=tint;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  }
  function paired(fn:()=>void){
    c.save();c.translate(275,0);fn();c.scale(-1,1);fn();c.restore();
  }
  c.save();c.lineJoin='round';c.lineCap='round';
  if(key==='bra'&&name!=='Braless'){
    const i=bras.indexOf(name);
    paired(()=>{
      const sides=[131,137,142,138,121,119,132,139,141,136];
      const base=[159,161,158,161,169,162,186,169,160,164][i];
      const neckline=[
        'M-1 126 Q24 124 54 127','M-1 137 Q25 111 53 130',
        'M-1 144 L29 106 L51 142','M-1 141 Q12 120 23 101 L52 138',
        'M-1 116 Q20 116 33 93 L51 121','M-1 137 Q24 110 53 119',
        'M-1 134 Q26 107 53 132','M-1 141 L40 111 L55 139',
        'M-1 143 Q24 107 51 141','M-1 131 C10 114 38 109 53 136'
      ][i];
      // The shoulder cap lives on separate islands. Meet its front and rear seams.
      if(i!==0&&i!==9){
        const x=[0,41,29,23,33,36,40,40,37,0][i];
        line('M46 83 Q46 95 '+x+' 147',3.4,color);
        line('M109 91 Q110 115 '+(i===4?133:109)+' 150',3.4,color);
      }
      // Shorten cups and bands around the underbust while keeping strap anchors fixed.
      c.save();c.translate(0,54.4);c.scale(1,.64);
      if(i===8)line('M4 141 L40 105 L44 92 M14 127 L43 116',2.2,color);
      const lower=i===6?'L53 179 Q24 179 -1 191':'L51 '+base+' Q26 '+(base+5)+' -1 '+(base-5);
      fill(neckline+' L77 '+Math.max(134,sides[i])+' L145 '+Math.max(140,sides[i])+' L145 '+base+' '+lower+' Z');
      line(neckline,1.1,i===4?dark:light);
      if(i===6)line('M14 155 L10 185 M38 151 L41 179',1.3,dark);
      if(i===7)line('M0 141 Q22 160 59 166',3,dark);
      if(i===4)line('M0 161 L145 165',3,light);
      if(i===1||i===8)line('M2 145 Q26 173 50 138',1.4,dark);
      if(i===5)line('M0 105 L28 109 L45 127',5,color);
      if(i===9)for(let k=0;k<13;k++)dot(3+k*3.8,129-11*Math.sin(k*Math.PI/13),1.25);
      if([1,5,6,9].includes(i))dot(0,140,2.5);
      line('M138 141 L138 '+(base-1),.8,dark);
      for(let y=145;y<base-2;y+=5)dot(142,y,1,light);
      c.restore();
    });
  }else if(key==='brief'){
    const i=briefs.indexOf(name);
    paired(()=>{
      const top=[
        'M-1 272 Q40 262 145 262','M-1 279 Q64 270 145 270',
        'M-1 226 Q65 221 145 226','M-1 270 Q40 265 78 239 L145 247',
        'M-1 288 L76 251 L145 259','M-1 275 L46 266 L82 271 L145 261',
        'M-1 264 L145 264','M-1 265 Q56 256 145 260',
        'M-1 283 L50 264 L82 273 L145 263','M-1 244 Q50 235 145 238'
      ][i];
      const bottom=i===6?'L145 351 L-1 351':i===3?'L145 351 L111 298 Q78 217 12 310 L7 351 L-1 351':
        'L145 351 L118 305 Q83 '+(i===1?279:264)+' 15 307 L7 351 L-1 351';
      fill(top+' '+bottom+' Z');
      line(top,i===4?4:1.6,i===6?dark:light);
      if(i===5)line('M24 274 L87 250 L138 265 M41 270 L92 259',3,color);
      if(i===8)line('M33 274 L83 243 L125 266 M43 248 L91 279',4,color);
      if(i===7)for(let k=0;k<36;k++)dot(4*k,265-6*Math.sin(k*0.07),2.9,color);
      if(i===9)line('M0 253 Q67 242 145 246 M15 244 L24 299',2,light);
      if(i===2)line('M0 232 L145 232 M43 226 L55 288',1.3,dark);
      if(i===4||i===8)dot(0,i===4?288:283,2.4);
    });
  }else if(key==='tattoo'){
    c.translate(275,220);
    const star=(x:number,y:number,r:number)=>{
      c.save();c.translate(x,y);c.scale(r,r);fill('M0 -1 Q.1 -.1 .65 0 Q.1 .1 0 1 Q-.1 .1 -.65 0 Q-.1 -.1 0 -1',dark);c.restore();
    };
    if(name==='Crescent'){
      fill('M5 -12 A13 13 0 1 0 9 10 A12 12 0 0 1 5 -12',dark);
      line('M-7 -14 A16 16 0 0 0 4 16 M-13 8 L-13 16 M-9 13 L-9 19',.54,dark);
      for(let k=0;k<9;k++)dot(17*Math.cos(2.55+k*.23),17*Math.sin(2.55+k*.23),.58,dark);
      star(-13,17,2.5);star(4,2,4.2);
    }
    if(name==='Stars'||name==='Crescent'){
      star(13,-6,5);star(20,-12,2.6);star(-18,5,3);if(name==='Stars'){star(0,0,9);star(-8,-9,3)}
    }
    if(name==='Ornament'||name==='Butterfly'){
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        if(name==='Butterfly'){
          line('M0 2 Q26 -23 17 -3 Q12 1 8 1 Q19 2 10 10 Q5 14 0 2 M0 0 L6 -8 M0 3 Q8 -1 15 -8 M1 3 L9 8',1.2,dark);
          dot(13,-6,1.6,dark);
        }else{
          line('M0 -11 L8 0 L0 12 M6 4 Q16 -4 33 -3 Q42 -1 46 -9 M18 0 Q26 -4 29 -13 M12 0 Q18 0 24 5',1.1,dark);
          star(34,2,3);
        }
        c.restore();
      }
      star(0,0,6);
    }
    if(name==='Botanical'||name==='Lotus'){
      line('M0 14 Q-2 3 0 -12 M0 12 Q-12 2 -28 4 M0 12 Q12 2 28 4',.8,dark);
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        for(let i=0;i<4;i++){
          c.save();c.translate(6+i*6,8-i*1.5);c.rotate(-.4+i*.1);
          fill('M0 0 Q-2 -4 4 -8 Q5 -3 0 0',dark);
          line('M0 0 Q3 6 9 4 Q6 0 0 0',.65,dark);c.restore();
        }
        if(name==='Botanical'){
          line('M0 0 Q3 -8 12 -12 Q10 -4 0 0 M0 -6 Q2 -14 7 -17',.8,dark);
          dot(7,-17,1.3,dark);
        }
        if(name==='Lotus')for(let j=0;j<3;j++){
          c.save();c.translate(0,5);c.rotate(j*.5);
          line('M0 0 Q-7 -7 0 -19 Q7 -8 0 0',.82,dark);
          if(name==='Lotus')line('M0 -1 Q-3 -7 0 -13 Q3 -7 0 -1',.55,dark);
          c.restore();
        }
        c.restore();
      }
      dot(0,17,1,dark);
    }
    if(name==='Moth'||name==='Butterfly'){
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        if(name==='Moth'){
          line('M0 1 C9 -12 25 -8 32 -12 Q29 2 16 3 Q22 13 10 11 L4 17 Q7 8 0 2 M0 -3 Q5 -15 10 -10',1,dark);
          for(let k=0;k<5;k++)line('M2 1 Q12 '+(-7+k*2)+' '+(30-3*k)+' '+(-10+3*k),.5,dark);
          dot(12,-3,2.4,dark);dot(12,-3,.9,'#c79f89');
          line('M5 2 Q11 9 18 5 M6 2 L11 10',.7,dark);
        }else{
          line('M1 1 Q4 -4 18 -10 M3 3 Q12 1 12 7 M6 -7 Q3 -13 10 -14',.58,dark);
          for(let i=0;i<6;i++)dot(21+Math.sin(i)*1.2,-9+i*3,.55,dark);
        }
        c.restore();
      }
      fill('M0 -5 Q4 0 0 11 Q-4 0 0 -5',dark);
    }
    if(name==='None')line('M-9 -9 L9 9 M9 -9 L-9 9',2,dark);
  }else if(key==='stock'){
    const i=hosiery.indexOf(name), y=[550,519,465,404,365,317,305,293,356][i];
    for(const x of [0,418.5]){
      c.fillStyle=i===0?'#ffd2b9':dark;
      c.globalAlpha=i===7?0.55:0.91;
      c.fillRect(x,y,131.5,551-y);c.globalAlpha=1;
      if(i===0)continue;
      c.fillRect(x,y,131.5,8);
      if(i===8)for(const d of [4,13]){c.fillStyle=light;c.fillRect(x,y+d,131.5,4);}
      if(i===6)for(let k=0;k<22;k++)dot(x+3+6*k,y,3,dark);
    }
  }
  c.restore();
}

export function preview(key:string,text:string,color:string){
  const cv=document.createElement('canvas');cv.width=240;cv.height=150;
  const ctx=cv.getContext('2d')!;
  if(text==='Braless'){ctx.strokeStyle='#ddd';ctx.lineWidth=5;ctx.beginPath();ctx.arc(120,75,33,0,2*Math.PI);ctx.moveTo(97,98);ctx.lineTo(143,52);ctx.stroke()}
  else if(text==='Original'){ctx.fillStyle='#eee';ctx.font='76px sans-serif';ctx.fillText('↺',87,99)}
  else if(key==='stock'){
    ctx.fillStyle='#e9b89e';ctx.fillRect(89,6,62,138);
    ctx.translate(89,-140);ctx.scale(.47,.516);draw(ctx,key,text,color);
  }else{
    const [x,y,k]=key==='bra'?[275,135,1.25]:key==='brief'?[275,276,1.14]:[275,220,2.38];
    ctx.translate(120,75);ctx.scale(k,k);ctx.translate(-x,-y);
    if(key==='tattoo'){ctx.fillStyle='#f2cdb6';ctx.fillRect(-80,160,540,125)}
    draw(ctx,key,text,color);
  }
  return cv;
}

export function applyLayers(canvas:HTMLCanvasElement,images:HTMLImageElement[],settings:Choice,color:string,model:string,before:ImageData){
  const [clean,silk,lace,nylon]=images;
  const c=canvas.getContext('2d')!,w=canvas.width,h=canvas.height;
  const {bra,brief,tattoo,stock,placement}=settings;
  const layer=document.createElement('canvas');layer.width=w;layer.height=h;
  const paint=layer.getContext('2d')!;
  const hoodie=model==='Sylvia_hoodie';
  const customBra=bra!=='Original'&&!hoodie;
  const customBrief=brief!=='Original';
  const legs=stock!=='Original';
  const start=[550,519,465,404,365,317,305,293,356][hosiery.indexOf(stock)];
  c.save();c.scale(w/550,h/550);
  function copy(x:number,y:number,width:number,height:number){
    c.drawImage(clean,x*clean.width/550,y*clean.height/550,width*clean.width/550,height*clean.height/550,x,y,width,height);
  }
  if(customBra){
    copy(131.5,50,287,model==='Sylvia_dress_jacket'?167:147);
    // The original straps cross onto both shoulder islands above the arm UVs.
    for(const x of [0,418.5])copy(x,0,131.5,30);
  }
  if(tattoo!=='Original'&&model==='Sylvia')copy(131.5,192,287,68);
  if(customBrief){
    const top=hoodie?234:257;
    c.drawImage(clean,131.5*clean.width/550,255*clean.height/550,287*clean.width/550,2*clean.height/550,131.5,top,287,322-top);
    c.fillStyle='#ffc0a4';c.fillRect(259,319,32,32);
  }
  if(legs){
    for(const x of [0,418.5]){
      copy(x,277,131.5,221);
      c.drawImage(clean,x*clean.width/550,289*clean.height/550,131.5*clean.width/550,2*clean.height/550,x,276,131.5,15);
      c.drawImage(clean,x*clean.width/550,485*clean.height/550,131.5*clean.width/550,11*clean.height/550,x,497,131.5,53);
    }
    c.fillStyle=stock==='Bare'?'#ffceaf':'#332c32';
    c.fillRect(131.5,323,126,110);c.fillRect(292.5,323,126,110);c.fillRect(257,351,36,82);
  }
  if(tattoo!=='Original'&&tattoo!=='None'){
    const [x,y,s,a]=anchors[placement]??anchors.Waist;
    c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);c.translate(-275,-220);
    c.globalAlpha=.86;draw(c,'tattoo',tattoo,color);c.restore();
  }
  c.restore();
  paint.scale(w/550,h/550);
  if(customBra)draw(paint,'bra',bra,color);
  if(customBrief){
    paint.save();paint.clip(new Path2D('M131.5 219H418.5V320H292L284 351H266L258 320H131.5Z'));
    draw(paint,'brief',brief,color);paint.restore();
  }
  const cloth=paint.getImageData(0,0,w,h).data;
  // Use a single sample of each swatch across the torso. Preserve native
  // stocking highlights and blend them over the model's leg shading.
  paint.resetTransform();
  paint.drawImage(silk,0,0,w,h);
  paint.drawImage(lace,0,0,w,h*.46);
  // Reuse the swatch buffer for the mask once each pixel has been sampled.
  const mask=paint.getImageData(0,0,w,h),fabric=mask.data;
  paint.drawImage(nylon,0,0,w,h);
  const tights=paint.getImageData(0,0,w,h).data;
  // Sample the native strap route across the shoulder UV seams, in the selected dye.
  if(customBra&&!['Braless','Sweetheart','Bandeau'].includes(bra)){
    const rgb=[1,3,5].map(k=>parseInt(color.slice(k,k+2),16));
    for(let y=0;y<h*98/550;y++)for(let x=0;x<w;x++){
      const u=Math.min(x,w-1-x)*550/w,v=y*550/h;
      if(!(v<30&&u<131.5||v>72&&v<89&&Math.abs(u-229)<6||v>84&&Math.abs(u-166)<5))continue;
      const i=4*(y*w+x);
      if(tights[i]>150)continue;
      cloth.set(rgb,i);cloth[i+3]=255;
    }
  }
  const after=c.getImageData(0,0,w,h),d=after.data;
  for(let row=0;row<h;row++){
    const v=(row+.5)*550/h;
    for(let col=0;col<w;col++){
      const i=4*(row*w+col),u=(col+.5)*550/w;
      const amount=cloth[i+3]/255;
      let glossMask=Math.max(0,Math.min(1,(182-d[i])/92));
      if(amount){
        const lum=(fabric[i]+2*fabric[i+1]+fabric[i+2])/4;
        const texture=1+Math.max(-.25,Math.min(.24,(lum-(v<253?205:223))*.004))+.027*Math.cos(col*1.64+row*.37);
        const folds=1-.095*Math.cos((u-275)*.122)**4+.028*Math.cos(.21*v);
        const seam=cloth[i-4+3]<128||cloth[i+4+3]<128||cloth[i-4*w+3]<128||cloth[i+4*w+3]<128;
        for(let j=0;j<3;j++)d[i+j]=d[i+j]*(1-amount)+amount*cloth[i+j]*texture*folds*(seam?.79:1);
        glossMask=amount;
      }
      mask.data[i+1]=Math.round(amount*255);
      mask.data[i+2]=0;
      if(legs&&(u<131.5||u>418.5)&&v>=277){
        const phase=(u<132?u:u-418.5)*2*Math.PI/131.5;
        const dist=v-start-1.45*Math.cos(phase);
        const laceEdge=stock==='Lace top'?.58*Math.cos(phase*20):0;
        const coverage=stock==='Bare'?0:Math.min(1,Math.max(0,.5+(dist+laceEdge)*2));
        glossMask=coverage*.9;
        if(coverage){
          const cuff=dist<9;
          const stripe=stock==='Stripe'&&(Math.abs(dist-5)<1.4||Math.abs(dist-12)<1.4);
          const base=stock==='Sheer'?.53:stock==='Lace top'?.73:.87;
          let density=cuff?.94:base;
          if(cuff&&stock==='Lace top'){
            // Delicate embroidered loops over a translucent mesh band.
            const loop=Math.abs(dist-4.4-2.6*Math.cos(phase*20));
            const thread=Math.max(0,1-loop/.78);
            const trim=dist+laceEdge<1.1||dist>7.9;
            density=trim?.93:.57+.32*thread+.055*Math.cos(phase*100+dist*3);
          }
          const rib=cuff?3*Math.cos(phase*90):0;
          const knit=2.2*Math.sin(col*2.15+row*.64)+1.8*Math.sin(row*2.2);
          for(let j=0;j<3;j++){
            const thread=stripe?202:(cuff?33+rib:tights[i+j]*.51+12+j*4)+knit;
            d[i+j]+=coverage*density*(thread-d[i+j]);
          }
          mask.data[i+2]=Math.round(coverage*(cuff?70:210));
        }
      }
      mask.data[i]=Math.round(glossMask*255);mask.data[i+3]=255;
      d[i+3]=before.data[i+3];
    }
  }
  c.putImageData(after,0,0);paint.putImageData(mask,0,0);
  return layer;
}



