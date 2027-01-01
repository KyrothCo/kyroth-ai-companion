export { looks as celLooks } from "./looks";
import { celFaceMap, celKey, headKey, celRig } from "./celLight";
import { celControls, CEL_FRAGMENT, CEL_FUNCTIONS } from "./cel.glsl";
import { Color, Vector2, Vector3, Vector4 } from "three";
import type { SkinnedMesh, Material, Object3D, Texture } from "three";
import { resolveSylToonValues } from "./syltoonConfig.ts";
import type { SylToonConfig } from "./syltoonConfig.ts";
import { SYL_COL, SYL_EMISSION, SYL_FUNCS, SYL_MATCAP, SYL_RIM, SYL_UNIFORMS } from "./syltoon.glsl.ts";

type Uniform = { value: any };
type MaterialLike = Material & Record<string, any>;

export type SylToonOptions = {
  celOnly?: boolean;
  skinEffects?: { sweat: Uniform; blush: Uniform };
  bustShading?: boolean;
  values?: Record<string, any>;
  faceSdfMap?: Texture | null;
  specMap?: Texture | string | null;
  specMapStrength?: number;
  specMapChannel?: number;
  specMapInvert?: number;
  glitter?: boolean;
  matcap2Map?: Texture;
  matcap2Color?: number[];
  matcap2Strength?: number;
  matcap2Blend?: number;
  matcap3Map?: Texture;
  matcap3Color?: number[];
  matcap3Strength?: number;
  matcap3Blend?: number;
  matcap4Map?: Texture;
  matcap5Map?: Texture;
  emission2Map?: Texture;
  emission2Color?: number[];
  emission2Strength?: number;
  outlineWidth?: number;
  outline?: SylToonOutlineOptions;
  config?: SylToonConfig;
  preset?: string;
  [key: string]: any;
};

export type SylToonOutlineOptions = {
  color?: number[];
  lightingMix?: number;
  widthPx?: number;
  referenceHeight?: number;
  rules?: { match: RegExp | string; color?: number[]; lightingMix?: number; widthPx?: number }[];
};

function materialsOf(obj: Object3D): any[] {
  const material = (obj as { material?: any }).material;
  return material == null ? [] : ([] as any[]).concat(material);
}


const COL_LINE = "vec3 col = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;";
const RIM_LINE = "vec3 rim = parametricRimColorFactor * pow( saturate( 1.0 - dot( viewDir, normal ) + parametricRimLiftFactor ), parametricRimFresnelPowerFactor );";
const MATCAP_LINE = "rim += matcapFactor * matcap;";
const EMISSION_LINE = "col += totalEmissiveRadiance;";

/**
 * Demo defaults. lilToon numbers where the feature came from lilToon,
 * MingToon numbers where it came from MingToon, MToon numbers for parity.
 */
export const sylToonDefaults: Record<string, number | number[]> = {
  sylShadeBorder: 0.5,
  sylShadeBlur: 0.1,
  sylShadeStrength: 1,
  sylShadeBrightness: 1,
  sylShadeOpacity: 1,
  sylShadeColor: [1, 1, 1],
  sylShadeBaseMix: 1,
  sylShadeFromMaterial: 1,
  sylShadeMode: 0,
  sylShadowChroma: 2,
  sylShadowLevel: 1,
  sylShadowGamma: 1,
  sylShadowTint: [1, 1, 1],
  sylShadowTintAmount: 0,
  sylShadowMasterEnabled: 0,
  sylShadowMasterIntensity: 1,
  sylShadowMasterTint: [1, 1, 1],
  sylShadowMasterX: 0,
  sylShadowMasterY: 0,
  sylShadowMasterValue: 1,
  sylShadowMasterAmount: 1,
  sylRim2Enabled: 0,
  sylRim2Color: [2.67, 2.67, 2.67],
  sylRim2Strength: 1,
  sylRim2Width: 0.5,
  sylRim2Softness: 0.2,
  sylRim2ViewStrength: 0.8,
  sylRim2SceneLightInfluence: 1,
  sylRim2ShadowVisibility: 0,
  sylRim2BaseColorInfluence: 0.5,
  sylRim2Blend: 6,
  sylRimShadeEnabled: 0,
  sylRimShadeIntensity: 0,
  sylRimShadeWidth: 0.5,
  sylRimShadeSoftness: 0.2,
  sylFrontLightEnabled: 0,
  sylFrontLightColor: [1, 1, 1],
  sylFrontLightStrength: 0.3,
  sylFrontLightSize: 0.5,
  sylFrontLightSoftness: 0.2,
  sylFrontLightBlend: 6,
  sylFrontLightOpacity: 0.2,
  sylFrontLightBaseColorInfluence: 0,
  sylShadowReflEnabled: 0,
  sylShadowReflColor: [1.5, 1.5, 1.5],
  sylShadowReflIntensity: 0.5,
  sylShadowReflWidth: 0.8,
  sylShadowReflSoftness: 0.8,
  sylShadowReflShadowThreshold: 0.8,
  sylShadowReflShadowSoftness: 1,
  sylShadowReflBlend: 2,
  sylShadowReflOpacity: 1,
  sylShadowReflBaseColorInfluence: 0.7,
  sylV0Compat: 0,
  sylShade2ndBorder: 0.15,
  sylShade2ndBlur: 0.1,
  sylShade2ndOpacity: 0,
  sylShade2ndColor: [0.68, 0.66, 0.79],
  sylShade3rdBorder: 0.25,
  sylShade3rdBlur: 0.1,
  sylShade3rdOpacity: 0,
  sylShade3rdColor: [0, 0, 0],
  sylBorderWidth: 0.5,
  sylBorderBlur: 0.5,
  sylBorderStrength: 0,
  sylBorderOpacity: 1,
  sylCastBorderStrength: 0,
  sylBorderBaseMix: 0.5,
  sylBorderOverlay: 0,
  sylBorderBlend: 5,
  sylBorderColor: [1, 0.53, 0.31],
  sylPatternScale: 120,
  sylPatternRotation: 78,
  sylPatternSoftness: 0.14,
  sylPatternStrength: 0,
  sylPatternOpacity: 1,
  sylPatternBlend: 1,
  sylPatternColor: [0.16, 0.13, 0.15],
  sylLightMin: 0,
  sylLightMax: 8,
  sylLightMonochrome: 0,
  sylAsUnlit: 0,
  sylLightBoundEnabled: 0,
  sylLightBoundMin: 0.2,
  sylLightBoundMax: 1,
  sylLightBoundKnee: 0.2,
  sylBacklightStrength: 0,
  sylBacklightBorder: 0.35,
  sylBacklightBlur: 0.05,
  sylBacklightDirectivity: 5,
  sylBacklightViewStrength: 1,
  sylBacklightMainStrength: 0,
  sylBacklightColor: [0.85, 0.8, 0.7],
  sylRimEnabled: 1,
  sylRimMode: 0,
  sylRimBand: 1,
  sylRimStrength: 0,
  sylRimBorder: 0.5,
  sylRimBlur: 0.65,
  sylRimFresnel: 3.5,
  sylRimDirectivity: 0,
  sylRimViewStrength: 0,
  sylRimShadowVisibility: 0.5,
  sylRimBaseColorInfluence: 0,
  sylRimSceneLightInfluence: 1,
  sylRimBlend: 2,
  sylRimBacklightWidthBoost: 0,
  sylRimBacklightIntensityBoost: 0,
  sylRimWidthPixels: 0,
  sylRimColor: [0.66, 0.5, 0.48],
  sylSpecStrength: 0,
  sylSpecSmoothness: 0.5,
  sylSpecThreshold: 0.5,
  sylSpecSoftness: 0.05,
  sylSpecShadowVisibility: 0,
  sylSpecBlend: 2,
  sylSpecBaseColorInfluence: 0,
  sylSpecFromAlbedo: 0,
  sylSpecMode: 0,
  sylSpecAnisoShift: 0,
  sylSpecColor: [1, 1, 1],
  sylMatcapStrength: 1,
  sylMatcapRotation: 0,
  sylMatcapBlend: 2,
  sylMatcapEnableLighting: 0,
  sylMatcapShadowVisibility: 1,
  sylMatcapBaseColorInfluence: 0,
  sylMatcapContrast: 1,
  sylMatcapDesaturate: 0,
  sylEmissionStrength: 1,
  sylEmissionBlinkSpeed: 2,
  sylEmissionBlinkAmount: 0,
  sylEmissionBlinkMode: 0,
  sylEmissionBlinkDuty: 0.5,
  sylEmissionBlinkFloor: 0,
  sylEmissionBlinkPhase: 0,
  sylEmissionScroll: [0, 0],
  sylEmissionShadowVisibility: 1,
  sylCastShadow: 0,
  sylAdditionalLightIntensity: 1,
  sylIndirectStrength: 1,
  sylLitBrightness: 1,
  sylBaseHsvg: [0, 1, 1, 1],
  sylBaseHsvgEnabled: 0,
  sylShadeNormalStrength: 1,
  sylShade2ndNormalStrength: 1,
  sylShade3rdNormalStrength: 1,
  sylPatternSpace: 0,
  sylResolution: [512, 512],
  sylTime: 0,
};

const VECTOR4_KEYS = new Set(["sylBaseHsvg"]);
const VECTOR2_KEYS = new Set(["sylResolution", "sylEmissionScroll"]);
const VECTOR3_KEYS = new Set(["sylShadeColor", "sylShade2ndColor", "sylShade3rdColor", "sylBorderColor", "sylPatternColor", "sylBacklightColor", "sylRimColor", "sylShadowTint", "sylShadowMasterTint", "sylRim2Color", "sylFrontLightColor", "sylShadowReflColor", "sylSpecColor", "sylMatcap2Color", "sylMatcap3Color", "sylMatcap4Color", "sylMatcap5Color", "sylEmission2Color", "sylGlitterColor"]);

function toUniformValue(key: string, value: any) {
  if (VECTOR4_KEYS.has(key)) return new Vector4(value[0], value[1], value[2], value[3]);
  if (VECTOR3_KEYS.has(key)) return new Vector3(value[0], value[1], value[2]);
  if (VECTOR2_KEYS.has(key)) return new Vector2(value[0], value[1]);
  return value;
}

const GROUP_ORDER = ["Shade", "Shadow", "Border", "Pattern", "Light", "Backlight", "Rim", "Rim2", "Rim shade", "Spec", "Matcap", "Emission", "Glitter", "Base", "Advanced"];

const CONTROL_META = {
  sylShadeBorder: [0, 1, 0.01],
  sylShadeBlur: [0, 1, 0.01],
  sylShadeBrightness: [0, 2, 0.01],
  sylShadowChroma: [0, 4, 0.01],
  sylShadowLevel: [0, 2, 0.01],
  sylShadowGamma: [0.1, 3, 0.01],
  sylBorderWidth: [0, 2, 0.01],
  sylBorderBlur: [0, 2, 0.01],
  sylBacklightDirectivity: [0, 12, 0.01],
  sylPatternScale: [1, 300, 1],
  sylPatternRotation: [-180, 180, 1],
  sylRimStrength: [0, 10, 0.01],
  sylRimBorder: [0, 1, 0.01],
  sylRimBlur: [0, 1, 0.01],
  sylRimFresnel: [0.1, 12, 0.01],
  sylRimDirectivity: [0, 1, 0.01],
  sylSpecStrength: [0, 8, 0.01],
  sylSpecSmoothness: [0, 1, 0.01],
  sylSpecThreshold: [0, 1, 0.01],
  sylSpecSoftness: [0.001, 1, 0.001],
  sylMatcapStrength: [0, 20, 0.01],
  sylEmissionStrength: [0, 16, 0.01],
  sylLightMin: [0, 4, 0.01],
  sylLightMax: [0, 8, 0.01],
  sylLightBoundMin: [0, 4, 0.01],
  sylLightBoundMax: [0, 8, 0.01],
};

const INTEGER_KEY = /(Mode|Enabled|Space|Monochrome|AsUnlit|V0Compat|FromMaterial|Band|Blend|Overlay|Source)$/;

function groupOf(key) {
  const rest = key.replace(/^syl/, "");
  if (/^Shade/.test(rest)) return "Shade";
  if (/^Shadow/.test(rest)) return "Shadow";
  if (/^Border|CastBorder/.test(rest)) return "Border";
  if (/^Pattern|Resolution/.test(rest)) return "Pattern";
  if (/^Backlight/.test(rest)) return "Backlight";
  if (/^Rim2/.test(rest)) return "Rim2";
  if (/^RimShade/.test(rest)) return "Rim shade";
  if (/^Rim/.test(rest)) return "Rim";
  if (/^Spec/.test(rest)) return "Spec";
  if (/^Matcap/.test(rest)) return "Matcap";
  if (/^Emission|Glitter|CastShadow|AdditionalLight|Indirect|LitBrightness/.test(rest)) return "Light";
  if (/^Base/.test(rest)) return "Base";
  return "Advanced";
}

function labelOf(key) {
  const rest = key.replace(/^syl/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^(\d)(nd|rd|th)/, "$1$2");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

function controlFor(key: string, value: any) {
  const group = groupOf(key);
  if (Array.isArray(value)) {
    return { key, label: labelOf(key), group, kind: "vector", count: value.length, value };
  }
  const meta = CONTROL_META[key];
  const step = meta?.[2] ?? (INTEGER_KEY.test(key) ? 1 : 0.01);
  const min = meta?.[0] ?? 0;
  const max = meta?.[1] ?? (/Blend$/.test(key) ? 6 : 2);
  return { key, label: labelOf(key), group, kind: "number", min, max, step, value };
}

export function listSylToonControls(root: Object3D) {
  const values: Record<string, any> = {};
  root.traverse((obj) => {
    const list = materialsOf(obj);
    for (const mat of list) {
      const state = mat.userData?.sylToon;
      if (!state) continue;
      for (const [key, uniform] of Object.entries(state.uniforms as Record<string, Uniform>)) {
        if (key === "sylTime" || key === "sylResolution" || values[key] != null) continue;
        const value = uniform?.value;
        if (typeof value === "number") values[key] = value;
        else if (value?.isVector2) values[key] = [value.x, value.y];
        else if (value?.isVector3) values[key] = [value.x, value.y, value.z];
        else if (value?.isVector4) values[key] = [value.x, value.y, value.z, value.w];
      }
    }
  });

  if (values.celExposure != null) return celControls.map(c => ({ ...c, kind: "slider" as const, value: values[c.key] ?? c.value }));
  const controls = Object.entries(values)
    .map(([key, value]) => controlFor(key, value))
    .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  return controls;
}

function seedFromMToon(mat: any) {
  const shift = Number.isFinite(mat.shadingShiftFactor) ? mat.shadingShiftFactor : 0;
  const toony = Number.isFinite(mat.shadingToonyFactor) ? mat.shadingToonyFactor : 0.9;
  const shade = mat.shadeColorFactor ?? new Color(0, 0, 0);
  const rim = mat.parametricRimColorFactor ?? new Color(0, 0, 0);
  const seeded: Record<string, any> = {
    sylShadeBorder: Math.min(Math.max((1 - shift) * 0.5, 0), 1),
    sylShadeBlur: Math.min(Math.max(1 - toony, 0), 1),
    sylShadeColor: [shade.r, shade.g, shade.b],
    sylShadeBaseMix: 0,
    sylV0Compat: mat.v0CompatShade ? 1 : 0,
  };
  if (rim.r + rim.g + rim.b > 0) {
    seeded.sylRimStrength = 1;
    seeded.sylRimBand = 0;
    seeded.sylRimBorder = 0;
    seeded.sylRimBlur = 1;
    seeded.sylRimFresnel = mat.parametricRimFresnelPowerFactor ?? 5;
    seeded.sylRimColor = [rim.r, rim.g, rim.b];
  }
  return seeded;
}

function buildUniforms(mat: any, options: SylToonOptions) {
  const face = options.faceSdfMap ?? mat.userData?.sylFaceSdfMap ?? null;
  const specFromAlbedo = options.specMap === "albedo";
  const specMap = specFromAlbedo ? null : (options.specMap ?? null);
  const glitter = options.glitter === true || mat.userData?.sylGlitter === true;
  const uniforms: Record<string, Uniform> = {};

  for (const [key, value] of Object.entries({ ...sylToonDefaults, ...seedFromMToon(mat), ...options.values })) {
    if (key === "sylTime") continue;
    uniforms[key] = { value: toUniformValue(key, value) };
  }
  uniforms.sylTime = { value: 0 };

  if (face) {
    Object.assign(uniforms, {
      sylFaceSdfMap: { value: face },
      sylFaceSdfThresholdOffset: { value: 0 },
      sylFaceSdfSoftness: { value: 0.05 },
      sylFaceSdfShadowAmount: { value: 1 },
      sylFaceSdfHorizontalStrength: { value: 1 },
      sylFaceSdfVerticalStrength: { value: 1 },
      sylFaceSdfAuthoring: { value: 1 },
      sylFaceSdfMode: { value: 1 },
    });
  }
  if (glitter) {
    Object.assign(uniforms, {
      sylGlitterColor: { value: new Vector3(1, 1, 1) },
      sylGlitterStrength: { value: 8 },
      sylGlitterDensity: { value: 379 },
      sylGlitterSize: { value: 0.39 },
      sylGlitterContrast: { value: 50 },
      sylGlitterSensitivity: { value: 0.25 },
      sylGlitterSpeed: { value: 0.3 },
      sylGlitterScaleRandomize: { value: 1 },
      sylGlitterShadowVisibility: { value: 0.54 },
    });
  }
  if (options.matcap2Map) {
    Object.assign(uniforms, {
      sylMatcap2Map: { value: options.matcap2Map },
      sylMatcap2Color: { value: new Vector3(...(options.matcap2Color ?? [1, 1, 1])) },
      sylMatcap2Strength: { value: options.matcap2Strength ?? 1 },
      sylMatcap2Rotation: { value: 0 },
      sylMatcap2Blend: { value: options.matcap2Blend ?? 2 },
      sylMatcap2ShadowVisibility: { value: 1 },
      sylMatcap2BaseColorInfluence: { value: 0 },
      sylMatcap2Contrast: { value: 1 },
      sylMatcap2Desaturate: { value: 0 },
    });
  }
  if (options.matcap3Map) {
    Object.assign(uniforms, {
      sylMatcap3Map: { value: options.matcap3Map },
      sylMatcap3Color: { value: new Vector3(...(options.matcap3Color ?? [1, 1, 1])) },
      sylMatcap3Strength: { value: options.matcap3Strength ?? 1 },
      sylMatcap3Rotation: { value: 0 },
      sylMatcap3Blend: { value: options.matcap3Blend ?? 2 },
      sylMatcap3ShadowVisibility: { value: 1 },
      sylMatcap3BaseColorInfluence: { value: 0 },
      sylMatcap3Contrast: { value: 1 },
      sylMatcap3Desaturate: { value: 0 },
    });
  }
  if (specMap) {
    Object.assign(uniforms, {
      sylSpecFromAlbedo: { value: specFromAlbedo ? 1 : 0 },
      sylSpecMap: { value: specMap },
      sylSpecMapStrength: { value: options.specMapStrength ?? 1 },
      sylSpecMapChannel: { value: options.specMapChannel ?? 0 },
      sylSpecMapInvert: { value: options.specMapInvert ?? 0 },
    });
  }
  if (options.emission2Map) {
    Object.assign(uniforms, {
      sylEmission2Map: { value: options.emission2Map },
      sylEmission2Color: { value: new Vector3(...(options.emission2Color ?? [1, 1, 1])) },
      sylEmission2Strength: { value: options.emission2Strength ?? 1 },
    });
  }
  return { uniforms, face, glitter, specMap: Boolean(specMap) };
}

/**
 * Patch an MToon material with the SylToon forward pass.
 * Shade ramp, rim and matcap seed from the glTF MToon values, so an untouched VRM matches stock MToon.
 * @param {import("three").Material} mtoonMaterial
 * @param {object} [options]
 */
export function createSylToonMaterial(mtoonMaterial: any, options: SylToonOptions = {}) {
  if (!mtoonMaterial?.isMToonMaterial || mtoonMaterial.userData?.sylToon) return mtoonMaterial;

  const saved = {
    onBeforeCompile: mtoonMaterial.onBeforeCompile,
    customProgramCacheKey: mtoonMaterial.customProgramCacheKey,
    onBeforeRender: mtoonMaterial.onBeforeRender,
  };
  const { uniforms, face, glitter, specMap } = buildUniforms(mtoonMaterial, options);
  if (options.celOnly) {
    for (const control of celControls) uniforms[control.key] = { value: control.value };
  }
  const defines = [
    "#define SYL_MATCAP 1",
    options.bustShading && /_Body_00_SKIN/i.test(mtoonMaterial.name) ? "#define SYL_BUST 1" : "",
    mtoonMaterial.userData.skinGloss ? "#define SYL_GLOSS_MASK 1" : "",
    /_Face(Eyeline|Eyelash|Brow)_/i.test(mtoonMaterial.name) ? "#define SYL_INK_DETAIL 1" : "",
    /_HAIR(?:_|\b)/i.test(mtoonMaterial.name) ? "#define SYL_FIBER 1" : "",
    /_Face_00_SKIN/i.test(mtoonMaterial.name) ? "#define SYL_FACE_PAINT 1" : "",
    /_EyeIris_/i.test(mtoonMaterial.name) ? "#define SYL_IRIS 1" : "",
    /_(Face|Body)_00_SKIN/i.test(mtoonMaterial.name) ? "#define SYL_PORCELAIN 1" : "",
    /glasses.*frame/i.test(mtoonMaterial.name) ? "#define SYL_GLASS_FRAME 1" : "",
    /glasses.*lens/i.test(mtoonMaterial.name) ? "#define SYL_GLASS_LENS 1" : "",
    /_CLOTH/i.test(mtoonMaterial.name) ? "#define SYL_CLOTH 1" : "",
    face ? "#define SYL_FACE_SDF 1" : "",
    glitter ? "#define SYL_GLITTER 1" : "",
    options.matcap2Map ? "#define SYL_MATCAP2 1" : "",
    options.matcap3Map ? "#define SYL_MATCAP3 1" : "",
    options.matcap4Map ? "#define SYL_MATCAP4 1" : "",
    options.matcap5Map ? "#define SYL_MATCAP5 1" : "",
    options.matcap4Map ? "#define SYL_MATCAP4 1" : "",
    options.matcap5Map ? "#define SYL_MATCAP5 1" : "",
    specMap ? "#define SYL_SPECMAP 1" : "",
    options.emission2Map ? "#define SYL_EMISSION2 1" : "",
  ].filter(Boolean).join("\n");

  mtoonMaterial.userData.sylToon = { uniforms, defines, saved };
  mtoonMaterial.customProgramCacheKey = () => `${saved.customProgramCacheKey.call(mtoonMaterial)}|syltoon8:${options.celOnly ? "cel" : "lit"}|${defines}`;
  mtoonMaterial.onBeforeCompile = (shader, renderer) => {
    saved.onBeforeCompile.call(mtoonMaterial, shader, renderer);
    Object.assign(shader.uniforms, uniforms);

    if (defines.includes("SYL_FIBER") || defines.includes("SYL_PORCELAIN")) {
      // Bind-space coordinates keep the highlight attached as the head turns.
      shader.uniforms.sylHeadY = { value: mtoonMaterial.userData.sylToon.headY ?? 1.689 };
      shader.vertexShader = shader.vertexShader.replace(/void main\s*\(\s*\)\s*\{/, `
        varying vec3 sylHead;
        #ifdef SYL_PORCELAIN
          attribute float jawBlend;
          varying float vJawBlend;
        #endif
        uniform float sylHeadY;
        void main() {
          #ifdef SYL_PORCELAIN
            vJawBlend = jawBlend;
          #endif
          sylHead = position - vec3(0.0, sylHeadY, 0.0);`);
      shader.fragmentShader = "varying vec3 sylHead;\n" + shader.fragmentShader;
      if (defines.includes("SYL_PORCELAIN")) {
        shader.uniforms.sylSweat = options.skinEffects?.sweat ?? { value: 0 };
        shader.uniforms.sylBlush = options.skinEffects?.blush ?? { value: 0 };
        shader.uniforms.sylCheekTint = mtoonMaterial.userData.cheekTint ?? { value: 0 };
        shader.fragmentShader = "uniform float sylCheekTint;\nvarying float vJawBlend;\n" + shader.fragmentShader;
      }
    }
    if (defines) {
      shader.fragmentShader = `${defines}\n${shader.fragmentShader}`;
      shader.vertexShader = `${defines}\n${shader.vertexShader}`;
    }
    if (options.celOnly) {
      if(defines.includes("SYL_FIBER")) {
        shader.uniforms.sylHairSheen=mtoonMaterial.userData.hairSheen ??= {value:1};
      }
      Object.assign(shader.uniforms, celRig);
      shader.uniforms.celKey = celKey;
      shader.uniforms.headKey = headKey;
      if (defines.includes("SYL_FACE_PAINT")) shader.uniforms.celFaceMap = { value: celFaceMap };
      // Keep MToon's animated UVs and cutout test. Replace the lighting
      // section entirely so the viewer never compiles the lit material.
      // finishCutout replaces the alpha test on garments with folded hems.
      const lighting = "// #include <specularmap_fragment>";
      const end = shader.fragmentShader.indexOf(lighting);
      if (end < 0) throw new Error("Missing MToon lighting boundary");
      shader.fragmentShader = shader.fragmentShader.slice(0, end)
        .replace("void main() {", CEL_FUNCTIONS + "\nvoid main() {")
        + "\n" + CEL_FRAGMENT + "\n}";
      return;
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("uniform float shadingToonyFactor;", `uniform float shadingToonyFactor;\n${SYL_UNIFORMS}`)
      .replace("void main() {", `${SYL_FUNCS}\nvoid main() {`)
      .replace(COL_LINE, SYL_COL)
      .replace(RIM_LINE, SYL_RIM)
      .replace(MATCAP_LINE, SYL_MATCAP)
      .replace(EMISSION_LINE, SYL_EMISSION);
  };

  mtoonMaterial.onBeforeRender = function sylToonBeforeRender(renderer, ...rest) {
    saved.onBeforeRender?.apply(mtoonMaterial, [renderer, ...rest]);
    uniforms.sylTime.value = performance.now() * 0.001;
    if (renderer?.domElement) {
      uniforms.sylResolution.value.set(renderer.domElement.width, renderer.domElement.height);
    }
  };

  if (typeof options.outlineWidth === "number" && options.outlineWidth >= 0 && mtoonMaterial.outlineWidthMode && mtoonMaterial.outlineWidthMode !== "none") {
    mtoonMaterial.outlineWidthFactor = options.outlineWidth;
  }

  mtoonMaterial.needsUpdate = true;
  return mtoonMaterial;
}

const OUTLINE_NAME = /\(outline\)/i;

/**
 * lilToon's `_OutlineLitColor` look, reached through MToon's outline pass:
 * outline color + how much of the lit surface shows through.
 * @param {import("three").Object3D} root
 * @param {{ color?: number[], lightingMix?: number, widthPx?: number, referenceHeight?: number, rules?: Array<{ match: RegExp|string, color?: number[], lightingMix?: number, widthPx?: number }> }} [options]
 */
export function applySylToonOutline(root: Object3D, options: SylToonOutlineOptions = {}) {
  const referenceHeight = options.referenceHeight ?? 1080;
  let touched = 0;

  root.traverse((obj) => {
    const list = materialsOf(obj);
    for (const mat of list) {
      if (!mat?.isMToonMaterial || !OUTLINE_NAME.test(mat.name ?? "")) continue;
      const rules = (options.rules ?? []).filter((rule) =>
        typeof rule.match === "string" ? mat.name.includes(rule.match) : rule.match.test(mat.name)
      );
      const settings = rules.reduce((acc, rule) => ({ ...acc, ...rule }), options);
      if (Array.isArray(settings.color)) mat.outlineColorFactor.setRGB(settings.color[0], settings.color[1], settings.color[2]);
      if (typeof settings.lightingMix === "number") mat.outlineLightingMixFactor = settings.lightingMix;
      if (typeof settings.widthPx === "number" && mat.outlineWidthMode && mat.outlineWidthMode !== "none") {
        mat.outlineWidthFactor = (2 * settings.widthPx) / referenceHeight;
      }
      mat.needsUpdate = true;
      touched += 1;
    }
  });

  return touched;
}

export function removeSylToon(root: Object3D) {
  let restored = 0;
  root.traverse((obj) => {
    const list = materialsOf(obj);
    for (const mat of list) {
      const state = mat.userData?.sylToon;
      if (!state?.saved) continue;
      mat.onBeforeCompile = state.saved.onBeforeCompile;
      mat.customProgramCacheKey = state.saved.customProgramCacheKey;
      mat.onBeforeRender = state.saved.onBeforeRender;
      delete mat.userData.sylToon;
      // A cached program skips onBeforeCompile and retains the old uniform
      // objects when this material returns to the same lighting mode.
      mat.dispose();
      mat.needsUpdate = true;
      restored += 1;
    }
  });
  return restored;
}

export function applySylToon(root: Object3D, options?: SylToonOptions) {
  const { config, preset, ...shared } = options ?? {};

  root.traverse((obj) => {
    const list = materialsOf(obj);
    for (const mat of list) {
      const values = config ? {
        ...(shared.values ?? {}),
        ...resolveSylToonValues(config, { preset, materialName: mat?.name }),
      } : shared.values;
      createSylToonMaterial(mat, { ...shared, values });
      const rig = (obj as SkinnedMesh).skeleton;
      const head = rig?.bones.findIndex(b => b.name === "J_Bip_C_Head");
      if (head >= 0 && mat.userData.sylToon) {
        mat.userData.sylToon.headY = rig.boneInverses[head].clone().invert().elements[13];
      }
    }
  });
  if (shared.outline) applySylToonOutline(root, shared.outline);
}

function setValue(uniform: Uniform | undefined, value: any) {
  if (!uniform) return;
  if (uniform.value?.isVector2) {
    uniform.value.set(value[0], value[1]);
  } else if (uniform.value?.isColor || uniform.value?.isVector3) {
    uniform.value.set(value[0], value[1], value[2]);
  } else if (uniform.value?.isVector4) {
    uniform.value.set(value[0], value[1], value[2], value[3]);
  } else {
    uniform.value = value;
  }
}

export function listSylToonMaterials(root: Object3D) {
  const names: string[] = [];
  root.traverse((obj) => {
    const list = materialsOf(obj);
    for (const mat of list) {
      if (!mat?.userData?.sylToon || !mat.name || names.includes(mat.name)) continue;
      names.push(mat.name);
    }
  });
  return names;
}

export function setSylToonValues(
  root: Object3D,
  values: Record<string, any>,
  options: { target?: string | null } = {}
) {
  const target = options.target ?? null;
  root.traverse((obj) => {
    const list = materialsOf(obj);
    for (const mat of list) {
      const state = mat.userData?.sylToon;
      if (!state) continue;
      if (target && mat.name !== target) continue;
      for (const [key, value] of Object.entries(values)) setValue(state.uniforms[key], value);
    }
  });
}

function valuesOf(uniforms: Record<string, Uniform>) {
  const out: Record<string, any> = {};
  for (const [key, uniform] of Object.entries(uniforms)) {
    if (key === "sylTime" || key === "sylResolution") continue;
    const value = uniform?.value;
    if (typeof value === "number") out[key] = Number(value.toFixed(4));
    else if (value?.isVector2) out[key] = [value.x, value.y];
    else if (value?.isVector3) out[key] = [value.x, value.y, value.z];
    else if (value?.isVector4) out[key] = [value.x, value.y, value.z, value.w];
  }
  return out;
}

function sameValue(a: any, b: any) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => Math.abs(item - b[i]) < 1e-4);
  return a === b;
}

/** Export the live material values in the same shape `syltoon.json` accepts. */
export function exportSylToonValues(root: Object3D) {
  const materials: { name: string; values: Record<string, any> }[] = [];
  root.traverse((obj) => {
    const list = materialsOf(obj);
    for (const mat of list) {
      const state = mat.userData?.sylToon;
      if (!state || !mat.name) continue;
      materials.push({ name: mat.name, values: valuesOf(state.uniforms) });
    }
  });
  if (!materials.length) return null;

  const defaults = materials[0].values;
  const overrides = materials
    .filter((entry) => Object.keys(defaults).some((key) => !sameValue(entry.values[key], defaults[key])))
    .map((entry) => ({ match: entry.name, values: entry.values }));

  return { version: 1, defaults, materials: overrides };
}

export function applySylToonPreset(root: Object3D, config: SylToonConfig | null | undefined, preset?: string) {
  if (!config) return 0;
  let touched = 0;
  root.traverse((obj) => {
    const list = materialsOf(obj);
    for (const mat of list) {
      const state = mat.userData?.sylToon;
      if (!state) continue;
      const values = resolveSylToonValues(config, { preset, materialName: mat.name });
      for (const [key, value] of Object.entries(values)) setValue(state.uniforms[key], value);
      touched += 1;
    }
  });
  return touched;
}

export function readSylToonValues(
  root: Object3D,
  keys: string[],
  options: { target?: string | null } = {}
) {
  const target = options.target ?? null;
  const out: Record<string, any> = {};
  root.traverse((obj) => {
    if (Object.keys(out).length === keys.length) return;
    const list = materialsOf(obj);
    for (const mat of list) {
      if (target && mat.name !== target) continue;
      const state = mat.userData?.sylToon;
      if (!state) continue;
      for (const key of keys) {
        if (out[key] != null) continue;
        const value = state.uniforms[key]?.value;
        if (value == null) continue;
        out[key] = Array.isArray(value) ? [...value] : (value.toArray ? value.toArray() : value);
      }
    }
  });
  return out;
}
