// Material prefix, design, hem height (UV fraction for the two shorts cuts), fabric, ground, trim, replaced material prefix.
export const patterns = {
  Sylvia: [
    ["001_03_Bottoms", "Gilded scallop skirt", 0.985, "velvet", "plum", "gold", "003_01_Bottoms"],
    ["004_01_Tops", "Ivory bolero", 1.305, "wool", "ivory", "plum", "002_01_Tops"],
  ],
  Sylvia_bodysuit_pants: [["011_03_Bottoms", "Cargo track trousers", 0.076, "denim", "charcoal", "ivory"]],
  Sylvia_bodysuit_skirt: [["001_03_Bottoms_01_CLOTH_02", "Rose petal underskirt", 0.947, "satin", "rosewood", "champagne"]],
  Sylvia_casual_short: [["001_02_Bottoms", "Varsity shorts", 0.287, "terry", "bordeaux", "ivory"]],
  Sylvia_casual_skirt: [["001_03_Bottoms_01_CLOTH_02", "Lace petticoat", 0.958, "lace", "ivory", "plum"]],
  Sylvia_casual: [["003_01_Tops", "Sailor blouse", 1.354, "cotton", "ivory", "charcoal"]],
  Sylvia_comfy: [["001_02_Bottoms", "Petal bloomers", 0.951, "satin", "plum", "blush"]],
  Sylvia_dress_jacket: [["005_01_Tops", "Brocade tailcoat", 0.965, "embroidery", "emerald", "gold"]],
  Sylvia_hoodie: [["001_02_Bottoms", "Racing shorts", 0.294, "denim", "charcoal", "crimson"]],
};

export function cutEdge(model, prefix, hem, x, y, z, px, py, width, height) {
  if (model === "Sylvia_casual_skirt" && prefix.startsWith("001_03"))
    return 0.936 - (py + 0.5) / height;
  if (prefix.startsWith("001_02") && model !== "Sylvia_comfy")
    return hem - (py + 7 * Math.cos(4 * Math.PI * px / width)) / height;
  if (prefix.startsWith("001_03") || model === "Sylvia_comfy")
    return y - hem - 0.012 * Math.cos(Math.atan2(x, z) * (model === "Sylvia" ? 16 : 12));
  if (model === "Sylvia_dress_jacket") return y - hem - 0.08 * Math.max(0, z * 5);
  if (prefix.includes("Tops")) return y - hem - Math.min(0.035, Math.abs(x) * 0.19);
  return y - hem;
}

// Positive values lie on the fabric side of each cut. The shorts' back and
// front panels share a UV hem line but have different heights in the rest pose.
export const seoulCuts = {
  Sylvia_bodysuit_pants: {
    "010_01_Onepiece": (x, y) => y - 1.02 - 0.209 * Math.min(1, Math.max(0, (Math.abs(x) - 0.09) / 0.045)),
    "011_03_Bottoms": (x, y) => y - 0.143 + 0.06*Math.abs(x),
  },
  Sylvia: {
    "003_01_Tops": (x,y,z,u,v) => {
      const front = v < 0.5;
      const s = front ? u - 0.5 : 0.5 - u;
      const t = front ? v : v - 0.5;
      const neck = (front ? 0.154 : 0.106) - 2.9*s*s + 0.33*s;
      return Math.min(t - neck, 0.425 - t - 0.065*s);
    },
    "001_03_Bottoms": (x, y, z) => y - 1.015 - 0.09*x - Math.max(0, 0.043 - Math.abs(x-0.122)*2) * Math.min(1, Math.max(0, z*10)),
  },
  Sylvia_bodysuit_skirt: {
    "001_03_Bottoms_01_CLOTH_01": (x, y) => y - 1.014 + 0.095*x,
    "001_03_Bottoms_01_CLOTH_02": (x, y) => y - 0.965 + 0.095*x,
  },
  Sylvia_casual_short: {
    "003_01_Tops": (x,y,z,u,v) => 0.401 - (v % 0.5) + 0.12*(v < 0.5 ? u-0.5 : 0.5-u),
    "001_02_Bottoms": (x,y,z,u,v) => 0.271 - v - 0.013*Math.cos(4*Math.PI*u),
  },
  Sylvia_casual_skirt: {
    "003_01_Tops": (x,y,z,u,v) => 0.409 - (v % 0.5) - 0.12*Math.abs(u-0.5),
    "001_03_Bottoms_01_CLOTH_01": (x,y,z,u,v) => 0.91 - v,
    "001_03_Bottoms_01_CLOTH_02": (x,y,z,u,v) => 0.936 - v,
  },
  Sylvia_casual: {
    "003_01_Tops": (x,y,z,u,v) => 0.344 - (v % 0.5) - 0.09*(v < 0.5 ? u-0.5 : 0.5-u),
  },
  Sylvia_comfy: {
    "001_02_Bottoms": (x,y,z) => y - 0.965 - 0.032*Math.exp(-180*z*z),
  },
  Sylvia_dress_jacket: {
    "002_01_Tops": (x,y) => y - 1.269,
    "005_01_Tops": (x,y,z) => Math.min(y - 1.229 + 0.1*Math.abs(x), z > 0 ? Math.abs(x) - 0.024 - 0.19*Math.max(0, y-1.28) : 1),
  },
  Sylvia_hoodie: {
    "001_02_Bottoms": (x,y,z,u,v) => 0.282 - v + 0.009*Math.sin(8*Math.PI*u),
    "005_01_Tops": (x,y) => y - 1.131 + 0.06*x,
  },
};

export function seoulCut(model, name) {
  return Object.entries(seoulCuts[model] ?? {}).find(([key]) => name.startsWith("N00_" + key))?.[1];
}

// UV0 splits the front and back of Tops 003 at v=0.5. Mirror the back
// panel when tracing diagonal necklines and shoulder openings.
function blouse(model,style) {
  return (x,y,z,u,v)=>{
    const front=v<0.5, t=v%0.5, s=(front?1:-1)*(u-0.5), side=Math.abs(s);
    let neck=0, hem=0.42, sleeve=1;
    if(model==="Sylvia"){
      if(style==="Noir"){
        neck=front ? 0.247-0.23*side : 0.235;
        hem=0.372+0.06*side;
        sleeve=0.147-Math.abs(x);
      }else if(style==="Soft"){
        neck=0.215-0.07*side;
        hem=0.402-0.15*side; sleeve=0.192-side;
      }else{
        neck=(front?0.203:0.128)-1.65*s*s;
        hem=0.48-0.27*side;
        sleeve=0.165-Math.abs(x);
      }
    }else if(model==="Sylvia_casual_short"){
      if(style==="Noir"){
        neck=0.228+0.25*s;
        hem=0.358-0.12*s;
        sleeve=0.158-Math.abs(x);
      }else if(style==="Soft"){
        neck=0.216-0.15*side;
        hem=0.394+0.054*Math.cos(s*17);
      }else{
        neck=0.229-0.13*side;
        hem=0.397-0.20*side;
      }
    }else if(model==="Sylvia_casual_skirt"){
      neck=style==="Noir"?0.235:style==="Soft"?0.211-0.34*s:0.16;
      hem=style==="Noir"?0.351:style==="Soft"?0.393+0.14*s:0.449;
      if(style!=="Soft") sleeve=style==="Noir"?0.194-side:0.179-Math.abs(x);
    }else{
      neck=style==="Noir" ? 0.189-0.41*s : style==="Gothic" ? (front?0.232-0.66*side:0.159) : 0.218-0.42*s*s;
      hem=style==="Noir"?0.351+0.075*s:style==="Gothic"?0.418-0.21*side:0.397;
      if(style==="Gothic") sleeve=0.195-side;
    }
    // A UV column is not a sleeve boundary. At the underarm the torso
    // extends to u=.77, even on sleeveless tops. Join both UV islands
    // below the armhole and give the side seam a continuous lower edge.
    const lateral = Math.min(1,Math.max(0,(side-.115)/.115));
    const blend = lateral*lateral*(3-2*lateral);
    const sideHem = Math.max(hem, .425);
    hem += blend*(sideHem-hem);
    if (model.startsWith("Sylvia_casual")) {
      // Exclude sleeve faces that fold back over the torso when the arm lowers.
      const reach = Math.min(1,Math.max(0,(t-.185)/.126));
      const width = .106 + .039*reach*reach*(3-2*reach);
      sleeve = width-Math.abs(x);
    } else if (sleeve < 1) {
      const armhole = Math.min(.157-Math.abs(x),t-.28);
      sleeve = Math.max(sleeve,armhole);
    }
    if(model==="Sylvia_casual" && style==="Soft" && front){
      // Follow the inset on the front island down to the split hem.
      const opening = Math.max(.010 + .022*Math.max(0,t-.34), .010 + .84*(.34-t));
      return Math.min(t-neck,hem-t,sleeve,side-opening);
    }
    return Math.min(t-neck,hem-t,sleeve);
  };
}

export function collectionCut(collection,model,name) {
  if (collection === "Seoul") return seoulCut(model,name);
  if (!["Noir","Gothic","Soft"].includes(collection)) return;
  const noir = collection === "Noir", soft = collection === "Soft";
  if (name.includes("003_01_Tops")) return blouse(model,collection);
  if (name.includes("001_03_Bottoms")) {
    const slip = name.endsWith("_02");
    if (model === "Sylvia_casual_skirt") {
      const hem=noir ? 0.895 : soft ? 0.919 : 0.942;
      return (x,y,z,u,v) => hem+(slip?0.024:0)-v;
    }
    const long = model === "Sylvia_dress_jacket";
    const hem = (long ? (noir?1.014:soft?0.976:0.921) : noir ? 1.044 : soft ? 1.017 : 0.986)
      - (slip ? (soft?0.031:0.018) : 0);
    if(model==="Sylvia_bodysuit_skirt") return (x,y,z)=>y-hem+(noir?0.115*x:soft?0.013*Math.cos(12*Math.atan2(x,z)):0);
    return (x,y,z) => y-hem-(noir ? 0 : soft ? 0.006*Math.cos(16*Math.atan2(x,z)) : 0.085*z);
  }
  if (name.includes("001_02_Bottoms")){
    if(model==="Sylvia_comfy")return (x,y,z)=>y-(noir?0.996:soft?0.975:0.958)-0.027*Math.exp(-170*z*z);
    const hem=model==="Sylvia_hoodie"?(noir?0.268:soft?0.294:0.275):(noir?0.256:soft?0.275:0.302);
    return (x,y,z,u,v)=>hem-v+(soft?0.006*Math.cos(4*Math.PI*u):0);
  }
  if(name.includes("011_03_Bottoms")){
    if(model==="Sylvia_casual")return (x,y,z)=>y-(noir?0.84:soft?0.139:0.282);
    return (x,y,z)=>y-(noir?0.119:soft?0.873:0.158);
  }
  if(name.includes("002_01_Tops") && model==="Sylvia_dress_jacket")
    return (x,y,z)=>Math.min(y-(noir?1.352:soft?1.316:1.266), (noir?1.492:soft?1.53:1.59)-y+0.17*Math.abs(x));
  if (name.includes("005_01_Tops") && model==="Sylvia_dress_jacket")
    return (x,y,z) => Math.min(y-(noir?1.34:soft?1.235:1.16)+0.12*Math.abs(x),z>0 ? Math.abs(x)-(noir?0.088:soft?0.064:0.038)-0.10*Math.max(0,y-1.28) : 1);
  if (name.includes("005_01_Tops") && model==="Sylvia_hoodie")
    return (x,y,z) => y-(noir?1.307:soft?1.165+0.08*x:1.225-0.105*x);
  return seoulCut(model,name);
}

// The exported shoulders include stepped triangle boundaries above the
// garment. Only the embedded alpha defines the wearable neckline.
export function retainNeckline(model, material) {
  return (model.startsWith("Sylvia_casual") && material.startsWith("N00_003_01_Tops"))
    || (model === "Sylvia_bodysuit_pants" && material.startsWith("N00_010_01_Onepiece"));
}
