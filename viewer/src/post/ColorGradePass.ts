import * as THREE from "three";
import { Pass, FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

const VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = `
uniform sampler2D tDiffuse;
uniform float uSaturation;
uniform float uContrast;
uniform float uVibrance;
varying vec2 vUv;

void main() {
  vec4 texel = texture2D(tDiffuse, vUv);
  vec3 color = texel.rgb;
  float luma = dot(color, vec3(0.299, 0.587, 0.114));

  float maxc = max(max(color.r, color.g), color.b);
  float minc = min(min(color.r, color.g), color.b);
  float sat = maxc - minc;
  float vibrance = mix(uVibrance, 1.0, sat);

  color = mix(vec3(luma), color, uSaturation * vibrance);
  color = (color - 0.5) * uContrast + 0.5;
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), texel.a);
}
`;

export class ColorGradePass extends Pass {
  uniforms: {
    tDiffuse: { value: THREE.Texture | null };
    uSaturation: { value: number };
    uContrast: { value: number };
    uVibrance: { value: number };
  };
  material: THREE.ShaderMaterial;
  quad: FullScreenQuad;

  constructor({ saturation = 1.12, contrast = 1.04, vibrance = 1.2 }: { saturation?: number; contrast?: number; vibrance?: number } = {}) {
    super();
    this.uniforms = {
      tDiffuse: { value: null },
      uSaturation: { value: saturation },
      uContrast: { value: contrast },
      uVibrance: { value: vibrance },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  setSaturation(value) {
    this.uniforms.uSaturation.value = Number(value);
  }

  setContrast(value) {
    this.uniforms.uContrast.value = Number(value);
  }

  setVibrance(value) {
    this.uniforms.uVibrance.value = Number(value);
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
      this.quad.render(renderer);
    } else {
      renderer.setRenderTarget(writeBuffer);
      if (this.clear) renderer.clear();
      this.quad.render(renderer);
    }
  }

  dispose() {
    this.material.dispose();
    this.quad.dispose();
  }
}
