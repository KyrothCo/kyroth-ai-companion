// SylToon v4 — one forward pass forked from MingToon BRP 0.1.14 and lilToon 2.4.1.
// DROP: MingToon depth/SSAO/screen-space (MingDepthEffects, MingCoreDepth*), VRC light volumes,
// perf tiers, bake/editor shaders; lilToon fur, gem, tessellation, audio-link, multi/transparent passes.
// DROP: MingToon layer 3-5 matcap, UV0/UV1 routing, texture masks/gradients; no vertex-color paths.
// DROP: lilToon outline hull (MToon's outline pass stays); no height gradient (no world position here).

export const SYL_UNIFORMS = `
uniform float sylShadeBorder;
uniform float sylShadeBlur;
uniform float sylShadeStrength;
uniform float sylShadeBrightness;
uniform float sylShadeOpacity;
uniform float sylShadeBaseMix;
uniform float sylShadeFromMaterial;
uniform float sylShadeNormalStrength;
uniform float sylShade2ndNormalStrength;
uniform float sylShade3rdNormalStrength;
uniform float sylShadeMode;
uniform float sylShadowChroma;
uniform float sylShadowLevel;
uniform float sylShadowGamma;
uniform vec3 sylShadowTint;
uniform float sylShadowTintAmount;
uniform float sylShadowMasterEnabled;
uniform float sylShadowMasterIntensity;
uniform vec3 sylShadowMasterTint;
uniform float sylShadowMasterX;
uniform float sylShadowMasterY;
uniform float sylShadowMasterValue;
uniform float sylShadowMasterAmount;
uniform float sylRim2Enabled;
uniform vec3 sylRim2Color;
uniform float sylRim2Strength;
uniform float sylRim2Width;
uniform float sylRim2Softness;
uniform float sylRim2ViewStrength;
uniform float sylRim2SceneLightInfluence;
uniform float sylRim2ShadowVisibility;
uniform float sylRim2BaseColorInfluence;
uniform float sylRim2Blend;
uniform float sylRimShadeEnabled;
uniform float sylRimShadeIntensity;
uniform float sylRimShadeWidth;
uniform float sylRimShadeSoftness;
uniform float sylFrontLightEnabled;
uniform vec3 sylFrontLightColor;
uniform float sylFrontLightStrength;
uniform float sylFrontLightSize;
uniform float sylFrontLightSoftness;
uniform float sylFrontLightBlend;
uniform float sylFrontLightOpacity;
uniform float sylFrontLightBaseColorInfluence;
uniform float sylShadowReflEnabled;
uniform vec3 sylShadowReflColor;
uniform float sylShadowReflIntensity;
uniform float sylShadowReflWidth;
uniform float sylShadowReflSoftness;
uniform float sylShadowReflShadowThreshold;
uniform float sylShadowReflShadowSoftness;
uniform float sylShadowReflBlend;
uniform float sylShadowReflOpacity;
uniform float sylShadowReflBaseColorInfluence;
uniform float sylV0Compat;
uniform vec3 sylShadeColor;
uniform float sylShade2ndBorder;
uniform float sylShade2ndBlur;
uniform float sylShade2ndOpacity;
uniform vec3 sylShade2ndColor;
uniform float sylShade3rdBorder;
uniform float sylShade3rdBlur;
uniform float sylShade3rdOpacity;
uniform vec3 sylShade3rdColor;
uniform float sylBorderWidth;
uniform float sylBorderBlur;
uniform float sylBorderStrength;
uniform float sylBorderOpacity;
uniform float sylCastBorderStrength;
uniform float sylBorderBaseMix;
uniform float sylBorderOverlay;
uniform float sylBorderBlend;
uniform vec3 sylBorderColor;
uniform float sylPatternScale;
uniform float sylPatternRotation;
uniform float sylPatternSoftness;
uniform float sylPatternStrength;
uniform float sylPatternOpacity;
uniform float sylPatternBlend;
uniform float sylPatternSpace;
uniform vec2 sylResolution;
uniform vec3 sylPatternColor;
uniform float sylLightMin;
uniform float sylLightMax;
uniform float sylLightMonochrome;
uniform float sylAsUnlit;
uniform float sylLightBoundEnabled;
uniform float sylLightBoundMin;
uniform float sylLightBoundMax;
uniform float sylLightBoundKnee;
uniform float sylBacklightStrength;
uniform float sylBacklightBorder;
uniform float sylBacklightBlur;
uniform float sylBacklightDirectivity;
uniform float sylBacklightViewStrength;
uniform float sylBacklightMainStrength;
uniform vec3 sylBacklightColor;
uniform float sylRimEnabled;
uniform float sylRimMode;
uniform float sylRimBand;
uniform float sylRimStrength;
uniform float sylRimBorder;
uniform float sylRimBlur;
uniform float sylRimFresnel;
uniform float sylRimDirectivity;
uniform float sylRimViewStrength;
uniform float sylRimShadowVisibility;
uniform float sylRimBaseColorInfluence;
uniform float sylRimSceneLightInfluence;
uniform float sylRimBlend;
uniform float sylRimBacklightWidthBoost;
uniform float sylRimBacklightIntensityBoost;
uniform float sylRimWidthPixels;
uniform vec3 sylRimColor;
uniform float sylSpecStrength;
uniform float sylSpecSmoothness;
uniform float sylSpecThreshold;
uniform float sylSpecSoftness;
uniform float sylSpecShadowVisibility;
uniform float sylSpecBlend;
uniform float sylSpecBaseColorInfluence;
uniform float sylSpecMode;
uniform float sylSpecAnisoShift;
uniform vec3 sylSpecColor;
#ifdef SYL_SPECMAP
uniform sampler2D sylSpecMap;
#endif
uniform float sylSpecMapStrength;
uniform float sylSpecMapChannel;
uniform float sylSpecMapInvert;
uniform float sylSpecFromAlbedo;
uniform float sylMatcapStrength;
uniform float sylMatcapRotation;
uniform float sylMatcapBlend;
uniform float sylMatcapEnableLighting;
uniform float sylMatcapShadowVisibility;
uniform float sylMatcapBaseColorInfluence;
uniform float sylMatcapContrast;
uniform float sylMatcapDesaturate;
uniform float sylEmissionStrength;
uniform float sylEmissionBlinkSpeed;
uniform float sylEmissionBlinkAmount;
uniform float sylEmissionBlinkMode;
uniform float sylEmissionBlinkDuty;
uniform float sylEmissionBlinkFloor;
uniform float sylEmissionBlinkPhase;
uniform vec2 sylEmissionScroll;
uniform float sylEmissionShadowVisibility;
uniform float sylCastShadow;
uniform float sylAdditionalLightIntensity;
uniform float sylIndirectStrength;
uniform float sylLitBrightness;
uniform vec4 sylBaseHsvg;
uniform float sylBaseHsvgEnabled;
uniform float sylTime;
#ifdef SYL_MATCAP2
uniform sampler2D sylMatcap2Map;
uniform vec3 sylMatcap2Color;
uniform float sylMatcap2Strength;
uniform float sylMatcap2Rotation;
uniform float sylMatcap2Blend;
uniform float sylMatcap2ShadowVisibility;
uniform float sylMatcap2BaseColorInfluence;
uniform float sylMatcap2Contrast;
uniform float sylMatcap2Desaturate;
#endif
#ifdef SYL_MATCAP3
uniform sampler2D sylMatcap3Map;
uniform vec3 sylMatcap3Color;
uniform float sylMatcap3Strength;
uniform float sylMatcap3Rotation;
uniform float sylMatcap3Blend;
uniform float sylMatcap3ShadowVisibility;
uniform float sylMatcap3BaseColorInfluence;
uniform float sylMatcap3Contrast;
uniform float sylMatcap3Desaturate;
#endif
#ifdef SYL_MATCAP4
uniform sampler2D sylMatcap4Map;
uniform vec3 sylMatcap4Color;
uniform float sylMatcap4Strength;
uniform float sylMatcap4Rotation;
uniform float sylMatcap4Blend;
uniform float sylMatcap4ShadowVisibility;
uniform float sylMatcap4BaseColorInfluence;
uniform float sylMatcap4Contrast;
uniform float sylMatcap4Desaturate;
#endif
#ifdef SYL_MATCAP5
uniform sampler2D sylMatcap5Map;
uniform vec3 sylMatcap5Color;
uniform float sylMatcap5Strength;
uniform float sylMatcap5Rotation;
uniform float sylMatcap5Blend;
uniform float sylMatcap5ShadowVisibility;
uniform float sylMatcap5BaseColorInfluence;
uniform float sylMatcap5Contrast;
uniform float sylMatcap5Desaturate;
#endif
#ifdef SYL_EMISSION2
uniform sampler2D sylEmission2Map;
uniform vec3 sylEmission2Color;
uniform float sylEmission2Strength;
#endif
#ifdef SYL_FACE_SDF
uniform sampler2D sylFaceSdfMap;
uniform float sylFaceSdfThresholdOffset;
uniform float sylFaceSdfSoftness;
uniform float sylFaceSdfShadowAmount;
uniform float sylFaceSdfHorizontalStrength;
uniform float sylFaceSdfVerticalStrength;
uniform float sylFaceSdfAuthoring;
uniform float sylFaceSdfMode;
#endif
#ifdef SYL_GLITTER
uniform vec3 sylGlitterColor;
uniform float sylGlitterStrength;
uniform float sylGlitterDensity;
uniform float sylGlitterSize;
uniform float sylGlitterContrast;
uniform float sylGlitterSensitivity;
uniform float sylGlitterSpeed;
uniform float sylGlitterScaleRandomize;
uniform float sylGlitterShadowVisibility;
#endif
`;

export const SYL_FUNCS = `
float sylLuma(vec3 color) {
  return dot(color, vec3(0.2126, 0.7152, 0.0722));
}

float sylBand(float value, float border, float blur) {
  float halfBlur = max(max(blur, 0.0) * 0.5, clamp(fwidth(value) * 1.5, 0.001, 0.05));
  return smoothstep(border - halfBlur, border + halfBlur, value);
}

float sylToon(float value, float border, float blur) {
  float lo = clamp(border - blur * 0.5, 0.0, 1.0);
  float hi = clamp(border + blur * 0.5, 0.0, 1.0);
  float aa = clamp(fwidth(value) * 1.5, 0.0, 0.05);
  return clamp((value - lo) / max(hi - lo + aa, 1.0e-4), 0.0, 1.0);
}

vec3 sylScreen(vec3 a, vec3 b) {
  vec3 ca = clamp(a, 0.0, 1.0);
  vec3 cb = clamp(b, 0.0, 1.0);
  vec3 over = max(a - 1.0, 0.0) + max(b - 1.0, 0.0);
  return ca + cb - ca * cb + over;
}

vec3 sylOverlay(vec3 base, vec3 layer) {
  vec3 b = clamp(base, 0.0, 1.0);
  vec3 l = clamp(layer, 0.0, 1.0);
  vec3 low = 2.0 * b * l;
  vec3 high = 1.0 - 2.0 * (1.0 - b) * (1.0 - l);
  return mix(low, high, step(0.5, b)) + max(base - 1.0, 0.0) + max(layer - 1.0, 0.0);
}

vec3 sylSetLuminance(vec3 color, float target) {
  float d = dot(color, vec3(0.2126, 0.7152, 0.0722));
  return clamp(color + (target - d), 0.0, 1.0);
}

vec3 sylBlendColor(vec3 base, vec3 layer, float mode, float opacity) {
  float m = abs(mode - 3.0) < 0.5 ? 5.0 : mode;
  vec3 mixed = layer;
  if (m < 0.5) {
    mixed = layer;
  } else if (m < 1.5) {
    mixed = base * layer;
  } else if (m < 2.5) {
    mixed = base + layer;
  } else if (m < 4.5) {
    mixed = sylScreen(base, layer);
  } else if (m < 5.5) {
    mixed = sylSetLuminance(layer, dot(base, vec3(0.3, 0.59, 0.11)));
  } else {
    mixed = sylOverlay(base, layer);
  }
  return mix(base, mixed, clamp(opacity, 0.0, 1.0));
}

float sylAreaShape(float signal, float width, float softness, float invert) {
  float raw = clamp(signal, 0.0, 1.0);
  float area = mix(raw, 1.0 - raw, step(0.5, invert));
  float w = clamp(width, 0.0, 1.0);
  if (w <= 0.0) return 0.0;
  float boundary = 1.0 - w;
  float feather = w * clamp(softness, 0.0, 1.0);
  if (feather <= 0.0) return step(boundary, area);
  return smoothstep(boundary, boundary + feather, area);
}

vec3 sylTangentView(vec3 n, vec2 texUv) {
  vec3 posX = dFdx(-vViewPosition);
  vec3 posY = dFdy(-vViewPosition);
  vec2 uvX = dFdx(texUv);
  vec2 uvY = dFdy(texUv);
  vec3 tangent = posX * uvY.y - posY * uvX.y;
  if (length(tangent) < 1.0e-6) {
    tangent = cross(n, vec3(0.0, 1.0, 0.0));
    if (length(tangent) < 1.0e-4) tangent = cross(n, vec3(1.0, 0.0, 0.0));
  }
  tangent = normalize(tangent);
  return normalize(tangent - n * dot(n, tangent));
}

vec3 sylHsvToRgb(vec3 hsv) {
  vec3 rgb = clamp(abs(mod(hsv.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return hsv.z * mix(vec3(1.0), rgb, hsv.y);
}

vec3 sylColorWheelRgb(float x, float y, float value) {
  if (abs(x) < 1.0e-5 && abs(y) < 1.0e-5) return vec3(clamp(value, 0.0, 1.0));
  vec2 wheel = vec2(x, y);
  float radius = min(length(wheel), 1.0);
  float angle = dot(wheel, wheel) > 1.0e-6 ? atan(wheel.y, wheel.x) / 6.28318530718 : 0.0;
  return sylHsvToRgb(vec3(fract(angle + 1.0), radius, clamp(value, 0.0, 1.0)));
}

vec3 sylTonePurity(vec3 color, float purity) {
  vec3 source = max(color, vec3(0.0));
  float luminance = sylLuma(source);
  vec3 purified = mix(vec3(luminance), source, max(purity, 0.0));
  float underflow = min(0.0, min(purified.r, min(purified.g, purified.b)));
  return purified - underflow;
}

vec3 sylToneGamma(vec3 color, float gammaValue) {
  vec3 safeColor = max(color, vec3(0.0));
  if (gammaValue <= 0.0 || abs(gammaValue - 1.0) < 1.0e-4) return safeColor;
  float peak = max(safeColor.r, max(safeColor.g, safeColor.b));
  float safePeak = max(peak, 1.0e-6);
  float boundedPeak = safePeak / (1.0 + safePeak);
  float shapedPeak = min(pow(max(boundedPeak, 1.0e-6), 1.0 / max(gammaValue, 0.01)), 1.0 - 1.0e-6);
  float targetPeak = shapedPeak / max(1.0 - shapedPeak, 1.0e-6);
  float valueScale = min(targetPeak / safePeak, 65504.0 / safePeak);
  return min(safeColor * valueScale, vec3(65504.0));
}

vec2 sylMatcapProject(vec3 n, vec3 viewDir, float rotation) {  vec3 x = normalize(vec3(viewDir.z, 0.0, -viewDir.x));
  vec3 y = cross(viewDir, x);
  vec2 uv = 0.5 + 0.5 * vec2(dot(x, n), -dot(y, n));
  float a = radians(rotation);
  uv -= 0.5;
  uv = mat2(cos(a), sin(a), -sin(a), cos(a)) * uv;
  return uv + 0.5;
}

vec3 sylBoundLight(vec3 lit, vec3 baseColor, float lo, float hi, float knee) {
  float litPeak = max(max(lit.r, lit.g), max(lit.b, 0.0));
  float basePeak = max(max(baseColor.r, baseColor.g), max(baseColor.b, 0.0));
  float minPeak = max(lo, 0.0);
  float maxPeak = max(hi, minPeak);
  float floorPeak = min(basePeak * minPeak, litPeak);
  float ceiling = basePeak * maxPeak;
  float k = clamp(knee, 0.0, 1.0);
  float kneeStart = ceiling * (1.0 - k);
  float over = max(litPeak - kneeStart, 0.0);
  float span = max(over + (ceiling - kneeStart), 1.0e-4);
  float soft = min(litPeak, kneeStart) + (ceiling - kneeStart) * over / span;
  float bounded = max(soft, floorPeak);
  return lit / max(litPeak, 1.0e-4) * bounded;
}

vec3 sylHsvg(vec3 color, vec4 hsvg) {
  vec4 K = vec4(0.0, -1.0, 2.0, -3.0) / 3.0;
  vec4 P = mix(vec4(color.bg, K.wz), vec4(color.gb, K.xy), step(color.b, color.g));
  vec4 Q = mix(vec4(P.xyw, color.r), vec4(color.r, P.yzx), step(P.x, color.r));
  float d = Q.x - min(Q.w, Q.y);
  float e = 1.0e-5;
  float h = abs(Q.z + (Q.w - Q.y) / (6.0 * d + e));
  float sat = d / (Q.x + e);
  h = fract(h + hsvg.x);
  sat = clamp(sat * hsvg.y, 0.0, 1.0);
  float val = Q.x * hsvg.z;
  vec3 rgb = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return pow(max(val * mix(vec3(1.0), rgb, sat), 0.0), vec3(max(hsvg.w, 1.0e-3)));
}

float sylHalftone(vec2 patternUv, float coverage, float scale, float rotation, float softness) {
  float a = radians(rotation);
  vec2 cell = patternUv * scale;
  cell = mat2(cos(a), sin(a), -sin(a), cos(a)) * cell;
  float radial = length(fract(cell) - 0.5);
  float radius = min(0.5642 * sqrt(clamp(coverage, 0.0, 1.0)), 0.7072);
  float footprint = fwidth(radial);
  float aa = max(footprint, min(softness, radius));
  float ink = 1.0 - smoothstep(radius - aa, radius + aa, radial);
  ink *= clamp(radius / max(footprint, 1.0e-3), 0.0, 1.0);
  float detail = clamp(2.0 - 4.0 * footprint, 0.0, 1.0);
  return mix(clamp(coverage, 0.0, 1.0), ink, detail);
}

#ifdef SYL_FACE_SDF
float sylDecodePersistent(float encoded) {
  return step(0.5, sylFaceSdfAuthoring) * clamp((0.10 - encoded) / 0.09, 0.0, 1.0);
}

float sylDecodeThreshold(float encoded) {
  float persistent = clamp((0.10 - encoded) / 0.09, 0.0, 1.0);
  float regular = clamp((encoded - 0.125) / 0.875, 0.0, 1.0);
  float authored = mix(regular, 0.075, persistent);
  return mix(encoded, authored, step(0.5, sylFaceSdfAuthoring));
}

float sylFaceLit(vec3 lightView, float fallback, vec2 faceUv) {
  vec3 lightWorld = normalize(transpose(mat3(viewMatrix)) * lightView);
  vec3 faceForward = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 faceUp = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
  faceUp = normalize(faceUp - faceForward * dot(faceUp, faceForward));
  vec3 faceRight = normalize(cross(faceUp, faceForward));
  float front = dot(lightWorld, faceForward);
  float lateral = dot(lightWorld, faceRight);
  float vertical = dot(lightWorld, faceUp);
  float horizontalLength = max(length(vec2(front, lateral)), 1.0e-4);
  float verticalLength = max(length(vec2(front, vertical)), 1.0e-4);
  float horizontalPhase = clamp(0.5 + 0.5 * front / horizontalLength, 0.0, 1.0);
  float verticalPhase = clamp(0.5 + 0.5 * front / verticalLength, 0.0, 1.0);
  float horizontalSelector = smoothstep(-0.03, 0.03, lateral / horizontalLength);
  float verticalSelector = smoothstep(-0.03, 0.03, vertical / verticalLength);
  float singleChannel = step(0.5, sylFaceSdfMode);
  vec2 sdfUv = faceUv;
  sdfUv.x = mix(sdfUv.x, 1.0 - sdfUv.x, singleChannel * step(0.0, lateral));
  vec4 sdfSample = texture2D(sylFaceSdfMap, sdfUv);
  float packedH = mix(sylDecodeThreshold(sdfSample.r), sylDecodeThreshold(sdfSample.g), horizontalSelector);
  float horizontalThreshold = mix(packedH, sylDecodeThreshold(sdfSample.r), singleChannel);
  float verticalThreshold = mix(sylDecodeThreshold(sdfSample.a), sylDecodeThreshold(sdfSample.b), verticalSelector);
  float packedP = mix(sylDecodePersistent(sdfSample.r), sylDecodePersistent(sdfSample.g), horizontalSelector);
  float horizontalPersistent = mix(packedP, sylDecodePersistent(sdfSample.r), singleChannel);
  float verticalPersistent = mix(sylDecodePersistent(sdfSample.a), sylDecodePersistent(sdfSample.b), verticalSelector);
  float verticalDirectionWeight = clamp(abs(vertical) / max(abs(vertical) + abs(lateral), 1.0e-4), 0.0, 1.0);
  float verticalWeight = verticalDirectionWeight * clamp(sylFaceSdfVerticalStrength, 0.0, 1.0);
  verticalWeight *= 1.0 - singleChannel;
  float influence = 1.0 - (1.0 - clamp(sylFaceSdfHorizontalStrength, 0.0, 1.0)) * (1.0 - verticalWeight);
  float signalVerticalWeight = verticalWeight / max(influence, 1.0e-4);
  float blendedPhase = mix(horizontalPhase, verticalPhase, signalVerticalWeight);
  float blendedThreshold = clamp(mix(horizontalThreshold, verticalThreshold, signalVerticalWeight) + sylFaceSdfThresholdOffset, 0.0, 1.0);
  float persistentLight = mix(horizontalPersistent, verticalPersistent, signalVerticalWeight);
  blendedPhase = mix(1.0, blendedPhase, clamp(sylFaceSdfShadowAmount, 0.0, 1.0));
  float effectiveThreshold = mix(blendedThreshold, -1.0, persistentLight);
  float softness = max(sylFaceSdfSoftness / (1.0 + 6.0 * max(sylFaceSdfSoftness, 0.0)), 0.001);
  float baseSignal = blendedPhase - effectiveThreshold;
  softness = max(softness, min(fwidth(baseSignal), 0.05));
  float expandedPhase = mix(-softness, 1.0 + softness, blendedPhase);
  float lit = smoothstep(-softness, softness, expandedPhase - effectiveThreshold);
  return mix(fallback, lit, step(1.0e-4, influence));
}
#endif

#ifdef SYL_GLITTER
vec3 sylGlitterHash(vec2 cell) {
  vec3 v = fract(vec3(cell.x, cell.y, cell.x) * vec3(0.1031, 0.1030, 0.0973));
  v += dot(v, v.yzx + 31.427);
  return fract((v.xxy + v.yzz) * v.zyx);
}

vec4 sylVoronoi(vec2 pos, float scaleRandomize, out vec2 offset) {
  vec2 base = floor(pos);
  float best = 8.0;
  vec2 bestOffset = vec2(0.0);
  vec3 bestSeed = vec3(0.0);
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec2 cell = base + vec2(float(x), float(y));
      vec3 seed = sylGlitterHash(cell);
      float randomScale = mix(1.0, max(seed.z, 0.05), clamp(scaleRandomize, 0.0, 1.0));
      vec2 point = vec2(float(x), float(y)) + seed.xy;
      float d = length(pos - (cell + seed.xy)) / max(randomScale, 1.0e-3);
      if (d < best) {
        best = d;
        bestSeed = seed;
        bestOffset = point;
      }
    }
  }
  offset = bestOffset;
  return vec4(bestSeed, best);
}

float sylGlitterSpark(vec2 glitterUv, vec3 normalDir, vec3 viewDir, vec3 lightDir) {
  vec2 offset;
  vec4 near = sylVoronoi(glitterUv * sylGlitterDensity, sylGlitterScaleRandomize, offset);
  vec3 randomNormal = normalize(abs(fract(near.xyz * 14.274 + sylTime * sylGlitterSpeed) * 2.0 - 1.0) * 2.0 - 1.0);
  float camResp = dot(randomNormal, viewDir);
  float phase = abs(fract(camResp * max(sylGlitterSensitivity, 0.01) + max(sylGlitterSensitivity, 0.01)) - 0.5) * 4.0 - 1.0;
  float sparkle = clamp(1.0 - (phase + 1.0) * max(sylGlitterContrast, 0.01), 0.0, 1.0);
  sparkle *= clamp((sylGlitterSize - near.w) / max(fwidth(near.w), 1.0e-5), 0.0, 1.0);
  vec3 halfDir = normalize(viewDir + lightDir);
  sparkle *= mix(1.0, clamp(dot(normalDir, halfDir), 0.0, 1.0), 0.5);
  return clamp(sparkle, 0.0, 1.0);
}
#endif
`;

export const SYL_COL = `vec3 sylN = normalize(normal);
  vec3 sylV = normalize(vViewPosition);
  vec3 sylL = vec3(0.0, 0.0, 1.0);
  vec3 sylLightColor = vec3(1.0);
  #if NUM_DIR_LIGHTS > 0
    sylL = directionalLights[0].direction;
    sylLightColor = directionalLights[0].color;
  #endif
  sylLightColor = clamp(sylLightColor, vec3(sylLightMin), vec3(max(sylLightMax, sylLightMin)));
  sylLightColor = mix(sylLightColor, vec3(sylLuma(sylLightColor)), sylLightMonochrome);
  sylLightColor = mix(sylLightColor, vec3(1.0), sylAsUnlit);
  float sylShadow = 1.0;
  #if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 ) && ( NUM_DIR_LIGHTS > 0 )
    DirectionalLightShadow sylShadowInfo = directionalLightShadows[0];
    sylShadow = getShadow(
      directionalShadowMap[0],
      sylShadowInfo.shadowMapSize,
      sylShadowInfo.shadowIntensity,
      sylShadowInfo.shadowBias,
      sylShadowInfo.shadowRadius,
      vDirectionalShadowCoord[0]
    );
  #endif
  float sylNdl = dot(sylN, sylL);
  vec3 sylNShade = normalize(mix(nonPerturbedNormal, sylN, clamp(sylShadeNormalStrength, 0.0, 1.0)));
  vec3 sylNShade2 = normalize(mix(nonPerturbedNormal, sylN, clamp(sylShade2ndNormalStrength, 0.0, 1.0)));
  vec3 sylNShade3 = normalize(mix(nonPerturbedNormal, sylN, clamp(sylShade3rdNormalStrength, 0.0, 1.0)));
  float sylHalf = clamp(dot(sylNShade, sylL) * 0.5 + 0.5, 0.0, 1.0);
  float sylHalf2 = clamp(dot(sylNShade2, sylL) * 0.5 + 0.5, 0.0, 1.0);
  float sylHalf3 = clamp(dot(sylNShade3, sylL) * 0.5 + 0.5, 0.0, 1.0);
  if (sylRimShadeEnabled > 0.5) {
    float sylRimShadeShape = sylAreaShape(1.0 - abs(dot(sylN, sylV)), 1.0 - clamp(sylRimShadeWidth, 0.0, 1.0), sylRimShadeSoftness, 0.0);
    sylHalf = mix(sylHalf, 0.0, clamp(sylRimShadeShape * sylRimShadeIntensity, 0.0, 1.0));
  }
  vec3 sylBase = mix(material.diffuseColor, sylHsvg(material.diffuseColor, sylBaseHsvg), sylBaseHsvgEnabled);
  float sylLitMask = sylToon(sylHalf, sylShadeBorder, sylShadeBlur);
  sylLitMask *= mix(1.0, sylShadow, clamp(sylCastShadow, 0.0, 1.0));
  #ifdef SYL_FACE_SDF
    sylLitMask = sylFaceLit(sylL, sylLitMask, uv);
  #endif
  sylLitMask = mix(1.0, sylLitMask, clamp(sylShadeStrength, 0.0, 1.0));
  float sylLit2 = sylToon(sylHalf2, sylShade2ndBorder, sylShade2ndBlur);
  float sylLit3 = sylToon(sylHalf3, sylShade3rdBorder, sylShade3rdBlur);
  float sylBaseLuma = max(sylLuma(sylBase), 0.02);
  vec3 sylResponse = sylLightColor * RECIPROCAL_PI + vec3(sylLuma(reflectedLight.indirectDiffuse) / sylBaseLuma) * sylIndirectStrength;
  vec3 sylShadeSource = mix(sylShadeColor, material.shadeColor, clamp(sylShadeFromMaterial, 0.0, 1.0)) * sylShadeBrightness;
  if (sylShadeMode > 0.5) {
    vec3 sylToned = sylTonePurity(sylBase, sylShadowChroma) * max(sylShadowLevel, 0.0);
    sylToned = sylToneGamma(sylToned, sylShadowGamma);
    sylToned *= mix(vec3(1.0), sylShadowTint, clamp(sylShadowTintAmount, 0.0, 1.0));
    sylShadeSource = sylToned * sylShadeBrightness;
  }
  vec3 sylShadeResolved = mix(sylShadeSource, sylBase * sylShadeSource, clamp(sylShadeBaseMix, 0.0, 1.0));
  vec3 sylShadowUnlit = mix(sylBase, sylShadeResolved, clamp(sylShadeOpacity, 0.0, 1.0));
  sylShadowUnlit = mix(sylShadowUnlit, sylBase * sylShade2ndColor, clamp(sylShade2ndOpacity, 0.0, 1.0) * (1.0 - sylLit2));
  sylShadowUnlit = mix(sylShadowUnlit, sylBase * sylShade3rdColor, clamp(sylShade3rdOpacity, 0.0, 1.0) * (1.0 - sylLit3));
  vec3 col = mix(sylShadowUnlit * sylResponse, sylBase * sylResponse, sylLitMask);
  if (sylShadowMasterEnabled > 0.5) {
    vec3 sylWheel = sylColorWheelRgb(sylShadowMasterX, sylShadowMasterY, sylShadowMasterValue);
    vec3 sylMasterScale = mix(sylShadowMasterTint, sylShadowMasterTint * sylWheel, clamp(sylShadowMasterAmount, 0.0, 1.0));
    vec3 sylMasterCol = col * sylMasterScale * max(sylShadowMasterIntensity, 0.0);
    col = mix(col, sylMasterCol, clamp(1.0 - sylLitMask, 0.0, 1.0));
  }
  float sylAa = clamp(fwidth(sylHalf) * 1.5, 0.001, 0.05);
  float sylHalfBlur = max(sylBorderBlur * 0.5, sylAa);
  float sylInner = max(sylBorderWidth - sylHalfBlur, 0.0);
  float sylOuter = max(sylBorderWidth + sylHalfBlur, sylInner + sylAa);
  float sylCentered = 1.0 - smoothstep(sylInner, sylOuter, abs(sylHalf - sylShadeBorder));
  float sylCastCoverage = clamp(sylCastShadow, 0.0, 1.0) * (1.0 - sylShadow);
  float sylCastMask = 0.0;
  if (sylCastBorderStrength > 0.0 && sylCastCoverage > 0.0001) {
    float sylCastAa = clamp(fwidth(sylCastCoverage) * 1.5, 0.001, 0.05);
    float sylCastHalf = max(sylBorderBlur * 0.5, sylCastAa);
    float sylCastOuter = max(sylBorderWidth + sylCastHalf, sylCastAa);
    float sylCrest = max(1.0 - sylCastOuter * 0.5, 0.03);
    float sylRising = smoothstep(max(sylCrest - sylCastOuter, 0.02), sylCrest, sylCastCoverage);
    float sylFalling = 1.0 - smoothstep(sylCrest, 1.0, sylCastCoverage);
    float sylCastBand = sylRising * sylFalling;
    sylCastMask = mix(sylCastBand * clamp(1.0 - sylLitMask, 0.0, 1.0), sylCastBand, step(0.5, sylBorderOverlay));
  }
  float sylFormMask = mix(sylCentered * clamp(1.0 - sylLitMask, 0.0, 1.0), sylCentered, step(0.5, sylBorderOverlay));
  float sylBorderMask = max(
    sylFormMask * clamp(sylBorderStrength, 0.0, 1.0),
    sylCastMask * clamp(sylCastBorderStrength, 0.0, 1.0)
  );
  if (sylShadowReflEnabled > 0.5) {
    float sylReflShape = sylAreaShape(1.0 - abs(dot(sylN, sylV)), 1.0 - clamp(sylShadowReflWidth, 0.0, 1.0), sylShadowReflSoftness, 0.0);
    float sylReflCoverage = clamp(1.0 - sylLitMask, 0.0, 1.0);
    float sylReflHalf = max(sylShadowReflShadowSoftness, 0.001) * 0.5;
    float sylReflInterior = smoothstep(sylShadowReflShadowThreshold - sylReflHalf, sylShadowReflShadowThreshold + sylReflHalf, sylReflCoverage);
    vec3 sylReflLayer = sylShadowReflColor * mix(vec3(1.0), sylBase, clamp(sylShadowReflBaseColorInfluence, 0.0, 1.0));
    col = sylBlendColor(col, sylReflLayer * max(sylShadowReflIntensity, 0.0), sylShadowReflBlend, sylReflShape * sylReflInterior * clamp(sylShadowReflOpacity, 0.0, 1.0));
  }
  float sylBorderAmount = clamp(sylBorderMask * sylBorderOpacity, 0.0, 1.0);
  vec3 sylShadowUnlitCol = col / max(sylResponse, vec3(1.0e-4));
  vec3 sylBorderTint = mix(sylBorderColor, sylBorderColor * sylBase, clamp(sylBorderBaseMix, 0.0, 1.0));
  vec3 sylBordered = sylBlendColor(sylShadowUnlitCol, sylBorderTint, sylBorderBlend, sylBorderAmount);
  col = sylBordered * max(sylResponse, vec3(1.0e-4));
  if (sylPatternStrength > 0.0 && sylLitMask < 0.999) {
    vec2 sylScreenUv = gl_FragCoord.xy / max(sylResolution, vec2(1.0));
    vec2 sylPatternUv = mix(uv, sylScreenUv, step(0.5, sylPatternSpace));
    float sylInk = sylHalftone(sylPatternUv, 1.0 - sylLitMask, sylPatternScale, sylPatternRotation, sylPatternSoftness);
    vec3 sylUnlitPattern = col / max(sylResponse, vec3(1.0e-4));
    vec3 sylInkCol = sylBlendColor(sylUnlitPattern, sylPatternColor, sylPatternBlend, sylInk * sylPatternOpacity);
    col = mix(col, sylInkCol * max(sylResponse, vec3(1.0e-4)), clamp(sylPatternStrength, 0.0, 1.0));
  }
  float sylVisLit = clamp(sylLitMask, 0.0, 1.0);
  float sylBackFactor = pow(clamp(-dot(sylV, sylL) * 0.5 + 0.5, 0.0, 1.0), max(sylBacklightDirectivity, 0.001));
  float sylBackLn = clamp(dot(normalize(sylL - sylV * sylBacklightViewStrength), sylN) * 0.5 + 0.5, 0.0, 1.0);
  float sylBackShape = sylToon(sylBackLn, sylBacklightBorder, sylBacklightBlur);
  float sylBacklight = sylBackFactor * sylBackShape * sylBacklightStrength;
  vec3 sylBackColor = mix(sylBacklightColor, sylBacklightColor * sylBase, clamp(sylBacklightMainStrength, 0.0, 1.0));
  col += sylBacklight * sylBackColor * sylLightColor;
  float sylSilhouette = clamp(1.0 - abs(dot(sylN, sylV)), 0.0, 1.0);
  float sylRearWrap = clamp(1.0 + sylNdl, 0.0, 1.0);
  float sylFresnel = pow(sylSilhouette, max(sylRimFresnel, 0.01));
  float sylRearAlignment = clamp(-dot(sylV, sylL), 0.0, 1.0);
  float sylRimWidthScale = 1.0 + sylRearAlignment * max(sylRimBacklightWidthBoost, 0.0);
  float sylRimIntensity = sylRimStrength * (1.0 + sylRearAlignment * max(sylRimBacklightIntensityBoost, 0.0));
  float sylRimBandBlur = max(sylRimBlur, max(sylRimWidthPixels, 0.0) * fwidth(sylFresnel));
  float sylRimBorderShift = clamp(sylRimBorder / sylRimWidthScale, 0.0, 1.0);
  float sylRimShape = mix(sylToon(sylFresnel, sylRimBorderShift, sylRimBandBlur), sylFresnel, 1.0 - clamp(sylRimBand, 0.0, 1.0));
  if (sylRimMode > 0.5) {
    float sylEdgeSignal = min(sylSilhouette, mix(sylRearWrap, sylSilhouette, clamp(sylRimViewStrength, 0.0, 1.0)));
    float sylEdgeWidth = max(
      clamp((1.0 - clamp(sylRimBorder, 0.0, 1.0)) / sylRimWidthScale, 0.0, 1.0),
      max(sylRimWidthPixels, 0.0) * fwidth(sylEdgeSignal)
    );
    sylRimShape = sylAreaShape(sylEdgeSignal, sylEdgeWidth, sylRimBandBlur, 0.0);
  }
  if (sylRimMode > 1.5) {
    float sylDir = clamp((dot(sylL, sylN) * 0.5 + 0.5 + sylRimDirectivity) / (1.0 + max(sylRimDirectivity, 0.0)), 0.0, 1.0);
    sylRimShape = sylToon(sylFresnel, sylRimBorderShift, sylRimBandBlur) * sylDir;
  }
  if (sylV0Compat > 0.5) {
    col = min(col, sylBase);
  }
  float sylRimVis = mix(1.0, sylRimShadowVisibility, 1.0 - sylVisLit);
  vec3 sylRimLayer = sylRimColor * mix(vec3(1.0), sylBase, clamp(sylRimBaseColorInfluence, 0.0, 1.0));
  sylRimLayer *= mix(vec3(1.0), max(sylResponse, vec3(0.0)), clamp(sylRimSceneLightInfluence, 0.0, 1.0));
  float sylRimOpacity = sylRimShape * sylRimIntensity * sylRimVis * step(0.5, sylRimEnabled);
  col = sylBlendColor(col, sylRimLayer, sylRimBlend, sylRimOpacity);
  vec3 sylRim2Facing = normalize(mix(sylL, sylV, clamp(sylRim2ViewStrength, 0.0, 1.0)));
  float sylRim2Signal = 1.0 - abs(dot(sylN, sylRim2Facing));
  float sylRim2Shape = sylAreaShape(sylRim2Signal, 1.0 - clamp(sylRim2Width, 0.0, 1.0), sylRim2Softness, 0.0);
  float sylRim2Vis = mix(1.0, sylRim2ShadowVisibility, 1.0 - sylVisLit);
  vec3 sylRim2Layer = sylRim2Color * mix(vec3(1.0), sylBase, clamp(sylRim2BaseColorInfluence, 0.0, 1.0));
  sylRim2Layer *= mix(vec3(1.0), max(sylResponse, vec3(0.0)), clamp(sylRim2SceneLightInfluence, 0.0, 1.0));
  float sylRim2Opacity = sylRim2Shape * sylRim2Strength * sylRim2Vis * step(0.5, sylRim2Enabled);
  col = sylBlendColor(col, sylRim2Layer, sylRim2Blend, sylRim2Opacity);
  if (sylFrontLightEnabled > 0.5) {
    float sylFrontSignal = clamp(dot(sylN, sylL) * 0.5 + 0.5, 0.0, 1.0);
    float sylFrontShape = sylToon(sylFrontSignal, 1.0 - clamp(sylFrontLightSize, 0.0, 1.0), sylFrontLightSoftness);
    vec3 sylFrontLayer = sylFrontLightColor * mix(vec3(1.0), sylBase, clamp(sylFrontLightBaseColorInfluence, 0.0, 1.0));
    col = sylBlendColor(col, sylFrontLayer, sylFrontLightBlend, sylFrontShape * sylFrontLightStrength * clamp(sylFrontLightOpacity, 0.0, 1.0));
  }
  vec3 sylH = normalize(sylL + sylV);
  float sylSpecExp = exp2(mix(1.0, 11.0, clamp(sylSpecSmoothness, 0.0, 1.0)));
  float sylLobe = pow(clamp(dot(sylN, sylH), 0.0, 1.0), sylSpecExp);
  if (sylSpecMode > 0.5) {
    vec3 sylTangent = sylTangentView(sylN, uv);
    vec3 sylAnisoDir = normalize(sylTangent + sylN * sylSpecAnisoShift);
    float sylAnisoDot = dot(sylAnisoDir, sylH);
    sylLobe = pow(sqrt(max(1.0 - sylAnisoDot * sylAnisoDot, 0.0)), sylSpecExp);
  }
  float sylSpecBand = smoothstep(sylSpecThreshold - sylSpecSoftness, sylSpecThreshold + sylSpecSoftness, sylLobe);
  float sylSpecVis = mix(1.0, clamp(sylSpecShadowVisibility, 0.0, 1.0), 1.0 - sylVisLit);
  float sylSpecWeight = 1.0;
  if (sylSpecFromAlbedo > 0.5) {
    float sylAlbedoMask = clamp(sylLuma(sylBase), 0.0, 1.0);
    sylAlbedoMask = mix(sylAlbedoMask, 1.0 - sylAlbedoMask, clamp(sylSpecMapInvert, 0.0, 1.0));
    sylSpecWeight = mix(1.0, sylAlbedoMask, clamp(sylSpecMapStrength, 0.0, 1.0));
  }
  #ifdef SYL_SPECMAP
    vec4 sylSpecSample = texture2D(sylSpecMap, uv);
    float sylSpecValue = sylSpecMapChannel < 0.5
      ? sylSpecSample.r
      : sylSpecMapChannel < 1.5
        ? sylSpecSample.g
        : sylSpecMapChannel < 2.5 ? sylSpecSample.b : sylSpecSample.a;
    sylSpecValue = mix(sylSpecValue, 1.0 - sylSpecValue, clamp(sylSpecMapInvert, 0.0, 1.0));
    sylSpecWeight = mix(1.0, sylSpecValue, clamp(sylSpecMapStrength, 0.0, 1.0));
  #endif
  vec3 sylSpecLayer = sylSpecColor * mix(vec3(1.0), sylBase, clamp(sylSpecBaseColorInfluence, 0.0, 1.0));
  col = sylBlendColor(col, sylSpecLayer * sylLightColor * RECIPROCAL_PI, sylSpecBlend, sylSpecBand * sylSpecStrength * sylSpecVis * sylSpecWeight);
  #if defined( USE_MATCAPTEXTURE ) && defined( SYL_MATCAP )
    vec2 sylMatcapCoord = sylMatcapProject(normal, sylV, sylMatcapRotation);
    vec3 sylMatcapCol = texture2D(matcapTexture, sylMatcapCoord).rgb * matcapFactor;
    sylMatcapCol = mix(sylMatcapCol, vec3(sylLuma(sylMatcapCol)), clamp(sylMatcapDesaturate, 0.0, 1.0));
    sylMatcapCol = max((sylMatcapCol - 0.5) * sylMatcapContrast + 0.5, 0.0);
    sylMatcapCol = mix(sylMatcapCol, sylMatcapCol * sylLightColor, clamp(sylMatcapEnableLighting, 0.0, 1.0));
    sylMatcapCol *= mix(vec3(1.0), sylBase, clamp(sylMatcapBaseColorInfluence, 0.0, 1.0));
    float sylMatcapVis = mix(1.0, sylMatcapShadowVisibility, 1.0 - sylVisLit);
    col = sylBlendColor(col, sylMatcapCol, sylMatcapBlend, sylMatcapStrength * sylMatcapVis);
  #endif
  #ifdef SYL_MATCAP2
    vec2 sylMatcap2Coord = sylMatcapProject(normal, sylV, sylMatcap2Rotation);
    vec3 sylMatcap2Col = texture2D(sylMatcap2Map, sylMatcap2Coord).rgb * sylMatcap2Color;
    sylMatcap2Col = mix(sylMatcap2Col, vec3(sylLuma(sylMatcap2Col)), clamp(sylMatcap2Desaturate, 0.0, 1.0));
    sylMatcap2Col = max((sylMatcap2Col - 0.5) * sylMatcap2Contrast + 0.5, 0.0);
    sylMatcap2Col *= mix(vec3(1.0), sylBase, clamp(sylMatcap2BaseColorInfluence, 0.0, 1.0));
    float sylMatcap2Vis = mix(1.0, sylMatcap2ShadowVisibility, 1.0 - sylVisLit);
    col = sylBlendColor(col, sylMatcap2Col, sylMatcap2Blend, sylMatcap2Strength * sylMatcap2Vis);
  #endif
  #ifdef SYL_MATCAP3
    vec2 sylMatcap3Coord = sylMatcapProject(normal, sylV, sylMatcap3Rotation);
    vec3 sylMatcap3Col = texture2D(sylMatcap3Map, sylMatcap3Coord).rgb * sylMatcap3Color;
    sylMatcap3Col = mix(sylMatcap3Col, vec3(sylLuma(sylMatcap3Col)), clamp(sylMatcap3Desaturate, 0.0, 1.0));
    sylMatcap3Col = max((sylMatcap3Col - 0.5) * sylMatcap3Contrast + 0.5, 0.0);
    sylMatcap3Col *= mix(vec3(1.0), sylBase, clamp(sylMatcap3BaseColorInfluence, 0.0, 1.0));
    float sylMatcap3Vis = mix(1.0, sylMatcap3ShadowVisibility, 1.0 - sylVisLit);
    col = sylBlendColor(col, sylMatcap3Col, sylMatcap3Blend, sylMatcap3Strength * sylMatcap3Vis);
  #endif
  #ifdef SYL_MATCAP4
    vec2 sylMatcap4Coord = sylMatcapProject(normal, sylV, sylMatcap4Rotation);
    vec3 sylMatcap4Col = texture2D(sylMatcap4Map, sylMatcap4Coord).rgb * sylMatcap4Color;
    sylMatcap4Col = mix(sylMatcap4Col, vec3(sylLuma(sylMatcap4Col)), clamp(sylMatcap4Desaturate, 0.0, 1.0));
    sylMatcap4Col = max((sylMatcap4Col - 0.5) * sylMatcap4Contrast + 0.5, 0.0);
    sylMatcap4Col *= mix(vec3(1.0), sylBase, clamp(sylMatcap4BaseColorInfluence, 0.0, 1.0));
    float sylMatcap4Vis = mix(1.0, sylMatcap4ShadowVisibility, 1.0 - sylVisLit);
    col = sylBlendColor(col, sylMatcap4Col, sylMatcap4Blend, sylMatcap4Strength * sylMatcap4Vis);
  #endif
  #ifdef SYL_MATCAP5
    vec2 sylMatcap5Coord = sylMatcapProject(normal, sylV, sylMatcap5Rotation);
    vec3 sylMatcap5Col = texture2D(sylMatcap5Map, sylMatcap5Coord).rgb * sylMatcap5Color;
    sylMatcap5Col = mix(sylMatcap5Col, vec3(sylLuma(sylMatcap5Col)), clamp(sylMatcap5Desaturate, 0.0, 1.0));
    sylMatcap5Col = max((sylMatcap5Col - 0.5) * sylMatcap5Contrast + 0.5, 0.0);
    sylMatcap5Col *= mix(vec3(1.0), sylBase, clamp(sylMatcap5BaseColorInfluence, 0.0, 1.0));
    float sylMatcap5Vis = mix(1.0, sylMatcap5ShadowVisibility, 1.0 - sylVisLit);
    col = sylBlendColor(col, sylMatcap5Col, sylMatcap5Blend, sylMatcap5Strength * sylMatcap5Vis);
  #endif
  #ifdef SYL_GLITTER
    float sylGlitterVis = mix(1.0, sylGlitterShadowVisibility, 1.0 - sylVisLit);
    col += sylGlitterColor * sylGlitterSpark(uv, sylN, sylV, sylL) * sylGlitterStrength * sylGlitterVis;
  #endif
  vec3 sylAdd = vec3(0.0);
  #if NUM_DIR_LIGHTS > 1
    for (int sylI = 1; sylI < NUM_DIR_LIGHTS; sylI++) {
      sylAdd += sylBase * directionalLights[sylI].color * clamp(dot(sylN, directionalLights[sylI].direction), 0.0, 1.0);
    }
  #endif
  #if NUM_POINT_LIGHTS > 0
    for (int sylP = 0; sylP < NUM_POINT_LIGHTS; sylP++) {
      IncidentLight sylPoint;
      getPointLightInfo(pointLights[sylP], geometryPosition, sylPoint);
      sylAdd += sylBase * sylPoint.color * clamp(dot(sylN, sylPoint.direction), 0.0, 1.0) * RECIPROCAL_PI;
    }
  #endif
  #if NUM_SPOT_LIGHTS > 0
    for (int sylS = 0; sylS < NUM_SPOT_LIGHTS; sylS++) {
      IncidentLight sylSpot;
      getSpotLightInfo(spotLights[sylS], geometryPosition, sylSpot);
      sylAdd += sylBase * sylSpot.color * clamp(dot(sylN, sylSpot.direction), 0.0, 1.0) * RECIPROCAL_PI;
    }
  #endif
  col += sylAdd * sylAdditionalLightIntensity;
  col *= sylLitBrightness;
  if (sylLightBoundEnabled > 0.5) {
    col = sylBoundLight(col, sylBase, sylLightBoundMin, sylLightBoundMax, sylLightBoundKnee);
  }

  #if defined(SYL_PORCELAIN) || defined(SYL_FIBER) || defined(SYL_CLOTH)
    // Preserve the painted albedo and keep light response below white clipping.
    vec3 key = clamp(sylResponse, vec3(0.32), vec3(1.18));
    vec3 softN = normalize(mix(nonPerturbedNormal, sylN, 0.26));
    float facing = saturate(dot(softN, sylV));
    float edge = pow(1.0 - facing, 3.0);
    float nl = dot(softN, sylL);
    float penumbra = clamp(fwidth(nl)*1.25,0.045,0.14);
    float cel = smoothstep(0.08-penumbra,0.08+penumbra,nl);
    float lightMask = mix(cel,smoothstep(-0.28,0.5,nl),0.18) * sylShadow;
    #ifdef SYL_PORCELAIN
      vec3 warm = mix(vec3(0.81,0.61,0.65), vec3(1.0,0.985,0.98), lightMask);
      vec3 velvet = sylBase * key * warm * (0.96 + 0.04 * facing);
      velvet += sylBase * vec3(0.08,0.026,0.015) * edge;
      // Gently lift midtones while retaining painted blush and lip detail.
      float complexion = smoothstep(0.23,0.65,sylBaseLuma);
      float fringe = smoothstep(0.065,0.116,sylHead.y);
      vec3 milk = vec3(1.0,0.91,0.85) * key;
      velvet = mix(velvet, milk, complexion * (0.23+0.16*lightMask));
      velvet *= mix(vec3(1.0),vec3(0.76,0.64,0.66),fringe);
      // Compress the red baked into the neck shadow without washing out the lips.
      float throat = smoothstep(-0.135,-0.06,sylHead.y)*(1.0-smoothstep(-0.01,0.012,sylHead.y));
      float blush = smoothstep(0.18,0.54,sylBase.r-sylBase.g);
      velvet = mix(velvet, vec3(0.58,0.375,0.32)*key, 0.64*throat*blush);
      col = mix(col, velvet, 0.96);
      // Both atlases meet at the same softly lit skin tone under the jaw.
      vec3 jawTone = vec3(0.96,0.445,0.35) * key * warm * (0.96 + 0.04 * facing);
      jawTone = mix(jawTone, vec3(0.58,0.375,0.32)*key, 0.56*throat);
      col = mix(col, jawTone, smoothstep(0.12,1.0,vJawBlend));
      #ifdef USE_MAP
        if (sylCheekTint > 0.0) {
          vec2 cheek = (vec2(abs(mapUv.x - 0.5), mapUv.y) - vec2(0.19,0.643)) / vec2(0.131,0.059);
          float flush = sylCheekTint * (1.0 - smoothstep(0.0,1.0,dot(cheek,cheek)));
          col *= mix(vec3(1.0),vec3(1.045,0.69,0.80),flush);
        }
      #endif
    #elif defined(SYL_CLOTH)
      vec3 fabric = sylBase * key * mix(vec3(0.56,0.52,0.62),vec3(1.0),lightMask);
      col = mix(col,fabric,0.73);
    #else
      // Hair cards run along V. Project the half vector along the strand
      // to get a broad silk reflection and a thinner broken secondary lobe.
      vec3 along = normalize(cross(softN, sylTangentView(softN, uv)));
      float fiber = sin(uv.x*314.16 + 2.0*sin(uv.y*12.0));
      float fade = 1.0 - smoothstep(0.003,0.015,fwidth(uv.x));
      float tilt = dot(along, sylH) + 0.034*fiber*fade;
      float halo = exp(-10.0*tilt*tilt);
      float glint = exp(-145.0*tilt*tilt)*(0.78+0.22*fiber*fade);
      // A curved reflection across adjacent locks, interrupted by fine strands.
      float pale = smoothstep(0.25,0.8,sylBaseLuma);
      float side = smoothstep(0.04,0.126,abs(sylHead.x));
      float band = sylHead.y - 0.122 + 0.032*side - 0.017*sylH.y
                 + 0.006*softN.x + 0.0025*fiber*fade;
      float width = 0.010 + 0.003*fiber*fade + fwidth(band);
      float ribbon = exp(-pow(abs(band)/width,2.0));
      float sheen = exp(-850.0*band*band);
      float visibility = mix(0.23,1.0,lightMask)*smoothstep(0.0,0.55,facing);
      float reflected = (0.018*halo+0.035*glint+0.025*sheen+
        (0.12+0.29*pale)*smoothstep(0.32,0.65,ribbon)*(0.79+0.21*fiber*fade))*visibility;
      float volume = lightMask * (0.90+0.10*facing);
      vec3 tone = mix(vec3(0.44,0.36,0.41),vec3(0.91,0.84,0.72),volume);
      float linework = 1.0 - fade*(0.04+0.046*fiber+0.085*pow(abs(fiber),10.0));
      vec3 dye = sylBase * key * tone * linework;
      col = mix(col,dye,0.91);
      col += (vec3(0.46,0.435,0.39)+0.54*sylBase)*reflected*key;
      col += vec3(0.025,0.028,0.034)*edge*key;
    #endif
  #endif`;

export const SYL_RIM = "vec3 rim = vec3(0.0);";

export const SYL_MATCAP = "rim += vec3(0.0);";

export const SYL_EMISSION = `float sylBlinkWave = 0.5 + 0.5 * sin(sylTime * sylEmissionBlinkSpeed + sylEmissionBlinkPhase);
if (sylEmissionBlinkMode > 0.5) {
  float sylBlinkPhase = fract(sylTime * sylEmissionBlinkSpeed + sylEmissionBlinkPhase);
  sylBlinkWave = step(sylBlinkPhase, clamp(sylEmissionBlinkDuty, 0.0, 1.0));
}
sylBlinkWave = mix(clamp(sylEmissionBlinkFloor, 0.0, 1.0), 1.0, sylBlinkWave);
float sylBlink = mix(1.0, sylBlinkWave, clamp(sylEmissionBlinkAmount, 0.0, 1.0));
vec2 sylEmissionUv = uv + sylEmissionScroll * sylTime;
vec3 sylEmission = totalEmissiveRadiance;
#ifdef USE_EMISSIVEMAP
  if (length(sylEmissionScroll) > 0.0) {
    vec2 sylScrolledUv = (emissiveMapUvTransform * vec3(sylEmissionUv, 1.0)).xy;
    sylEmission = emissive * emissiveIntensity * texture2D(emissiveMap, sylScrolledUv).rgb;
  }
#endif
col += sylEmission * sylEmissionStrength * sylBlink;
#ifdef SYL_EMISSION2
  col += texture2D(sylEmission2Map, sylEmissionUv).rgb * sylEmission2Color * sylEmission2Strength * sylBlink;
#endif`;
