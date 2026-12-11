/**
 * WuWa anime shader — ported from ZaneAtega/Three-js-Anime-Shader
 * (github.com/ZaneAtega/Three-js-Anime-Shader). The repo has no LICENSE file;
 * its README asks for credit — credited here per the author's request.
 *
 * Fragment/vertex GLSL ported near-verbatim (structure-tensor-free WuWa-style
 * shading: AMR tinted lights, hair ramp/bands paths, face SDF, eye parallax,
 * body matcap metal + subsurface, GT tonemap grade, screen-space rim via a
 * depth prepass). Adaptations for Sylvia's VRM/MToon inputs:
 *  - morph texture stride uses three's MORPHTARGETS_TEXTURE_STRIDE macro
 *    (r180 sampler2DArray morphs) instead of the source's uniform;
 *  - packed-normal metalness extraction is gated by `uPackedMetal`
 *    (VRM normal maps are plain tangent-space, metalness defaults off);
 *  - applied by patching built-in materials in place (SylToon-style
 *    onBeforeCompile injection), so three's skinning/morph/texture-unit
 *    pipeline stays authoritative — a standalone ShaderMaterial replacement
 *    collapsed the 103-bone garment mesh under r180.
 *  - tangent-basis normal mapping stays off (generated VRM tangent frames
 *    degenerate to NaN at UV seams); body alpha from the map is ignored
 *    (VRM cloth maps carry alpha=0, which the source AO path would).
 *  - character-specific FX defines (HAS_MILKWAY / HAS_DENIA_FX, butterfly
 *    prop shaders) are not enabled; their textures don't exist for Sylvia.
 * Missing WuWa maps are derived or stubbed: hair HM from map luminance,
 * procedural matcap env, 1x1 stubs for optional masks.
 */
import * as THREE from "three";

export type WuwaOptions = {
  faceSdfMap?: THREE.Texture | null;
  packedNormal?: boolean;
  eyeDepth?: number;
  exposure?: number;
  saturation?: number;
  rimMode?: string;
  paletteIndex?: number;
  [key: string]: any;
};

export type WuwaHandle = {
  materials: any[];
  meshes: THREE.Mesh[];
  shared: Record<string, any>;
  rimMode: "screen" | "fresnel";
  depthTarget: THREE.WebGLRenderTarget | null;
  depthMat: THREE.MeshBasicMaterial;
  setPalette: (index?: number) => void;
  setSaturation: (v: unknown) => void;
  setExposure: (v: unknown) => void;
  setRimMode: (mode: string) => void;
  updateRimDepth: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    hide?: THREE.Object3D[]
  ) => void;
  dispose: () => void;
};

(THREE.ShaderChunk as Record<string, string>).blackhole_fragment = "/* character prop FX excluded in port */";

const VS_DECL = `
varying vec2 vUv2;
varying vec4 vViewPos;
varying vec3 vViewDir;
varying vec3 vTangent;
varying vec3 vBitangent;
`;

const VS_ASSIGN = `
vUv = uv;
vUv2 = uv;
vViewPos = mvPosition;
vViewDir = normalize(-mvPosition.xyz);
{
  vec3 wuwn = normalize(transformedNormal);
  vec3 wuut = abs(wuwn.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), wuwn));
  vTangent = wuut;
  vBitangent = normalize(cross(wuwn, wuut));
}
`;

const WUWA_DECL = `
#define LUM vec3(0.2126, 0.7152, 0.0722)
// (diffuse map sampler is declared by three's prefix; we reuse MToon sampling)


uniform vec3 lightTint;
uniform vec3 rimTint;
uniform vec3 ambientTint;
uniform vec3 shadowTint;
uniform float tintStrength;
uniform bool isWarmPalette;
uniform float uPackedMetal;

uniform float specularExp;
uniform float metallicBrightness;

uniform float exposure;
uniform float invGamma;
uniform float saturation;
uniform float hairSaturation;

#ifdef USE_SCREEN_SPACE_RIM
uniform float rimWidth;
uniform float rimLightStartOffset;
uniform float ssRimLightThreshold;
uniform float ssRimThreshold;
uniform float rimBrightness;
uniform sampler2D rimDepth;
uniform vec2 rimScreen;
uniform vec3 rimCamera;
#else
uniform float rimLightThreshold;
uniform float rimThreshold;
#endif

#ifdef IS_OUTLINE
uniform vec3 outlineColor;
uniform bool useOutlineColorAsTint;
    #ifdef USE_COLOR_BURN_OUTLINES
uniform float outlineLightInfluence;
uniform float outlineBurnStrength;
uniform float outlineMaxBrightness;
    #endif
#endif


uniform float aCutoff;
uniform float gCutoff;
uniform bool isFur;

uniform sampler2D nrm;
uniform bool hasNrm;
uniform bool useNrmA;
uniform bool useMainTexA;

uniform vec3 emissionColor;
uniform bool hasEmission;

#ifdef IS_FACE
uniform sampler2D faceSdf;
uniform float faceShadowWidth;
uniform sampler2D eyebrowsHet;
#endif

#ifdef IS_EYE
uniform sampler2D eyeEm;
uniform float eyeDepth;
#endif

#ifdef IS_HAIR
    #ifdef IS_BANGS
uniform sampler2D eyesOverlay;
uniform float eyeVisibility;
    #endif
uniform sampler2D hairHm;
uniform bool disableHairHighlights;
uniform bool hasRamp;
uniform vec3 hairShadow;
uniform vec3 hairOffset;
uniform vec2 hairSolid;
uniform sampler2D bandUv;
uniform sampler2D bandNoise;
uniform sampler2D bandRamp;
uniform bool hasBands;
uniform vec3 bandFlow;
uniform vec3 bandEdge;
uniform vec3 bandPos;
uniform vec3 bandArea;
uniform vec3 bandScale;
uniform float bandTiling[6];
uniform vec3 bandWidth;
uniform vec3 bandMute;
uniform vec3 bandDown;
uniform vec3 bandUp;
uniform vec3 bandNoiseOffset;
uniform vec3 bandUseNoise;
uniform vec3 bandMask;
uniform vec3 bandHidden;
uniform vec3 bandDark;
uniform vec3 bandBright;
uniform float bandAdd;
#elif defined(IS_BODY)
uniform sampler2D metallicMatCap;
uniform vec3 subsurfaceColor;
uniform bool hasSubsurfaceColor;
uniform vec3 skinSubsurfaceColor;
uniform bool hasSkinSubsurfaceColor;
#else
uniform bool hasRamp;
#endif

varying vec2 vUv2;
varying vec4 vViewPos;
varying vec3 vViewDir;
varying vec3 vTangent;
varying vec3 vBitangent;

#ifdef IS_BANGS
varying vec4 vClipPos;
#endif

vec3 adjustSat(vec3 c, float sat) { return mix(vec3(dot(c, LUM)), c, sat); }
float smootherstep(float e0, float e1, float x);
float GTTonemap(float x);

#ifdef USE_SCREEN_SPACE_RIM
float linearizeDepth(sampler2D depth, vec2 uv);
#endif

#ifdef IS_HAIR
vec3 hairBand(vec3 c, vec3 ramp, float mask, float light);
#endif

float smootherstep(float e0, float e1, float x) {
    x = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
    return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}

const float GT_P = 1.0;
const float GT_A = 1.0;
const float GT_M = 0.22;
const float GT_L = 0.40;
const float GT_C = 1.33;
const float GT_B = 0.0;
const float GT_invP = 1.0;
const float GT_invM = 4.54545;
const float GT_l0 = 0.312;
const float GT_S1 = 0.532;
const float GT_C2 = 2.13675;
const float GT_S0 = 0.532;

float GTTonemap(float x) {
    float S_x = GT_P - (GT_P - GT_S1) * exp(-GT_C2 * (x - GT_S0) * GT_invP);
    float L_x = GT_M + GT_A * (x - GT_M);
    float w2_x = step(GT_M + GT_L, x);
    float w0_x = 1.0 - smoothstep(0.0, GT_M, x);
    float w1_x = 1.0 - w0_x - w2_x;
    float T_x = GT_M * pow(x * GT_invM, GT_C) + GT_B;
    return T_x * w0_x + L_x * w1_x + S_x * w2_x;
}

#ifdef USE_SCREEN_SPACE_RIM
float linearizeDepth(sampler2D depth, vec2 uv) {
    float n = rimCamera.x;
    float f = rimCamera.y;
    return n * f / (f - texture2D(depth, uv).r * (f - n));
}
#endif

#ifdef IS_HAIR
vec3 hairBand(vec3 c, vec3 ramp, float mask, float light) {
    vec3 r = ramp * 2.0 - 1.0;
    vec3 added = mask * r * light;
    return mix(
        c * (1.0 + mask * r),
        mix(1.0 - (1.0 - added) * (1.0 - c), added + c, bandAdd),
        step(vec3(0.5), ramp)
    );
}
#endif
`;

const WUWA_TAIL = `
    vec3 baseColor = diffuseColor.rgb;
    vec4 baseTex = diffuseColor;
    vec3 normal = geometryNormal;

    vec4 nrm = hasNrm ? texture2D(nrm, vUv) : vec4(0.5, 0.5, 0.0, 0.0);
    float invNrmA = 1.0 - nrm.a;
    float metalness = 0.0;

    if (hasNrm) {
#ifdef USE_TANGENT_BASIS
        vec3 tangentNormal = vec3(nrm.rg * 2.0 - 1.0, 0.0);
        tangentNormal.z = sqrt(max(1.0 - dot(tangentNormal.xy, tangentNormal.xy), 0.0));
        mat3 tbn = mat3(vTangent, vBitangent, normal);
        normal = normalize(tbn * tangentNormal);
#endif
        metalness = max(nrm.b * step(0.5, nrm.b), useNrmA ? invNrmA * step(0.425, invNrmA) : 0.0) * uPackedMetal;
    }

    float NdotV = dot(normal, vViewDir);
    float facing = 1.0 - max(NdotV, 0.0);

    vec3 lightDir = directionalLights[0].direction;
    float NdotL = max(dot(normal, lightDir), 0.0);
    float halfNdotL = NdotL * 0.5;

#ifndef IS_HAIR
    float aoShadow = 1.0 - smoothstep(0.0, 0.2, useMainTexA ? baseTex.a : 0.5);
    float baseShadow = smootherstep(0.2, 0.0, halfNdotL);
    float shadow = mix(baseShadow, 1.0, aoShadow);
    float lightIntensity = 1.0 - shadow;
#else
    float shadow;
    float lightIntensity;
#endif

#ifdef IS_FACE
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), normal));
    float RdotL = dot(right.xy, lightDir.xy);
    float faceShadow = mix(
        texture2D(faceSdf, vec2(1.0 - vUv.x, vUv.y)).r,
        texture2D(faceSdf, vUv).r,
        step(0.0, RdotL)
    );
    float angle = acos(clamp(RdotL, -1.0, 1.0)) / PI * 2.0;
    angle = mix(angle - 1.0, 1.0 - angle, step(0.0, RdotL));
    lightIntensity *= smoothstep(angle - faceShadowWidth, angle + faceShadowWidth, faceShadow);
#elif defined(IS_HAIR)
    vec3 hm = texture2D(hairHm, vUv).rgb;
#ifdef USE_TANGENT_BASIS
    float hairHalfNdotL = dot(normalize(-vTangent + vBitangent + vNormal), lightDir) * 0.5;
#else
    float hairHalfNdotL = halfNdotL;
#endif
    float highlight;
    if (!hasRamp || !hasBands) {
        shadow = mix(
            smootherstep(0.06, 0.0, hairHalfNdotL),
            1.0,
            useMainTexA ? 1.0 - smoothstep(0.0, 0.26, baseTex.a) : 0.0
        );
        if (!disableHairHighlights)
            highlight = max(hm.r - shadow, 0.0) * smoothstep(0.5, 1.0, NdotV);
    }
    if (hasRamp) {
        float halfLambert = hairHalfNdotL + 0.5;
        float offset = hairOffset.x * pow(hm.g * hairOffset.y, hairOffset.z);
        float solid = 1.0;
        if (useMainTexA) {
            solid = min(min(baseTex.a, 0.5) * 2.0 / hairSolid.x, 1.0) - (0.5 - hairSolid.y * 0.5);
            solid = clamp(solid / hairSolid.y, 0.0, 1.0);
        }
        lightIntensity = smoothstep(0.0, 1.0, (halfLambert - hairShadow.x + hairShadow.y + offset) / (hairShadow.y * 2.0)) * solid;
    } else {
        lightIntensity = 1.0 - shadow;
    }
#endif

    float rimIntensity = 0.0;

#ifdef USE_SCREEN_SPACE_RIM
    float cm = -vViewPos.z * 100.0;
    float near = 0.5 * ((50.0 - min(cm, 50.0)) * 0.02 - 1.0 + pow((3000.0 - min(cm, 3000.0)) / 3000.0, 8.0));
    float backlightFactor = smoothstep(0.0, 1.0, (-0.5 - dot(lightDir, vViewDir)) * 2.0);
    float reach = ((NdotL + 1.0) * 0.00375 + 0.0075) * max(facing - 0.2, 0.0) * (backlightFactor + 1.0) * (near + 1.0);
    vec2 dir = normalize(normal.xy + EPSILON) * vec2(1.0, 0.5) * rimWidth * reach;
    float gap = (linearizeDepth(rimDepth, gl_FragCoord.xy / rimScreen + dir) - -vViewPos.z);
    if (ssRimLightThreshold == 0.0) {
        rimIntensity = gap;
    } else {
        float lightInfluence = min(NdotL + max(0.0, (1.0 - NdotL) * rimLightStartOffset), 1.0);
        rimIntensity = gap * pow(lightInfluence, ssRimLightThreshold);
    }
    rimIntensity = smoothstep(ssRimThreshold - 0.01, ssRimThreshold + 0.01, rimIntensity) * rimBrightness;
#endif

#ifdef IS_HAIR
    if (hasRamp)
#endif
    shadow = 1.0 - lightIntensity;

    shadow -= min(rimIntensity, 1.0);
    vec3 shadowTint = adjustSat(shadowTint, tintStrength);
    vec3 lightTint = adjustSat(lightTint, tintStrength);
    vec3 lightColor = directionalLights[0].color * lightTint;
    vec3 directionalLight = lightIntensity * lightColor;

    float NdotH = max(dot(normal, normalize(lightDir + vViewDir)), 0.0);
    float spec = pow(NdotH, specularExp) * (invNrmA + 0.03) * lightIntensity;
    spec = (-0.3 + clamp((spec - 0.01) / 0.51, 0.0, 1.0) * 5.52) * 0.1;
    spec *= invNrmA + 1.0;

#ifdef IS_BODY
    float ftmG = 0.0;
    if (metalness > 0.0) {
        vec3 r = normalize(
            reflect(vViewDir, normal) +
            reflect(lightDir, normal) * NdotL
        );
        float m = 2.0 * sqrt(
            r.x * r.x +
            r.y * r.y +
            (r.z + 1.0) * (r.z + 1.0)
        );
        vec4 mc = texture2D(metallicMatCap, r.xy / m + 0.5);
        float rampM = 1.07 + smootherstep(0.3, 1.0, mc.a) * (-2.58 - 1.07) - shadow;
        float metalSpec = mix(rampM * nrm.a, 1.5, step(0.99, rampM) * (1.0 - nrm.a));
        metalSpec *= mix(1.0, 0.2, shadow);
        spec = mix(spec, metalSpec, metalness);
        baseColor = mix(baseColor, baseColor * adjustSat(mc.rgb, 0.0).r, metalness);
        baseColor *= 1.0 + metalness * metallicBrightness;
    }
#endif

    vec3 F0 = vec3(0.04);
    vec3 F = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);
    vec3 specular = spec * F * lightColor;

#ifndef USE_SCREEN_SPACE_RIM
    rimIntensity = facing * pow(NdotL, rimLightThreshold);
    rimIntensity = smoothstep(rimThreshold - 0.01, rimThreshold + 0.01, rimIntensity);
#endif

    vec3 rim = rimIntensity * directionalLights[0].color * adjustSat(rimTint, tintStrength);

    vec3 finalLighting = directionalLight + specular + rim;
    finalLighting += ambientLightColor * adjustSat(ambientTint, tintStrength);
    finalLighting *= mix(vec3(1.0), shadowTint, shadow);

    vec3 color = baseColor;

#ifdef IS_HAIR
    if (!disableHairHighlights && hasBands) {
        vec2 uvMap = texture2D(bandUv, vUv).rg;
        vec2 flatN = normalize(normal.xz + EPSILON);
        float facingB = dot(vec3(flatN.x, 0.0, flatN.y), vViewDir);
        float pitch = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).z;
        vec3 pos = uvMap.y - bandFlow * pitch + bandEdge * (1.0 - NdotV);
        vec3 d = pos - bandPos;
        vec3 above = step(bandPos, pos);
        vec3 soft = clamp(bandArea * (facingB * 2.0 - 1.0) + (1.0 - facingB), bandScale, vec3(1.0));
        float n0 = (texture2D(bandNoise, vec2(bandTiling[0] * uvMap.x + bandTiling[1], 0.5)).r * 2.0 - 1.0) * bandTiling[2];
        float n1 = (texture2D(bandNoise, vec2(bandTiling[3] * uvMap.x + bandTiling[4], 0.5)).r * 2.0 - 1.0) * bandTiling[5] - n0;
        vec3 mute = (clamp(abs(d) / max(bandWidth, EPSILON), 0.0, 1.0) - 1.0) * bandMute + 1.0;
        vec3 shift = mix(bandDown, bandUp, above) * (n1 * (above * bandNoiseOffset + bandUseNoise) + n0) * mute;
        vec3 uBand = clamp((d + soft * bandWidth + shift) / max(bandWidth * soft * 2.0, EPSILON), 0.0, 1.0);
        vec2 rimBand = texture2D(bandRamp, vec2(NdotV, 0.875)).rg;
        vec3 masks = mix(hm.rrr, hm.bbb, bandMask) * mix(rimBand.rrr, rimBand.ggg, bandHidden);
        vec3 lightB = mix(bandDark, bandBright, lightIntensity);
        color = hairBand(baseColor, texture2D(bandRamp, vec2(uBand.x, 0.125)).rgb, masks.x, lightB.x);
        color = hairBand(color, texture2D(bandRamp, vec2(uBand.y, 0.375)).rgb, masks.y, lightB.y);
        color = hairBand(color, texture2D(bandRamp, vec2(uBand.z, 0.625)).rgb, masks.z, lightB.z);
    } else if (!disableHairHighlights) {
        color = mix(baseColor, baseColor * 2.0 + 0.05, highlight * 0.5);
    }
#elif defined(IS_BODY)
    if (hasSubsurfaceColor || hasSkinSubsurfaceColor) {
        float skin = 0.0;
        float sss = (smootherstep(0.25, 0.0, halfNdotL) - baseShadow) * 3.0 - aoShadow - metalness;
        vec3 middleTint = isWarmPalette ? (lightTint + shadowTint) * 0.5 : vec3(1.0);
        if (hasSubsurfaceColor)
            color = mix(baseColor, subsurfaceColor * middleTint, clamp(sss - skin, 0.0, 1.0));
        if (hasSkinSubsurfaceColor)
            color = mix(color, skinSubsurfaceColor * middleTint, clamp(sss - (1.0 - skin), 0.0, 1.0));
    }
#endif

    color *= finalLighting;

    if (hasEmission)
        color *= mix(vec3(1.0), emissionColor * 1.1, step(0.8, baseTex.a) * 0.97);

    color *= exposure;
    color = vec3(GTTonemap(color.r), GTTonemap(color.g), GTTonemap(color.b));
    color = pow(color, vec3(invGamma));
    color = adjustSat(color, saturation);

#ifdef IS_HAIR
    color = adjustSat(color, hairSaturation);
#else
    if (isFur) {
        float rimF = 1.0 - abs(NdotV);
        rimF = pow(rimF, 3.25);
        gl_FragColor = vec4(color, baseTex.r * rimF);
        return;
    }
#endif

    gl_FragColor = vec4(color, 1.0);
`;


/* ------------------------------------------------------------------ palettes (source config.js/chars) */
export const WUWA_PALETTES: {
  lightTint: number;
  rimTint: number;
  ambientTint: number;
  shadowTint: number;
  tintStrength: number;
  isCool?: boolean;
}[] = [
  { lightTint: 16774132, rimTint: 16771796, ambientTint: 16776184, shadowTint: 14870009, tintStrength: 3 },
  { lightTint: 16774132, rimTint: 16774902, ambientTint: 16777215, shadowTint: 15264499, tintStrength: 1 },
  { lightTint: 16768728, rimTint: 16771004, ambientTint: 16774388, shadowTint: 15000307, tintStrength: 2.75 },
  { lightTint: 15134719, rimTint: 12244991, ambientTint: 16185855, shadowTint: 15988735, tintStrength: 2, isCool: true },
];

function stubTexture(r: number, g: number, b: number, a = 255) {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
}

function proceduralMatcap() {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d");
  const img = g.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s;
      const dx = u - 0.35, dy = v - 0.3;
      const spot = Math.exp(-(dx * dx + dy * dy) * 14) * 0.9;
      const grad = 0.25 + 0.55 * (1 - v) + 0.2 * Math.exp(-Math.pow(u - 0.7, 2) * 6);
      const lum = Math.min(1, grad + spot);
      const o = (y * s + x) * 4;
      img.data[o] = lum * 255;
      img.data[o + 1] = lum * 252;
      img.data[o + 2] = lum * 245;
      img.data[o + 3] = lum * 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const hmCache = new Map<string, THREE.Texture | null>();
function deriveHairHm(mapTex: any): THREE.Texture | null {
  const img = mapTex?.image;
  if (!img || (img.width ?? 0) < 1) return null;
  const key: string = img.uuid ?? `${img.width}x${img.height}`;
  if (hmCache.has(key)) return hmCache.get(key) ?? null;
  let tex: THREE.Texture | null = null;
  try {
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, c.width, c.height);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      d[i] = l; d[i + 1] = l; d[i + 2] = l;
    }
    g.putImageData(data, 0, 0);
    tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  } catch {
    tex = null;
  }
  hmCache.set(key, tex);
  return tex;
}

function classify(mesh: THREE.Object3D, mat: any, options: WuwaOptions, shared: Record<string, any>) {
  const name = `${mesh.name ?? ""} ${mat.name ?? ""}`;
  const defines: Record<string, boolean> = {};
  const extra: Record<string, { value: any }> = {};
  // Diffuse comes from three's built-in `map` uniform (material.map), which
  // three declares in its prefix and binds itself; do not redeclare it.
  if (mat.map) {
  }

  extra.aCutoff = { value: 0 };
  extra.gCutoff = { value: 0 };
  extra.isFur = { value: false };
  extra.nrm = { value: mat.normalMap ?? shared.black };
  extra.hasNrm = { value: !!mat.normalMap };
  extra.useNrmA = { value: true };
  extra.useMainTexA = { value: !!mat.map };
  extra.emissionColor = { value: new THREE.Vector3() };
  extra.hasEmission = { value: false };
  extra.uPackedMetal = { value: options.packedNormal ? 1 : 0 };

  if (/eye/i.test(name) && !/hair|face/i.test(name)) {
    defines.IS_EYE = true;
    extra.eyeEm = { value: shared.black };
    extra.eyeDepth = { value: options.eyeDepth ?? 0 };
    return { defines, extra };
  }
  if (/hair|bangs/i.test(name)) {
    defines.IS_HAIR = true;
    extra.hairHm = { value: deriveHairHm(mat.map) ?? shared.grey };
    extra.disableHairHighlights = { value: false };
    extra.hairShadow = { value: new THREE.Vector3(0.7, 0.05, 0.4) };
    extra.hairOffset = { value: new THREE.Vector3(0, 1, 1) };
    extra.hairSolid = { value: new THREE.Vector2(0.5, 0.8) };
    extra.hasRamp = { value: false };
    extra.hasBands = { value: false };
    extra.bandUv = { value: shared.black };
    extra.bandNoise = { value: shared.black };
    extra.bandRamp = { value: shared.white };
    extra.bandFlow = { value: new THREE.Vector3() };
    extra.bandEdge = { value: new THREE.Vector3() };
    extra.bandPos = { value: new THREE.Vector3(0.5, 0.5, 0.5) };
    extra.bandArea = { value: new THREE.Vector3() };
    extra.bandScale = { value: new THREE.Vector3(1, 1, 1) };
    extra.bandTiling = { value: [1, 0, 0, 1, 0, 0] };
    extra.bandWidth = { value: new THREE.Vector3(0.2, 0.2, 0.2) };
    extra.bandMute = { value: new THREE.Vector3() };
    extra.bandDown = { value: new THREE.Vector3() };
    extra.bandUp = { value: new THREE.Vector3() };
    extra.bandNoiseOffset = { value: new THREE.Vector3() };
    extra.bandUseNoise = { value: new THREE.Vector3(1, 1, 1) };
    extra.bandMask = { value: new THREE.Vector3() };
    extra.bandHidden = { value: new THREE.Vector3() };
    extra.bandDark = { value: new THREE.Vector3(1, 1, 1) };
    extra.bandBright = { value: new THREE.Vector3(1, 1, 1) };
    extra.bandAdd = { value: 0 };
    return { defines, extra };
  }
  if (/face/i.test(name) && options.faceSdfMap) {
    defines.IS_FACE = true;
    extra.faceSdf = { value: options.faceSdfMap };
    extra.faceShadowWidth = { value: 0.025 };
    extra.eyebrowsHet = { value: shared.black };
    return { defines, extra };
  }
  defines.IS_BODY = true;

  // USE_TANGENT_BASIS stays off: VRM tangent frames degenerate to NaN normals
  // in this pipeline (verified black body); geometry normals are used instead.
  // VRM cloth maps carry alpha=0; the source's UseMainTexA AO-from-alpha would black them out.
  extra.useMainTexA = { value: false };
  extra.metallicMatCap = { value: shared.matcap };
  extra.ftm = { value: shared.black };
  extra.hasFtm = { value: false };
  extra.idMap = { value: shared.black };
  extra.hasId = { value: false };
  const isSkin = /skin|body|face/i.test(name);
  extra.subsurfaceColor = { value: new THREE.Color(0.863, 0.46, 0.358) };
  extra.skinSubsurfaceColor = { value: new THREE.Color(0.72, 0.51, 0.46) };
  extra.hasSubsurfaceColor = { value: isSkin };
  extra.hasSkinSubsurfaceColor = { value: isSkin };
  return { defines, extra };
}

/**
 * Patch MToon materials under root in place with WuWa shading (MToon keeps
 * mesh rendering/sampling; WuWa replaces its lighting tail).
 * @returns handle { materials, shared, setPalette, setSaturation, setExposure, setRimMode, updateRimDepth, dispose, rimMode }
 */
export function applyWuwa(root: THREE.Object3D, options: WuwaOptions = {}): WuwaHandle {
  const white = stubTexture(255, 255, 255);
  const black = stubTexture(0, 0, 0);
  const grey = stubTexture(128, 128, 128);
  const shared: Record<string, any> = {
    white, black, grey,
    matcap: proceduralMatcap(),
    lightTint: { value: new THREE.Color() },
    rimTint: { value: new THREE.Color() },
    ambientTint: { value: new THREE.Color() },
    shadowTint: { value: new THREE.Color() },
    tintStrength: { value: 1 },
    isWarmPalette: { value: true },
    specularExp: { value: 20.0 },
    metallicBrightness: { value: 1.0 },
    exposure: { value: options.exposure ?? 0.5 },
    invGamma: { value: 1.0 / 1.55 },
    saturation: { value: options.saturation ?? 1.0 },
    hairSaturation: { value: 1.0 },
    rimLightThreshold: { value: 0.6 },
    rimThreshold: { value: 0.7 },
    rimWidth: { value: 0.204 * 2 },
    rimLightStartOffset: { value: 0.08 },
    ssRimLightThreshold: { value: 1.0 },
    ssRimThreshold: { value: 0.75 },
    rimBrightness: { value: 1.0 },
    rimDepth: { value: null },
    rimScreen: { value: new THREE.Vector2(1, 1) },
    rimCamera: { value: new THREE.Vector3() },
    ramp: { value: white },
    hasRamp: { value: false },
  };
  const sharedKeys = [
    "lightTint", "rimTint", "ambientTint", "shadowTint", "tintStrength", "isWarmPalette",
    "specularExp", "metallicBrightness", "exposure", "invGamma", "saturation", "hairSaturation",
    "rimLightThreshold", "rimThreshold", "rimWidth", "rimLightStartOffset", "ssRimLightThreshold",
    "ssRimThreshold", "rimBrightness", "rimDepth", "rimScreen", "rimCamera", "ramp", "hasRamp",
  ];

  const handle: WuwaHandle = {
    materials: [],
    shared,
    rimMode: options.rimMode === "fresnel" ? "fresnel" : "screen",
    depthTarget: null,
    depthMat: new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }),
    setPalette(index = 2) {
      const pal = WUWA_PALETTES[index] ?? WUWA_PALETTES[2];
      shared.lightTint.value.setHex(pal.lightTint);
      shared.rimTint.value.setHex(pal.rimTint);
      shared.ambientTint.value.setHex(pal.ambientTint);
      shared.shadowTint.value.setHex(pal.shadowTint);
      shared.tintStrength.value = pal.tintStrength;
      shared.isWarmPalette.value = !pal.isCool;
    },
    setSaturation(v: unknown) {
      shared.saturation.value = Number(v) || 0;
    },
    setExposure(v: unknown) {
      shared.exposure.value = Number(v) || 0;
    },
    setRimMode(mode: string) {
      const next: "screen" | "fresnel" = mode === "fresnel" ? "fresnel" : "screen";
      if (next === handle.rimMode) return;
      handle.rimMode = next;
      buildMaterials();
    },
    updateRimDepth(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, hide: THREE.Object3D[] = []) {
      if (handle.rimMode !== "screen") return;
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const w = Math.max(1, size.x), h = Math.max(1, size.y);
      if (!handle.depthTarget) {
        handle.depthTarget = new THREE.WebGLRenderTarget(1, 1, {
          depthBuffer: true,
          depthTexture: new THREE.DepthTexture(1, 1),
        });
      }
      if (handle.depthTarget.width !== w || handle.depthTarget.height !== h) handle.depthTarget.setSize(w, h);
      shared.rimDepth.value = handle.depthTarget.depthTexture;
      shared.rimScreen.value.set(w, h);
      shared.rimCamera.value.set(camera.near, camera.far, camera.projectionMatrix.elements[0]);

      const swapped: [THREE.Mesh, any][] = [];
      const hidden: THREE.Object3D[] = [];
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (hide.includes(obj)) { if (obj.visible) { obj.visible = false; hidden.push(obj); } return; }
        if (!mesh.isMesh) return;
        if (/\(SylOutline\)/.test(obj.name ?? "") || (mesh.material as any)?.userData?.sylOutlineHull) {
          if (obj.visible) { obj.visible = false; hidden.push(obj); }
          return;
        }
        if (obj.userData.wuwaMesh) {
          swapped.push([mesh, mesh.material]);
          mesh.material = handle.depthMat;
        }
      });
      renderer.setRenderTarget(handle.depthTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      for (const [obj, mat] of swapped) obj.material = mat;
      for (const o of hidden) o.visible = true;
    },
    dispose() {
      unpatchAll();
      for (const mesh of handle.meshes) {
        delete mesh.userData.wuwaSaved;
        delete mesh.userData.wuwaMesh;
      }
      handle.materials = [];
      handle.meshes = [];
      handle.depthTarget?.dispose();
      handle.depthTarget = null;
      handle.depthMat.dispose();
    },
    meshes: [],
  };

  function unpatch(mat: any) {
    const saved = mat.userData.wuwaSavedMat;
    if (!saved) return;
    mat.onBeforeCompile = saved.onBeforeCompile;
    mat.customProgramCacheKey = saved.customProgramCacheKey;
    mat.defines = saved.defines;
    delete mat.userData.wuwaSavedMat;
    mat.needsUpdate = true;
  }

  function unpatchAll() {
    for (const mat of handle.materials) unpatch(mat);
    handle.materials = [];
    for (const mesh of handle.meshes) delete mesh.userData.wuwaMesh;
  }

  // Patch built-in (MToon/standard) materials in place, SylToon-style: three's
  // own vertex pipeline (skinning, morphs, texture units) stays in charge.
  function buildMaterials() {
    unpatchAll();
    for (const mesh of handle.meshes) {
      const saved = mesh.userData.wuwaSaved;
      if (!saved) continue;
      let patchedAny = false;
      for (const orig of ([] as any[]).concat(saved)) {
        if (!orig.isMToonMaterial && !orig.isMeshStandardMaterial) continue;
        if (!orig.map) continue; // FS samples built-in `map`; requires a diffuse texture
        const { defines, extra } = classify(mesh, orig, options, shared);
        if (handle.rimMode === "screen") defines.USE_SCREEN_SPACE_RIM = true;
        const uniforms = { ...extra };
        for (const k of sharedKeys) uniforms[k] = shared[k];
        orig.userData.wuwaSavedMat = {
          onBeforeCompile: orig.onBeforeCompile,
          customProgramCacheKey: orig.customProgramCacheKey,
          defines: orig.defines,
        };
        const definesKey = Object.entries(defines).sort().map(([k, v]) => `${k}=${v}`).join(",");
        orig.defines = { ...(orig.userData.wuwaSavedMat.defines ?? {}), ...defines };
        orig.onBeforeCompile = (shader, renderer) => {
          orig.userData.wuwaSavedMat.onBeforeCompile.call(orig, shader, renderer);
          Object.assign(shader.uniforms, uniforms);
          shader.vertexShader = VS_DECL + shader.vertexShader.replace(
            "#include <project_vertex>",
            "#include <project_vertex>\n" + VS_ASSIGN
          );
          shader.fragmentShader = WUWA_DECL + shader.fragmentShader.replace(
            "gl_FragColor = vec4( col, diffuseColor.a );",
            WUWA_TAIL + "\n    gl_FragColor = vec4( color, diffuseColor.a );"
          );
        };
        const savedKey = orig.userData.wuwaSavedMat.customProgramCacheKey;
        orig.customProgramCacheKey = () => `${savedKey.call(orig)}|wuwa|${definesKey}`;
        orig.needsUpdate = true;
        handle.materials.push(orig);
        patchedAny = true;
      }
      if (patchedAny) mesh.userData.wuwaMesh = true;
    }
  }

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (/\(SylOutline\)/.test(obj.name ?? "")) return;
    const mats: any[] = ([] as any[]).concat(mesh.material ?? []);
    if (!mats.some((m) => m?.isMToonMaterial || m?.isMeshStandardMaterial)) return;
    if (!mesh.geometry?.attributes?.position) return;
    // Tangents intentionally not generated: USE_TANGENT_BASIS is off, and
    // generated frames on VRM geometries degenerate to NaN at UV seams.
    if (!obj.userData.wuwaSaved) obj.userData.wuwaSaved = mesh.material;
    handle.meshes.push(mesh);
  });
  handle.setPalette(options.paletteIndex ?? 2);
  buildMaterials();
  return handle;
}
