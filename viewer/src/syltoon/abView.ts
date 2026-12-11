import * as THREE from "three";

export type AbViewOptions = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  source: THREE.Object3D;
};

export type AbView = { setEnabled: (value: unknown) => void; render: () => boolean; readonly enabled: boolean };

/**
 * Side-by-side A/B: left half renders stock MToon, right half renders the SylToon scene.
 * The stock copy shares the live skeleton/geometry, so both halves stay in pose.
 */
export function createAbView({ renderer, scene, camera, source }: AbViewOptions): AbView {
  let stock: THREE.Group | null = null;
  let enabled = false;

  function buildStock() {
    const clone = new THREE.Group();
    clone.name = "StockMToonCopy";
    clone.position.copy(source.position);
    clone.quaternion.copy(source.quaternion);
    clone.scale.copy(source.scale);
    for (const child of [...source.children]) {
      if (/lookAtQuaternionProxy/i.test(child.name ?? "")) continue;
      clone.add(child.clone(true));
    }
    clone.traverse((child) => {
      child.userData = {};
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const materials: THREE.Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const copies = materials.map((material) => {
        const copy = material.clone();
        if (copy.userData) copy.userData = {};
        copy.needsUpdate = true;
        return copy;
      });
      mesh.material = Array.isArray(mesh.material) ? copies : copies[0];
    });
    clone.visible = false;
    source.parent?.add(clone);
    return clone;
  }

  function dispose() {
    if (!stock) return;
    stock.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const materials: THREE.Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) material?.dispose();
    });
    stock.removeFromParent();
    stock = null;
  }

  function setEnabled(value: unknown) {
    enabled = Boolean(value);
    if (enabled && !stock) stock = buildStock();
    if (stock) stock.visible = false;
    source.visible = true;
    if (!enabled) dispose();
  }

  function render() {
    if (!enabled || !stock) return false;
    const width = renderer.domElement.clientWidth;
    const height = renderer.domElement.clientHeight;
    const half = Math.floor(width / 2);

    renderer.autoClear = false;
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, width, height);
    renderer.clear();

    source.visible = false;
    stock.visible = true;
    renderer.setScissor(0, 0, half, height);
    renderer.render(scene, camera);

    source.visible = true;
    stock.visible = false;
    renderer.setScissor(half, 0, width - half, height);
    renderer.render(scene, camera);

    renderer.setScissorTest(false);
    renderer.autoClear = true;
    return true;
  }

  return {
    setEnabled,
    render,
    get enabled() {
      return enabled;
    },
  };
}
