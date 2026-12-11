import * as THREE from "three";
import { normalizeMaterialBase } from "./setOutfit.ts";
import { loadTexture } from "./loadTexture.ts";

const SKIN = new Set(["N00_000_00_Face_00_SKIN", "N00_000_00_Body_00_SKIN"]);
const BODY = "N00_000_00_Body_00_SKIN";

const MARK = "col += rimMix * rim;";

const GLOSS = `
  float stocking = 0.0;
  #ifdef USE_MAP
    stocking = texture2D(uStockingMask, mapUv).r;
  #endif
  float bare = 1.0 - stocking;
  col += rimMix * rim * mix(1.0, bare, step(0.5, uSkinGloss));
  if (uSkinGloss > 0.5) {
    vec3 n = normalize(normal);
    vec3 v = normalize(viewDir);
    float ndv = saturate(dot(n, v));
    float fres = pow(1.0 - ndv, 3.0);
    vec3 specL = normalize(vec3(0.22, 0.72, 1.0));
    float spec = pow(saturate(dot(n, normalize(specL + v))), 56.0);
    col += (vec3(1.0, 0.62, 0.58) * fres * 0.34 + vec3(1.0, 0.94, 0.9) * spec * 0.62) * bare;
  }
`;

const blackMask = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
blackMask.flipY = false;
blackMask.colorSpace = THREE.NoColorSpace;
blackMask.needsUpdate = true;

/** @type {Promise<THREE.Texture> | null} */
let maskPromise = null;

function isSkin(mat) {
  if (!mat?.isMToonMaterial) return false;
  if (/outline/i.test(mat.name ?? "")) return false;
  return SKIN.has(normalizeMaterialBase(mat.name));
}

function isBody(mat) {
  return normalizeMaterialBase(mat.name) === BODY;
}

function loadMask(textureBaseUrl) {
  if (!maskPromise) {
    const base = textureBaseUrl.endsWith("/") ? textureBaseUrl : `${textureBaseUrl}/`;
    const loader = new THREE.TextureLoader();
    maskPromise = loadTexture(loader, `${base}masks/body-stocking.png`).then((tex) => {
      tex.flipY = false;
      tex.colorSpace = THREE.NoColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      return tex;
    });
  }
  return maskPromise;
}

function apply(mat, mask) {
  if (mat.userData.skinGloss) return;
  const saved = {
    onBeforeCompile: mat.onBeforeCompile,
    customProgramCacheKey: mat.customProgramCacheKey,
  };
  mat.userData.skinGloss = saved;
  mat.customProgramCacheKey = () => `${saved.customProgramCacheKey.call(mat)}|skinGloss`;
  mat.onBeforeCompile = (shader, renderer) => {
    saved.onBeforeCompile.call(mat, shader, renderer);
    shader.uniforms.uSkinGloss = { value: 1 };
    shader.uniforms.uStockingMask = { value: mask };
    shader.fragmentShader = shader.fragmentShader.replace(
      "uniform float parametricRimLiftFactor;",
      "uniform float parametricRimLiftFactor;\nuniform float uSkinGloss;\nuniform sampler2D uStockingMask;"
    );
    shader.fragmentShader = shader.fragmentShader.replace(MARK, GLOSS);
  };
  mat.needsUpdate = true;
}

function clear(mat) {
  const saved = mat.userData.skinGloss;
  if (!saved) return;
  mat.onBeforeCompile = saved.onBeforeCompile;
  mat.customProgramCacheKey = saved.customProgramCacheKey;
  delete mat.userData.skinGloss;
  mat.needsUpdate = true;
}

export async function setSkinGloss(root, enabled, textureBaseUrl = "/textures/") {
  if (!root) return;
  const mask = enabled ? await loadMask(textureBaseUrl) : null;
  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isSkinnedMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!isSkin(mat)) continue;
      if (enabled) apply(mat, isBody(mat) ? mask : blackMask);
      else clear(mat);
    }
  });
}
