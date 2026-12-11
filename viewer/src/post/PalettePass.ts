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
uniform float uLevels;
uniform float uDither;
varying vec2 vUv;

float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}

float bayer4(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}

void main() {
  vec3 color = texture2D(tDiffuse, vUv).rgb;
  vec2 px = vUv * uResolution;
  float dither = (bayer4(px) - 0.5) * uDither / max(uLevels - 1.0, 1.0);
  color = floor(clamp(color + dither, 0.0, 1.0) * (uLevels - 1.0) + 0.5) / (uLevels - 1.0);
  gl_FragColor = vec4(color, 1.0);
}
`;

export class PalettePass extends Pass {
  uniforms: {
    tDiffuse: { value: THREE.Texture | null };
    uResolution: { value: THREE.Vector2 };
    uLevels: { value: number };
    uDither: { value: number };
  };
  material: THREE.ShaderMaterial;
  quad: FullScreenQuad;

  constructor({ levels = 4, dither = 1 }: { levels?: number; dither?: number } = {}) {
    super();
    this.uniforms = {
      tDiffuse: { value: null },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uLevels: { value: levels },
      uDither: { value: dither },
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

  setLevels(value) {
    this.uniforms.uLevels.value = Math.max(2, Math.min(8, Number(value) || 4));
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
