import * as THREE from "three";

const HULL_NAME = /syloutline$/i;

export type OutlineHullOptions = {
  enabled?: boolean;
  widthPx?: number;
  color?: number[];
  skipTransparent?: boolean;
};

export type OutlineHull = {
  count: number;
  sync: (renderer?: THREE.WebGLRenderer) => void;
  setWidth: (widthPx: number) => void;
  dispose: () => void;
};

const defaults = {
  enabled: true,
  widthPx: 1.4,
  color: [0.05, 0.04, 0.06],
  skipTransparent: true,
};

function makeMaterial(color: number[], widthPx: number, resolution: THREE.Vector2) {
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(color[0], color[1], color[2], THREE.SRGBColorSpace),
    side: THREE.BackSide,
    depthWrite: true,
    toneMapped: false,
  });
  material.name = "SylOutlineHull";
  material.userData.sylHull = { widthPx, resolution };

  material.onBeforeCompile = (shader) => {
    shader.uniforms.sylHullWidth = { value: widthPx };
    shader.uniforms.sylHullResolution = { value: resolution };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float sylHullWidth;\nuniform vec2 sylHullResolution;"
      )
      .replace(
        "#include <project_vertex>",
        `vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_BATCHING
          mvPosition = batchingMatrix * mvPosition;
        #endif
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        #if defined( USE_ENVMAP ) || defined( USE_SKINNING )
          vec3 sylHullNormal = normalize( normalMatrix * objectNormal );
        #else
          vec3 sylHullNormal = normalize( normalMatrix * normal );
        #endif
        float sylHullScale = 2.0 * max( -mvPosition.z, 0.0 ) / max( sylHullResolution.y * projectionMatrix[1][1], 1.0e-4 );
        mvPosition.xyz += sylHullNormal * sylHullWidth * sylHullScale;
        gl_Position = projectionMatrix * mvPosition;`
      );
  };
  material.customProgramCacheKey = () => "sylOutlineHull";
  return material;
}

function shouldHull(
  mesh: THREE.Object3D | undefined,
  options: typeof defaults
): mesh is THREE.Mesh {
  const m = mesh as THREE.Mesh | undefined;
  if (!m?.isMesh) return false;
  if (HULL_NAME.test(m.name ?? "")) return false;
  if (m.visible === false) return false;
  const material = m.material as THREE.Material;
  if (material?.visible === false) return false;
  if (options.skipTransparent) {
    const mat = material as THREE.Material & { transparent?: boolean; alphaTest?: number; opacity?: number };
    if (mat?.transparent || (mat?.alphaTest ?? 0) > 0 || (mat?.opacity ?? 1) < 1) return false;
  }
  if (!m.geometry?.attributes?.normal) return false;
  return true;
}

/**
 * Runtime inverted-hull outline for a loaded VRM (no extra meshes in the file needed).
 */
export function setOutlineHull(root: THREE.Object3D, options: OutlineHullOptions = {}): OutlineHull {
  const opts = { ...defaults, ...options };
  const resolution = new THREE.Vector2(1, 1);
  const material = makeMaterial(opts.color ?? defaults.color, opts.widthPx ?? defaults.widthPx, resolution);
  const entries: { hull: THREE.Mesh; source: THREE.Mesh }[] = [];

  const remove = () => {
    for (const entry of entries) entry.hull.removeFromParent();
    entries.length = 0;
    material.dispose();
  };

  remove();
  if (!opts.enabled) {
    return { count: 0, sync() {}, setWidth() {}, dispose() {} };
  }

  root.traverse((obj) => {
    if (!shouldHull(obj, opts)) return;
    const hull = obj.clone() as THREE.Mesh;
    hull.name = `${obj.name} (SylOutline)`;
    hull.material = material;
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.renderOrder = -1;
    hull.frustumCulled = obj.frustumCulled;
    const skinnedHull = hull as THREE.SkinnedMesh;
    const skinnedSource = obj as THREE.SkinnedMesh;
    if (skinnedHull.isSkinnedMesh && skinnedSource.skeleton) {
      skinnedHull.bind(skinnedSource.skeleton, skinnedSource.bindMatrix);
    }
    obj.parent?.add(hull);
    entries.push({ hull, source: obj });
  });

  return {
    count: entries.length,
    sync(renderer?: THREE.WebGLRenderer) {
      if (renderer) {
        renderer.getSize(resolution);
        resolution.multiplyScalar(renderer.getPixelRatio());
      }
      for (const entry of entries) {
        const material = entry.source.material as THREE.Material;
        entry.hull.visible = entry.source.visible && material?.visible !== false;
      }
    },
    setWidth(widthPx: number) {
      material.userData.sylHull.widthPx = widthPx;
      material.needsUpdate = true;
    },
    dispose: remove,
  };
}
