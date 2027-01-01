import { Box3, Camera, Matrix4, Mesh, Object3D, Ray, Vector3 } from "three";

// Temporarily cut away foreground geometry without changing prop visibility.
// Test a corridor around the body, including the camera's near plane.
export function roomSightline(group: Object3D) {
  const items: {mesh: Mesh; matrix: Matrix4; box: Box3; hidden: boolean}[] = [];
  group.traverse(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.layers.isEnabled(0)) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    items.push({mesh, matrix:new Matrix4(), box:new Box3(), hidden:false});
  });
  const rays = [new Ray(), new Ray(), new Ray(), new Ray()];
  const hit = new Vector3();
  const distances = new Float32Array(rays.length);
  const box = new Box3();
  const heights = [0, .31, .68, 1.14];
  return (camera: Camera, face: Vector3) => {
    group.updateWorldMatrix(true,true);
    for (let i=0;i<rays.length;i++) {
      const ray=rays[i];
      ray.origin.copy(camera.position);
      ray.direction.subVectors(face,camera.position);
      ray.direction.y-=heights[i];
      distances[i]=Math.max(0,ray.direction.length()-.06);
      ray.direction.normalize();
    }
    for (const item of items) {
      const {mesh}=item;
      if (item.box.isEmpty() || !item.matrix.equals(mesh.matrixWorld)) {
        item.matrix.copy(mesh.matrixWorld);
        item.box.copy(mesh.geometry.boundingBox!).applyMatrix4(item.matrix);
      }
      // Keep the floor, rug and overhead surfaces intact.
      if (item.box.max.y < .15 || item.box.min.y > Math.max(camera.position.y,face.y)+.35) continue;
      box.copy(item.box).expandByScalar(item.hidden ? .32 : .24);
      let blocked=box.containsPoint(camera.position);
      for (let i=0;i<rays.length && !blocked;i++) {
        const ray=rays[i];
        blocked=!!ray.intersectBox(box,hit) && hit.distanceToSquared(ray.origin)<distances[i]**2;
      }
      if (blocked===item.hidden) continue;
      item.hidden=blocked;
      if (blocked) mesh.layers.disable(0);
      else mesh.layers.enable(0);
    }
  };
}
