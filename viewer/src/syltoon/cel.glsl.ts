// Run after the material's UV animation and alpha test, before MToon lighting.
// Signed distances are in rest-space metres or the face atlas's 480 px grid.
export const CEL_FUNCTIONS = `
uniform vec3 celKey, headKey;
uniform float sylHairSheen;
#ifdef SYL_PORCELAIN
uniform float sylSweat, sylBlush;
uniform float sylTime;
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
// reflect broad and narrow light sources in the moving surface.
vec3 wetSkin(vec3 base,vec3 surface,vec3 lightDir){
  vec3 v=normalize(vViewPosition);
  vec3 p=sylHead;
  vec2 flow=vec2(p.x+.42*p.z,p.y+.006*sylTime);
  float bend=filmNoise(flow*vec2(31.,20.));
  flow.x+=.009*(bend-.5);
  float layer=filmNoise(flow*vec2(87.,21.));
  float ripple=filmNoise(flow*vec2(184.,52.)+layer*.85);
  vec2 slope=vec2(layer-.5,ripple-.5);
  vec3 n=normalize(surface+mat3(viewMatrix)*vec3(slope*.22,bend*.07));
  vec3 r=reflect(-v,n);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  float key=clamp(dot(r,normalize(lightDir+vec3(0.,0.,.54))),0.,1.);
  float strip=abs(r.x+.32*r.y-.34);
  float lightBox=(1.-smoothstep(.025,.105,strip))*smoothstep(-.16,.62,r.y);
  float shine=.14*pow(key,5.)+.47*pow(key,48.)+.21*lightBox+.18*rim;
  vec3 pigment=base*mix(vec3(.985,.945,.93),vec3(.925,.81,.79),layer);
  return mix(pigment,vec3(1.,.995,.985),clamp(shine,0.,1.));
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
  vec3 lightDir = mat3(viewMatrix) * celKey;
  float shadow = celFill(dot(surface,lightDir)-.015);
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
    color*=mix(.72,1.06,crown);
    float bow=h.y-.103+1.5*h.x*h.x-.019*lit;
    float sheen=smoothstep(-.12,.88,lit)*exp2(-2400.*bow*bow);
    vec3 shineTone=sylHairSheen>2.5 ? vec3(.20,.083,.055) : vec3(.122,.118,.154);
    float strength=sylHairSheen<.5 ? 0. : sylHairSheen<1.5 ? .27 : .75;
    color+=strength*(.14*color+shineTone)*sheen;
  #elif defined(SYL_PORCELAIN)
    vec3 peach = vec3(1.,.726,.63);
    vec3 rose = vec3(.754,.415,.46);
    float gloss=0.,grain=0.;
    #ifdef SYL_GLOSS_MASK
      gloss=uSkinGloss;
    #endif
    #ifdef USE_MAP
      grain=skinGrain(mapUv)+.52*skinGrain(mapUv*.337+vec2(.127,.73));
    #endif
    #if defined(SYL_FACE_PAINT) && defined(USE_MAP)
      vec2 p = mapUv*480.-vec2(240.,0.);
      vec2 mirrored = vec2(abs(p.x),p.y);
      vec2 thresholds = texture2D(celFaceMap,mapUv).rg;
      float angle = atan(abs(headKey.x),headKey.z+.00001)/3.14159265;
      float cutoff = headKey.x >= 0. ? thresholds.r : thresholds.g;
      float delta = cutoff-angle;
      float blendWidth = max(.042,fwidth(delta)*.8);
      float cheekShadow = 1.-smoothstep(-blendWidth,blendWidth,delta);
      vec2 blush = (mirrored-vec2(75.,298.))/vec2(48.,25.);
      float cheek = exp(-dot(blush,blush));
      vec2 mouth = p-vec2(0.,363.4);
      float fringe = celFill(p.y-215.-.18*mirrored.x-10.*sin(.057*p.x));
      float occlusion = max(celFill(sylHead.y+.067),fringe*.24);
      float veil=max(occlusion,cheekShadow*.8);
      vec3 paint=texture2D(map,mapUv).rgb*mix(vec3(1.),vec3(.85,.64,.69),veil);
      float bridge=softSpot(p-vec2(0.,308.),vec2(15.,13.));
      paint=mix(paint,vec3(1.,.296,.337),cheek*clamp(.06+sylCheekTint,0.,.6));
      float flush = .43*cheek+.12*softSpot(p-vec2(0.,302.),vec2(64.,17.));
      paint=mix(paint,vec3(1.,.20,.255),sylBlush*flush);
      float shine=.22*softSpot(mirrored-vec2(79.,296.),vec2(21.,8.))
                 +.63*softSpot(p-vec2(3.*headKey.x,306.),vec2(4.,2.6))
                 +.36*softSpot(p-vec2(0.,282.),vec2(3.,13.))
                 +.74*softSpot(mouth-vec2(4.,4.),vec2(6.,1.55));
      paint+=grain*vec3(.091,.115,.108)*(1.+cheek+bridge);
      color=mix(paint,vec3(1.,.967,.935),clamp(shine*(1.+grain)*gloss*(1.-veil),0.,1.));
      if(sylSweat>.5){
        float eyeArea=softSpot(mirrored-vec2(76.,270.),vec2(46.,30.));
        color=mix(color,wetSkin(color,surface,lightDir),(.63-.42*eyeArea)*(1.-veil));
      }
    #else
      float chin = 1.-smoothstep(.060,.094,-sylHead.y+.45*abs(sylHead.x));
      float skin = smoothstep(.4,.67,color.r)*smoothstep(.18,.35,color.g);
      float ndl=dot(surface,lightDir);
      float softShade=1.-smoothstep(-.28,.35,ndl);
      vec3 paint=mix(peach,rose,max(chin,softShade*.76));
      paint=mix(paint,vec3(.55,.324,.415),.36*smoothstep(.36,.95,-ndl));
      paint=mix(paint,color,.29)+grain*vec3(.078,.11,.092);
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
        paint *= mix(vec3(1.),vec3(.81,.47,.45),front*clamp(shade,0.,1.));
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
        if(sylSweat>.5){
          paint=wetSkin(paint,surface,lightDir);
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
    color *= mix(vec3(1.),vec3(.61,.51,.65),shadow);
  #endif
  gl_FragColor = vec4(color,alpha);
  postCorrection();
  return;
}
`;
