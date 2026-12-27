import * as THREE from "three";
import { normalizeMaterialBase } from "./setOutfit.ts";
import { loadTexture } from "./loadTexture.ts";

const SKIN = new Set(["N00_000_00_Face_00_SKIN", "N00_000_00_Body_00_SKIN"]);
const BODY = "N00_000_00_Body_00_SKIN";

const MARK = "col += rimMix * rim;";

const GLOSS = `
  float stocking = 0.0;
  #ifdef USE_MAP
    vec3 layers = texture2D(uStockingMask, mapUv).rgb;
    stocking = layers.r;
    if (uLiveLayers > 0.5) {
      col = mix(col, diffuseColor.rgb, 0.61 * layers.g);
      float sheen = pow(saturate(dot(normalize(normal), normalize(viewDir + vec3(0.28,0.18,0.0)))), 12.0);
      col += vec3(0.014, 0.013, 0.018) * sheen * layers.b;
    }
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
    #ifdef SYL_PORCELAIN
    // Shade from the smooth surface so the painted highlight stays coherent.
    vec3 skinNormal = normalize(nonPerturbedNormal);
    float alignment = saturate(dot(skinNormal, normalize(specL + v)));
    float edgeWidth = clamp(fwidth(alignment), 0.002, 0.035);
    float glint = smoothstep(0.974 - edgeWidth, 0.984 + edgeWidth, alignment);
    float sheen = pow(alignment, 23.0);
    float reflectedEdge = fres * smoothstep(0.18, 0.85, dot(skinNormal, specL));
    #ifdef SYL_FACE_PAINT
      vec3 highlight = vec3(0.36, 0.25, 0.21) * glint
                     + vec3(0.15, 0.085, 0.067) * sheen;
    #else
      vec3 highlight = vec3(0.53, 0.40, 0.34) * glint
                     + vec3(0.22, 0.13, 0.10) * sheen;
    #endif
    col += (highlight + vec3(0.075, 0.040, 0.039) * reflectedEdge) * bare;
    #else
    col += (vec3(1.0, 0.62, 0.58) * fres * 0.34 + vec3(1.0, 0.94, 0.9) * spec * 0.62) * bare;
    #endif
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

const liveMasks=new WeakMap<THREE.Material,THREE.Texture>();
export function setLayerMask(mat,texture:THREE.Texture|null){
  if(texture)liveMasks.set(mat,texture);else liveMasks.delete(mat);
  const uniform=mat.uniforms?.uStockingMask;
  if(mat.uniforms?.uLiveLayers)mat.uniforms.uLiveLayers.value=texture?1:0;
  if(uniform&&mat.userData.skinGloss)uniform.value=texture??mat.userData.skinGloss.originalMask;
}

function apply(mat, mask, enabled=true) {
  const current=mat.userData.skinGloss;
  if (current) {
    current.enabled.value = Number(enabled);
    current.originalMask=mask;
    if(mat.uniforms?.uSkinGloss)mat.uniforms.uSkinGloss.value=Number(enabled);
    if(mat.uniforms?.uStockingMask)mat.uniforms.uStockingMask.value=liveMasks.get(mat)??mask;
    return;
  }
  const saved = {
    enabled: { value: Number(enabled) },
    layers: { value: Number(liveMasks.has(mat)) },
    mask: { value: liveMasks.get(mat) ?? mask },
    originalMask: mask,
    onBeforeCompile: mat.onBeforeCompile,
    customProgramCacheKey: mat.customProgramCacheKey,
  };
  mat.userData.skinGloss = saved;
  mat.customProgramCacheKey = () => `${saved.customProgramCacheKey.call(mat)}|skinGloss`;
  mat.onBeforeCompile = (shader, renderer) => {
    saved.onBeforeCompile.call(mat, shader, renderer);
    shader.uniforms.uSkinGloss = saved.enabled;
    shader.uniforms.uLiveLayers = saved.layers;
    shader.uniforms.uStockingMask = saved.mask;
    shader.fragmentShader = shader.fragmentShader.replace(
      "uniform float parametricRimLiftFactor;",
      "uniform float parametricRimLiftFactor;\nuniform float uSkinGloss;\nuniform float uLiveLayers;\nuniform sampler2D uStockingMask;"
    );
    shader.fragmentShader = shader.fragmentShader.replace(MARK, GLOSS);
  };
  mat.needsUpdate = true;
}

const glossRequests = new WeakMap<THREE.Object3D, object>();

export async function setSkinGloss(root, enabled, textureBaseUrl = "/textures/") {
  if (!root) return;
  const request = {};
  glossRequests.set(root, request);
  const mask = enabled ? await loadMask(textureBaseUrl) : null;
  if (glossRequests.get(root) !== request) return;
  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isSkinnedMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!isSkin(mat)) continue;
      // Garment lighting is independent of the skin gloss switch.
      if (isBody(mat)) apply(mat, mask ?? blackMask, enabled);
      else apply(mat, blackMask, enabled);
    }
  });
}
