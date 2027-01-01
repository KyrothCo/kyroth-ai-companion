// Run after the material's UV animation and alpha test, before MToon lighting.
// Signed distances are in rest-space metres or the face atlas's 480 px grid.
function slider(group:string,key:string,label:string,min:number,max:number,value=1){
  return {group,key,label,min,max,value,step:.01};
}
export const celControls = [
  slider("Tone","celExposure","Exposure",.35,2),
  slider("Tone","celContrast","Contrast",.4,1.6),
  slider("Tone","celSaturation","Saturation",0,2),
  slider("Tone","celWarmth","Warmth",-1,1,0),
  slider("Tone","celRim","Edge light",0,1,.01),
  slider("Tone","celRimPower","Edge falloff",.5,8,3),
  slider("Tone","celGamma","Midtone gamma",.5,1.8),
  slider("Tone","celBlack","Black level",-.1,.1,0),
  slider("Tone","celWhite","Highlight rolloff",0,1,0),
  slider("Tone","celGlow","Emission lift",0,.5,0),
  ...["Base","Shadow","Light","Rim","Specular"].flatMap(zone =>
    ["Red","Green","Blue"].map(channel =>
      slider(zone+" color","cel"+zone+channel,zone+" "+channel.toLowerCase(),0,2))),
  slider("Lighting","celKeyX","Light horizontal",-1,1,0),
  slider("Lighting","celKeyY","Light vertical",-1,1,0),
  slider("Lighting","celKeyZ","Light depth",-1,1,0),
  slider("Lighting","celFillLevel","Shadow fill",0,.5,0),
  slider("Lighting","celKeyGain","Key intensity",0,2),
  slider("Lighting","celShadowGamma","Shadow gamma",.25,3),
  slider("Lighting","celShadowChroma","Shadow saturation",0,2),
  slider("Lighting","celRimBias","Edge bias",-.5,.5,0),
  slider("Lighting","celRimSide","Edge direction",-1,1,0),
  slider("Reflections","celSpec","Specular intensity",0,1,.03),
  slider("Reflections","celGlossPower","Specular focus",2,128,48),
  slider("Reflections","celSpecCut","Specular cutoff",0,.99,.2),
  slider("Reflections","celSpecSoft","Specular feather",.01,.5,.16),
  slider("Reflections","celMetal","Albedo reflection tint",0,1,.3),
  slider("Reflections","celMatcap","Studio reflection",0,.6,0),
  slider("Cel shading","celCut","Shadow threshold",-.5,.5,0),
  slider("Cel shading","celSoft","Edge softness",.01,2,1),
  slider("Cel shading","celBands","Band strength",0,1,.24),
  {...slider("Cel shading","celSteps","Band count",2,8,3),step:1},
  slider("Cel shading","celDeep","Deep shadow",0,2),
  slider("Cel shading","celTint","Shadow warmth",-1,1,0),
  slider("Cel shading","celBandSoft","Band feather",.01,4),
  slider("Cel shading","celBandLow","Dark band depth",0,2),
  slider("Cel shading","celBandHigh","Light band gain",0,3),
  slider("Border","celBorder","Border strength",0,1,.05),
  slider("Border","celBorderWidth","Border width",.01,.6,.12),
  slider("Border","celBorderBlur","Border blur",.01,1,1),
  slider("Border","celBorderOffset","Border offset",-.6,.6,0),
  slider("Border","celBorderOpacity","Border opacity",0,1),
  slider("Border","celBorderOverlay","Extend onto light side",0,1),
  slider("Border","celBorderBase","Base color mix",0,1,1),
  {...slider("Border","celBorderMode","Blend · normal / screen / add",0,2,0),step:1},
  slider("Border","celBorderR","Border red",0,1,.91),
  slider("Border","celBorderG","Border green",0,1,.68),
  slider("Border","celBorderB","Border blue",0,1,.6),
  slider("Border","celInk","Silhouette darkness",0,1,0),
  slider("Border","celInkWidth","Silhouette width",.01,.65,.16),
  slider("Border","celInkSoft","Silhouette softness",.01,1,1),
  slider("Border","celInkShadow","Shadow-side outline boost",0,1,0),
  slider("Border","celInkRed","Outline red",0,1,0),
  slider("Border","celInkGreen","Outline green",0,1,0),
  slider("Border","celInkBlue","Outline blue",0,1,0),
  slider("Border","celInkOpacity","Outline opacity",0,1,1),
  slider("Border","celInkOffset","Outline offset",-.4,.4,0),
  slider("Border","celInkCurve","Outline falloff",.25,4,1),
  slider("Border","celInkLit","Lit-side outline",0,1,0),
  slider("Border","celInkHalo","Outline halo",0,1,0),
  slider("Border","celInkHaloWidth","Halo width",.05,2,.45),
  slider("Border","celInkBreak","Ink breakup",0,1,0),
  slider("Skin","celSkinShade","Shadow depth",0,1.6),
  slider("Skin","celBodyContour","Body contour",0,2),
  slider("Skin","celDetail","Skin texture",0,2),
  slider("Skin","celHighlight","Highlights",0,2),
  slider("Skin","celPigment","Albedo detail",0,1,.4),
  slider("Skin","celUnder","Underside depth",0,2),
  slider("Skin","celLift","Light wrap",0,2),
  slider("Skin","celRose","Shadow rose",0,2),
  slider("Skin","celChin","Chin shadow",0,1.5),
  slider("Skin","celSkinEdge","Side contour",0,2),
  slider("Skin","celFilm","Wet film amount",0,1,0),
  slider("Skin","celWet","Wet film reflection",0,2),
  slider("Face","celFlush","Cheek tint",0,.6,0),
  slider("Face","celFaceShade","Face shadows",0,1.5),
  slider("Face","celFaceContour","Face contour",0,2),
  slider("Face","celFaceSoft","Shadow feather",.1,4),
  slider("Face","celFringe","Fringe shadow",0,2),
  slider("Face","celCheekWidth","Cheek tint width",.4,1.7),
  slider("Face","celCheekHeight","Cheek tint height",-20,20,0),
  slider("Face","celNose","Nose highlight",0,2),
  slider("Face","celLip","Lip highlight",0,2),
  slider("Bust","celContour","Contour",0,1.6),
  slider("Hair","celHairLight","Hair sheen",0,2),
  slider("Hair","celRoots","Hair shadows",0,2),
  slider("Hair","celSheenWidth","Sheen width",.2,3),
  slider("Hair","celSheenOffset","Sheen position",-.08,.06,0),
  slider("Hair","celCrown","Crown brightness",.3,2),
  slider("Hair","celBow","Sheen curvature",0,3),
  slider("Clothing","celFabric","Fabric shadows",0,2),
  slider("Clothing","celFabricSoft","Fabric feather",0,.5,0),
  slider("Clothing","celFabricLuster","Fabric luster",0,1,0),
];

export const CEL_FUNCTIONS = `
${celControls.map(c => "uniform float "+c.key+";").join("\n")}
uniform vec3 celKey, headKey, rigKey, rigFill, rigFillBase, rigBack;
uniform float sylHairSheen;
#ifdef SYL_PORCELAIN
uniform float sylSweat, sylBlush;
float filmHash(vec2 p){
  vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
float filmNoise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(filmHash(i),filmHash(i+vec2(1.,0.)),u.x),
             mix(filmHash(i+vec2(0.,1.)),filmHash(i+1.),u.x),u.y);
}
// A continuous water film. Vary its thickness along the skin and
// reflect broad and narrow light sources in the skin surface.
vec3 wetSkin(vec3 base,vec3 surface,vec3 lightDir){
  vec3 v=normalize(vViewPosition);
  vec3 p=sylHead;
  vec2 filmUV=vec2(p.x+.42*p.z,p.y);
  float bend=filmNoise(filmUV*vec2(31.,20.));
  filmUV.x+=.009*(bend-.5);
  float layer=filmNoise(filmUV*vec2(87.,21.));
  float ripple=filmNoise(filmUV*vec2(184.,52.)+layer*.85);
  vec2 slope=vec2(layer-.5,ripple-.5);
  vec3 n=normalize(surface+mat3(viewMatrix)*vec3(slope*.22,bend*.07));
  vec3 r=reflect(-v,n);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  float key=clamp(dot(r,normalize(lightDir+vec3(0.,0.,.54))),0.,1.);
  float strip=abs(r.x+.32*r.y-.34);
  float lightBox=(1.-smoothstep(.025,.105,strip))*smoothstep(-.16,.62,r.y);
  float shine=.14*pow(key,5.)+.47*pow(key,48.)+.21*lightBox+.18*rim;
  vec3 pigment=base*mix(vec3(.985,.945,.93),vec3(.925,.81,.79),layer);
  return mix(pigment,vec3(1.,.995,.985),clamp(shine*celWet,0.,1.));
}
float softSpot(vec2 point,vec2 radius){
  vec2 d=point/radius;
  return exp(-dot(d,d));
}
// Attenuate fine pigment as a texel becomes smaller than a screen pixel.
float skinGrain(vec2 uv){
  vec2 cell=uv*960.;
  float fade=1.-smoothstep(.42,1.8,max(length(dFdx(cell)),length(dFdy(cell))));
  vec3 h=fract(floor(cell).xyx*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  float density=fract((h.x+h.y)*h.z);
  vec2 q=fract(cell)-.5+.27*(fract(h.xy*73.)-.5);
  return (density-.5)*exp(-6.*dot(q,q))*fade;
}
#endif
#ifdef SYL_FACE_PAINT
  uniform sampler2D celFaceMap;
#endif
float celFill(float distanceToEdge) {
  float width = max(fwidth(distanceToEdge)*.6, .00001);
  return 1. - smoothstep(-width,width,distanceToEdge);
}
`;

export const CEL_FRAGMENT = `
{
  vec3 color = diffuseColor.rgb;
  float alpha = diffuseColor.a;
  #ifdef OPAQUE
    alpha = 1.;
  #endif
  #ifdef FLAT_SHADED
    vec3 surface = normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
  #else
    vec3 surface = normalize(vNormal);
  #endif
  vec3 shiftedKey=mat3(viewMatrix)*celKey+vec3(celKeyX,celKeyY,celKeyZ);
  vec3 lightDir=shiftedKey/max(length(shiftedKey),.001);
  float incidence=dot(surface,lightDir)-celCut;
  float fabricWidth=max(.0001,fwidth(incidence)*.6+.1*max(0.,celSoft-1.)+celFabricSoft);
  float shadow=1.-smoothstep(-fabricWidth,fabricWidth,incidence-.015);
  #if defined(OUTLINE)
    // The screen-space ink pass owns the entire 2D contour, including hair.
    discard;
  #elif defined(SYL_FIBER)
    vec3 h=sylHead;

    float lit=dot(normalize(h-vec3(0.,.035,-.032)),headKey);
    float crown=smoothstep(-.07,.166,h.y+.023*lit);
    #ifdef USE_MAP
      color=texture2D(map,mapUv).rgb;
    #endif
    color*=mix(1.-.28*celRoots,1.06*celCrown,crown);
    float bow=(h.y-.103+1.5*celBow*h.x*h.x-.019*lit-celSheenOffset)/celSheenWidth;
    float sheen=smoothstep(-.12,.88,lit)*exp2(-2400.*bow*bow);
    vec3 shineTone=sylHairSheen>2.5 ? vec3(.20,.083,.055) : vec3(.122,.118,.154);
    float strength=sylHairSheen<.5 ? 0. : sylHairSheen<1.5 ? .27 : .75;
    color+=celHairLight*strength*(.14*color+shineTone)*sheen;
  #elif defined(SYL_PORCELAIN)
    vec3 peach = vec3(1.,.726,.63);
    vec3 rose = vec3(.754,.415,.46);
    float gloss=.32*celHighlight,grain=0.;
    #ifdef SYL_GLOSS_MASK
      gloss=uSkinGloss*celHighlight;
    #endif
    #ifdef USE_MAP
      grain=celDetail*(skinGrain(mapUv)+.52*skinGrain(mapUv*.337+vec2(.127,.73)));
    #endif
    #if defined(SYL_FACE_PAINT) && defined(USE_MAP)
      vec2 p = mapUv*480.-vec2(240.,0.);
      vec2 mirrored = vec2(abs(p.x),p.y);
      vec2 thresholds = texture2D(celFaceMap,mapUv).rg;
      float angle = atan(abs(headKey.x),headKey.z+.00001)/3.14159265;
      float cutoff = headKey.x >= 0. ? thresholds.r : thresholds.g;
      float delta = cutoff-angle-.35*celCut;
      float blendWidth = max(.042*celFaceSoft*celSoft,fwidth(delta)*.8);
      float cheekShadow = 1.-smoothstep(-blendWidth,blendWidth,delta);
      vec2 blush = (mirrored-vec2(75.,298.-celCheekHeight))/vec2(48.*celCheekWidth,25.);
      float cheek = exp(-dot(blush,blush));
      vec2 mouth = p-vec2(0.,363.4);
      float fringe = celFill(p.y-215.-.18*mirrored.x-10.*sin(.057*p.x));
      float occlusion = max(celFill(sylHead.y+.067),fringe*.24*celFringe);
      float veil=clamp(celFaceShade*max(occlusion,cheekShadow*.8),0.,1.);
      vec3 paint=texture2D(map,mapUv).rgb*mix(vec3(1.),vec3(.85,.64,.69),veil);
      vec2 cheekPlane=mirrored-vec2(88.,325.);
      cheekPlane.y+=.42*cheekPlane.x;
      float sculpt=.72*softSpot(cheekPlane,vec2(38.,18.))
                  +.48*softSpot(mirrored-vec2(114.,241.),vec2(31.,49.))
                  +.34*softSpot(mirrored-vec2(14.,292.),vec2(8.,24.));
      float litSide=clamp(.5+.5*dot(surface,lightDir),0.,1.);
      paint*=1.-vec3(.10,.19,.17)*sculpt*celFaceContour*(1.-.45*litSide)*(1.-.55*veil);
      float highPlane=softSpot(mirrored-vec2(70.,296.),vec2(31.,13.))
                     +.55*softSpot(p-vec2(0.,285.),vec2(7.,24.));
      paint=mix(paint,vec3(1.,.92,.84),.13*highPlane*litSide*celFaceContour*(1.-veil));
      float bridge=softSpot(p-vec2(0.,308.),vec2(15.,13.));
      paint=mix(paint,vec3(1.,.296,.337),cheek*clamp(.06+celFlush+sylCheekTint,0.,.6));
      float flush = .43*cheek+.12*softSpot(p-vec2(0.,302.),vec2(64.,17.));
      paint=mix(paint,vec3(1.,.20,.255),sylBlush*flush);
      float shine=.22*softSpot(mirrored-vec2(79.,296.),vec2(21.,8.))
                 +.63*celNose*softSpot(p-vec2(3.*headKey.x,306.),vec2(4.,2.6))
                 +.36*celNose*softSpot(p-vec2(0.,282.),vec2(3.,13.))
                 +.74*celLip*softSpot(mouth-vec2(4.,4.),vec2(6.,1.55));
      paint+=grain*vec3(.091,.115,.108)*(1.+cheek+bridge);
      color=mix(paint,vec3(1.,.967,.935),clamp(shine*(1.+grain)*gloss*(1.-veil),0.,1.));
      if(max(sylSweat,celFilm)>0.){
        float eyeArea=softSpot(mirrored-vec2(76.,270.),vec2(46.,30.));
        color=mix(color,wetSkin(color,surface,lightDir),max(sylSweat,celFilm)*(.63-.42*eyeArea)*(1.-veil));
      }
    #else
      float chin = 1.-smoothstep(.060,.094,-sylHead.y+.45*abs(sylHead.x));
      float skin = smoothstep(.4,.67,color.r)*smoothstep(.18,.35,color.g);
      float ndl=dot(surface,lightDir);
      float softShade=1.-smoothstep(.035-.315*celSoft,.035+.315*celSoft,incidence);
      rose*=1.+(celRose-1.)*vec3(.12,-.19,-.07);
      vec3 paint=mix(peach,rose,clamp(celSkinShade*max(chin*celChin,softShade*.76),0.,1.));
      paint=mix(paint,vec3(.55,.324,.415),.36*celDeep*smoothstep(.36,.95,-incidence));
      paint=mix(paint,color,celPigment)+grain*vec3(.078,.11,.092);
      // Roll the tone around exposed forms, including the back and limbs.
      // World up keeps the underside shade stable when the camera tilts.
      float upness = dot(surface, viewMatrix[1].xyz);
      float grazing = 1.-smoothstep(.08,.85,abs(dot(surface,normalize(vViewPosition))));
      float underside = smoothstep(.05,.88,-upness);
      float contourWeight = celBodyContour*smoothstep(.045,.098,-sylHead.y);
      float wrapShade = .42*grazing*celSkinEdge + .48*underside*celUnder + .18*softShade;
      paint *= 1.-vec3(.105,.235,.205)*wrapShade*contourWeight;
      float lift = smoothstep(.12,.9,ndl)*(.35+.65*smoothstep(.0,.75,upness));
      paint = mix(paint,vec3(1.,.92,.84),.15*lift*(1.-grazing)*contourWeight*celLift);
      #ifdef USE_COLOR
        paint*=mix(vec3(1.),vColor.rgb,.72);
      #endif
      #ifdef SYL_GLOSS_MASK
        #ifdef USE_MAP
          vec3 layers = texture2D(uStockingMask,mapUv).rgb;
          skin *= 1.-uLiveLayers*max(layers.r,layers.g);
        #endif
        float facing=max(0.,dot(surface,normalize(lightDir+vec3(0.,0.,1.6))));
        float shine=.27*pow(facing,12.)+.42*pow(facing,90.);
        paint=mix(paint,vec3(1.,.936,.89),shine*gloss*(1.+grain)*(1.-chin));
      #endif
      #ifdef SYL_BUST
        // Mirrored contours in metres below Sylvia's head pivot. Restrict
        // the wash to the front, leaving the neck, back and straps intact.
        vec2 chest = vec2(abs(sylHead.x), -sylHead.y);
        float front = smoothstep(.015,.060,sylHead.z)
                    * (1.-smoothstep(.120,.159,chest.x))
                    * smoothstep(.077,.106,chest.y);
        float center = softSpot(chest-vec2(0.,.177), vec2(.015,.046));
        float fold = softSpot(chest-vec2(0.,.192), vec2(.004,.034));
        float hollow = softSpot(chest-vec2(.112,.191),vec2(.024,.058));
        float arch = .292 - 3.0*(chest.x-.058)*(chest.x-.058);
        float lower = softSpot(chest-vec2(.058,arch),vec2(.078,.026));
        float collar = softSpot(chest-vec2(.047,.105-.18*chest.x),vec2(.042,.008));
        // Blend two upper crescents into the sternum, fading at the straps.
        vec2 arc = (chest-vec2(.067,.183))/vec2(.066,.053);
        float edge = length(arc)-1.;
        // A tighter inner falloff defines the curve while the outer shadow diffuses.
        float crest = exp(-edge*edge*mix(42.,15.,smoothstep(-.12,.12,edge)));
        float upperShade = crest*(.47+.24*smoothstep(.005,.038,chest.x))
                         * (1.-smoothstep(.072,.119,chest.x))
                         * (1.-smoothstep(.159,.195,chest.y));
        float sternum = softSpot(chest-vec2(0.,.145),vec2(.009,.032));
        float roundness = softSpot(chest-vec2(.055,.178),vec2(.068,.058));
        float shade = upperShade+.29*sternum+.48*center+.31*fold+.43*hollow+.44*lower+.34*collar
                    +.35*roundness*(1.-smoothstep(-.55,.45,ndl));
        paint *= mix(vec3(1.),vec3(.81,.47,.45),front*clamp(celContour*shade,0.,1.));
        float keyLight = smoothstep(-.35,.75,ndl);
        float glow = softSpot(chest-vec2(.047,.158),vec2(.036,.024));
        paint = mix(paint,vec3(1.,.946,.88),front*(.42+.58*keyLight)
                    *.41*glow);
        #ifdef USE_MAP
          // Follow the two painted islands in the 2200-unit Comfy skin atlas.
          // Keep the original texture detail and apply the garment mask below.
          vec2 offset = vec2(abs(mapUv.x-.5), mapUv.y)*2200. - vec2(131.,558.);
          float radius = length(offset / vec2(22.,21.));
          float flush = 1.-smoothstep(.58,1.68,radius);
          float core = 1.-smoothstep(.09,.49,radius);
          paint *= mix(vec3(1.),vec3(.96,.62,.69),front*flush);
          paint *= mix(vec3(1.),vec3(.94,.63,.71),front*core);
        #endif
      #endif
      #ifdef USE_MAP
        if(max(sylSweat,celFilm)>0.){
          paint=mix(paint,wetSkin(paint,surface,lightDir),max(sylSweat,celFilm));
        }
      #endif
      color = mix(color,paint,skin);
    #endif
    // Both skin materials meet at this shared rest-space boundary.
    // Fade the painted chin and the cooler neck shadow into one tone.
    color = mix(color, vec3(.94,.54,.485), smoothstep(.18,.96,vJawBlend));
  #elif defined(SYL_IRIS) || defined(SYL_INK_DETAIL) || defined(SYL_GLASS_LENS) || defined(SYL_GLASS_FRAME)
    #ifdef USE_MAP
      color=texture2D(map,mapUv).rgb;
    #endif
    #ifdef SYL_GLASS_LENS
      alpha *= .29;
    #endif
  #elif defined(SYL_CLOTH)
    color *= mix(vec3(1.),vec3(.61,.51,.65),shadow*celFabric);
    color+=celFabricLuster*.2*pow(max(0.,dot(surface,lightDir)),8.);
  #endif
  #if defined(SYL_CLOTH) || defined(SYL_PORCELAIN) || defined(SYL_FIBER)
    // Quantize light only, retaining the fine colors of the painted atlas.
    float levels=max(1.,floor(celSteps+.5)-1.);
    float scaled=clamp(.5+.5*incidence,0.,1.)*levels;
    float feather=clamp(.055*celSoft*celBandSoft+fwidth(scaled)*.5,.001,.49);
    float band=(floor(scaled)+smoothstep(.5-feather,.5+feather,fract(scaled)))/levels;
    color*=1.+celBands*mix(-.32*celBandLow,.08*celBandHigh,band);
    color*=1.+celTint*(1.-smoothstep(-.6,.3,incidence))*vec3(.16,.015,-.2);
    float shadeBase=1.-smoothstep(-.6,.45,incidence);
    float shadeWeight=pow(shadeBase,celShadowGamma);
    color*=1.+.35*(shadeBase-shadeWeight);
    vec3 shadeRGB=vec3(celShadowRed,celShadowGreen,celShadowBlue);
    vec3 lightRGB=vec3(celLightRed,celLightGreen,celLightBlue);
    float gray=dot(color,vec3(.2126,.7152,.0722));
    color=mix(vec3(gray),color,mix(1.,celShadowChroma,shadeWeight));
    color*=mix(lightRGB*celKeyGain,shadeRGB,shadeWeight);
    color+=celFillLevel*shadeWeight*.35;
    vec3 worldNormal=surface*mat3(viewMatrix);
    float bounce=max(0.,dot(worldNormal,rigFill))-max(0.,dot(worldNormal,rigFillBase));
    float back=max(0.,dot(worldNormal,rigBack));
    color*=1.+rigKey*(.12+.41*(1.-shadeWeight))+bounce*vec3(.14,.19,.29);
    color+=back*vec3(.25,.18,.12)*(1.-abs(dot(surface,normalize(vViewPosition))));
    float borderD=incidence-celBorderOffset;
    float aa=max(.0001,fwidth(borderD)*.5);
    float borderMask=1.-smoothstep(celBorderWidth*(1.-celBorderBlur)-aa,celBorderWidth+aa,abs(borderD));
    borderMask*=mix(1.,celBorderOverlay,smoothstep(-aa,aa,borderD));
    vec3 borderRGB=vec3(celBorderR,celBorderG,celBorderB)*mix(vec3(1.),color,celBorderBase);
    vec3 blended=celBorderMode<.5?borderRGB:celBorderMode<1.5?color+borderRGB-color*borderRGB:color+borderRGB;
    color=mix(color,blended,borderMask*celBorder*celBorderOpacity);
    vec3 reflected=reflect(-normalize(vViewPosition),surface);
    float spec=pow(clamp(dot(reflected,lightDir),0.,1.),celGlossPower);
    float sparkle=smoothstep(celSpecCut-celSpecSoft,celSpecCut+celSpecSoft,spec);
    float studioLight=smoothstep(.23,.95,reflected.y)*(1.-smoothstep(.15,.85,abs(reflected.x)));
    color+=(celSpec*sparkle+celMatcap*studioLight)*vec3(celSpecularRed,celSpecularGreen,celSpecularBlue)
           *mix(vec3(1.),color,celMetal);
  #endif
  color*=vec3(celBaseRed,celBaseGreen,celBaseBlue);
  float lum=dot(color,vec3(.2126,.7152,.0722));
  color=mix(vec3(lum),color,celSaturation);
  color=(color-.18)*celContrast+.18;
  color*=celExposure*(1.+celWarmth*vec3(.28,.02,-.32));
  float edgeLight=pow(clamp(1.-abs(dot(surface,normalize(vViewPosition)))+celRimBias,0.,1.),celRimPower);
  color+=celRim*edgeLight*vec3(.9*celRimRed,.95*celRimGreen,celRimBlue)*(1.+celRimSide*surface.x);
  float inkAngle=abs(dot(surface,normalize(vViewPosition)));
  float inkEdge=max(.001,celInkWidth*(1.+.5*celInkOffset));
  float inkLow=max(0.,inkEdge*(1.-celInkSoft));
  float inkMask=1.-smoothstep(inkLow,inkEdge,inkAngle);
  inkMask=pow(clamp(inkMask,0.,1.),celInkCurve);
  float inkNoise=fract(sin(dot(floor(gl_FragCoord.xy*.55),vec2(12.9898,78.233)))*43758.5453);
  inkMask*=mix(1.,smoothstep(.18,.82,inkNoise),celInkBreak);
  float inkLight=smoothstep(-.3,.3,dot(surface,lightDir));
  float inkWeight=celInk+celInkShadow*(1.-inkLight)+celInkLit*inkLight;
  inkWeight=clamp(inkWeight,0.,1.)*celInkOpacity;
  vec3 inkColor=vec3(celInkRed,celInkGreen,celInkBlue);
  float haloMask=1.-smoothstep(inkEdge,max(inkEdge+.0005,inkEdge+celInkWidth*celInkHaloWidth*2.),inkAngle);
  color=mix(color,inkColor,clamp(haloMask*(1.-inkMask)*celInkHalo,0.,1.));
  color=mix(color,inkColor,clamp(inkMask*inkWeight,0.,1.));
  color=pow(max(vec3(0.),color+celBlack+celGlow*diffuseColor.rgb),vec3(1./celGamma));
  color/=1.+celWhite*max(color-.5,vec3(0.));
  gl_FragColor = vec4(max(color,vec3(0.)),alpha);
  postCorrection();
  return;
}
`;
