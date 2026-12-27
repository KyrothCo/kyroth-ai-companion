/**
 * ASCII post-process pass.
 * Atlases/architecture: AcerolaFX_ASCII.fx (MIT) — 8x8 fill/edge glyph strips.
 * Cell analysis (mask-weighted 3x4 subsamples, structure tensor with energy +
 * coherence, 4-axis eigenvector direction, histogram auto-levels): afterglyph
 * (MIT, github.com/winchxyz/afterglyph), computed in two cell-resolution
 * sub-passes instead of on the CPU.
 */
import * as THREE from "three";
import { Pass, FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import fillAtlasUrl from "./atlas/fillASCII.png?url";
import edgesAtlasUrl from "./atlas/edgesASCII.png?url";

export const VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Per-cell masked average over 3x4 subsamples -> rgb colour, a = luma.
export const ANALYSIS_A = `
uniform sampler2D tDiffuse;
uniform sampler2D uDepth;
uniform float uHasDepth;
uniform vec2 uSourceRes;
uniform vec2 uGridSize;
uniform vec2 uCellPx;
varying vec2 vUv;

float lumaOf(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float maskAt(vec2 uv) {
  if (uHasDepth < 0.5) return 1.0;
  return 1.0 - smoothstep(0.995, 1.0, texture2D(uDepth, uv).x);
}

void main() {
  vec2 cell = floor(vUv * uGridSize);
  vec2 basePx = cell * uCellPx;
  vec3 colW = vec3(0.0);
  vec3 colU = vec3(0.0);
  float lW = 0.0;
  float lU = 0.0;
  float wPrev = 0.0;
  for (int j = 0; j < 4; j++) {
    for (int i = 0; i < 3; i++) {
      vec2 sp = vec2((float(i) + 0.5) / 3.0, (float(j) + 0.5) / 4.0);
      vec2 uv = (basePx + sp * uCellPx) / uSourceRes;
      vec3 c = texture2D(tDiffuse, uv).rgb;
      float m = maskAt(uv);
      float l = lumaOf(c);
      colW += c * m;
      lW += l * m;
      wPrev += m;
      colU += c;
      lU += l;
    }
  }
  float w = wPrev;
  vec3 col = w > 0.001 ? colW / w : colU / 12.0;
  float lum = w > 0.001 ? lW / w : lU / 12.0;
  gl_FragColor = vec4(col, lum);
}
`;

// Per-cell structure tensor from subsample gradients -> rgb = Jxx/Jyy/Jxy, a = coverage.
export const ANALYSIS_B = `
uniform sampler2D tDiffuse;
uniform sampler2D uDepth;
uniform float uHasDepth;
uniform vec2 uSourceRes;
uniform vec2 uGridSize;
uniform vec2 uCellPx;
varying vec2 vUv;

float lumaOf(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float maskAt(vec2 uv) {
  if (uHasDepth < 0.5) return 1.0;
  return 1.0 - smoothstep(0.995, 1.0, texture2D(uDepth, uv).x);
}
float lumaAt(vec2 uv) { return lumaOf(texture2D(tDiffuse, uv).rgb); }

void main() {
  vec2 cell = floor(vUv * uGridSize);
  vec2 basePx = cell * uCellPx;
  vec2 stepUv = vec2(uCellPx.x / 3.0, uCellPx.y / 4.0) / uSourceRes;
  float jxx = 0.0;
  float jyy = 0.0;
  float jxy = 0.0;
  float cov = 0.0;
  for (int j = 0; j < 4; j++) {
    for (int i = 0; i < 3; i++) {
      vec2 sp = vec2((float(i) + 0.5) / 3.0, (float(j) + 0.5) / 4.0);
      vec2 uv = (basePx + sp * uCellPx) / uSourceRes;
      float m0 = maskAt(uv);
      cov += m0;
      if (m0 > 0.001) {
        float gx = (lumaAt(uv + vec2(stepUv.x, 0.0)) - lumaAt(uv - vec2(stepUv.x, 0.0)))
          * maskAt(uv + vec2(stepUv.x, 0.0)) * maskAt(uv - vec2(stepUv.x, 0.0));
        float gy = (lumaAt(uv + vec2(0.0, stepUv.y)) - lumaAt(uv - vec2(0.0, stepUv.y)))
          * maskAt(uv + vec2(0.0, stepUv.y)) * maskAt(uv - vec2(0.0, stepUv.y));
        jxx += gx * gx;
        jyy += gy * gy;
        jxy += gx * gy;
      }
    }
  }
  gl_FragColor = vec4(jxx / 12.0, jyy / 12.0, jxy / 12.0, cov / 12.0);
}
`;

const FRAGMENT = `
uniform sampler2D uFill;
uniform sampler2D uEdges;
uniform sampler2D uAnalysisA;
uniform sampler2D uAnalysisB;
uniform vec2 uResolution;
uniform vec2 uGridSize;
uniform vec2 uCellPx;
uniform float uDither;
uniform float uCrt;
uniform float uVignette;
uniform float uBlackPoint;
uniform float uExposure;
uniform float uAttenuation;
uniform float uInvert;
uniform float uUseEdges;
uniform float uEdgeThreshold;
uniform float uBlend;
uniform vec3 uAsciiColor;
uniform vec3 uBackground;
uniform float uAutoLevels;
uniform float uLevelLo;
uniform float uLevelHi;
varying vec2 vUv;

const float PI = 3.14159265;

float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}

float bayer4(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}

void main() {
  vec2 cell = floor(vUv * uGridSize);
  vec2 local = fract(vUv * uGridSize);
  vec2 cellUV = (cell + 0.5) / uGridSize;

  vec4 dataA = texture2D(uAnalysisA, cellUV);
  vec3 base = dataA.rgb;
  float luma = dataA.a;

  // 3x3 smoothing of the structure tensor (centre weight 1, neighbours 0.5).
  vec3 J = vec3(0.0);
  float jw = 0.0;
  float coverage = 0.0;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      float wgt = (dx == 0 && dy == 0) ? 1.0 : 0.5;
      vec4 B = texture2D(uAnalysisB, (cell + vec2(float(dx), float(dy)) + 0.5) / uGridSize);
      J += B.rgb * wgt;
      jw += wgt;
      if (dx == 0 && dy == 0) coverage = B.a;
    }
  }
  J /= jw;

  if (coverage < 0.3) { gl_FragColor = vec4(uBackground, 1.0); return; }

  float Ln;
  if (uAutoLevels > 0.5) {
    Ln = clamp((luma - uLevelLo) / max(uLevelHi - uLevelLo, 1e-4), 0.0, 1.0);
  } else {
    Ln = clamp((luma - uBlackPoint) / max(1.0 - uBlackPoint, 1e-4) * uExposure, 0.0, 1.0);
  }

  float glyph = 0.0;
  bool drawn = false;

  if (uUseEdges > 0.5) {
    float tr = J.x + J.y;
    float df = J.x - J.y;
    float en = clamp(sqrt(max(tr, 0.0)) * 9.0, 0.0, 1.0);
    float coh = tr > 1e-7 ? clamp(sqrt(df * df + 4.0 * J.z * J.z) / tr, 0.0, 1.0) : 0.0;
    float thr = clamp(uEdgeThreshold, 0.05, 1.0);
    float intensity = 0.0;
    if (en > thr && coh > 0.42) intensity = 0.38 + 0.62 * Ln;
    else if (en > thr * 0.4 && coh > 0.45 && Ln < 0.8) intensity = 0.13 + 0.7 * Ln;
    if (intensity > 0.0) {
      float ang = 0.5 * atan(2.0 * J.z, df) + PI * 0.5;
      float qf = floor(ang / (PI * 0.25) + 0.5);
      int q = int(mod(qf, 4.0));
      float slot = q == 0 ? 2.0 : q == 1 ? 4.0 : q == 2 ? 1.0 : 3.0;
      float x = slot * 8.0 + local.x * 8.0;
      glyph = texture2D(uEdges, vec2(x / 40.0, local.y)).r * intensity;
      drawn = true;
    }
  }

  if (!drawn) {
    float qv = pow(Ln, uAttenuation);
    if (uInvert > 0.5) qv = 1.0 - qv;
    if (uDither > 0.5) {
      vec2 px = vUv * uResolution;
      qv = clamp(qv + (bayer4(px / uCellPx) - 0.5) * 0.1, 0.0, 1.0);
    }
    float index = max(0.0, floor(qv * 10.0) - 1.0);
    float x = index * 8.0 + local.x * 8.0;
    glyph = texture2D(uFill, vec2(x / 80.0, local.y)).r;
  }

  float baseLuma = dot(base, vec3(0.299, 0.587, 0.114));
  vec3 vivid = clamp(mix(vec3(baseLuma), base, 1.8) * 1.15, 0.0, 1.0);
  vec3 ink = mix(uAsciiColor, vivid, uBlend);
  vec3 color = mix(uBackground, ink, glyph);
  if (uCrt > 0.5) {
    float scan = cos(3.14159265 * floor(vUv.y * uResolution.y));
    color *= 0.85 + 0.15 * scan;
  }
  vec2 offset = vUv * 2.0 - 1.0;
  color *= 1.0 - uVignette * smoothstep(0.05, 1.65, dot(offset,offset));
  gl_FragColor = vec4(color, 1.0);
}
`;

export type AsciiConfig = {
  cellSize?: number;
  pixelRatio?: number;
  cellAspect?: number;
  dither?: boolean;
  crt?: boolean;
  vignette?: number;
  blackPoint?: number;
  exposure?: number;
  attenuation?: number;
  invert?: boolean;
  edges?: boolean;
  edgeThreshold?: number;
  color?: boolean;
  asciiColor?: string;
  background?: string;
  autoLevels?: boolean;
};

type Uniform = { value: any };

function halfToFloat(h: number) {
  const sign = (h >> 15) & 1, exp = (h >> 10) & 0x1f, frac = h & 0x3ff;
  if (exp === 0) return (sign ? -1 : 1) * (frac / 1024) * Math.pow(2, -14);
  if (exp === 31) return frac ? NaN : sign ? -Infinity : Infinity;
  return (sign ? -1 : 1) * Math.pow(2, exp - 15) * (1 + frac / 1024);
}

function loadAtlas(url: string) {
  const texture = new THREE.TextureLoader().load(url);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

function analysisTarget(w: number, h: number) {
  return new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
}

export class AsciiPass extends Pass {
  config: AsciiConfig & Record<string, any>;
  cellSize: number;
  pixelRatioValue: number;
  cellAspectValue: number;
  autoLevels: boolean;
  levelLo: number;
  levelHi: number;
  levelsInit: boolean;
  lastLevelCheck: number;
  levelBufA: Uint16Array | null;
  levelBufB: Uint16Array | null;
  analysisA: THREE.WebGLRenderTarget | null;
  analysisB: THREE.WebGLRenderTarget | null;
  analysisW: number;
  analysisH: number;
  shared: Record<string, Uniform>;
  uniformsA: Record<string, Uniform>;
  uniformsB: Record<string, Uniform>;
  uniforms: Record<string, Uniform>;
  materialA: THREE.ShaderMaterial;
  materialB: THREE.ShaderMaterial;
  material: THREE.ShaderMaterial;
  quadA: FullScreenQuad;
  quadB: FullScreenQuad;
  quad: FullScreenQuad;

  constructor(config: AsciiConfig = {}) {
    super();
    this.config = {
      cellSize: 8,
      pixelRatio: 1,
      cellAspect: 1,
      dither: false,
      crt: false,
      vignette: 0,
      blackPoint: 0.05,
      exposure: 1,
      attenuation: 1.25,
      invert: false,
      edges: true,
      edgeThreshold: 0.85,
      color: true,
      asciiColor: "#dfe7ff",
      background: "#07080b",
      autoLevels: true,
      ...config,
    };
    this.cellSize = Math.max(2, Math.min(16, Number(this.config.cellSize) || 8));
    this.pixelRatioValue = Math.max(1, Math.min(3, Number(this.config.pixelRatio) || 1));
    this.cellAspectValue = Math.max(1, Math.min(2, Number(this.config.cellAspect) || 1));
    this.autoLevels = this.config.autoLevels !== false;
    this.levelLo = 0;
    this.levelHi = 1;
    this.levelsInit = false;
    this.lastLevelCheck = 0;
    this.levelBufA = null;
    this.levelBufB = null;
    this.analysisA = null;
    this.analysisB = null;
    this.analysisW = 0;
    this.analysisH = 0;

    // Shared by both analysis passes; tDiffuse is set per render.
    this.shared = {
      tDiffuse: { value: null },
      uDepth: { value: null },
      uHasDepth: { value: 0 },
      uSourceRes: { value: new THREE.Vector2(1, 1) },
      uGridSize: { value: new THREE.Vector2(1, 1) },
      uCellPx: { value: new THREE.Vector2(1, 1) },
    };
    this.uniformsA = { ...this.shared };
    this.uniformsB = { ...this.shared };
    this.materialA = new THREE.ShaderMaterial({
      uniforms: this.uniformsA,
      vertexShader: VERTEX,
      fragmentShader: ANALYSIS_A,
      depthTest: false,
      depthWrite: false,
    });
    this.materialB = new THREE.ShaderMaterial({
      uniforms: this.uniformsB,
      vertexShader: VERTEX,
      fragmentShader: ANALYSIS_B,
      depthTest: false,
      depthWrite: false,
    });
    this.quadA = new FullScreenQuad(this.materialA);
    this.quadB = new FullScreenQuad(this.materialB);

    this.uniforms = {
      uFill: { value: loadAtlas(fillAtlasUrl) },
      uEdges: { value: loadAtlas(edgesAtlasUrl) },
      uAnalysisA: { value: null },
      uAnalysisB: { value: null },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uGridSize: this.shared.uGridSize,
      uCellPx: this.shared.uCellPx,
      uDither: { value: this.config.dither ? 1 : 0 },
      uCrt: { value: this.config.crt ? 1 : 0 },
      uVignette: { value: this.config.vignette ?? 0 },
      uBlackPoint: { value: this.config.blackPoint },
      uExposure: { value: this.config.exposure },
      uAttenuation: { value: this.config.attenuation },
      uInvert: { value: this.config.invert ? 1 : 0 },
      uUseEdges: { value: this.config.edges ? 1 : 0 },
      uEdgeThreshold: { value: this.config.edgeThreshold },
      uBlend: { value: this.config.color ? 1 : 0 },
      uAsciiColor: { value: new THREE.Color(this.config.asciiColor) },
      uBackground: { value: new THREE.Color(this.config.background) },
      uAutoLevels: { value: this.autoLevels ? 1 : 0 },
      uLevelLo: { value: 0 },
      uLevelHi: { value: 1 },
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

  setPixelRatio(ratio: number) {
    this.pixelRatioValue = Math.max(1, Math.min(3, Number(ratio) || 1));
  }

  setDepthTexture(texture: THREE.Texture | null) {
    this.shared.uDepth.value = texture;
    this.shared.uHasDepth.value = texture ? 1 : 0;
  }

  setDither(on: boolean) {
    this.uniforms.uDither.value = on ? 1 : 0;
  }

  setCrt(on: boolean) {
    this.uniforms.uCrt.value = on ? 1 : 0;
  }

  setVignette(amount: number) {
    this.uniforms.uVignette.value = Math.max(0, Math.min(1, Number(amount) || 0));
  }

  setCellAspect(aspect: number) {
    this.cellAspectValue = Math.max(1, Math.min(2, Number(aspect) || 1));
  }

  setCellSize(size: number) {
    this.cellSize = Math.max(2, Math.min(16, Number(size) || 6));
  }

  setColor(on: boolean) {
    this.uniforms.uBlend.value = on ? 1 : 0;
  }

  setEdges(on: boolean) {
    this.uniforms.uUseEdges.value = on ? 1 : 0;
  }

  setInvert(on: boolean) {
    this.uniforms.uInvert.value = on ? 1 : 0;
  }

  setEdgeThreshold(value: number) {
    this.uniforms.uEdgeThreshold.value = Math.max(0.05, Math.min(2, Number(value) || 0.45));
  }

  setAutoLevels(on: boolean) {
    this.autoLevels = Boolean(on);
    this.uniforms.uAutoLevels.value = this.autoLevels ? 1 : 0;
    if (this.autoLevels) this.levelsInit = false;
  }

  setRamp({ exposure, attenuation, blackPoint }: { exposure?: number; attenuation?: number; blackPoint?: number } = {}) {
    if (exposure != null) {
      this.uniforms.uExposure.value = Math.max(0.4, Math.min(2.5, Number(exposure) || 1));
    }
    if (attenuation != null) {
      this.uniforms.uAttenuation.value = Math.max(0.4, Math.min(3, Number(attenuation) || 1));
    }
    if (blackPoint != null) {
      this.uniforms.uBlackPoint.value = Math.max(0, Math.min(0.5, Number(blackPoint) || 0));
    }
  }

  ensureAnalysisTargets(cols: number, rows: number) {
    if (this.analysisA && this.analysisW === cols && this.analysisH === rows) return;
    this.analysisA?.dispose();
    this.analysisB?.dispose();
    this.analysisA = analysisTarget(cols, rows);
    this.analysisB = analysisTarget(cols, rows);
    this.analysisW = cols;
    this.analysisH = rows;
    this.uniforms.uAnalysisA.value = this.analysisA.texture;
    this.uniforms.uAnalysisB.value = this.analysisB.texture;
    this.levelBufA = null;
    this.levelBufB = null;
  }

  updateAutoLevels(renderer: THREE.WebGLRenderer) {
    const w = this.analysisW;
    const h = this.analysisH;
    const n = w * h;
    if (!n || !this.analysisA || !this.analysisB) return;
    if (!this.levelBufA || this.levelBufA.length !== n * 4) {
      this.levelBufA = new Uint16Array(n * 4);
      this.levelBufB = new Uint16Array(n * 4);
    }
    renderer.readRenderTargetPixels(this.analysisA, 0, 0, w, h, this.levelBufA);
    renderer.readRenderTargetPixels(this.analysisB, 0, 0, w, h, this.levelBufB);
    const hist = new Uint32Array(64);
    let cnt = 0;
    for (let i = 0; i < n; i++) {
      if (halfToFloat(this.levelBufB[i * 4 + 3]) < 0.3) continue;
      const l = Math.max(0, Math.min(1, halfToFloat(this.levelBufA[i * 4 + 3])));
      hist[Math.min(63, (l * 64) | 0)]++;
      cnt++;
    }
    if (cnt <= 20) return;
    let acc = 0;
    let i = 0;
    for (; i < 64; i++) {
      acc += hist[i];
      if (acc >= cnt * 0.04) break;
    }
    const targetLo = i / 64;
    acc = 0;
    i = 63;
    for (; i >= 0; i--) {
      acc += hist[i];
      if (acc >= cnt * 0.03) break;
    }
    const targetHi = (i + 1) / 64;
    const now = performance.now();
    if (!this.levelsInit) {
      this.levelLo = targetLo;
      this.levelHi = targetHi;
      this.levelsInit = true;
    } else {
      const dt = Math.max(0, (now - this.lastLevelCheck) / 1000);
      const alpha = 1 - Math.exp(-dt / 0.28);
      this.levelLo += (targetLo - this.levelLo) * alpha;
      this.levelHi += (targetHi - this.levelHi) * alpha;
    }
    this.lastLevelCheck = now;
    this.uniforms.uLevelLo.value = this.levelLo;
    this.uniforms.uLevelHi.value = Math.max(this.levelHi, this.levelLo + 0.1);
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const cellPxX = this.cellSize * this.pixelRatioValue;
    const cellPxY = cellPxX * this.cellAspectValue;
    const cols = Math.max(1, Math.ceil(readBuffer.width / cellPxX));
    const rows = Math.max(1, Math.ceil(readBuffer.height / cellPxY));
    this.ensureAnalysisTargets(cols, rows);
    this.shared.tDiffuse.value = readBuffer.texture;
    this.shared.uSourceRes.value.set(readBuffer.width, readBuffer.height);
    this.shared.uGridSize.value.set(cols, rows);
    this.shared.uCellPx.value.set(cellPxX, cellPxY);
    this.uniforms.uResolution.value.set(readBuffer.width, readBuffer.height);

    renderer.setRenderTarget(this.analysisA);
    this.quadA.render(renderer);
    renderer.setRenderTarget(this.analysisB);
    this.quadB.render(renderer);

    if (this.autoLevels) {
      const interval = cols * rows > 400000 ? 1000 : 250;
      if (performance.now() - this.lastLevelCheck >= interval) this.updateAutoLevels(renderer);
    }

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
    this.uniforms.uFill.value?.dispose();
    this.uniforms.uEdges.value?.dispose();
    this.analysisA?.dispose();
    this.analysisB?.dispose();
    this.analysisA = null;
    this.analysisB = null;
    this.material.dispose();
    this.materialA.dispose();
    this.materialB.dispose();
    this.quad.dispose();
    this.quadA.dispose();
    this.quadB.dispose();
  }
}
