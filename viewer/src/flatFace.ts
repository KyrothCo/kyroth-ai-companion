import { Material, Mesh, Object3D, Vector4 } from "three";

// One animated pivot for every layer, including separate iris and outline draws.
const pivot = { value: new Vector4(0, 0, 0, 0) };
const installed = new WeakSet<Material>();

export function updateFlatFace(head: Object3D | null, enabled: boolean) {
  pivot.value.w = 0;
  if (!enabled || !head) return;
  head.updateWorldMatrix(true, false);
  const m = head.matrixWorld.elements;
  pivot.value.set(m[12], m[13] + 0.055, m[14], .965);
}

const correction = (body: boolean) => `
  if (sylPortrait.w > 0.0 && projectionMatrix[2][3] < 0.0) {
    vec3 center = (viewMatrix * vec4(sylPortrait.xyz, 1.0)).xyz;
    float distanceToHead = -center.z;
    vec3 offset = (modelMatrix * vec4(transformed, 1.0)).xyz - sylPortrait.xyz;
    float weight = sylPortrait.w;
    ${body ? "weight *= smoothstep(1.58, 1.64, position.y);" : ""}
    weight *= smoothstep(-0.15, -0.075, offset.y);
    // Compress along the ray through the head, retaining depth order and
    // keeping off-centre portraits anchored. Leave orthographic passes alone.
    if (distanceToHead > 0.12 && weight > 0.0) {
      float shift = (distanceToHead - 0.035 - gl_Position.w) * weight;
      // Reproject only the screen coordinates. Changing depth as well
      // lets the scalp overtake hair wherever their blend weights differ.
      vec2 projected = gl_Position.xy + (projectionMatrix * vec4(center, 1.0)).xy * (shift / distanceToHead);
      gl_Position.xy = projected * (gl_Position.w / max(gl_Position.w + shift, 0.001));
    }
  }
`;

export function installPortraitMaterial(material: Material) {
  if (installed.has(material)) return;
  installed.add(material);
  // Only the neck of the body mesh should follow the face, even during raised-arm poses.
  const body = /body.*skin/i.test(material.name);
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.customProgramCacheKey = () => key.call(material) + (body ? "|portraitBody3" : "|portrait3");
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    const source = shader.vertexShader;
    const end = source.lastIndexOf("}");
    if (end < 0 || !source.includes("transformed")) return;
    shader.uniforms.sylPortrait = pivot;
    shader.vertexShader = "uniform vec4 sylPortrait;\n" + source.slice(0, end) +
      correction(body) + source.slice(end);
  };
  material.needsUpdate = true;
}

export function installFlatFace(root: Object3D) {
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    for (const mat of [node.material].flat()) {
      if (/face|eye|hair|skin|glasses|mouth|brow|lash/i.test(mat.name)) installPortraitMaterial(mat);
    }
  });
}
