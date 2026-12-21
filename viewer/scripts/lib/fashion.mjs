const black = [48,45,56], smoke = [74,69,82], milk = [239,228,209], pearl = [211,204,203];
const sage = [164,177,159], dusk = [126,117,145], navy = [49,58,89], cream = [212,199,176];
const softPairs = {
  Sylvia:[sage,milk], Sylvia_bodysuit_skirt:[navy,dusk], Sylvia_casual_skirt:[dusk,navy],
  Sylvia_comfy:[milk,dusk], Sylvia_hoodie:[dusk,navy], Sylvia_casual_short:[sage,cream],
  Sylvia_casual:[milk,navy], Sylvia_bodysuit_pants:[dusk,cream], Sylvia_dress_jacket:[navy,milk],
};
function camiLabel(model,soft,gothic){
  const names={
    Sylvia:['Bandeau','Pointed bodice','Bardot knit'],
    Sylvia_casual_short:['Slant crop','Lace shrug','Cropped cardigan'],
    Sylvia_casual_skirt:['Bralette','Corset blouse','Bias wrap'],
    Sylvia_casual:['One shoulder','V-neck shell','Boatneck'],
    Sylvia_dress_jacket:['Bustier','High collar','Scoop blouse'],
    Sylvia_comfy:['Strappy cami','Satin cami','Ivory cami'],
  };
  return names[model][soft?2:gothic?1:0];
}
const sat = a => Math.min(1,Math.max(0,a));

export function fashionLook(collection,model,{shoe,lower,skirt,pants,lining,jacket,hoodie,belt,ribbon,inner,suit,waist}) {
  const soft = collection === 'Soft', gothic = collection === 'Gothic';
  const [top,bottom] = soft ? softPairs[model] : [gothic && ['Sylvia_dress_jacket','Sylvia_casual_skirt','Sylvia_casual'].includes(model) ? milk : black,black];
  const base = shoe ? (soft ? cream : black) : belt || ribbon ? (soft ? cream : black)
    : lining ? (soft ? milk : gothic ? pearl : smoke) : lower ? bottom : jacket ? (soft ? navy : black)
    : inner ? (soft ? milk : smoke) : top;
  const label = shoe ? 'Leather' : belt ? 'Corset' : ribbon ? 'Satin ribbon' : lining ? 'Lace slip'
    : skirt ? 'Pleated skirt' : pants ? (model==='Sylvia_casual' && collection==='Noir' ? 'City shorts' : model==='Sylvia_bodysuit_pants' && soft ? 'Tailored shorts' : 'Wide leg') : lower ? 'Shorts' : jacket ? 'Bolero'
    : hoodie ? 'Hooded knit' : inner ? 'Camisole' : suit ? 'Bodysuit' : camiLabel(model,soft,gothic);
  const fabric = shoe || belt ? 'leather' : lining || gothic && !lower && !ribbon ? 'lace'
    : soft && !lower ? 'rib' : pants ? 'wool' : 'satin';

  function paint(x,y,z,edge,lum,sw,alpha) {
    let color = base, relief = 0, light = 1;
    const side = Math.abs(x), a = Math.atan2(x,z);
    const cami = model==="Sylvia_comfy" && !shoe && !lower;
    if (shoe || suit || inner || ribbon || belt || cami) {
      // Retain native shoe hardware, seams and construction shading.
      const value = shoe ? 225*lum : 175*lum;
      color = base.map(c=> cami ? (soft ? 108+c*0.23+lum*90 : lum*(148+c*0.48)) : (shoe ? 0.13 : 0.38)*c + value*(0.59+c/550));
      if (!soft && (suit || cami)) {
        color = color.map(c=>c+21);
        if (suit && z>0 && y<1.36) {
          const distance = side - 0.055 - 0.14*Math.abs(1.31-y);
          light *= 1-0.35*sat(1-Math.abs(distance)/0.005);
        }
      }
    } else if (lower) {
      const band = waist-y;
      if (pants) light = 0.68 + 0.35*sat(lum*4.6);
      if (skirt) light = 0.93+0.09*Math.cos(32*a);
      if (!lining && band < 0.045) light *= 0.77;
      if (lining) light *= 0.83+0.16*sat(lum*10);
      if (edge<0.009) light *= 0.8;
      if (skirt && !lining && gothic && edge<0.028 && edge>0.023) color = smoke;
    } else {
      const front = z>0 && side<0.16;
      const opening = jacket || hoodie;
      const binding = opening ? 0.013 : 0.008;
      light = 0.87+0.13*sat(lum*3)+0.035*Math.cos(x*61);
      if (edge < binding) { light *= 0.8; relief=0.05; }
      if (model==="Sylvia_casual_short" && soft && front && side<0.009) {
        const d = Math.hypot(x,y-1.416);
        light *= side<0.0015 ? 0.69 : 0.98;
        if (d<0.0055) { color=milk; light=1.15-0.42*(d/0.0055)**2; relief=0.09; }
      }
      if (hoodie && front && side<0.012) color=soft ? cream : black;
      if (jacket && side>0.445) color=soft ? cream : smoke;
    }
    const d = sw.d-1;
    light *= 1+d*(shoe || cami ? 0.08 : pants ? 0.17 : fabric==='lace' ? 0.61 : 0.17);
    return {col:color.map(c=>c*light),h:0.49+0.045*(sw.h-0.5)+relief+0.04*lum,alpha};
  }
  return {label,paint,fabric};
}
