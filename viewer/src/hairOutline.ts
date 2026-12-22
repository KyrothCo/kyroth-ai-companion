import * as THREE from "three";
import { MToonMaterialLoaderPlugin } from "@pixiv/three-vrm";
import type { VRM } from "@pixiv/three-vrm";

const HAIR_NAME = /hair/i;
const OUTLINE_CLONE = /\(outline\)/i;
const HAIR_BACK = /hairback/i;

export type HairOutlineOptions = {
  enabled: boolean;
  widthPx: number;
  referenceHeight: number;
  frontScale: number;
  color: number[];
  lightingMix: number;
};

export const hairOutlineDefaults: HairOutlineOptions = {
  enabled: true,
  widthPx: 3.3,
  referenceHeight: 1080,
  frontScale: 0.8,
  color: [0.064, 0.031, 0.057],
  lightingMix: 0,
};

function isSurfaceHair(name: string | undefined) {
  if (!name || OUTLINE_CLONE.test(name)) return false;
  return HAIR_NAME.test(name);
}

type Parser = ConstructorParameters<typeof MToonMaterialLoaderPlugin>[0];

class HairOutlineMaterialPlugin extends MToonMaterialLoaderPlugin {
  options: HairOutlineOptions;

  constructor(parser: Parser, options: Partial<HairOutlineOptions> = {}) {
    super(parser);
    this.options = { ...hairOutlineDefaults, ...options };
  }

  async extendMaterialParams(materialIndex: number, materialParams: any) {
    const def = (this as any).parser?.json?.materials?.[materialIndex];
    const name: string = def?.name ?? materialParams?.name ?? "";
    const result = await super.extendMaterialParams(materialIndex, materialParams);
    const opts = this.options;
    if (!opts.enabled || !materialParams || !isSurfaceHair(name)) return result;

    const scale = HAIR_BACK.test(name) ? 1 : opts.frontScale;
    const [r, g, b] = opts.color;

    materialParams.outlineWidthMode = "screenCoordinates";
    materialParams.outlineWidthFactor = (2 * opts.widthPx * scale) / opts.referenceHeight;
    materialParams.outlineLightingMixFactor = opts.lightingMix;
    materialParams.outlineColorFactor = new THREE.Color(r, g, b);
    return result;
  }
}

export function createHairOutlinePlugin(parser: Parser, options?: Partial<HairOutlineOptions>) {
  return new HairOutlineMaterialPlugin(parser, options);
}

export function setHairOutline(vrm: VRM, options: Partial<HairOutlineOptions> = {}) {
  const opts = { ...hairOutlineDefaults, ...options };
  const factor = (2 * opts.widthPx) / opts.referenceHeight;
  const [r, g, b] = opts.color;
  let touched = 0;

  vrm.scene.traverse((obj) => {
    const material = (obj as THREE.Mesh).material;
    const materials = Array.isArray(material) ? material : [material];
    for (const mat of materials) {
      const m = mat as THREE.Material & { isMToonMaterial?: boolean; outlineWidthMode?: string; outlineWidthFactor?: number; outlineLightingMixFactor?: number; outlineColorFactor?: THREE.Color };
      if (!m?.isMToonMaterial || !isSurfaceHair(m.name)) continue;
      const scale = HAIR_BACK.test(m.name) ? 1 : opts.frontScale;
      m.outlineWidthMode = opts.enabled ? "screenCoordinates" : "none";
      m.outlineWidthFactor = opts.enabled ? factor * scale : 0;
      m.outlineLightingMixFactor = opts.lightingMix;
      m.outlineColorFactor?.set(r, g, b);
      touched += 1;
    }
  });

  return touched;
}
