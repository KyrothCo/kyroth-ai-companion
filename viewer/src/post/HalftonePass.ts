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
uniform vec2 uResolution;
uniform float uCell;
uniform float uRatio;
uniform float uContrast;
uniform vec3 uBackground;
varying vec2 vUv;

void main() {
  vec2 cellPx = vec2(uCell * uRatio);
  vec2 px = vUv * uResolution;
  vec2 cell = floor(px / cellPx);
  vec2 local = fract(px / cellPx);
  vec2 center = (cell + 0.5) * cellPx / uResolution;

  vec3 base = texture2D(tDiffuse, center).rgb;
  float luma = dot(base, vec3(0.299, 0.587, 0.114));
  luma = clamp((luma - 0.5) * uContrast + 0.5, 0.0, 1.0);

  vec2 p = local - 0.5;
  float radius = sqrt(luma) * 0.55;
  float dist = length(p);
  float aa = 1.5 / (cellPx.x);
  float dotMask = 1.0 - smoothstep(radius - aa, radius + aa, dist);

  vec3 color = mix(uBackground, base, dotMask);
  gl_FragColor = vec4(color, 1.0);
}
`;

export class HalftonePass extends Pass {
  uniforms: {
    tDiffuse: { value: THREE.Texture | null };
    uResolution: { value: THREE.Vector2 };
    uCell: { value: number };
    uRatio: { value: number };
    uContrast: { value: number };
    uBackground: { value: THREE.Color };
  };
  material: THREE.ShaderMaterial;
  quad: FullScreenQuad;

  constructor({ cell = 8, contrast = 1.1, background = "#07080b" }: { cell?: number; contrast?: number; background?: string } = {}) {
    super();
    this.uniforms = {
      tDiffuse: { value: null },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uCell: { value: cell },
      uRatio: { value: 1 },
      uContrast: { value: contrast },
      uBackground: { value: new THREE.Color(background) },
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

  setCell(value) {
    this.uniforms.uCell.value = Math.max(4, Math.min(24, Number(value) || 8));
  }

  setContrast(value) {
    this.uniforms.uContrast.value = Math.max(0.5, Math.min(2.5, Number(value) || 1.1));
  }

  setPixelRatio(value) {
    this.uniforms.uRatio.value = Math.max(1, Math.min(3, Number(value) || 1));
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.uResolution.value.set(readBuffer.width, readBuffer.height);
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
