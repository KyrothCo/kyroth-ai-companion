import { Color, DataTexture, LinearFilter, Quaternion, RGFormat, Vector3 } from "three";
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

// Light deltas are relative to the studio rig baked into the cel palette.
const studioKey = new Color(0xc9d9ff).lerp(new Color(0xffd9b8), .75);
const studioFill = new Vector3().setFromSphericalCoords(1,77*Math.PI/180,-117*Math.PI/180);
export const celRig = {
  rigKey: { value: new Vector3() },
  rigFill: { value: new Vector3() },
  rigFillBase: { value: studioFill },
  rigBack: { value: new Vector3() }
};
export function updateCelLight(head: Object3D | null, key: DirectionalLight, fill?: DirectionalLight, rim?: DirectionalLight) {
  const gain = key.intensity / (Math.PI * .8);
  celRig.rigKey.value.set(key.color.r * gain - studioKey.r, key.color.g * gain - studioKey.g, key.color.b * gain - studioKey.b);
  if (fill) celRig.rigFill.value.subVectors(fill.position,fill.target.position).normalize()
    .multiplyScalar(fill.visible ? fill.intensity/(Math.PI*.28) : 0);
  else celRig.rigFill.value.copy(studioFill);
  if (rim) celRig.rigBack.value.subVectors(rim.position,rim.target.position).normalize()
    .multiplyScalar(rim.visible ? rim.intensity/(Math.PI*.6) : 0);
  else celRig.rigBack.value.set(0,0,0);
  celKey.value.subVectors(key.position, key.target.position).normalize();
  headKey.value.copy(celKey.value);
  if (head) headKey.value.applyQuaternion(head.getWorldQuaternion(rotation).invert());
}
