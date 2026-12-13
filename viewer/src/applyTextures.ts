import * as THREE from "three";
import { normalizeMaterialBase } from "./setOutfit.ts";
import { formatLoadError } from "./loadError.ts";
import { loadTexture } from "./loadTexture.ts";

export type TextureDef = {
  map?: string;
  shadeMultiply?: string;
  matcap?: string;
  rimMultiply?: string;
  outlineWidthMultiply?: string;
  emissive?: string;
  normalMap?: string;
};

export type TextureManifest = { model?: string; materials: Record<string, TextureDef> };
export type MaterialParamEntry = { params?: Record<string, unknown> };
export type MaterialParams = Record<string, MaterialParamEntry>;

export type TextureManagerConfig = {
  baseUrl?: string;
  manifest: TextureManifest;
  materialParams?: MaterialParams | null;
};

type TexturableMaterial = THREE.Material & {
  map?: THREE.Texture | null;
  emissiveMap?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  color?: THREE.Color;
  isMToonMaterial?: boolean;
  shadeMultiplyTexture?: THREE.Texture | null;
  matcapTexture?: THREE.Texture | null;
  rimMultiplyTexture?: THREE.Texture | null;
  outlineWidthMultiplyTexture?: THREE.Texture | null;
  shadeColorFactor?: THREE.Color;
  outlineColorFactor?: THREE.Color;
  matcapFactor?: THREE.Color;
  shadingToonyFactor?: number;
  shadingShiftFactor?: number;
  outlineWidthFactor?: number;
  uniforms?: Record<string, { value: unknown }>;
};

export function forEachModelMaterial(root: THREE.Object3D, fn: (mat: THREE.Material) => void) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh & { isSkinnedMesh?: boolean };
    if (!mesh.isSkinnedMesh && !mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat) fn(mat);
    }
  });
}

function configureClothTexture(tex: THREE.Texture) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
}

function applyMtoonParams(mat: TexturableMaterial, params?: Record<string, unknown>) {
  if (!mat.isMToonMaterial || !params) return;
  const p = params;
  if (p.baseColorFactor && mat.color?.set) {
    const [r, g, b] = p.baseColorFactor as number[];
    mat.color.set(r, g, b);
  }
  if (p.shadeColorFactor && mat.shadeColorFactor?.set) {
    const [r, g, b] = p.shadeColorFactor as number[];
    mat.shadeColorFactor.set(r, g, b);
  }
  if (p.outlineColorFactor && mat.outlineColorFactor?.set) {
    const [r, g, b] = p.outlineColorFactor as number[];
    mat.outlineColorFactor.set(r, g, b);
  }
  if (typeof p.shadingToonyFactor === "number") mat.shadingToonyFactor = p.shadingToonyFactor;
  if (typeof p.shadingShiftFactor === "number") mat.shadingShiftFactor = p.shadingShiftFactor;
  if (typeof p.outlineWidthFactor === "number") mat.outlineWidthFactor = p.outlineWidthFactor;
  if (p.matcapFactor && mat.matcapFactor?.set) {
    const [r, g, b] = p.matcapFactor as number[];
    mat.matcapFactor.set(r, g, b);
  }
}

export function createTextureManager(config: TextureManagerConfig) {
  const baseUrl = config.baseUrl ?? "/textures/";
  const loader = new THREE.TextureLoader();
  const cache = new Map<string, THREE.Texture>();
  let manifest = config.manifest;
  let materialParams: MaterialParams | null = config.materialParams ?? null;
  let revision = 0;

  async function loadFile(relativePath: string): Promise<THREE.Texture> {
    const key = `${revision}:${relativePath}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const url = `${String(baseUrl).replace(/\/?$/, "/")}${encodeURI(relativePath)}?v=${revision}`;
    try {
      const tex = await loadTexture(loader, url);
      configureClothTexture(tex);
      cache.set(key, tex);
      return tex;
    } catch (err) {
      throw new Error(`${relativePath}: ${formatLoadError(err)}`);
    }
  }

  async function applyDefToMaterial(
    mat: TexturableMaterial,
    def: TextureDef,
    params?: Record<string, unknown>
  ) {
    if (def.map) {
      const map = await loadFile(def.map);
      mat.map = map;
      if (mat.uniforms?.map) mat.uniforms.map.value = map;
    }
    if (def.shadeMultiply && mat.isMToonMaterial) {
      const shade = await loadFile(def.shadeMultiply);
      mat.shadeMultiplyTexture = shade;
      if (mat.uniforms?.shadeMultiplyTexture) {
        mat.uniforms.shadeMultiplyTexture.value = shade;
      }
    }
    if (def.matcap && mat.isMToonMaterial) {
      const mc = await loadFile(def.matcap);
      mat.matcapTexture = mc;
      if (mat.uniforms?.matcapTexture) mat.uniforms.matcapTexture.value = mc;
    }
    if (def.rimMultiply && mat.isMToonMaterial) {
      const t = await loadFile(def.rimMultiply);
      mat.rimMultiplyTexture = t;
      if (mat.uniforms?.rimMultiplyTexture) mat.uniforms.rimMultiplyTexture.value = t;
    }
    if (def.outlineWidthMultiply && mat.isMToonMaterial) {
      const t = await loadFile(def.outlineWidthMultiply);
      mat.outlineWidthMultiplyTexture = t;
      if (mat.uniforms?.outlineWidthMultiplyTexture) {
        mat.uniforms.outlineWidthMultiplyTexture.value = t;
      }
    }
    if (def.emissive) {
      const t = await loadFile(def.emissive);
      mat.emissiveMap = t;
      if (mat.uniforms?.emissiveMap) mat.uniforms.emissiveMap.value = t;
    }
    if (def.normalMap) {
      const nm = await loadFile(def.normalMap);
      mat.normalMap = nm;
      if (mat.uniforms?.normalMap) mat.uniforms.normalMap.value = nm;
    }
    applyMtoonParams(mat, params);
    if (mat.map && !params?.baseColorFactor && mat.color?.set) {
      mat.color.set(1, 1, 1);
    }
    mat.needsUpdate = true;
  }

  /**
   * Re-apply manifest PNGs to every matching material (including hidden wardrobe pieces).
   */
  async function applyAll(root: THREE.Object3D, opts: { bases?: string[] } = {}) {
    const only = opts.bases ? new Set(opts.bases) : null;
    const jobs: { base: string; mat: TexturableMaterial; def: TextureDef; params?: Record<string, unknown> }[] = [];
    forEachModelMaterial(root, (mat) => {
      const base = normalizeMaterialBase(mat.name);
      if (only && !only.has(base)) return;
      const def = manifest.materials[base];
      if (!def) return;
      if (mat.name?.includes("(Outline)") && jobs.some((j) => j.base === base)) return;
      const paramEntry = materialParams?.[base];
      jobs.push({ base, mat, def, params: paramEntry?.params });
    });
    const results = await Promise.allSettled(
      jobs.map(({ mat, def, params }) => applyDefToMaterial(mat, def, params))
    );
    const failed: string[] = [];
    results.forEach((r, i) => {
      if (r.status === "rejected") {
        failed.push(`${jobs[i].base}: ${formatLoadError(r.reason)}`);
      }
    });
    return { applied: results.filter((r) => r.status === "fulfilled").length, failed };
  }

  function clearCache() {
    for (const tex of cache.values()) tex.dispose();
    cache.clear();
    revision += 1;
  }

  function setManifest(next: TextureManifest) {
    manifest = next;
    clearCache();
  }

  function setMaterialParams(next: { materials?: MaterialParams } | MaterialParams) {
    materialParams = (next as { materials?: MaterialParams })?.materials ?? (next as MaterialParams);
  }

  function audit(root: THREE.Object3D) {
    const report: {
      base: string;
      name: string;
      hasMap: boolean;
      hasShade: boolean;
      visible: boolean;
      inManifest: boolean;
    }[] = [];
    forEachModelMaterial(root, (mat) => {
      const m = mat as TexturableMaterial;
      const base = normalizeMaterialBase(m.name);
      if (!manifest.materials[base]) return;
      if (report.some((r) => r.base === base && !m.name.includes("Outline"))) return;
      report.push({
        base,
        name: m.name,
        hasMap: !!m.map,
        hasShade: !!(m.isMToonMaterial && m.shadeMultiplyTexture),
        visible: m.visible,
        inManifest: true,
      });
    });
    return report;
  }

  return {
    applyAll,
    setManifest,
    audit,
    setMaterialParams,
  };
}
