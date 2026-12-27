import { DataTexture, LinearFilter, Quaternion, RGFormat, Vector3 } from "three";
import type { DirectionalLight, Object3D } from "three";

// Thresholds in half-turns, drawn on Sylvia's face atlas. The cheek bows
// around the eye socket, then cuts in sharply under the cheekbone and jaw.
function faceThreshold(x: number, y: number) {
  const cheek = Math.max(0, 1 - Math.abs(y - 296) / 42);
  const jaw = Math.max(0, y - 336);
  const temple = Math.max(0, 235 - y);
  const boundary = x + 24 * cheek - .48 * jaw - .18 * temple;
  let angle = 78 + .44 * boundary;
  // A separate tapered nose shadow appears before the main cheek shadow.
  const nose = Math.abs((x + 7 + .42 * (y - 312)) / 8) + Math.abs((y - 312) / 10);
  angle = Math.min(angle, 24 + 46 * nose);
  return Math.round(Math.max(0, Math.min(.94, angle / 180)) * 255);
}

function makeFaceMap() {
  const size = 480;
  const bytes = new Uint8Array(size * size * 2);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const i = 2 * (row * size + col);
      const x = col + .5 - size / 2;
      bytes[i] = faceThreshold(x, row + .5);
      bytes[i + 1] = faceThreshold(-x, row + .5);
    }
  }
  const map = new DataTexture(bytes, size, size, RGFormat);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const celFaceMap = makeFaceMap();
export const celKey = { value: new Vector3() };
export const headKey = { value: new Vector3() };
const rotation = new Quaternion();

export function updateCelLight(head: Object3D | null, key: DirectionalLight) {
  celKey.value.subVectors(key.position, key.target.position).normalize();
  headKey.value.copy(celKey.value);
  if (head) headKey.value.applyQuaternion(head.getWorldQuaternion(rotation).invert());
}
