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
uniform vec2 uTexel;
uniform float uAmount;
varying vec2 vUv;

void main() {
  vec4 center = texture2D(tDiffuse, vUv);
  vec3 north = texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).rgb;
  vec3 south = texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y)).rgb;
  vec3 east = texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.0)).rgb;
  vec3 west = texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.0)).rgb;
  vec3 blurred = (north + south + east + west) * 0.25;
  vec3 color = clamp(center.rgb + (center.rgb - blurred) * uAmount, 0.0, 1.0);
  gl_FragColor = vec4(color, center.a);
}
`;

export class SharpenPass extends Pass {
  uniforms: {
    tDiffuse: { value: THREE.Texture | null };
    uTexel: { value: THREE.Vector2 };
    uAmount: { value: number };
  };
  material: THREE.ShaderMaterial;
  quad: FullScreenQuad;

  constructor({ amount = 0.25 }: { amount?: number } = {}) {
    super();
    this.uniforms = {
      tDiffuse: { value: null },
      uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
      uAmount: { value: amount },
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

  setAmount(value) {
    this.uniforms.uAmount.value = Math.max(0, Math.min(1.5, Number(value) || 0));
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.uTexel.value.set(1 / readBuffer.width, 1 / readBuffer.height);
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
