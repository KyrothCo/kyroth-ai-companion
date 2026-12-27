// Run after the material's UV animation and alpha test, before MToon lighting.
// Signed distances are in rest-space metres or the face atlas's 480 px grid.
export const CEL_FUNCTIONS = `
uniform vec3 celKey, headKey;
uniform float sylOnyx, sylRoseHair;
uniform vec3 sylDye;
#ifdef SYL_PORCELAIN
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
float celEllipse(vec2 p, vec2 radii) {
  vec2 q = p / radii;
  return celFill(dot(q,q)-1.);
}
`;

export const CEL_FRAGMENT = `
{
  vec3 ink = vec3(.038,.014,.047);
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
    // Use a continuous colour field over adjoining panels. Only the fine
    // linework follows each panel's UVs, so UV seams don't split the light.
    vec3 h=sylHead;
    float side=abs(h.x);
    float lit=dot(normalize(h-vec3(0.,.035,-.032)),headKey);
    float crown=smoothstep(-.07,.166,h.y+.023*lit);
    float flowLine=0., threads=0., sweep=0.;
    #ifdef USE_MAP
      float strand=mapUv.x+.005*sin(mapUv.y*8.+mapUv.x*19.);
      float lane=strand*8.+.24*sin(25.*strand);
      float aa=max(.003,fwidth(lane)*.6);
      float taper=smoothstep(.07,.75,abs(sin(mapUv.y*6.+strand*19.)));
      flowLine=(1.-smoothstep(.018-aa,.018+aa,abs(fract(lane)-.5)))*
               (1.-smoothstep(.08,.36,aa))*taper;
      threads=sin(lane*24.)*(1.-smoothstep(.02,.125,aa))*taper;
      sweep=sin(lane*2.5)*taper;
    #endif
    vec3 dye = sylDye.r<0. ? vec3(.936,.742,.665) : sylDye;
    float fringe=smoothstep(.01,.09,h.z-.18*h.x);
    float tint=1.-smoothstep(.031,.119,h.y-.023*fringe+.1*side+.004*sweep);
    if(sylRoseHair>.5){
      vec3 pearl=vec3(.984,.934,.942);
      dye=mix(pearl,vec3(.87,.294,.394),tint*mix(.18,1.,fringe));
    }
    vec3 shade=mix(vec3(.54,.41,.53),vec3(1.),.36+.64*crown);
    float under=1.-smoothstep(-.036,.028,h.y+.24*side+.22*h.z);
    color=dye*shade*(1.-.22*under);
    if(sylOnyx>.5)color=mix(vec3(.009,.007,.012),vec3(.043,.028,.029),crown);
    float bow=h.y-.103+1.5*h.x*h.x-.019*lit+.005*sweep;
    float sheen=smoothstep(-.12,.88,lit)*exp2(-2000.*bow*bow);
    color *= 1.-.25*flowLine+.035*threads+.055*sweep;
    color += (.23*color+vec3(.038,.027,.026))*sheen*(.64+.36*sweep);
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
      float lashes = celEllipse(mirrored-vec2(82.,258.),vec2(55.,29.));
      vec2 mouth = p-vec2(0.,363.4);
      float lip = celEllipse(mouth,vec2(26.,7.));
      float line = celFill(abs(mouth.y-1.+.003*mouth.x*mouth.x)-1.)*celFill(abs(mouth.x)-21.);
      float nose = softSpot(p-vec2(0.,317.),vec2(1.6,3.));
      float fringe = celFill(p.y-215.-.18*mirrored.x-10.*sin(.057*p.x));
      float occlusion = max(celFill(sylHead.y+.067),fringe*.24);
      float veil=max(occlusion,cheekShadow*.8);
      vec3 paint=mix(vec3(1.,.774,.692),rose,veil);
      float bridge=softSpot(p-vec2(0.,308.),vec2(15.,13.));
      float flush=cheek*clamp(.44+sylCheekTint,0.,.8)+bridge*.31;
      paint=mix(paint,vec3(1.,.296,.337),flush);
      paint=mix(paint,color,.17+.49*lashes);
      float lipWash=softSpot(mouth,vec2(22.,7.));
      paint=mix(paint,mix(color,vec3(.78,.157,.221),.39),max(lip*.33,lipWash*.86));
      paint=mix(paint,vec3(.28,.047,.068),max(line*.78,nose*.53));
      float shine=.22*softSpot(mirrored-vec2(79.,296.),vec2(21.,8.))
                 +.63*softSpot(p-vec2(3.*headKey.x,306.),vec2(4.,2.6))
                 +.36*softSpot(p-vec2(0.,282.),vec2(3.,13.))
                 +.74*softSpot(mouth-vec2(4.,4.),vec2(6.,1.55));
      paint+=grain*vec3(.091,.115,.108)*(1.+cheek+bridge);
      color=mix(paint,vec3(1.,.967,.935),clamp(shine*(1.+grain)*gloss*(1.-veil),0.,1.));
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
      color = mix(color,paint,skin);
    #endif
  #elif defined(SYL_IRIS)
    #ifdef USE_MAP
      // Both irises occupy separate halves of the same UV atlas.
      vec2 eye = (vec2(fract(mapUv.x*2.),mapUv.y)-.5)/vec2(.29,.31);
      float r = length(eye);
      float lower = smoothstep(-.22,.75,eye.y);
      vec3 iris = mix(vec3(.12,.018,.15),vec3(.95,.09,.33),lower);
      iris = mix(iris,vec3(1.,.54,.35),celEllipse(eye-vec2(0.,.53),vec2(.66,.26))*.72);
      iris = mix(iris,ink,smoothstep(.78,.98,r));
      vec2 star = sqrt(abs(eye/vec2(.35,.49)));
      float d = star.x+star.y;
      iris = mix(iris,ink,celFill(d-1.05));
      iris = mix(iris,vec3(.58,.16,.55),celFill(d-.81));
      float glint = max(celEllipse(eye+vec2(.39,.33),vec2(.11,.16)),
                        celEllipse(eye+vec2(.20,.42),vec2(.063,.097)));
      float accent = celEllipse(eye-vec2(.43,.47),vec2(.069,.045));
      color = mix(mix(iris,color,.17),vec3(1.,.97,.90),max(glint,accent));
    #endif
  #elif defined(SYL_INK_DETAIL)
    color = mix(ink,color,.18);
  #elif defined(SYL_GLASS_LENS)
    color = vec3(.26,.22,.48);
    alpha *= .29;
  #elif defined(SYL_GLASS_FRAME)
    color = vec3(.63,.408,.19);
  #elif defined(SYL_CLOTH)
    #ifdef USE_MAP
      vec4 broad = texture2D(map,mapUv,3.5);
      color = mix(color,broad.rgb*litFactor,smoothstep(.84,1.,broad.a));
    #endif
    color *= mix(vec3(1.),vec3(.61,.51,.65),shadow);
  #endif
  gl_FragColor = vec4(color,alpha);
  postCorrection();
  return;
}
`;
