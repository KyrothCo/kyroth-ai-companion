/**
 * Glyph output pass — ported from afterglyph (MIT, github.com/winchxyz/afterglyph).
 *
 * Pipeline (1:1 with the source): per-cell analysis (mask-weighted 3x4
 * subsamples, structure tensor) -> CPU compose (glyph decision tree) ->
 * two cell data textures -> glyph atlas pass -> 4-level blur pyramid ->
 * composite (glow, fringe, scanline, grain, curve, glitch, paper).
 * The analysis maths runs in the shared GPU cell passes (AsciiPass ANALYSIS_A/B);
 * compose, atlas generation, palettes, charsets and looks are ported verbatim.
 * Not ported (app scope, not shader): templates, 3D relief, soundtrack, video/GIF
 * encode, HUD/readouts/editor.
 */
import * as THREE from "three";
import { Pass, FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { VERTEX, ANALYSIS_A, ANALYSIS_B } from "../ascii/AsciiPass.ts";

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function hash(x: number, y: number, s: number) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const hex = (s: string): number[] => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const RAD = Math.PI / 180;

/* ------------------------------------------------------------------ 5x7 font (digits, for atlas) */
const FONT = {
  "0": ".###./#...#/#..##/#.#.#/##..#/#...#/.###.",
  "1": "..#../.##../..#../..#../..#../..#../.###.",
  "2": ".###./#...#/....#/...#./..#../.#.../#####",
  "3": "#####/...#./..#../...#./....#/#...#/.###.",
  "4": "...#./..##./.#.#./#..#./#####/...#./...#.",
  "5": "#####/#..../####./....#/....#/#...#/.###.",
  "6": "..##./.#.../#..../####./#...#/#...#/.###.",
  "7": "#####/....#/...#./..#../.#.../.#.../.#...",
  "8": ".###./#...#/#...#/.###./#...#/#...#/.###.",
  "9": ".###./#...#/#...#/.####/....#/...#./.##..",
};
const FONT_RUNS: Record<string, number[][]> = {};
for (const ch in FONT) {
  const rows = FONT[ch].split("/"),
    runs: number[][] = [];
  rows.forEach((row, r) => {
    let c = 0;
    while (c < 5) {
      if (row[c] === "#") {
        let e = c;
        while (e < 5 && row[e] === "#") e++;
        runs.push([c, r, e - c]);
        c = e;
      } else c++;
    }
  });
  FONT_RUNS[ch] = runs;
}

/* ------------------------------------------------------------------ glyph atlas (7x9 unit cells) */
const G = {
  SP: 0, DOT: 1, DASH: 2, EQ: 3, VB: 4, VV: 5, SL: 6, BS: 7, SLB: 8, BSB: 9, TIL: 10, X: 11, PLUS: 12,
  ROOT: 13, PI: 14, DELTA: 15, ZERO: 16, RING: 17, EYE: 18, DISC: 19, BLOCK: 20, BARV: 21, BARH: 22,
  COLON: 23, LOW: 24, HIGH: 25, D0: 32,
};
const TW = 28, TH = 36, TU = 4, BRAILLE = [58, 59, 60, 61, 62, 63, 42, 43];

function buildAtlasCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = TW * 8;
  c.height = TH * 16;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  const at = (i: number, fn: () => void) => {
    g.save();
    g.translate((i % 8) * TW, Math.floor(i / 8) * TH);
    g.scale(TU, TU);
    g.beginPath();
    g.rect(0, 0, 7, 9);
    g.clip();
    fn();
    g.restore();
  };
  const line = (w: number, ...p: number[]) => {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  };
  const dot = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  const thin = 0.85, bold = 1.55;
  at(G.DOT, () => dot(3.5, 4.5, 0.75));
  at(G.DASH, () => line(thin, 1.3, 4.5, 5.7, 4.5));
  at(G.EQ, () => { line(thin + 0.2, 1.1, 3.3, 5.9, 3.3); line(thin + 0.2, 1.1, 5.7, 5.9, 5.7); });
  at(G.VB, () => line(thin, 3.5, 0.9, 3.5, 8.1));
  at(G.VV, () => { line(thin + 0.15, 2.3, 0.9, 2.3, 8.1); line(thin + 0.15, 4.7, 0.9, 4.7, 8.1); });
  at(G.SL, () => line(thin, 5.7, 1.0, 1.3, 8.0));
  at(G.BS, () => line(thin, 1.3, 1.0, 5.7, 8.0));
  at(G.SLB, () => line(bold, 5.5, 1.3, 1.5, 7.7));
  at(G.BSB, () => line(bold, 1.5, 1.3, 5.5, 7.7));
  at(G.TIL, () => { g.lineWidth = thin; g.beginPath(); g.moveTo(1.2, 5); g.bezierCurveTo(2.6, 2.6, 4.4, 6.6, 5.8, 4); g.stroke(); });
  at(G.X, () => { line(thin, 1.8, 2.8, 5.2, 6.4); line(thin, 5.2, 2.8, 1.8, 6.4); });
  at(G.PLUS, () => { line(thin, 1.5, 4.5, 5.5, 4.5); line(thin, 3.5, 2.4, 3.5, 6.6); });
  at(G.ROOT, () => line(thin, 1.1, 5.0, 2.3, 7.4, 3.9, 1.7, 6.0, 1.7));
  at(G.PI, () => { line(thin, 1.1, 2.6, 5.9, 2.6); line(thin, 2.4, 2.6, 2.2, 7.2); line(thin, 4.6, 2.6, 4.8, 7.2); });
  at(G.DELTA, () => { g.lineWidth = thin; g.beginPath(); g.moveTo(3.5, 1.8); g.lineTo(5.8, 7.0); g.lineTo(1.2, 7.0); g.closePath(); g.stroke(); });
  at(G.ZERO, () => { g.lineWidth = thin; g.beginPath(); g.roundRect(1.5, 1.2, 4, 6.6, 1.7); g.stroke(); });
  at(G.RING, () => { g.lineWidth = 1.35; g.beginPath(); g.ellipse(3.5, 4.5, 2.1, 2.9, 0, 0, 7); g.stroke(); });
  at(G.EYE, () => { g.lineWidth = 1.3; g.beginPath(); g.ellipse(3.5, 4.5, 2.2, 3.0, 0, 0, 7); g.stroke(); dot(3.5, 4.5, 0.85); });
  at(G.DISC, () => { g.beginPath(); g.ellipse(3.5, 4.5, 2.5, 3.2, 0, 0, 7); g.fill(); });
  at(G.BLOCK, () => g.fillRect(0.7, 0.7, 5.6, 7.6));
  at(G.BARV, () => g.fillRect(2.1, 0.7, 2.8, 7.6));
  at(G.BARH, () => g.fillRect(0.7, 3.1, 5.6, 2.8));
  at(G.COLON, () => { dot(3.5, 2.9, 0.7); dot(3.5, 6.1, 0.7); });
  at(G.LOW, () => line(thin, 1.1, 7.6, 5.9, 7.6));
  at(G.HIGH, () => line(thin, 1.1, 1.4, 5.9, 1.4));
  for (let d = 0; d < 10; d++) at(G.D0 + d, () => { const runs = FONT_RUNS[String(d)]; for (const r of runs) g.fillRect(1 + r[0] - 0.04, 1 + r[1] - 0.04, r[2] + 0.08, 1.08); });
  const shade = [
    (x, y) => (x % 4 === 0 && y % 4 === 0) || (x % 4 === 2 && y % 4 === 2),
    (x, y) => x % 2 === 0 && y % 2 === 0,
    (x, y) => (x + y) % 2 === 0,
    (x, y) => !(x % 2 === 1 && y % 2 === 1),
    () => true,
  ];
  shade.forEach((fn, i) => at(44 + i, () => { for (let y = 0; y < 9; y++) for (let x = 0; x < 7; x++) if (fn(x, y)) g.fillRect(x - 0.02, y - 0.02, 1.04, 1.04); }));
  BRAILLE.forEach((slot, i) => at(slot, () => { for (let k = 0; k <= i; k++) dot(k < 4 ? 2.2 : 4.8, 1.5 + (k % 4) * 2, 0.78); }));
  [0.6, 1.0, 1.4, 1.8, 2.3, 2.8, 3.4, 4.1].forEach((r, i) => at(50 + i, () => { g.beginPath(); g.ellipse(3.5, 4.5, r, r * 1.12, 0, 0, 7); g.fill(); }));
  return c;
}

/* ------------------------------------------------------------------ palettes, charsets, looks */
type Palette = { ramp: string[]; accent: string; label: string; rampRGB?: number[][]; accentRGB?: number[] };

const PALETTES: Record<string, Palette> = {
  night: { ramp: ["#3b37d6", "#7f8cff", "#e8ebff"], accent: "#63e6b4", label: "GECE-MAVISI" },
  phosphor: { ramp: ["#0c7a3e", "#39e27d", "#e2ffe9"], accent: "#b8ffd0", label: "PHOSPHOR" },
  amber: { ramp: ["#a34a00", "#ffa62b", "#fff1d0"], accent: "#ffd27a", label: "AMBER" },
  rose: { ramp: ["#8a1c5a", "#ff5fa2", "#ffe3ef"], accent: "#7fd4ff", label: "ROSE" },
  mono: { ramp: ["#666c80", "#c9cede", "#ffffff"], accent: "#ffffff", label: "SILVER" },
  cyber: { ramp: ["#5a1bd6", "#ff3df0", "#b8f7ff"], accent: "#36f0ff", label: "CYBER" },
  vapor: { ramp: ["#2a6cff", "#ff71ce", "#fffb96"], accent: "#05ffa1", label: "VAPOR" },
  sunset: { ramp: ["#7a1f5c", "#ff6a3d", "#ffe9a8"], accent: "#ffd166", label: "SUNSET" },
  ice: { ramp: ["#1f5fae", "#7fe3ff", "#ffffff"], accent: "#c9f4ff", label: "ICE" },
  gold: { ramp: ["#7a5a12", "#f2c14e", "#fff7dc"], accent: "#ffe9a3", label: "GOLD" },
  forest: { ramp: ["#14532d", "#5fd38d", "#f3ffd9"], accent: "#d6ff8a", label: "FOREST" },
  thermal: { ramp: ["#2b0a6b", "#ff3b30", "#fff34d"], accent: "#ff9f1c", label: "THERMAL" },
  blood: { ramp: ["#5a0a0a", "#ff2d2d", "#ffd9d9"], accent: "#ff8a8a", label: "BLOOD" },
};
for (const k in PALETTES) {
  PALETTES[k].rampRGB = PALETTES[k].ramp.map(hex);
  PALETTES[k].accentRGB = hex(PALETTES[k].accent);
}
export const GLYPH_PALETTES = PALETTES;

const SET_SLOTS: Record<string, number[]> = {
  braille: [0].concat(BRAILLE),
  blocks: [0, 44, 45, 46, 47, 48],
  dots: [0, 50, 51, 52, 53, 54, 55, 56, 57],
  binary: [G.D0, G.D0 + 1],
  digits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => G.D0 + d),
};
const SET_TEXT: Record<string, string> = {
  letters: "ABCDEFGHJKLMNPQRSTUVWXYZabdefghkmnqrsuvwyz0123456789&$#%",
  oldskool: "_/\\-+=.()<>:",
  newskool: ".oxX#$",
  ascii: " .:-=+*#%@",
  dense: " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
};
export const GLYPH_CHARSETS = ["signal", "ascii", "dense", "dots", "blocks", "lines", "digits", "binary", "letters", "oldskool", "newskool", "braille", "custom"];

const LOOK_BASE = {
  expo: 1, fx_star: 0, fx_halo: 0, charset: "signal", palette: "source", strokes: 1, shimmer: 1, outline: true,
  sat: 1.5, contrast: 1, glow: 1, scan: 0, grain: 1, fringe: 1, paper: false,
  hue: 0, rainbow: 0, drift: 0, back: "#020205", c1: "#3a1c8f", c2: "#ff5fd2", c3: "#fff3b0", curve: 0,
  glitch: 0, rain: 0, gl_shift: 1, gl_bands: 26, gl_rate: 9, gl_rgb: 1, gl_blocks: 0, gl_static: 0, gl_roll: 0, gl_scr: 0,
};
export const GLYPH_LOOKS: [string, string, Record<string, any>][] = [
  ["signal", "Signal", {}],
  ["terminal", "Terminal", { charset: "ascii", palette: "phosphor", strokes: 0.5, scan: 0.7, glow: 1.25, fringe: 2 }],
  ["matrix", "Matrix", { charset: "digits", palette: "phosphor", strokes: 0, shimmer: 2, glow: 1.4, outline: false, rain: 1 }],
  ["amber", "Amber CRT", { charset: "dense", palette: "amber", strokes: 0.4, scan: 0.85, glow: 1.3, fringe: 2.5, grain: 2, curve: 0.7 }],
  ["blueprint", "Blueprint", { charset: "lines", palette: "night", strokes: 1.5, glow: 0.9, shimmer: 0.5, back: "#04102a" }],
  ["halftone", "Halftone", { charset: "dots", palette: "mono", strokes: 0, shimmer: 0, outline: false, glow: 0.45, grain: 0.5 }],
  ["blocks", "Blocks", { charset: "blocks", strokes: 0, shimmer: 0.3, outline: false, glow: 0.7, sat: 1.8 }],
  ["vapor", "Vapor", { palette: "vapor", charset: "ascii", strokes: 0.8, scan: 0.4, curve: 0.5, glow: 1.2, back: "#12042a" }],
  ["glitch", "Glitch", { palette: "cyber", glitch: 0.7, fringe: 3, scan: 0.5, shimmer: 2, glow: 1.2, gl_blocks: 0.6, gl_static: 0.5, gl_scr: 0.8 }],
  ["prism", "Prism", { rainbow: 1, drift: 1, sat: 2.2, glow: 1.15 }],
  ["thermal", "Thermal", { palette: "thermal", charset: "dots", strokes: 0, outline: false, shimmer: 0.2, glow: 1.1 }],
  ["gold", "Gold", { palette: "gold", charset: "dense", strokes: 0.6, glow: 1.3, back: "#0a0703" }],
  ["kaleido", "Kaleido", { palette: "cyber", drift: 0.6, glow: 1.2 }],
  ["newsprint", "Newsprint", { charset: "dots", strokes: 0.3, shimmer: 0, glow: 0, paper: true, grain: 2, sat: 1.2, contrast: 1.2, outline: false }],
  ["marble", "Marble", { charset: "letters", palette: "mono", strokes: 0, shimmer: 1.6, outline: false, glow: 1.6, contrast: 1.1, sat: 0.35, fringe: 1.6, grain: 1.4, expo: 1.9, fx_star: 1.2, fx_halo: 0.5, back: "#03030a" }],
  ["typewriter", "Typewriter", { charset: "dense", palette: "mono", strokes: 0, shimmer: 0, glow: 0, paper: true, grain: 1.5, contrast: 1.3, outline: false }],
];

/* ------------------------------------------------------------------ glyph choice tables */
const RAMPS = [
  [G.SP, G.DOT, G.SP, G.SP], [G.DOT, G.DASH, G.COLON, G.DASH], [G.DASH, G.TIL, G.EQ, G.X, G.PLUS],
  [G.EQ, G.ROOT, G.PI, G.DELTA, G.ZERO, G.X], [G.ZERO, G.ZERO, G.RING, G.D0 + 8, G.ZERO], [G.RING, G.EYE, G.ZERO, G.EYE],
  [G.EYE, G.DISC, G.EYE, G.DISC], [G.BLOCK, G.DISC, G.BLOCK],
];
const RAMP_AT = [0.08, 0.2, 0.32, 0.44, 0.58, 0.74, 0.9];
const DIR_THIN = [G.DASH, G.BS, G.VB, G.SL], DIR_BOLD = [G.EQ, G.BSB, G.VV, G.SLB];

/* ------------------------------------------------------------------ shaders (GLSL1 adaptation of the source) */
const FS_GLYPH = `
uniform sampler2D uA, uB, uAtlas;
uniform vec2 uGrid;
varying vec2 vUv;
void main() {
  vec2 g = vUv * uGrid;
  vec2 c = floor(g);
  vec2 f = fract(g);
  vec2 cuv = (c + 0.5) / uGrid;
  vec4 a = texture2D(uA, cuv);
  float idx = floor(texture2D(uB, cuv).r * 255.0 + 0.5);
  vec2 tile = vec2(mod(idx, 8.0), floor(idx / 8.0));
  vec2 auv = vec2((tile.x + f.x) / 8.0, (15.0 - tile.y + f.y) / 16.0);
  float m = texture2D(uAtlas, auv).r;
  vec3 col = a.rgb * a.a * m * 1.5;
  gl_FragColor = vec4(col, 1.0);
}
`;

const FS_BLUR = `
uniform sampler2D uT;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uT, vUv).rgb * 0.227027;
  c += (texture2D(uT, vUv + uDir * 1.384615).rgb + texture2D(uT, vUv - uDir * 1.384615).rgb) * 0.316216;
  c += (texture2D(uT, vUv + uDir * 3.230769).rgb + texture2D(uT, vUv - uDir * 3.230769).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}
`;

const FS_COMP = `
uniform sampler2D uBase, uB1, uB2, uB3, uB4;
uniform float uGlow, uTime, uScan, uGrain, uFringe, uPaper, uRows, uAlpha, uCurve, uGlitch, uExpo;
uniform vec3 uBack, uFx;
uniform vec4 uG1, uG2;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 d = vUv - 0.5;
  float r2 = dot(d, d), fr = uFringe, k = uCurve * 0.42;
  vec2 uv = 0.5 + d * (1.0 + k * r2) / (1.0 + k * 0.25);
  float tt = floor(uTime * uG1.z);
  if (uGlitch > 0.0) {
    if (uG2.z > 0.0 && h(vec2(tt, 7.0)) < uGlitch * 0.3 * uG2.z) uv.y = fract(uv.y + (h(vec2(tt, 9.0)) - 0.5) * 0.22 * uG2.z);
    float band = floor(uv.y * uG1.y);
    if (h(vec2(band, tt)) < uGlitch * 0.2) { uv.x += (h(vec2(tt, band + 3.0)) - 0.5) * 0.14 * uGlitch * uG1.x; fr += 5.0 * uGlitch * uG1.w; }
    if (uG2.x > 0.0) { vec2 bl = floor(uv * vec2(6.0, 9.0)); if (h(bl + tt * 1.7) < uGlitch * 0.14 * uG2.x) uv += (vec2(h(bl + tt), h(bl - tt)) - 0.5) * 0.16 * uG2.x; }
  }
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  vec2 off = d * (0.0005 + 0.0018 * r2) * fr + vec2(0.0012, 0.0) * (fr - uFringe);
  vec3 base = vec3(texture2D(uBase, uv + off).r, texture2D(uBase, uv).g, texture2D(uBase, uv - off).b);
  vec3 b1 = vec3(texture2D(uB1, uv + off * 2.0).r, texture2D(uB1, uv).g, texture2D(uB1, uv - off * 2.0).b);
  vec3 bl = b1 * 0.34 + texture2D(uB2, uv).rgb * 0.3 + texture2D(uB3, uv).rgb * 0.24 + texture2D(uB4, uv).rgb * 0.18;
  vec3 col = base + bl * uGlow;
  if (uFx.x > 0.0) {
    vec2 ax = vec2(0.0058, 0.0), ay = vec2(0.0, 0.0058 * uFx.z);
    vec3 sr = vec3(0.0);
    for (int i = 1; i <= 9; i++) {
      float f = float(i), w = exp(-f * 0.36);
      vec2 a = ax * f, b = ay * f, c = (ax + ay) * f * 0.6, e = (ax - ay) * f * 0.6;
      sr += w * (max(texture2D(uB1, uv + a).rgb - 0.38, 0.0) + max(texture2D(uB1, uv - a).rgb - 0.38, 0.0) + max(texture2D(uB1, uv + b).rgb - 0.38, 0.0) + max(texture2D(uB1, uv - b).rgb - 0.38, 0.0));
      sr += w * 0.4 * (max(texture2D(uB1, uv + c).rgb - 0.38, 0.0) + max(texture2D(uB1, uv - c).rgb - 0.38, 0.0) + max(texture2D(uB1, uv + e).rgb - 0.38, 0.0) + max(texture2D(uB1, uv - e).rgb - 0.38, 0.0));
    }
    col += sr * uFx.x * 0.8;
  }
  if (uFx.y > 0.0) {
    vec2 as = vec2(uFx.z, 1.0), p = d * as, dir = p / max(length(p), 1e-4) / as;
    vec3 hl;
    vec2 h1 = uv - dir * 0.355, h2 = uv - dir * 0.37, h3 = uv - dir * 0.385;
    hl.r = texture2D(uB4, h1).r * smoothstep(0.34, 0.02, length((h1 - 0.5) * as));
    hl.g = texture2D(uB4, h2).g * smoothstep(0.34, 0.02, length((h2 - 0.5) * as));
    hl.b = texture2D(uB4, h3).b * smoothstep(0.34, 0.02, length((h3 - 0.5) * as));
    col += hl * uFx.y * 0.5 * smoothstep(0.12, 0.3, length(p));
  }
  col *= inside;
  col = 1.0 - exp(-col * 1.25 * uExpo);
  if (uGlitch > 0.0 && uG2.y > 0.0) {
    float ln = floor(vUv.y * uRows * 0.5);
    col += step(1.0 - uGlitch * 0.07 * uG2.y, h(vec2(ln, tt + 2.0))) * h(vUv * vec2(700.0, 3.0) + tt) * 0.55 * inside;
  }
  col *= (1.0 + uScan * 0.3) * (1.0 - uScan * 0.45 * (0.5 + 0.5 * cos(uv.y * uRows * 2.0944)));
  float n = h(vUv * vec2(1387.0, 1931.0) + fract(uTime) * 7.0) - 0.5;
  float al = 1.0;
  if (uPaper > 0.5) {
    float mx = max(col.r, max(col.g, col.b)), a = clamp(mx * 1.25, 0.0, 1.0);
    vec3 ink = col / max(mx, 0.001) * 0.2;
    if (uAlpha > 0.5) { col = ink * a; al = a; }
    else { vec3 paper = vec3(0.93, 0.9, 0.84) * (1.0 - r2 * 0.22) * inside; col = mix(paper, ink, a) + n * 0.03 * uGrain; }
  } else if (uAlpha > 0.5) {
    al = clamp(max(col.r, max(col.g, col.b)) * 1.6, 0.0, 1.0);
    col = min(col, vec3(al));
  } else {
    col += uBack * (1.0 - r2 * 1.6) * inside;
    col *= 1.0 - r2 * 0.55;
    col += n * 0.012 * uGrain;
  }
  gl_FragColor = vec4(max(col, 0.0), al);
}
`;

function halfToFloat(h: number) {
  const sign = (h >> 15) & 1, exp = (h >> 10) & 0x1f, frac = h & 0x3ff;
  if (exp === 0) return (sign ? -1 : 1) * (frac / 1024) * Math.pow(2, -14);
  if (exp === 31) return frac ? NaN : sign ? -Infinity : Infinity;
  return (sign ? -1 : 1) * Math.pow(2, exp - 15) * (1 + frac / 1024);
}

function makeRT(w: number, h: number, linear: boolean) {
  return new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false,
    minFilter: linear ? THREE.LinearFilter : THREE.NearestFilter,
    magFilter: linear ? THREE.LinearFilter : THREE.NearestFilter,
  });
}

type Uniform = { value: any };
type Charset = { mode: string; ramp?: number[] };

export class GlyphPass extends Pass {
  P: Record<string, any>;
  camera: THREE.Camera | null;
  targetPoint: THREE.Vector3 | null;
  refDistance: number;
  cols: number;
  rows: number;
  cs: Charset;
  lo: number;
  hi: number;
  levelsInit: boolean;
  _t0: number | null;
  _lastRender: number;
  shared: Record<string, Uniform>;
  materialA: THREE.ShaderMaterial;
  materialB: THREE.ShaderMaterial;
  quadA: FullScreenQuad;
  quadB: FullScreenQuad;
  atlasCanvas: HTMLCanvasElement;
  atlasTex: THREE.CanvasTexture;
  uniformsGlyph: Record<string, Uniform>;
  materialGlyph: THREE.ShaderMaterial;
  quadGlyph: FullScreenQuad;
  uniformsBlur: Record<string, Uniform>;
  materialBlur: THREE.ShaderMaterial;
  quadBlur: FullScreenQuad;
  uniformsComp: Record<string, Uniform>;
  materialComp: THREE.ShaderMaterial;
  quadComp: FullScreenQuad;
  analysisA: THREE.WebGLRenderTarget | null;
  analysisB: THREE.WebGLRenderTarget | null;
  fbBase: THREE.WebGLRenderTarget | null;
  levels: { a: THREE.WebGLRenderTarget; b: THREE.WebGLRenderTarget }[];
  fbW: number;
  fbH: number;
  cellTexA: THREE.DataTexture | null;
  cellTexB: THREE.DataTexture | null;
  cellA: Uint8Array;
  cellB: Uint8Array;
  Cm: Float32Array;
  Cl: Float32Array;
  Ca: Float32Array;
  Cr: Float32Array;
  Cg: Float32Array;
  Cb: Float32Array;
  Jxx: Float32Array;
  Jyy: Float32Array;
  Jxy: Float32Array;
  Kxx: Float32Array;
  Kyy: Float32Array;
  Kxy: Float32Array;
  Vis: Uint8Array;
  bufA: Uint16Array;
  bufB: Uint16Array;

  constructor(config: Record<string, any> = {}) {
    super();
    this.P = {
      expo: 1, fx_star: 0, fx_halo: 0, density: 146, glow: 1, palette: "source",
      charset: "signal", custom: " .oO0@#", strokes: 1, shimmer: 1, outline: true,
      sat: 1.5, contrast: 1, scan: 0, grain: 1, fringe: 1, paper: false,
      hue: 0, rainbow: 0, drift: 0, back: "#020205", c1: "#3a1c8f", c2: "#ff5fd2", c3: "#fff3b0",
      curve: 0, glitch: 0, rain: 0, speed: 1,
      gl_shift: 1, gl_bands: 26, gl_rate: 9, gl_rgb: 1, gl_blocks: 0, gl_static: 0, gl_roll: 0, gl_scr: 0,
      rn_on: true, rn_style: "digits", rn_speed: 1, rn_size: 1,
      worldLock: true,
      ...config,
    };
    this.camera = null;
    this.targetPoint = null;
    this.refDistance = Number(config.refDistance) || 0;
    this.cols = 0;
    this.rows = 0;
    this.cs = { mode: "signal" };
    this.lo = 0;
    this.hi = 1;
    this.levelsInit = false;
    this._t0 = null;
    this._lastRender = 0;

    // Shared analysis uniforms (same objects in both analysis materials).
    this.shared = {
      tDiffuse: { value: null },
      uDepth: { value: null },
      uHasDepth: { value: 0 },
      uSourceRes: { value: new THREE.Vector2(1, 1) },
      uGridSize: { value: new THREE.Vector2(1, 1) },
      uCellPx: { value: new THREE.Vector2(1, 1) },
    };
    const mkMat = (frag) =>
      new THREE.ShaderMaterial({ uniforms: { ...this.shared }, vertexShader: VERTEX, fragmentShader: frag, depthTest: false, depthWrite: false });
    this.materialA = mkMat(ANALYSIS_A);
    this.materialB = mkMat(ANALYSIS_B);
    this.quadA = new FullScreenQuad(this.materialA);
    this.quadB = new FullScreenQuad(this.materialB);

    this.atlasCanvas = buildAtlasCanvas();
    this.atlasTex = new THREE.CanvasTexture(this.atlasCanvas);
    this.atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.atlasTex.magFilter = THREE.LinearFilter;
    this.atlasTex.colorSpace = THREE.NoColorSpace;

    this.uniformsGlyph = {
      uA: { value: null },
      uB: { value: null },
      uAtlas: { value: this.atlasTex },
      uGrid: { value: new THREE.Vector2(1, 1) },
    };
    this.materialGlyph = new THREE.ShaderMaterial({
      uniforms: this.uniformsGlyph, vertexShader: VERTEX, fragmentShader: FS_GLYPH, depthTest: false, depthWrite: false,
    });
    this.quadGlyph = new FullScreenQuad(this.materialGlyph);

    this.uniformsBlur = { uT: { value: null }, uDir: { value: new THREE.Vector2(1, 0) } };
    this.materialBlur = new THREE.ShaderMaterial({
      uniforms: this.uniformsBlur, vertexShader: VERTEX, fragmentShader: FS_BLUR, depthTest: false, depthWrite: false,
    });
    this.quadBlur = new FullScreenQuad(this.materialBlur);

    this.uniformsComp = {
      uBase: { value: null }, uB1: { value: null }, uB2: { value: null }, uB3: { value: null }, uB4: { value: null },
      uGlow: { value: 1 }, uTime: { value: 0 }, uScan: { value: 0 }, uGrain: { value: 1 }, uFringe: { value: 1 },
      uPaper: { value: 0 }, uRows: { value: 100 }, uAlpha: { value: 0 }, uCurve: { value: 0 }, uGlitch: { value: 0 },
      uExpo: { value: 1 }, uBack: { value: new THREE.Vector3() }, uFx: { value: new THREE.Vector3() },
      uG1: { value: new THREE.Vector4() }, uG2: { value: new THREE.Vector4() },
    };
    this.materialComp = new THREE.ShaderMaterial({
      uniforms: this.uniformsComp, vertexShader: VERTEX, fragmentShader: FS_COMP, depthTest: false, depthWrite: false,
    });
    this.quadComp = new FullScreenQuad(this.materialComp);

    this.analysisA = null;
    this.analysisB = null;
    this.fbBase = null;
    this.levels = [];
    this.fbW = 0;
    this.fbH = 0;
    this.cellTexA = null;
    this.cellTexB = null;
    this.setCharset(this.P.charset);
  }

  setDepthTexture(texture: THREE.Texture | null) {
    this.shared.uDepth.value = texture;
    this.shared.uHasDepth.value = texture ? 1 : 0;
  }

  setDensity(n: unknown) {
    this.P.density = clamp(Number(n) || 146, 40, 640);
  }

  setCamera(camera: THREE.Camera, targetPoint: THREE.Vector3, refDistance?: number) {
    this.camera = camera;
    this.targetPoint = targetPoint;
    if (refDistance) this.refDistance = Number(refDistance);
  }

  // World-locked density: glyph cells keep a constant size on the subject
  // when zooming out past the reference distance. Zooming in from there
  // keeps the slider density (screen-space), so close-ups stay fine-grained.
  effectiveDensity() {
    const base = clamp(Math.round(this.P.density), 8, 640);
    if (!this.P.worldLock || !this.camera || !this.targetPoint || !this.refDistance) return base;
    const dist = this.camera.position.distanceTo(this.targetPoint);
    if (!(dist > 0)) return base;
    const raw = (base * dist) / this.refDistance;
    const step = Math.max(4, Math.round(base * 0.04));
    const quantized = Math.max(step, Math.round(raw / step) * step);
    return clamp(Math.max(base, quantized), 24, 900);
  }

  setPalette(name: string) {
    this.P.palette = name;
  }

  setCustomColors(c1: string, c2: string, c3: string) {
    this.P.c1 = c1;
    this.P.c2 = c2;
    this.P.c3 = c3;
  }

  setCharset(k: string) {
    this.P.charset = k;
    if (k === "signal" || k === "lines") {
      this.cs = { mode: k };
      return;
    }
    if (SET_SLOTS[k]) {
      this.cs = { mode: k === "blocks" || k === "dots" || k === "braille" ? "ramp" : "random", ramp: SET_SLOTS[k] };
      return;
    }
    const chars = [...new Set([...(k === "custom" ? this.P.custom : SET_TEXT[k])])].filter((ch) => ch !== " ").slice(0, 64);
    const g = this.atlasCanvas.getContext("2d", { willReadFrequently: true });
    const found = [];
    chars.forEach((ch, i) => {
      const slot = 64 + i, x = (slot % 8) * TW, y = Math.floor(slot / 8) * TH;
      g.fillStyle = "#000";
      g.fillRect(x, y, TW, TH);
      g.save();
      g.beginPath();
      g.rect(x, y, TW, TH);
      g.clip();
      g.fillStyle = "#fff";
      g.font = '600 29px ui-monospace,"SF Mono",Menlo,Consolas,"Geist Mono",monospace';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(ch, x + TW / 2, y + TH / 2 + 1);
      g.restore();
      const d = g.getImageData(x, y, TW, TH).data;
      let ink = 0;
      for (let o = 0; o < d.length; o += 4) ink += d[o];
      found.push([slot, ink]);
    });
    found.sort((a, b) => a[1] - b[1]);
    this.cs = { mode: "ramp", ramp: [0].concat(found.filter((f) => f[1] > 0).map((f) => f[0])) };
    if (this.cs.ramp.length < 2) this.cs = { mode: "signal" };
    else if (k === "letters") this.cs = { mode: "random", ramp: this.cs.ramp.slice(1) };
    this.atlasTex.needsUpdate = true;
  }

  applyLook(key: string) {
    const look = GLYPH_LOOKS.find((l) => l[0] === key);
    if (!look) return this.P;
    Object.assign(this.P, LOOK_BASE, look[2]);
    this.P.look = key;
    this.setCharset(this.P.charset);
    return this.P;
  }

  ensureGrid(w: number, h: number) {
    const cols = this.effectiveDensity();
    const rows = clamp(Math.ceil((cols * h * 7) / (w * 9)), 4, 640);
    if (cols === this.cols && rows === this.rows && this.cellTexA) return;
    this.cols = cols;
    this.rows = rows;
    const n = cols * rows;
    this.analysisA?.dispose();
    this.analysisB?.dispose();
    this.analysisA = makeRT(cols, rows, false);
    this.analysisB = makeRT(cols, rows, false);
    this.cellTexA?.dispose();
    this.cellTexB?.dispose();
    this.cellA = new Uint8Array(n * 4);
    this.cellB = new Uint8Array(n * 4);
    const mkData = (arr) => {
      const t = new THREE.DataTexture(arr, cols, rows, THREE.RGBAFormat, THREE.UnsignedByteType);
      t.minFilter = THREE.NearestFilter;
      t.magFilter = THREE.NearestFilter;
      t.flipY = true;
      t.needsUpdate = true;
      return t;
    };
    this.cellTexA = mkData(this.cellA);
    this.cellTexB = mkData(this.cellB);
    this.uniformsGlyph.uA.value = this.cellTexA;
    this.uniformsGlyph.uB.value = this.cellTexB;
    this.uniformsGlyph.uGrid.value.set(cols, rows);
    this.Cm = new Float32Array(n); this.Cl = new Float32Array(n); this.Ca = new Float32Array(n);
    this.Cr = new Float32Array(n); this.Cg = new Float32Array(n); this.Cb = new Float32Array(n);
    this.Jxx = new Float32Array(n); this.Jyy = new Float32Array(n); this.Jxy = new Float32Array(n);
    this.Kxx = new Float32Array(n); this.Kyy = new Float32Array(n); this.Kxy = new Float32Array(n);
    this.Vis = new Uint8Array(n);
    this.bufA = new Uint16Array(n * 4);
    this.bufB = new Uint16Array(n * 4);
    this.levelsInit = false;
  }

  ensureTargets(w: number, h: number) {
    if (w === this.fbW && h === this.fbH && this.fbBase) return;
    this.fbBase?.dispose();
    for (const l of this.levels) { l.a.dispose(); l.b.dispose(); }
    this.fbBase = makeRT(w, h, true);
    this.levels = [];
    let lw = w, lh = h;
    for (let i = 0; i < 4; i++) {
      lw = Math.max(2, lw >> 1);
      lh = Math.max(2, lh >> 1);
      this.levels.push({ a: makeRT(lw, lh, true), b: makeRT(lw, lh, true) });
    }
    this.fbW = w;
    this.fbH = h;
  }

  analyze(renderer: THREE.WebGLRenderer, readBuffer: THREE.WebGLRenderTarget) {
    const { cols, rows } = this;
    this.shared.tDiffuse.value = readBuffer.texture;
    this.shared.uSourceRes.value.set(readBuffer.width, readBuffer.height);
    this.shared.uGridSize.value.set(cols, rows);
    this.shared.uCellPx.value.set(readBuffer.width / cols, readBuffer.height / rows);
    renderer.setRenderTarget(this.analysisA);
    this.quadA.render(renderer);
    renderer.setRenderTarget(this.analysisB);
    this.quadB.render(renderer);
    renderer.readRenderTargetPixels(this.analysisA, 0, 0, cols, rows, this.bufA);
    renderer.readRenderTargetPixels(this.analysisB, 0, 0, cols, rows, this.bufB);
    // Readback rows are bottom-up; flip to the top-origin layout compose() expects.
    for (let cy = 0; cy < rows; cy++) {
      const srcRow = rows - 1 - cy;
      for (let cx = 0; cx < cols; cx++) {
        const s = (srcRow * cols + cx) * 4;
        const c = cy * cols + cx;
        this.Cr[c] = clamp(halfToFloat(this.bufA[s]) * 255, 0, 255);
        this.Cg[c] = clamp(halfToFloat(this.bufA[s + 1]) * 255, 0, 255);
        this.Cb[c] = clamp(halfToFloat(this.bufA[s + 2]) * 255, 0, 255);
        this.Cl[c] = clamp(halfToFloat(this.bufA[s + 3]), 0, 1);
        this.Jxx[c] = halfToFloat(this.bufB[s]);
        this.Jyy[c] = halfToFloat(this.bufB[s + 1]);
        this.Jxy[c] = halfToFloat(this.bufB[s + 2]);
        this.Cm[c] = clamp(halfToFloat(this.bufB[s + 3]), 0, 1);
        this.Ca[c] = this.Cm[c];
      }
    }
    // 3x3 tensor smoothing -> K (centre weight 1, neighbours 0.5, /5).
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        let a = 0, b = 0, e = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const y = cy + dy;
          if (y < 0 || y >= rows) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const x = cx + dx;
            if (x < 0 || x >= cols) continue;
            const k = y * cols + x, wgt = dx || dy ? 0.5 : 1;
            a += this.Jxx[k] * wgt;
            b += this.Jyy[k] * wgt;
            e += this.Jxy[k] * wgt;
          }
        }
        const c = cy * cols + cx;
        this.Kxx[c] = a / 5;
        this.Kyy[c] = b / 5;
        this.Kxy[c] = e / 5;
      }
    }
  }

  compose(t: number) {
    const P = this.P;
    const { cols, rows, Cm, Cl, Ca, Cr, Cg, Cb, Kxx, Kyy, Kxy, Vis, cellA, cellB } = this;
    const CS = this.cs;
    let pal = P.palette === "source" ? null : P.palette === "custom"
      ? { rampRGB: [hex(P.c1), hex(P.c2), hex(P.c3)], accentRGB: hex(P.c3) }
      : PALETTES[P.palette];
    const nc = cols * rows;
    // levels from the visible subject
    const hist = new Uint32Array(64);
    let cnt = 0;
    for (let c = 0; c < nc; c++) if (Cm[c] >= 0.3) { hist[Math.min(63, (Cl[c] * 64) | 0)]++; cnt++; }
    let lo = 0, hi = 1;
    if (cnt > 20) {
      let acc = 0, i = 0;
      for (; i < 64; i++) { acc += hist[i]; if (acc >= cnt * 0.04) break; }
      lo = i / 64;
      acc = 0;
      for (i = 63; i >= 0; i--) { acc += hist[i]; if (acc >= cnt * 0.03) break; }
      hi = (i + 1) / 64;
    }
    const flat = hi - lo < 0.1;
    if (!this.levelsInit) { this.lo = lo; this.hi = hi; this.levelsInit = cnt > 20; }
    else { this.lo = lerp(this.lo, lo, 0.06); this.hi = lerp(this.hi, hi, 0.06); }
    lo = this.lo;
    hi = Math.max(this.hi, lo + 0.1);
    const tickD = Math.floor(t * 11);
    const rb = P.rainbow, hueBase = (P.hue + t * P.drift * 40) * RAD;
    const hueOn = rb > 0 || P.hue !== 0 || P.drift !== 0, hC = Math.cos(hueBase), hS = Math.sin(hueBase);
    const scr = P.glitch * 0.18 * P.gl_scr;
    const rain = P.rn_on ? P.rain : 0, rnLen = 16 * P.rn_size;
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const c = cy * cols + cx, o = c * 4, m = Cm[c];
        let glyph = 0, I = 0;
        Vis[c] = 0;
        if (m >= 0.3) {
          Vis[c] = 1;
            let L = flat ? 0.7 : clamp((Cl[c] - lo) / (hi - lo), 0, 1);
            L = Math.pow(clamp((L - 0.5) * P.contrast + 0.5, 0, 1), 0.85);
            const a = Kxx[c], b = Kyy[c], e = Kxy[c], tr = a + b, df = a - b;
            const en = Math.min(1, Math.sqrt(tr) * 9), ch = tr > 1e-7 ? Math.sqrt(df * df + 4 * e * e) / tr : 0;
            const hs = hash(cx, cy, 7), hv = hash(cx, cy, hs < 0.2 * P.shimmer ? Math.floor(t * 7 * Math.max(1, P.shimmer)) + 11 : 11), es = en * P.strokes;
            {
              const q = (Math.round((0.5 * Math.atan2(2 * e, df) + Math.PI / 2) / (Math.PI / 4)) % 4 + 4) % 4;
              if (CS.mode === "lines") { if (L > 0.07 || es > 0.3) { glyph = L > 0.6 ? DIR_BOLD[q] : DIR_THIN[q]; I = 0.2 + 0.8 * L; } }
              else if (es > 0.5 && ch > 0.42) { glyph = L > 0.72 && (q === 0 || q === 2) ? (q ? G.BARV : G.BARH) : DIR_BOLD[q]; I = 0.38 + 0.62 * L; }
              else if (es > 0.2 && ch > 0.45 && L < 0.8) { glyph = (q === 0 && L > 0.42) ? G.EQ : (q === 2 && L > 0.42) ? G.VV : DIR_THIN[q]; I = 0.13 + 0.7 * L; }
              else if (CS.mode === "signal") { const Lr = L + (hv - 0.5) * 0.14; let k = 0; while (k < 7 && Lr >= RAMP_AT[k]) k++; const R = RAMPS[k]; glyph = R[(hv * 977 % 1 * R.length) | 0]; I = 0.1 + 0.9 * Math.pow(L, 1.35); }
              else if (CS.mode === "random") { if (L > 0.06) { glyph = CS.ramp[(hv * 977 % 1 * CS.ramp.length) | 0]; I = 0.12 + 0.88 * L; } }
              else { const Lr = clamp(L + (hv - 0.5) * 0.06, 0, 0.9999); glyph = CS.ramp[(Lr * CS.ramp.length) | 0]; I = Math.min(1, 0.42 + 0.78 * L); }
            }
            if (scr > 0 && hash((cy / 3) | 0, Math.floor(t * P.gl_rate), 31) < scr && hash(cx, cy, Math.floor(t * P.gl_rate) + 5) < 0.55) {
              glyph = G.D0 + ((hash(cx, cy, Math.floor(t * P.gl_rate) + 9) * 10) | 0);
              I = Math.max(I, 0.55);
            }
            if (rain > 0) {
              const head = (t * P.rn_speed * (7 + 11 * hash(cx, 3, 91)) + hash(cx, 5, 17) * rows * 1.7) % (rows * 1.7);
              const dd = head - cy, tr2 = dd >= 0 && dd < rnLen ? 1 - dd / rnLen : 0;
              I *= lerp(1, 0.2 + 1.5 * tr2, rain);
              if (dd >= 0 && dd < 1.3) {
                glyph = P.rn_style === "blocks" ? G.BLOCK : G.D0 + (P.rn_style === "binary" ? (hash(cx, cy, tickD) < 0.5 ? 0 : 1) : (hash(cx, cy, tickD) * 10) | 0);
                I = Math.max(I, 0.95 * rain);
              }
            }
            let r = Cr[c], g = Cg[c], bb = Cb[c];
            if (pal) {
              const u = L * 2, A = pal.rampRGB[u < 1 ? 0 : 1], B2 = pal.rampRGB[u < 1 ? 1 : 2], f = u < 1 ? u : u - 1;
              r = lerp(A[0], B2[0], f); g = lerp(A[1], B2[1], f); bb = lerp(A[2], B2[2], f);
              const es2 = Math.min(1, Math.sqrt(tr) * 9) * P.strokes;
              if (es2 > 0.5 && ch > 0.42 && L < 0.6) { r = lerp(r, pal.accentRGB[0], 0.7); g = lerp(g, pal.accentRGB[1], 0.7); bb = lerp(bb, pal.accentRGB[2], 0.7); }
            } else {
              const mx = Math.max(r, g, bb, 1), k = 255 / mx;
              r *= k; g *= k; bb *= k;
              const gray = 0.299 * r + 0.587 * g + 0.114 * bb;
              const satMix = P.sat;
              r = clamp(gray + (r - gray) * satMix, 0, 255); g = clamp(gray + (g - gray) * satMix, 0, 255); bb = clamp(gray + (bb - gray) * satMix, 0, 255);
              const wv = clamp((L - 0.78) / 0.22, 0, 1) * 0.55;
              r = lerp(r, 255, wv); g = lerp(g, 255, wv); bb = lerp(bb, 255, wv);
            }
            if (hueOn) {
              let cs = hC, sn = hS;
              if (rb) { const ang = hueBase + rb * (cx / cols + cy / rows) * 3.1416; cs = Math.cos(ang); sn = Math.sin(ang); }
              const r0 = r, g0 = g, b0 = bb;
              r = clamp(r0 * (0.299 + 0.701 * cs + 0.168 * sn) + g0 * (0.587 - 0.587 * cs + 0.330 * sn) + b0 * (0.114 - 0.114 * cs - 0.497 * sn), 0, 255);
              g = clamp(r0 * (0.299 - 0.299 * cs - 0.328 * sn) + g0 * (0.587 + 0.413 * cs + 0.035 * sn) + b0 * (0.114 - 0.114 * cs + 0.292 * sn), 0, 255);
              bb = clamp(r0 * (0.299 - 0.300 * cs + 1.250 * sn) + g0 * (0.587 - 0.588 * cs - 1.050 * sn) + b0 * (0.114 + 0.886 * cs - 1.203 * sn), 0, 255);
            }
            if (rain > 0) {
              const headIs = (t * P.rn_speed * (7 + 11 * hash(cx, 3, 91)) + hash(cx, 5, 17) * rows * 1.7) % (rows * 1.7);
              if (headIs - cy >= 0 && headIs - cy < 1.3) { r = lerp(r, 255, 0.8 * rain); g = lerp(g, 255, 0.8 * rain); bb = lerp(bb, 255, 0.8 * rain); }
            }
            cellA[o] = r; cellA[o + 1] = g; cellA[o + 2] = bb; cellA[o + 3] = clamp(I, 0, 1) * 255; cellB[o] = glyph;
            continue;
        }
        cellA[o + 3] = 0;
        cellB[o] = 0;
      }
    }
    // thin outline just outside the subject
    if (P.outline) {
      for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
          const c = cy * cols + cx;
          if (Vis[c]) continue;
          const L1 = cx > 0 ? c - 1 : c, R1 = cx < cols - 1 ? c + 1 : c, U1 = cy > 0 ? c - cols : c, D1 = cy < rows - 1 ? c + cols : c;
          let nb = -1;
          if (Vis[L1]) nb = L1; else if (Vis[R1]) nb = R1; else if (Vis[U1]) nb = U1; else if (Vis[D1]) nb = D1;
          if (nb < 0) continue;
          const gx = Cm[R1] * Vis[R1] - Cm[L1] * Vis[L1] + 0.5 * ((Vis[R1] ? 1 : 0) - (Vis[L1] ? 1 : 0));
          const gy = Cm[D1] * Vis[D1] - Cm[U1] * Vis[U1] + 0.5 * ((Vis[D1] ? 1 : 0) - (Vis[U1] ? 1 : 0));
          let dxn = 0, dyn = 0;
          for (let k = 0; k < 4; k++) {
            const x = cx + [1, 1, -1, -1][k], y = cy + [1, -1, 1, -1][k];
            if (x >= 0 && y >= 0 && x < cols && y < rows && Vis[y * cols + x]) { dxn += [1, 1, -1, -1][k] * 0.5; dyn += [1, -1, 1, -1][k] * 0.5; }
          }
          const q = (Math.round((Math.atan2(gy + dyn, gx + dxn) + Math.PI / 2) / (Math.PI / 4)) % 4 + 4) % 4;
          const o = c * 4, n = nb * 4;
          cellA[o] = cellA[n]; cellA[o + 1] = cellA[n + 1]; cellA[o + 2] = cellA[n + 2]; cellA[o + 3] = 62; cellB[o] = DIR_THIN[q];
        }
      }
    }
  }

  restart() {
    this._t0 = performance.now();
    this.levelsInit = false;
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const P = this.P;
    const now = performance.now();
    if (this._t0 == null) this._t0 = now;
    this._lastRender = now;
    const t = ((now - this._t0) / 1000) * (P.speed || 1);

    this.ensureGrid(readBuffer.width, readBuffer.height);
    this.ensureTargets(readBuffer.width, readBuffer.height);
    this.analyze(renderer, readBuffer);
    this.compose(t);
    this.cellTexA.needsUpdate = true;
    this.cellTexB.needsUpdate = true;

    // glyph pass -> fbBase
    renderer.setRenderTarget(this.fbBase);
    this.quadGlyph.render(renderer);

    // blur pyramid
    let prev = this.fbBase;
    for (const l of this.levels) {
      this.uniformsBlur.uT.value = prev.texture;
      this.uniformsBlur.uDir.value.set(1 / l.a.width, 0);
      renderer.setRenderTarget(l.b);
      this.quadBlur.render(renderer);
      this.uniformsBlur.uT.value = l.b.texture;
      this.uniformsBlur.uDir.value.set(0, 1 / l.a.height);
      renderer.setRenderTarget(l.a);
      this.quadBlur.render(renderer);
      prev = l.a;
    }

    // composite
    const u = this.uniformsComp;
    u.uBase.value = this.fbBase.texture;
    u.uB1.value = this.levels[0].a.texture;
    u.uB2.value = this.levels[1].a.texture;
    u.uB3.value = this.levels[2].a.texture;
    u.uB4.value = this.levels[3].a.texture;
    u.uGlow.value = P.glow;
    u.uTime.value = t;
    u.uScan.value = P.scan;
    u.uGrain.value = P.grain;
    u.uFringe.value = P.fringe;
    u.uPaper.value = P.paper ? 1 : 0;
    u.uRows.value = readBuffer.height / 3;
    u.uAlpha.value = 0;
    u.uCurve.value = P.curve;
    u.uGlitch.value = P.glitch;
    u.uExpo.value = P.expo;
    u.uFx.value.set(P.fx_star, P.fx_halo, readBuffer.width / Math.max(1, readBuffer.height));
    u.uG1.value.set(P.gl_shift, P.gl_bands, P.gl_rate, P.gl_rgb);
    u.uG2.value.set(P.gl_blocks, P.gl_static, P.gl_roll, 0);
    const bk = hex(P.back);
    u.uBack.value.set((bk[0] / 255) * 0.9, (bk[1] / 255) * 0.9, (bk[2] / 255) * 0.9);

    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
      this.quadComp.render(renderer);
    } else {
      renderer.setRenderTarget(writeBuffer);
      if (this.clear) renderer.clear();
      this.quadComp.render(renderer);
    }
  }

  dispose() {
    this.analysisA?.dispose();
    this.analysisB?.dispose();
    this.fbBase?.dispose();
    for (const l of this.levels) { l.a.dispose(); l.b.dispose(); }
    this.cellTexA?.dispose();
    this.cellTexB?.dispose();
    this.atlasTex.dispose();
    this.materialA.dispose();
    this.materialB.dispose();
    this.materialGlyph.dispose();
    this.materialBlur.dispose();
    this.materialComp.dispose();
    this.quadA.dispose();
    this.quadB.dispose();
    this.quadGlyph.dispose();
    this.quadBlur.dispose();
    this.quadComp.dispose();
    this.analysisA = null;
    this.analysisB = null;
    this.fbBase = null;
    this.levels = [];
  }
}
