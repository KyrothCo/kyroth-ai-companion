import { roomSightline } from "./roomCamera.ts";
import * as THREE from "three";



export type RoomMood = "night" | "dusk" | "golden" | "crimson";
export type RoomPropId = "neon" | "candles" | "pc" | "rain" | "fairy" | "wardrobe";

export interface RoomSpot {
  id: string;
  label: string;
  position: [number, number, number];
  yaw: number;
  poses: string[];
}

const ROOM_IDLES = ["idle.vrma", "idle_5.vrma"];

export const ROOM_SPOTS: RoomSpot[] = [
  {
    id: "center",
    label: "Center",
    position: [0, 0, 0],
    yaw: 0,
    poses: ROOM_IDLES,
  },
  {
    id: "mirror",
    label: "Mirror",
    position: [1.08, 0, -1.96],
    yaw: -0.35,
    poses: ROOM_IDLES,
  },
  {
    id: "bed",
    label: "Bed",
    position: [-1.18, 0, -1.78],
    yaw: 0.58,
    poses: ROOM_IDLES,
  },
  {
    id: "sofa",
    label: "Sofa",
    position: [-1.22, 0, 0.2],
    yaw: 0.72,
    poses: ROOM_IDLES,
  },
  {
    id: "pc",
    label: "PC Desk",
    position: [1.58, 0, -0.78],
    yaw: -0.45,
    poses: ROOM_IDLES,
  },
  {
    id: "window",
    label: "Window",
    position: [-1.92, 0, 1.38],
    yaw: 0.78,
    poses: ROOM_IDLES,
  },
  {
    id: "kitchen",
    label: "Kitchen",
    position: [-1.62, 0, 2.52],
    yaw: -0.42,
    poses: ROOM_IDLES,
  },
  {
    id: "wardrobe",
    label: "Wardrobe",
    position: [2.04, 0, 2.26],
    yaw: 1.12,
    poses: ROOM_IDLES,
  },
  {
    id: "entry",
    label: "Entry",
    position: [0.22, 0, 2.52],
    yaw: -0.18,
    poses: ROOM_IDLES,
  },
];

export interface RoomController {
  group: THREE.Group;
  setVisible(visible: boolean): void;
  setMood(mood: RoomMood): void;
  getMood(): RoomMood;
  setPropState(id: RoomPropId, on: boolean): void;
  getPropStates(): Record<RoomPropId, boolean>;
  handleClick(raycaster: THREE.Raycaster): RoomPropId | null;
  update(delta: number, elapsed: number, camera?: THREE.Camera, face?: THREE.Vector3): void;
  dispose(): void;
}

type MoodPalette = {
  background: number;
  fog: number;
  fogDensity: number;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  buildingFar: string;
  buildingNear: string;
  windowGlow: string;
  windowGlowChance: number;
  windowLightColor: number;
  windowLightIntensity: number;
  ambientFillColor: number;
  ambientFillIntensity: number;
  lampColor: number;
  lampIntensity: number;
  ledStripColor: number;
  ledStripIntensity: number;
  screenGlowIntensity: number;
  pcRgbA: number;
  pcRgbB: number;
  dustColor: number;
  dustOpacity: number;
  wallTint: number;
  ceilingTint: number;
};

const MOODS: Record<RoomMood, MoodPalette> = {
  golden: {
    background: 0xded9d0,
    fog: 0xdfd8cd,
    fogDensity: 0.012,
    skyTop: "#7fb2dc",
    skyMid: "#c8dceb",
    skyBottom: "#f8ebd4",
    buildingFar: "#b9c5d1",
    buildingNear: "#8e99a6",
    windowGlow: "#fff7e2",
    windowGlowChance: 0.06,
    windowLightColor: 0xfff3de,
    windowLightIntensity: 2.35,
    ambientFillColor: 0xf4eee6,
    ambientFillIntensity: 0.72,
    lampColor: 0xffd29a,
    lampIntensity: 1.15,
    ledStripColor: 0xffca8a,
    ledStripIntensity: 0.55,
    screenGlowIntensity: 0.85,
    pcRgbA: 0x5eead4,
    pcRgbB: 0x93c5fd,
    dustColor: 0xfff8e6,
    dustOpacity: 0.44,
    wallTint: 0xffffff,
    ceilingTint: 0xf8f5f0,
  },
  dusk: {
    background: 0x201924,
    fog: 0x231b27,
    fogDensity: 0.022,
    skyTop: "#282246",
    skyMid: "#7d4563",
    skyBottom: "#ec9b72",
    buildingFar: "#382845",
    buildingNear: "#1f1629",
    windowGlow: "#ffe2ad",
    windowGlowChance: 0.34,
    windowLightColor: 0xf5ab8e,
    windowLightIntensity: 1.85,
    ambientFillColor: 0x7b6a88,
    ambientFillIntensity: 0.34,
    lampColor: 0xffb76e,
    lampIntensity: 2.6,
    ledStripColor: 0xff9f5a,
    ledStripIntensity: 1.05,
    screenGlowIntensity: 1.25,
    pcRgbA: 0x38bdf8,
    pcRgbB: 0xf472b6,
    dustColor: 0xffdec4,
    dustOpacity: 0.52,
    wallTint: 0xc2b2b8,
    ceilingTint: 0x8f8089,
  },
  night: {
    background: 0x0e1118,
    fog: 0x10131b,
    fogDensity: 0.028,
    skyTop: "#070b18",
    skyMid: "#15213e",
    skyBottom: "#382b47",
    buildingFar: "#10172b",
    buildingNear: "#090d19",
    windowGlow: "#ffd898",
    windowGlowChance: 0.48,
    windowLightColor: 0x7a9ad8,
    windowLightIntensity: 1.25,
    ambientFillColor: 0x3c4a6b,
    ambientFillIntensity: 0.24,
    lampColor: 0xffb366,
    lampIntensity: 3.1,
    ledStripColor: 0xff944d,
    ledStripIntensity: 1.2,
    screenGlowIntensity: 1.4,
    pcRgbA: 0x22d3ee,
    pcRgbB: 0xc084fc,
    dustColor: 0xe6efff,
    dustOpacity: 0.46,
    wallTint: 0x7e8392,
    ceilingTint: 0x565a68,
  },
  crimson: {
    background: 0x160910,
    fog: 0x1b0a12,
    fogDensity: 0.026,
    skyTop: "#0e0610",
    skyMid: "#2c0e22",
    skyBottom: "#5c1830",
    buildingFar: "#1a0a18",
    buildingNear: "#100610",
    windowGlow: "#ff9bb5",
    windowGlowChance: 0.44,
    windowLightColor: 0xff6b8b,
    windowLightIntensity: 1.45,
    ambientFillColor: 0x4c1d30,
    ambientFillIntensity: 0.28,
    lampColor: 0xff708d,
    lampIntensity: 3.1,
    ledStripColor: 0xff3b6b,
    ledStripIntensity: 1.35,
    screenGlowIntensity: 1.48,
    pcRgbA: 0xff2e63,
    pcRgbB: 0x22d3ee,
    dustColor: 0xffb3c8,
    dustOpacity: 0.56,
    wallTint: 0x9b6b78,
    ceilingTint: 0x5c3642,
  },
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  aniso: number,
  {
    srgb = true,
    repeatX = 1,
    repeatY = 1,
    clamp = false,
  }: { srgb?: boolean; repeatX?: number; repeatY?: number; clamp?: boolean } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, aniso);
  if (clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Procedural PBR Textures (zero external 404s)
// ---------------------------------------------------------------------------

function createOakPlankTextures(aniso: number) {
  const size = 1024;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(1309);

  aCtx.fillStyle = "#b59b7c";
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#b0b0b0";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#4a4a4a";
  bCtx.fillRect(0, 0, size, size);

  const rows = 9;
  const cols = 3;
  const plankH = size / rows;
  const plankW = size / cols;

  for (let row = 0; row < rows; row++) {
    const offset = (row * 0.37) % 1;
    for (let col = -1; col <= cols; col++) {
      const x = (col + offset) * plankW;
      const y = row * plankH;
      const gap = 2;

      const l = 66 + rand() * 12;
      const h = 32 + rand() * 6;
      const s = 26 + rand() * 10;
      aCtx.fillStyle = `hsl(${h}, ${s}%, ${l}%)`;
      aCtx.fillRect(x + gap, y + gap, plankW - gap * 2, plankH - gap * 2);

      // Gentle Nordic honey-oak wood grain lines
      for (let g = 0; g < 22; g++) {
        const gy = y + gap + ((g + rand() * 0.7) / 22) * (plankH - gap * 2);
        const alpha = 0.04 + rand() * 0.11;
        aCtx.strokeStyle = rand() > 0.3 ? `rgba(118, 86, 54, ${alpha})` : `rgba(244, 232, 212, ${alpha * 0.85})`;
        aCtx.lineWidth = 0.8 + rand() * 1.6;
        aCtx.beginPath();
        aCtx.moveTo(x + gap, gy);
        const w = (rand() - 0.5) * 9;
        aCtx.bezierCurveTo(
          x + plankW * 0.33,
          gy + w,
          x + plankW * 0.66,
          gy - w * 0.6,
          x + plankW - gap,
          gy + (rand() - 0.5) * 3
        );
        aCtx.stroke();

        bCtx.strokeStyle = rand() > 0.5 ? `rgba(120,120,120,${alpha})` : `rgba(210,210,210,${alpha})`;
        bCtx.lineWidth = 1;
        bCtx.beginPath();
        bCtx.moveTo(x + gap, gy);
        bCtx.lineTo(x + plankW - gap, gy);
        bCtx.stroke();
      }

      // Subtle knot occasionally
      if (rand() > 0.72) {
        const kx = x + 36 + rand() * (plankW - 72);
        const ky = y + 20 + rand() * (plankH - 40);
        aCtx.fillStyle = "rgba(112, 82, 50, 0.24)";
        aCtx.beginPath();
        aCtx.ellipse(kx, ky, 9 + rand() * 8, 4 + rand() * 3, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
        aCtx.fill();
      }

      const rv = Math.round(138 + rand() * 48);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + gap, y + gap, plankW - gap * 2, plankH - gap * 2);

      bCtx.fillStyle = "rgba(175,175,175,0.45)";
      bCtx.fillRect(x + gap, y + gap, plankW - gap * 2, plankH - gap * 2);
    }
  }

  return {
    map: configureTex(albedoC, aniso, { srgb: true, repeatX: 3.4, repeatY: 3.4 }),
    roughnessMap: configureTex(roughC, aniso, { srgb: false, repeatX: 3.4, repeatY: 3.4 }),
    bumpMap: configureTex(bumpC, aniso, { srgb: false, repeatX: 3.4, repeatY: 3.4 }),
  };
}

function createPlasterTextures(aniso: number, baseHex: string, contrast = 12) {
  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(baseHex.charCodeAt(1) * 733 + contrast);

  aCtx.fillStyle = baseHex;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 20 + rand() * 72;
    const ry = 14 + rand() * 46;
    const light = rand() > 0.5;
    const a = 0.014 + rand() * 0.025;
    const g = aCtx.createRadialGradient(cx, cy, 0, cx, cy, rx);
    g.addColorStop(0, light ? `rgba(255,253,248,${a})` : `rgba(120,112,102,${a})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();

    const bv = light ? 128 + contrast : 128 - contrast;
    const bg = bCtx.createRadialGradient(cx, cy, 0, cx, cy, rx);
    bg.addColorStop(0, `rgba(${bv},${bv},${bv},0.14)`);
    bg.addColorStop(1, "rgba(128,128,128,0)");
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: configureTex(albedoC, aniso, { srgb: true, repeatX: 2.2, repeatY: 1.4 }),
    bumpMap: configureTex(bumpC, aniso, { srgb: false, repeatX: 2.2, repeatY: 1.4 }),
  };
}

function createSageRugTextures(aniso: number) {
  const size = 1024;
  const [albedoC, ctx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(4407);

  ctx.fillStyle = "#7c8576";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Textured woven herringbone/bouclé grid pattern (matches reference Image 2!)
  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const diag = ((x + y) / step) % 2 === 0;
      const n = (rand() - 0.5) * 18;
      const r = Math.round((diag ? 128 : 114) + n);
      const g = Math.round((diag ? 136 : 122) + n);
      const b = Math.round((diag ? 121 : 108) + n);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, step - 1, step - 1);

      const bv = Math.round((diag ? 158 : 102) + n * 1.4);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, step - 1, step - 1);
    }
  }

  // Subtle woven cream border trim
  ctx.strokeStyle = "#b8b4a6";
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.strokeStyle = "rgba(82, 88, 76, 0.45)";
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, size - 64, size - 64);

  return {
    map: configureTex(albedoC, aniso, { srgb: true, clamp: true }),
    bumpMap: configureTex(bumpC, aniso, { srgb: false, clamp: true }),
  };
}

function createLinenDuvetTexture(aniso: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const rand = mulberry32(9021);
  ctx.fillStyle = "#8a9588";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? "rgba(232,238,228,0.06)" : "rgba(58,66,56,0.07)";
    ctx.fillRect(x, y, 2 + rand() * 3, 1);
  }
  for (let i = 0; i < 36; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 28 + rand() * 68;
    const ry = 18 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    const light = rand() > 0.48;
    g.addColorStop(0, light ? "rgba(220,228,216,0.11)" : "rgba(56,64,54,0.12)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTex(c, aniso, { srgb: true, clamp: true });
}

function createStripedPillowTexture(aniso: number) {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = "#eceae3";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#484d52";
  for (let y = 0; y < size; y += 16) {
    ctx.fillRect(0, y, size, 6);
  }
  return configureTex(c, aniso, { srgb: true, repeatX: 1, repeatY: 1 });
}

function createPegboardTexture(aniso: number) {
  const w = 1024;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = "#f2f0eb";
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#c8c3ba";
  const stepX = 36;
  const stepY = 36;
  for (let row = 0; row * stepY + 26 < h - 16; row++) {
    const offset = row % 2 === 0 ? 0 : stepX * 0.5;
    for (let x = 28 + offset; x < w - 18; x += stepX) {
      const y = 26 + row * stepY;
      ctx.beginPath();
      ctx.roundRect(x - 3.5, y - 9, 7, 18, 3.5);
      ctx.fill();
    }
  }
  ctx.strokeStyle = "#dedad2";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  return configureTex(c, aniso, { srgb: true, clamp: true });
}

function createUltrawideScreenTexture(aniso: number) {
  const w = 1024;
  const h = 440;
  const [c, ctx] = makeCanvas(w, h);

  // Dark sleek creative wallpaper backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#0b1120");
  bg.addColorStop(0.5, "#171c30");
  bg.addColorStop(1, "#1e162e");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Ambient cyan & rose-violet abstract nebula arcs
  const g1 = ctx.createRadialGradient(w * 0.28, h * 0.45, 20, w * 0.28, h * 0.45, 280);
  g1.addColorStop(0, "rgba(56, 189, 248, 0.55)");
  g1.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.72, h * 0.55, 20, w * 0.72, h * 0.55, 260);
  g2.addColorStop(0, "rgba(192, 132, 252, 0.48)");
  g2.addColorStop(1, "rgba(192, 132, 252, 0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  // Top translucent mac/desktop status bar
  ctx.fillStyle = "rgba(10, 14, 24, 0.65)";
  ctx.fillRect(0, 0, w, 24);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillRect(18, 9, 52, 6);
  ctx.fillRect(w - 110, 9, 92, 6);

  // Floating 3D Studio App window (left-center)
  ctx.fillStyle = "rgba(18, 22, 34, 0.88)";
  ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(44, 48, 560, 326, 12);
  ctx.fill();
  ctx.stroke();

  // Viewport grid inside app
  ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
  ctx.lineWidth = 1;
  for (let gx = 68; gx < 590; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 90);
    ctx.lineTo(gx, 344);
    ctx.stroke();
  }
  for (let gy = 90; gy < 350; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(68, gy);
    ctx.lineTo(584, gy);
    ctx.stroke();
  }
  // Glowing stylized wireframe sphere / render preview
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(322, 214, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(322, 214, 78, 28, 0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#c084fc";
  ctx.beginPath();
  ctx.ellipse(322, 214, 78, 28, -0.55, 0, Math.PI * 2);
  ctx.stroke();

  // Right floating Audio / Inspector card
  ctx.fillStyle = "rgba(18, 22, 34, 0.88)";
  ctx.strokeStyle = "rgba(148, 163, 184, 0.32)";
  ctx.beginPath();
  ctx.roundRect(628, 48, 352, 178, 12);
  ctx.fill();
  ctx.stroke();
  // Audio waveform bars
  for (let i = 0; i < 24; i++) {
    const bh = 18 + Math.abs(Math.sin(i * 0.55)) * 84;
    const hue = 185 + i * 4.5;
    ctx.fillStyle = `hsl(${hue}, 82%, 64%)`;
    ctx.beginPath();
    ctx.roundRect(654 + i * 12.5, 198 - bh, 7, bh, 3);
    ctx.fill();
  }

  // Bottom-right timeline card
  ctx.fillStyle = "rgba(18, 22, 34, 0.88)";
  ctx.beginPath();
  ctx.roundRect(628, 246, 352, 128, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(56, 189, 248, 0.8)";
  ctx.fillRect(652, 274, 210, 12);
  ctx.fillStyle = "rgba(192, 132, 252, 0.8)";
  ctx.fillRect(692, 298, 240, 12);
  ctx.fillStyle = "rgba(94, 234, 212, 0.8)";
  ctx.fillRect(652, 322, 165, 12);
  ctx.fillStyle = "rgba(244, 114, 182, 0.8)";
  ctx.fillRect(720, 346, 190, 10);

  // Subtle centered taskbar dock
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 150, h - 46, 300, 34, 10);
  ctx.fill();
  const dockCols = ["#38bdf8", "#a855f7", "#34d399", "#fbbf24", "#f472b6", "#60a5fa", "#94a3b8"];
  dockCols.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(w * 0.5 - 130 + i * 38, h - 39, 22, 22, 6);
    ctx.fill();
  });

  return configureTex(c, aniso, { srgb: true, clamp: true });
}

function createVerticalScreenTexture(aniso: number) {
  const w = 360;
  const h = 640;
  const [c, ctx] = makeCanvas(w, h);
  const rand = mulberry32(883);

  ctx.fillStyle = "#0e121b";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#171d2c";
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = "#f43f5e";
  ctx.beginPath();
  ctx.arc(20, 17, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(38, 17, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#34d399";
  ctx.beginPath();
  ctx.arc(56, 17, 5, 0, Math.PI * 2);
  ctx.fill();

  // Crisp syntax-highlighted code lines
  const colors = ["#7dd3fc", "#c084fc", "#5eead4", "#fda4af", "#cbd5e1", "#fcd34d"];
  for (let y = 56; y < 448; y += 18) {
    const indent = (rand() > 0.65 ? 2 : rand() > 0.4 ? 1 : 0) * 18;
    let x = 22 + indent;
    const segs = 2 + Math.floor(rand() * 3);
    for (let s = 0; s < segs; s++) {
      const segW = 24 + rand() * 78;
      if (x + segW > w - 18) break;
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.roundRect(x, y, segW, 7, 3);
      ctx.fill();
      x += segW + 10;
    }
  }
  ctx.globalAlpha = 1;

  // Bottom system monitor panel (GPU/CPU gauges)
  ctx.fillStyle = "#151b29";
  ctx.beginPath();
  ctx.roundRect(18, 466, w - 36, 152, 12);
  ctx.fill();
  const labels = [
    { col: "#38bdf8", pct: 0.72, y: 500 },
    { col: "#c084fc", pct: 0.86, y: 538 },
    { col: "#34d399", pct: 0.54, y: 576 },
  ];
  for (const row of labels) {
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect(38, row.y, w - 76, 12, 6);
    ctx.fill();
    ctx.fillStyle = row.col;
    ctx.beginPath();
    ctx.roundRect(38, row.y, (w - 76) * row.pct, 12, 6);
    ctx.fill();
  }

  return configureTex(c, aniso, { srgb: true, clamp: true });
}

function createKeyboardTexture(aniso: number) {
  const w = 512;
  const h = 192;
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = "#222428";
  ctx.fillRect(0, 0, w, h);

  const rows = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.8, 1],
    [1.4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.4, 1],
    [1.7, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.1, 1],
    [2.1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.7, 1, 1],
    [1.2, 1.2, 1.2, 6.2, 1.1, 1.1, 1, 1, 1],
  ];
  const pad = 10;
  const rowH = (h - pad * 2) / rows.length;
  rows.forEach((row, r) => {
    const total = row.reduce((a, b) => a + b, 0);
    let x = pad;
    const availW = w - pad * 2;
    row.forEach((unit, k) => {
      const kw = (unit / total) * availW;
      const isAccent = (r === 0 && k === 0) || (r === 2 && k === row.length - 2);
      const isMod = k === 0 || k >= row.length - 2 || (r === 4 && k !== 3);
      ctx.fillStyle = isAccent ? "#7b9178" : isMod ? "#c5c3bc" : "#ebe9e2";
      ctx.beginPath();
      ctx.roundRect(x + 2, pad + r * rowH + 2, kw - 4, rowH - 5, 4);
      ctx.fill();
      x += kw;
    });
  });

  return configureTex(c, aniso, { srgb: true, clamp: true });
}

function createGalleryPrintTexture(aniso: number, variant: number) {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = "#f2eee7";
  ctx.fillRect(0, 0, size, size);

  if (variant === 0) {
    // Botanical sage monstera silhouette
    ctx.fillStyle = "#e3e1d7";
    ctx.fillRect(22, 22, 212, 212);
    ctx.fillStyle = "#4d6b52";
    ctx.beginPath();
    ctx.ellipse(128, 130, 56, 72, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e3e1d7";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 60);
    ctx.lineTo(128, 200);
    ctx.moveTo(128, 108);
    ctx.lineTo(78, 92);
    ctx.moveTo(128, 138);
    ctx.lineTo(176, 122);
    ctx.stroke();
  } else if (variant === 1) {
    // Warm architectural arches
    ctx.fillStyle = "#d9c9b4";
    ctx.fillRect(22, 22, 212, 212);
    ctx.fillStyle = "#8a6246";
    ctx.beginPath();
    ctx.arc(105, 135, 58, Math.PI, 0);
    ctx.lineTo(163, 234);
    ctx.lineTo(47, 234);
    ctx.fill();
    ctx.fillStyle = "#ece3d5";
    ctx.beginPath();
    ctx.arc(165, 105, 30, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 2) {
    // Minimal charcoal & cream abstract landscape
    ctx.fillStyle = "#e9e6de";
    ctx.fillRect(22, 22, 212, 212);
    ctx.fillStyle = "#3c433e";
    ctx.beginPath();
    ctx.moveTo(22, 180);
    ctx.quadraticCurveTo(96, 102, 234, 168);
    ctx.lineTo(234, 234);
    ctx.lineTo(22, 234);
    ctx.fill();
    ctx.fillStyle = "#b87a58";
    ctx.beginPath();
    ctx.arc(168, 86, 26, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Misty forest polaroid photo
    ctx.fillStyle = "#d5ddd7";
    ctx.fillRect(18, 18, 220, 178);
    ctx.fillStyle = "#5f7a66";
    ctx.fillRect(18, 118, 220, 78);
    ctx.fillStyle = "#324538";
    ctx.beginPath();
    ctx.moveTo(45, 196);
    ctx.lineTo(75, 104);
    ctx.lineTo(105, 196);
    ctx.moveTo(132, 196);
    ctx.lineTo(172, 92);
    ctx.lineTo(212, 196);
    ctx.fill();
  }

  return configureTex(c, aniso, { srgb: true, clamp: true });
}

function createClockFaceTexture(aniso: number) {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  ctx.fillStyle = "#f2eee6";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#2b2927";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 96, cx + Math.sin(a) * 96);
    ctx.rotate(a);
    ctx.fillRect(-10, i % 3 === 0 ? -3.5 : -2, i % 3 === 0 ? 20 : 12, i % 3 === 0 ? 7 : 4);
    ctx.restore();
  }
  return configureTex(c, aniso, { srgb: true, clamp: true });
}

function createMirrorTexture(aniso: number) {
  const [c, ctx] = makeCanvas(256, 512);
  const g = ctx.createLinearGradient(0, 0, 256, 512);
  g.addColorStop(0, "#d4d8d4");
  g.addColorStop(0.28, "#aeb5b0");
  g.addColorStop(0.55, "#838a84");
  g.addColorStop(0.78, "#586059");
  g.addColorStop(1, "#383f3a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = "rgba(255,252,245,0.22)";
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(106, 0);
  ctx.lineTo(0, 290);
  ctx.lineTo(0, 175);
  ctx.closePath();
  ctx.fill();
  return configureTex(c, aniso, { srgb: true, clamp: true });
}

function createMeshTexture(aniso: number) {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = "#b8b9be";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#8a8d94";
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      ctx.fillRect(x, y, 4, 4);
    }
  }
  return configureTex(c, aniso, { srgb: true, repeatX: 4, repeatY: 4 });
}

function paintSkylineCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, palette: MoodPalette) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(0.55, palette.skyMid);
  skyGrad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  const rand = mulberry32(4173);

  // Soft wispy clouds in daylight/dusk
  if (palette.windowGlowChance < 0.25) {
    for (let i = 0; i < 12; i++) {
      const cx = rand() * w;
      const cy = 60 + rand() * (h * 0.42);
      const rx = 80 + rand() * 140;
      const ry = 22 + rand() * 32;
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      cg.addColorStop(0, "rgba(255,253,248,0.48)");
      cg.addColorStop(1, "rgba(255,253,248,0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 75; i++) {
      ctx.fillStyle = `rgba(255,248,236,${0.25 + rand() * 0.5})`;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h * 0.46, 0.7 + rand() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Distant skyline silhouette
  ctx.fillStyle = palette.buildingFar;
  let bx = -10;
  while (bx < w + 20) {
    const bw = 46 + rand() * 76;
    const bh = 130 + rand() * 185;
    ctx.fillRect(bx, h - bh, bw - 3, bh);
    bx += bw - 6;
  }

  // Near high-rises + subtle windows
  bx = -12;
  while (bx < w + 20) {
    const bw = 58 + rand() * 96;
    const bh = 95 + rand() * 215;
    const topY = h - bh;
    ctx.fillStyle = palette.buildingNear;
    ctx.fillRect(bx, topY, bw - 4, bh);

    const cols = Math.floor((bw - 18) / 12);
    const rows = Math.floor((bh - 22) / 14);
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if (rand() < palette.windowGlowChance) {
          ctx.fillStyle = palette.windowGlow;
          ctx.globalAlpha = 0.48 + rand() * 0.42;
          ctx.fillRect(bx + 8 + col * 12, topY + 12 + r * 14, 6, 8);
        }
      }
    }
    ctx.globalAlpha = 1;
    bx += bw + 6 + rand() * 14;
  }

  const haze = ctx.createLinearGradient(0, h * 0.62, 0, h);
  haze.addColorStop(0, "rgba(0,0,0,0)");
  haze.addColorStop(1, palette.skyBottom + "66");
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
}

function createContactShadowTexture() {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(18, 22, 18, 0.42)");
  g.addColorStop(0.5, "rgba(18, 22, 18, 0.18)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDustSpriteTexture() {
  const size = 64;
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255, 252, 240, 1.0)");
  g.addColorStop(0.32, "rgba(255, 246, 226, 0.62)");
  g.addColorStop(0.7, "rgba(255, 236, 204, 0.12)");
  g.addColorStop(1, "rgba(255, 228, 190, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Composite Plant & Decor Builders
// ---------------------------------------------------------------------------

function makeLeafGeometry(track: <T extends { dispose(): void }>(obj: T) => T, size = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-0.07 * size, 0.02 * size, -0.12 * size, 0.12 * size, -0.095 * size, 0.21 * size);
  s.bezierCurveTo(-0.065 * size, 0.28 * size, -0.015 * size, 0.32 * size, 0, 0.34 * size);
  s.bezierCurveTo(0.015 * size, 0.32 * size, 0.065 * size, 0.28 * size, 0.095 * size, 0.21 * size);
  s.bezierCurveTo(0.12 * size, 0.12 * size, 0.07 * size, 0.02 * size, 0, 0);
  const geo = track(new THREE.ShapeGeometry(s, 10));
  const lp = geo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const lx = lp.getX(i);
    const ly = lp.getY(i);
    lp.setZ(i, -ly * ly * 0.58 - Math.abs(lx) * 0.16);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildMonsteraPlant(
  stemMat: THREE.Material,
  leafMatA: THREE.Material,
  leafMatB: THREE.Material,
  potMat: THREE.Material,
  soilMat: THREE.Material,
  woodMat: THREE.Material,
  track: <T extends { dispose(): void }>(obj: T) => T,
  scale = 1,
  seed = 17
) {
  const group = new THREE.Group();
  const rand = mulberry32(seed);

  const standBarGeo = track(new THREE.BoxGeometry(0.32, 0.024, 0.026));
  const b1 = new THREE.Mesh(standBarGeo, woodMat);
  b1.position.y = 0.13;
  group.add(b1);
  const b2 = new THREE.Mesh(standBarGeo, woodMat);
  b2.position.y = 0.13;
  b2.rotation.y = Math.PI / 2;
  group.add(b2);

  const legGeo = track(new THREE.CylinderGeometry(0.013, 0.011, 0.23, 10));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(Math.cos(a) * 0.145, 0.115, Math.sin(a) * 0.145);
    group.add(leg);
  }

  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.115, 0),
    new THREE.Vector2(0.16, 0.11),
    new THREE.Vector2(0.165, 0.28),
    new THREE.Vector2(0.15, 0.305),
    new THREE.Vector2(0.14, 0.275),
  ];
  const pot = new THREE.Mesh(track(new THREE.LatheGeometry(pts, 24)), potMat);
  pot.position.y = 0.125;
  group.add(pot);

  const soil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.142, 0.134, 0.036, 18)), soilMat);
  soil.position.y = 0.39;
  group.add(soil);

  const leafGeo = makeLeafGeometry(track, 1.0);
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    const reach = 0.16 + rand() * 0.22;
    const height = 0.38 + rand() * 0.36;
    const tx = Math.cos(angle) * reach;
    const tz = Math.sin(angle) * reach;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(angle) * 0.025, 0.39, Math.sin(angle) * 0.025),
      new THREE.Vector3(tx * 0.42, 0.39 + height * 0.62, tz * 0.42),
      new THREE.Vector3(tx, 0.39 + height, tz),
    ]);
    group.add(new THREE.Mesh(track(new THREE.TubeGeometry(curve, 10, 0.0085, 6, false)), stemMat));

    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMatA : leafMatB);
    leaf.position.set(tx, 0.39 + height, tz);
    leaf.scale.setScalar(0.68 + rand() * 0.45);
    leaf.rotation.set(0.45 + rand() * 0.5, -angle + Math.PI / 2, (rand() - 0.5) * 0.26);
    group.add(leaf);
  }

  group.scale.setScalar(scale);
  return group;
}

function buildMiniPottedPlant(
  leafMatA: THREE.Material,
  leafMatB: THREE.Material,
  potMat: THREE.Material,
  soilMat: THREE.Material,
  track: <T extends { dispose(): void }>(obj: T) => T,
  seed = 11,
  scale = 1,
  trailingCount = 0,
  trailLength = 0.55
) {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  const pot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.072, 0.056, 0.11, 18)), potMat);
  pot.position.y = 0.055;
  group.add(pot);
  const soil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.066, 0.064, 0.012, 14)), soilMat);
  soil.position.y = 0.106;
  group.add(soil);

  const leafGeo = makeLeafGeometry(track, 0.28);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.4;
    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMatA : leafMatB);
    leaf.position.set(Math.cos(a) * 0.025, 0.11 + rand() * 0.03, Math.sin(a) * 0.025);
    leaf.rotation.set(0.65 + rand() * 0.55, -a + Math.PI / 2, (rand() - 0.5) * 0.3);
    leaf.scale.setScalar(0.85 + rand() * 0.45);
    group.add(leaf);
  }

  // Trailing pothos vines cascading forward (+Z)
  for (let v = 0; v < trailingCount; v++) {
    const spreadX = (v - (trailingCount - 1) * 0.5) * 0.065;
    const len = trailLength * (0.72 + rand() * 0.42);
    const pts = [
      new THREE.Vector3(spreadX * 0.4, 0.105, 0.045),
      new THREE.Vector3(spreadX * 1.4, 0.04, 0.11),
      new THREE.Vector3(spreadX * 2.1 + (rand() - 0.5) * 0.06, -len * 0.45, 0.10 + (rand() - 0.5) * 0.04),
      new THREE.Vector3(spreadX * 2.6 + (rand() - 0.5) * 0.08, -len, 0.08 + (rand() - 0.5) * 0.05),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    group.add(new THREE.Mesh(track(new THREE.TubeGeometry(curve, 14, 0.004, 5, false)), leafMatA));
    const leafCount = 5 + Math.floor(rand() * 4);
    for (let k = 1; k <= leafCount; k++) {
      const p = curve.getPoint(k / (leafCount + 0.5));
      const lf = new THREE.Mesh(leafGeo, k % 2 === 0 ? leafMatA : leafMatB);
      lf.position.copy(p);
      lf.scale.setScalar(0.62 + rand() * 0.35);
      lf.rotation.set(1.1 + rand() * 0.5, (rand() - 0.5) * 1.4, (rand() - 0.5) * 0.5);
      group.add(lf);
    }
  }

  group.scale.setScalar(scale);
  return group;
}

function buildCurtainPanel(
  width: number,
  height: number,
  mat: THREE.Material,
  track: <T extends { dispose(): void }>(obj: T) => T,
  seed = 1
) {
  const geo = track(new THREE.PlaneGeometry(width, height, 22, 12));
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const t = (x + width / 2) / width;
    const drop = 1 - (y + height / 2) / height;
    p.setZ(i, Math.sin(t * Math.PI * 10 + seed) * (0.04 + drop * 0.024));
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

// ---------------------------------------------------------------------------
// Main Studio Apartment + High-End PC Setup Builder
// ---------------------------------------------------------------------------

export function createRoom(renderer: THREE.WebGLRenderer): RoomController {
  const group = new THREE.Group();
  group.name = "SylviaStudioApartment";

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() ?? 1);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  // --- Textures ---
  const oak = createOakPlankTextures(aniso);
  track(oak.map);
  track(oak.roughnessMap);
  track(oak.bumpMap);

  const wallPlaster = createPlasterTextures(aniso, "#efeae1", 10);
  track(wallPlaster.map);
  track(wallPlaster.bumpMap);

  const sageRug = createSageRugTextures(aniso);
  track(sageRug.map);
  track(sageRug.bumpMap);

  const duvetTex = track(createLinenDuvetTexture(aniso));
  const stripedPillowTex = track(createStripedPillowTexture(aniso));
  const pegboardTex = track(createPegboardTexture(aniso));
  const ultrawideTex = track(createUltrawideScreenTexture(aniso));
  const verticalScreenTex = track(createVerticalScreenTexture(aniso));
  const keyboardTex = track(createKeyboardTexture(aniso));
  const print0 = track(createGalleryPrintTexture(aniso, 0));
  const print1 = track(createGalleryPrintTexture(aniso, 1));
  const print2 = track(createGalleryPrintTexture(aniso, 2));
  const print3 = track(createGalleryPrintTexture(aniso, 3));
  const clockTex = track(createClockFaceTexture(aniso));
  const mirrorTex = track(createMirrorTexture(aniso));
  const meshTex = track(createMeshTexture(aniso));
  const contactShadowTex = track(createContactShadowTexture());
  const dustTex = track(createDustSpriteTexture());

  // Live animated PC screen canvases (redrawn gently at ~14 fps)
  const uwAnimC = ultrawideTex.image as HTMLCanvasElement;
  const uwAnimCtx = uwAnimC.getContext("2d")!;
  const vtAnimC = verticalScreenTex.image as HTMLCanvasElement;
  const vtAnimCtx = vtAnimC.getContext("2d")!;

  // Procedural scrolling rainy window streaks texture
  const [rainCanvas, rainCtx] = makeCanvas(512, 512);
  const rRand = mulberry32(7104);
  rainCtx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 150; i++) {
    const rx = rRand() * 512;
    const ry = rRand() * 512;
    const len = 18 + rRand() * 68;
    const grad = rainCtx.createLinearGradient(rx, ry, rx, ry + len);
    grad.addColorStop(0, "rgba(220,238,255,0)");
    grad.addColorStop(0.75, "rgba(220,238,255,0.42)");
    grad.addColorStop(1, "rgba(255,255,255,0.82)");
    rainCtx.strokeStyle = grad;
    rainCtx.lineWidth = 1.0 + rRand() * 1.6;
    rainCtx.beginPath();
    rainCtx.moveTo(rx, ry);
    rainCtx.lineTo(rx - 3, ry + len);
    rainCtx.stroke();
  }
  const rainTex = track(configureTex(rainCanvas, aniso, { srgb: true, repeatX: 1.6, repeatY: 1.2 }));

  const [skyCanvas, skyCtx] = makeCanvas(1024, 640);
  paintSkylineCanvas(skyCtx, 1024, 640, MOODS.night);
  const skylineTex = track(configureTex(skyCanvas, aniso, { srgb: true, clamp: true }));

  // --- Materials ---
  const floorMat = track(
    new THREE.MeshPhysicalMaterial({
      map: oak.map,
      roughnessMap: oak.roughnessMap,
      bumpMap: oak.bumpMap,
      bumpScale: 0.008,
      roughness: 0.62,
      metalness: 0.04,
      clearcoat: 0.24,
      clearcoatRoughness: 0.42,
    })
  );
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: wallPlaster.map,
      bumpMap: wallPlaster.bumpMap,
      bumpScale: 0.005,
      color: new THREE.Color(MOODS.night.wallTint),
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.FrontSide,
    })
  );
  const ceilingMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(MOODS.night.ceilingTint),
      roughness: 0.95,
      metalness: 0.0,
      side: THREE.FrontSide,
    })
  );
  const trimWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f1eb,
      roughness: 0.62,
      metalness: 0.02,
    })
  );
  const matteWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xefede8,
      roughness: 0.42,
      metalness: 0.05,
    })
  );
  const walnutMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c3c28,
      roughness: 0.56,
      metalness: 0.04,
    })
  );
  const lightOakMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2a27d,
      roughness: 0.54,
      metalness: 0.03,
    })
  );
  const sageCabinetMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8ea99a,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const brassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd1af6d,
      roughness: 0.25,
      metalness: 0.92,
      clearcoat: 0.25,
    })
  );
  const brushedAluminumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd0d6,
      roughness: 0.28,
      metalness: 0.88,
    })
  );
  const blackMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x191b20,
      roughness: 0.34,
      metalness: 0.82,
    })
  );
  const darkSlateMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22252b,
      roughness: 0.68,
      metalness: 0.08,
    })
  );
  const creamBoucleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6dfd3,
      roughness: 0.92,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color(0xfaf6f0),
    })
  );
  const sageLinenMat = track(
    new THREE.MeshPhysicalMaterial({
      map: duvetTex,
      roughness: 0.92,
      metalness: 0.0,
      sheen: 0.38,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color(0xc5cfc2),
    })
  );
  const darkSagePillowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c6659,
      roughness: 0.90,
      metalness: 0.0,
    })
  );
  const throwOatMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2b8a6,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const sheerCurtainMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f2ee,
      roughness: 0.88,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
    })
  );
  const taupeDrapeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b8a76,
      roughness: 0.9,
      side: THREE.DoubleSide,
    })
  );
  const ceramicCreamMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe5dfd6,
      roughness: 0.34,
      metalness: 0.03,
    })
  );
  const terracottaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb07558,
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  const ceramicCharcoalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2f3134,
      roughness: 0.44,
      metalness: 0.06,
    })
  );
  const soilMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2b2019,
      roughness: 0.98,
    })
  );
  const stemMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x365c36,
      roughness: 0.66,
    })
  );
  const leafMatA = track(
    new THREE.MeshStandardMaterial({
      color: 0x2e6138,
      roughness: 0.44,
      side: THREE.DoubleSide,
    })
  );
  const leafMatB = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b7e4c,
      roughness: 0.40,
      side: THREE.DoubleSide,
    })
  );
  const ledStripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe2ba,
      emissive: new THREE.Color(MOODS.night.ledStripColor),
      emissiveIntensity: MOODS.night.ledStripIntensity,
      roughness: 0.3,
    })
  );
  const rgbMatA = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(MOODS.night.pcRgbA),
      emissiveIntensity: 1.35,
      roughness: 0.2,
    })
  );
  const rgbMatB = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(MOODS.night.pcRgbB),
      emissiveIntensity: 1.25,
      roughness: 0.2,
    })
  );
  const glassPaneMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbe4f8,
      roughness: 0.06,
      metalness: 0.08,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const windowGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd0e2f5,
      roughness: 0.06,
      metalness: 0.08,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    })
  );
  const skylineMat = track(
    new THREE.MeshBasicMaterial({
      map: skylineTex,
      toneMapped: false,
      fog: false,
    })
  );
  const ultrawideScreenMat = track(
    new THREE.MeshStandardMaterial({
      map: ultrawideTex,
      emissiveMap: ultrawideTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: MOODS.night.screenGlowIntensity,
      roughness: 0.18,
      metalness: 0.06,
    })
  );
  const verticalScreenMat = track(
    new THREE.MeshStandardMaterial({
      map: verticalScreenTex,
      emissiveMap: verticalScreenTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: MOODS.night.screenGlowIntensity * 0.95,
      roughness: 0.18,
      metalness: 0.06,
    })
  );
  const chairMeshMat = track(
    new THREE.MeshStandardMaterial({
      map: meshTex,
      roughness: 0.72,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );

  // --- 1. Studio Apartment Architectural Shell ---
  const ROOM_W = 7.2; // X: -3.6 .. +3.6
  const Z_BACK = -3.0;
  const Z_FRONT = 3.9;
  const ROOM_D = Z_FRONT - Z_BACK; // 6.9
  const Z_CENTER = (Z_BACK + Z_FRONT) * 0.5;
  const ROOM_H = 3.15;

  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(ROOM_W, ROOM_D)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, Z_CENTER);
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(track(new THREE.PlaneGeometry(ROOM_W, ROOM_H)), wallMat);
  backWall.position.set(0, ROOM_H * 0.5, Z_BACK);
  group.add(backWall);

  const rightWall = new THREE.Mesh(track(new THREE.PlaneGeometry(ROOM_D, ROOM_H)), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(ROOM_W * 0.5, ROOM_H * 0.5, Z_CENTER);
  group.add(rightWall);

  // Left wall with wide apartment window opening: Z [-1.85, +1.55], Y [0.68, 2.78]
  const winZ0 = -1.85;
  const winZ1 = 1.55;
  const winY0 = 0.68;
  const winY1 = 2.78;
  const addLeftSeg = (z0: number, z1: number, y0: number, y1: number) => {
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(z1 - z0, y1 - y0)), wallMat);
    m.rotation.y = Math.PI / 2;
    m.position.set(-ROOM_W * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    group.add(m);
  };
  addLeftSeg(Z_BACK, winZ0, 0, ROOM_H);
  addLeftSeg(winZ1, Z_FRONT, 0, ROOM_H);
  addLeftSeg(winZ0, winZ1, winY1, ROOM_H);
  addLeftSeg(winZ0, winZ1, 0, winY0);

  // Ceiling + slim natural-oak beams
  const ceiling = new THREE.Mesh(track(new THREE.PlaneGeometry(ROOM_W, ROOM_D)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, ROOM_H, Z_CENTER);
  group.add(ceiling);

  const beamGeo = track(new THREE.BoxGeometry(ROOM_W - 0.02, 0.09, 0.14));
  for (const bz of [-1.8, 0.35, 2.5]) {
    const beam = new THREE.Mesh(beamGeo, lightOakMat);
    beam.position.set(0, ROOM_H - 0.045, bz);
    group.add(beam);
  }

  // Crisp white baseboards
  const bBack = new THREE.Mesh(track(new THREE.BoxGeometry(ROOM_W, 0.1, 0.024)), trimWhiteMat);
  bBack.position.set(0, 0.05, Z_BACK + 0.012);
  group.add(bBack);
  const bRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.1, ROOM_D)), trimWhiteMat);
  bRight.position.set(ROOM_W * 0.5 - 0.012, 0.05, Z_CENTER);
  group.add(bRight);
  const bLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.1, ROOM_D)), trimWhiteMat);
  bLeft.position.set(-ROOM_W * 0.5 + 0.012, 0.05, Z_CENTER);
  group.add(bLeft);

  // Single-sided inward-facing Front Wall (+Z) so orbiting inside sees a complete 4-wall apartment,
  // while pulling the camera far outside still sees cleanly into the room.
  const frontWall = new THREE.Mesh(track(new THREE.PlaneGeometry(ROOM_W, ROOM_H)), wallMat);
  frontWall.rotation.y = Math.PI;
  frontWall.position.set(0, ROOM_H * 0.5, Z_FRONT);
  group.add(frontWall);

  // All solid props mounted along the front wall sit in frontWallGroup for automatic cutaway
  // when the camera zooms outside past Z_FRONT.
  const frontWallGroup = new THREE.Group();
  frontWallGroup.name = "FrontWallInterior";
  group.add(frontWallGroup);

  const bFront = new THREE.Mesh(track(new THREE.BoxGeometry(ROOM_W, 0.1, 0.024)), trimWhiteMat);
  bFront.position.set(0, 0.05, Z_FRONT - 0.012);
  frontWallGroup.add(bFront);

  // --- 2. Center Woven Sage-Green Area Rug & Sylvia Contact Shadow ---
  const rug = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.74, 0.01, 3.24)),
    track(
      new THREE.MeshStandardMaterial({
        map: sageRug.map,
        bumpMap: sageRug.bumpMap,
        bumpScale: 0.014,
        roughness: 0.96,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  rug.position.set(-0.08, 0.005, 0.06);
  rug.receiveShadow = true;
  group.add(rug);

  const contactShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.16, 1.16)),
    track(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.66,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    )
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.011, 0);
  contactShadow.renderOrder = 1;
  group.add(contactShadow);

  // --- 3. Left Panoramic Window, Sill Decor, Curtains & City Skyline ---
  const skyline = new THREE.Mesh(track(new THREE.PlaneGeometry(8.8, 5.2)), skylineMat);
  skyline.rotation.y = Math.PI / 2;
  skyline.position.set(-4.65, 1.68, 0.05);
  group.add(skyline);

  const winGroup = new THREE.Group();
  winGroup.position.set(-ROOM_W * 0.5 + 0.03, 0, 0);
  const wSpan = winZ1 - winZ0;
  const hSpan = winY1 - winY0;
  const winMidZ = (winZ0 + winZ1) * 0.5;
  const winMidY = (winY0 + winY1) * 0.5;

  const hBar = track(new THREE.BoxGeometry(0.1, 0.05, wSpan + 0.08));
  const wTop = new THREE.Mesh(hBar, trimWhiteMat);
  wTop.position.set(0, winY1 - 0.02, winMidZ);
  winGroup.add(wTop);
  const wBot = new THREE.Mesh(hBar, trimWhiteMat);
  wBot.position.set(0, winY0 + 0.02, winMidZ);
  winGroup.add(wBot);

  const vBar = track(new THREE.BoxGeometry(0.08, hSpan, 0.044));
  for (const vz of [winZ0, winZ0 + wSpan / 3, winZ0 + (wSpan * 2) / 3, winZ1]) {
    const vb = new THREE.Mesh(vBar, trimWhiteMat);
    vb.position.set(0, winMidY, vz);
    winGroup.add(vb);
  }
  const midMullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.03, wSpan)), trimWhiteMat);
  midMullion.position.set(0, 2.15, winMidZ);
  winGroup.add(midMullion);

  // Deep white apartment windowsill (books, camera, plants like Image 2!)
  const sill = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.044, wSpan + 0.16)), trimWhiteMat);
  sill.position.set(0.12, winY0, winMidZ);
  winGroup.add(sill);

  const wGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(wSpan, hSpan)), windowGlassMat);
  wGlass.rotation.y = Math.PI / 2;
  wGlass.position.set(-0.02, winMidY, winMidZ);
  wGlass.renderOrder = 2;
  winGroup.add(wGlass);

  const rainMat = track(
    new THREE.MeshBasicMaterial({
      map: rainTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const windowRainMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(wSpan, hSpan)), rainMat);
  windowRainMesh.rotation.y = Math.PI / 2;
  windowRainMesh.position.set(-0.032, winMidY, winMidZ);
  windowRainMesh.renderOrder = 2;
  windowRainMesh.userData.propId = "rain" as RoomPropId;
  winGroup.add(windowRainMesh);

  // Sill props: stacked books, vintage camera, tiny potted plants
  let bStackY = winY0 + 0.022;
  const sBookCols = [0x6e7d6c, 0xd8cfc1, 0x3b3d42];
  for (let i = 0; i < 3; i++) {
    const bh = 0.03 - i * 0.004;
    const bk = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18 - i * 0.015, bh, 0.24 - i * 0.02)),
      track(new THREE.MeshStandardMaterial({ color: sBookCols[i], roughness: 0.8 }))
    );
    bk.position.set(0.13, bStackY + bh * 0.5, -0.82);
    bk.rotation.y = (i - 1) * 0.08;
    winGroup.add(bk);
    bStackY += bh;
  }
  const sillPlant1 = buildMiniPottedPlant(leafMatA, leafMatB, terracottaMat, soilMat, track, 21, 0.92, 0);
  sillPlant1.position.set(0.13, winY0 + 0.022, 0.22);
  winGroup.add(sillPlant1);
  const sillPlant2 = buildMiniPottedPlant(leafMatA, leafMatB, ceramicCreamMat, soilMat, track, 37, 0.78, 0);
  sillPlant2.position.set(0.14, winY0 + 0.022, 0.84);
  winGroup.add(sillPlant2);

  // Vintage camera on sill
  const camBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.07, 0.11)), blackMetalMat);
  camBody.position.set(0.13, winY0 + 0.058, -0.22);
  winGroup.add(camBody);
  const camLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.026, 0.036, 16)), brushedAluminumMat);
  camLens.rotation.z = Math.PI / 2;
  camLens.position.set(0.17, winY0 + 0.058, -0.22);
  winGroup.add(camLens);

  // Curtain rod + dual-layer sheer white & taupe drapes (matching Images 1 & 2)
  const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, wSpan + 1.0, 12)), blackMetalMat);
  rod.rotation.x = Math.PI / 2;
  rod.position.set(0.24, 2.94, winMidZ);
  winGroup.add(rod);

  const sheerL = buildCurtainPanel(0.86, 2.86, sheerCurtainMat, track, 0.4);
  sheerL.rotation.y = Math.PI / 2;
  sheerL.position.set(0.22, 1.5, winZ0 + 0.26);
  winGroup.add(sheerL);
  const sheerR = buildCurtainPanel(0.86, 2.86, sheerCurtainMat, track, 2.0);
  sheerR.rotation.y = Math.PI / 2;
  sheerR.position.set(0.22, 1.5, winZ1 - 0.26);
  winGroup.add(sheerR);

  const drapeL = buildCurtainPanel(0.64, 2.92, taupeDrapeMat, track, 1.1);
  drapeL.rotation.y = Math.PI / 2;
  drapeL.position.set(0.28, 1.47, winZ0 - 0.16);
  winGroup.add(drapeL);
  const drapeR = buildCurtainPanel(0.64, 2.92, taupeDrapeMat, track, 2.9);
  drapeR.rotation.y = Math.PI / 2;
  drapeR.position.set(0.28, 1.47, winZ1 + 0.16);
  winGroup.add(drapeR);

  group.add(winGroup);

  // --- 4. Back-Left: Cozy Sage-Green Linen Platform Bed + Trailing Pothos Shelf ---
  const bed = new THREE.Group();
  bed.position.set(-2.3, 0, -2.04);

  // Warm walnut wood-slat headboard panel + backlit warm LED cove (from Image 1!)
  const hbPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 1.08, 0.045)), lightOakMat);
  hbPanel.position.set(0, 0.62, -0.92);
  bed.add(hbPanel);
  const hbLed = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.02, 0.02)), ledStripMat);
  hbLed.position.set(0, 1.16, -0.91);
  bed.add(hbLed);

  // Platform frame & legs
  const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.62, 0.14, 1.88)), walnutMat);
  frame.position.set(0, 0.21, 0);
  bed.add(frame);
  const bLegGeo = track(new THREE.CylinderGeometry(0.024, 0.018, 0.14, 10));
  for (const [lx, lz] of [
    [-0.72, -0.84],
    [0.72, -0.84],
    [-0.72, 0.84],
    [0.72, 0.84],
  ]) {
    const leg = new THREE.Mesh(bLegGeo, walnutMat);
    leg.position.set(lx, 0.07, lz);
    bed.add(leg);
  }

  // Crisp ivory mattress
  const mattress = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.2, 1.78)), creamBoucleMat);
  mattress.position.set(0, 0.36, 0);
  bed.add(mattress);

  // Sculpted rumpled sage-green linen duvet
  const duvetGeo = track(new THREE.BoxGeometry(1.6, 0.1, 1.38, 22, 4, 22));
  const dp = duvetGeo.attributes.position;
  for (let i = 0; i < dp.count; i++) {
    const vx = dp.getX(i);
    const vy = dp.getY(i);
    const vz = dp.getZ(i);
    if (vy > 0) {
      const ripple =
        Math.sin(vx * 5.2 + vz * 2.8) * 0.022 +
        Math.cos(vx * 9.1 - vz * 6.4) * 0.01 +
        Math.sin(vz * 4.5) * 0.012;
      const edgeDrop = Math.max(0, Math.abs(vx) - 0.62) * 0.28 + Math.max(0, vz - 0.56) * 0.32;
      dp.setY(i, vy + ripple - edgeDrop);
    } else if (Math.abs(vx) > 0.72 || vz > 0.62) {
      dp.setY(i, vy - 0.09);
    }
  }
  duvetGeo.computeVertexNormals();
  const duvet = new THREE.Mesh(duvetGeo, sageLinenMat);
  duvet.position.set(0, 0.45, 0.22);
  bed.add(duvet);

  // Folded pillows: 2 dark-sage back pillows + 1 striped lumbar + 1 sage front pillow
  const pGeo = track(new THREE.BoxGeometry(0.62, 0.18, 0.36));
  const pL = new THREE.Mesh(pGeo, darkSagePillowMat);
  pL.position.set(-0.36, 0.56, -0.68);
  pL.rotation.set(0.32, 0.06, 0.03);
  bed.add(pL);
  const pR = new THREE.Mesh(pGeo, darkSagePillowMat);
  pR.position.set(0.36, 0.56, -0.68);
  pR.rotation.set(0.32, -0.05, -0.02);
  bed.add(pR);

  const lumbar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.76, 0.14, 0.24)),
    track(new THREE.MeshStandardMaterial({ map: stripedPillowTex, roughness: 0.9 }))
  );
  lumbar.position.set(0.02, 0.55, -0.44);
  lumbar.rotation.x = 0.24;
  bed.add(lumbar);

  const frontPillow = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.12, 0.34)), sageLinenMat);
  frontPillow.position.set(-0.18, 0.52, -0.18);
  frontPillow.rotation.set(0.14, 0.22, -0.04);
  bed.add(frontPillow);

  group.add(bed);

  // Floating walnut shelf above the bed with trailing pothos vines (iconic Image 2 detail!)
  const bedShelf = new THREE.Group();
  bedShelf.position.set(-2.22, 1.72, Z_BACK + 0.14);
  bedShelf.add(new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.036, 0.24)), walnutMat));

  const pothosL = buildMiniPottedPlant(leafMatA, leafMatB, ceramicCharcoalMat, soilMat, track, 51, 1.18, 4, 0.62);
  pothosL.position.set(-0.54, 0.018, 0.02);
  bedShelf.add(pothosL);

  const pothosR = buildMiniPottedPlant(leafMatA, leafMatB, ceramicCreamMat, soilMat, track, 67, 1.05, 3, 0.52);
  pothosR.position.set(0.52, 0.018, 0.02);
  bedShelf.add(pothosR);

  const sb1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.032, 0.18)), ceramicCreamMat);
  sb1.position.set(-0.08, 0.034, 0);
  sb1.rotation.y = 0.14;
  bedShelf.add(sb1);
  const sb2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.028, 0.14)), darkSagePillowMat);
  sb2.position.set(-0.08, 0.064, 0);
  bedShelf.add(sb2);
  const candle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.075, 14)), ceramicCreamMat);
  candle.position.set(0.2, 0.056, 0.02);
  bedShelf.add(candle);
  group.add(bedShelf);

  // --- 5. Back-Center: Tall Walnut 5-Tier Ladder Bookshelf (Image 2 hero prop!) ---
  const shelfUnit = new THREE.Group();
  shelfUnit.position.set(-0.1, 0, Z_BACK + 0.22);

  const sW = 1.08;
  const sD = 0.34;
  const sH = 2.18;
  const uprightGeo = track(new THREE.BoxGeometry(0.036, sH, 0.038));
  for (const sx of [-sW * 0.5, sW * 0.5]) {
    const backPost = new THREE.Mesh(uprightGeo, walnutMat);
    backPost.position.set(sx, sH * 0.5, -sD * 0.5 + 0.02);
    shelfUnit.add(backPost);
    const frontPost = new THREE.Mesh(uprightGeo, walnutMat);
    frontPost.position.set(sx, sH * 0.5, sD * 0.5 - 0.02);
    shelfUnit.add(frontPost);
  }

  const tierYs = [0.22, 0.64, 1.08, 1.52, 1.94];
  const plankGeo = track(new THREE.BoxGeometry(sW + 0.02, 0.03, sD));
  const bookCols = [0x26292e, 0xd9d2c4, 0x627360, 0xa86f50, 0x454a52, 0xcab693, 0x2f3b32];

  tierYs.forEach((ty, ti) => {
    const plank = new THREE.Mesh(plankGeo, walnutMat);
    plank.position.set(0, ty, 0);
    shelfUnit.add(plank);

    if (ti === 0) {
      // Bottom woven linen storage bins
      for (const bx of [-0.3, 0.0, 0.3]) {
        const bin = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.16, 0.26)), throwOatMat);
        bin.position.set(bx, ty + 0.095, 0);
        shelfUnit.add(bin);
      }
    } else if (ti === 1 || ti === 2) {
      // Vertical book cluster + ceramic vessel + mini trailing plant
      let bx = -0.44;
      const count = ti === 1 ? 10 : 7;
      for (let i = 0; i < count; i++) {
        const thick = 0.026 + (i % 3) * 0.008;
        const bh = 0.22 + ((i * 5 + ti) % 4) * 0.026;
        const bk = new THREE.Mesh(
          track(new THREE.BoxGeometry(thick, bh, 0.19)),
          track(new THREE.MeshStandardMaterial({ color: bookCols[(i + ti * 2) % bookCols.length], roughness: 0.8 }))
        );
        bk.position.set(bx, ty + 0.015 + bh * 0.5, -0.02);
        shelfUnit.add(bk);
        bx += thick + 0.007;
      }
      if (ti === 1) {
        const vp = buildMiniPottedPlant(leafMatA, leafMatB, terracottaMat, soilMat, track, 81, 0.85, 2, 0.3);
        vp.position.set(0.32, ty + 0.015, 0.04);
        shelfUnit.add(vp);
      } else {
        const vase = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.052, 0.068, 0.19, 18)),
          ceramicCreamMat
        );
        vase.position.set(0.22, ty + 0.11, 0);
        shelfUnit.add(vase);
        const vp = buildMiniPottedPlant(leafMatA, leafMatB, ceramicCharcoalMat, soilMat, track, 93, 0.8, 0);
        vp.position.set(0.38, ty + 0.015, 0.02);
        shelfUnit.add(vp);
      }
    } else if (ti === 3) {
      // Framed small print + books + mini ceramic stack
      const miniPlant = buildMiniPottedPlant(leafMatA, leafMatB, ceramicCreamMat, soilMat, track, 105, 0.88, 2, 0.32);
      miniPlant.position.set(-0.34, ty + 0.015, 0.03);
      shelfUnit.add(miniPlant);

      let bx = -0.06;
      for (let i = 0; i < 6; i++) {
        const thick = 0.03 + (i % 2) * 0.01;
        const bh = 0.24 + (i % 3) * 0.025;
        const bk = new THREE.Mesh(
          track(new THREE.BoxGeometry(thick, bh, 0.19)),
          track(new THREE.MeshStandardMaterial({ color: bookCols[(i + 3) % bookCols.length], roughness: 0.8 }))
        );
        bk.position.set(bx, ty + 0.015 + bh * 0.5, -0.01);
        shelfUnit.add(bk);
        bx += thick + 0.008;
      }
      const frame = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.22, 0.26, 0.018)),
        track(new THREE.MeshStandardMaterial({ map: print0, roughness: 0.6 }))
      );
      frame.position.set(0.34, ty + 0.145, -0.04);
      frame.rotation.x = -0.14;
      shelfUnit.add(frame);
    } else {
      // Top shelf: large leaning framed art + snake plant + books
      const topFrame = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.32, 0.4, 0.022)),
        track(new THREE.MeshStandardMaterial({ map: print2, roughness: 0.6 }))
      );
      topFrame.position.set(-0.04, ty + 0.215, -0.06);
      topFrame.rotation.x = -0.12;
      shelfUnit.add(topFrame);

      const topPlant = buildMiniPottedPlant(leafMatA, leafMatB, ceramicCreamMat, soilMat, track, 117, 1.15, 0);
      topPlant.position.set(0.32, ty + 0.015, 0.02);
      shelfUnit.add(topPlant);

      let bx = -0.44;
      for (let i = 0; i < 5; i++) {
        const bk = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.032, 0.24 + (i % 2) * 0.04, 0.18)),
          track(new THREE.MeshStandardMaterial({ color: bookCols[(i + 1) % bookCols.length], roughness: 0.8 }))
        );
        bk.position.set(bx, ty + 0.135 + (i % 2) * 0.02, 0);
        shelfUnit.add(bk);
        bx += 0.042;
      }
    }
  });
  group.add(shelfUnit);

  // --- 6. Back-Right: Tall Walnut Full-Length Leaning Mirror + Gallery Photo Wall ---
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(1.16, 0, Z_BACK + 0.16);
  const mPivot = new THREE.Group();
  mPivot.rotation.x = -0.07;

  const mW = 0.7;
  const mH = 1.88;
  const mT = 0.045;
  const mD = 0.042;
  const mfL = new THREE.Mesh(track(new THREE.BoxGeometry(mT, mH, mD)), walnutMat);
  mfL.position.set(-mW * 0.5 + mT * 0.5, mH * 0.5, 0);
  mPivot.add(mfL);
  const mfR = mfL.clone();
  mfR.position.x = mW * 0.5 - mT * 0.5;
  mPivot.add(mfR);
  const mfT = new THREE.Mesh(track(new THREE.BoxGeometry(mW, mT, mD)), walnutMat);
  mfT.position.set(0, mH - mT * 0.5, 0);
  mPivot.add(mfT);
  const mfB = mfT.clone();
  mfB.position.y = mT * 0.5;
  mPivot.add(mfB);

  const mGlass = new THREE.Mesh(
    track(new THREE.PlaneGeometry(mW - mT * 2, mH - mT * 2)),
    track(
      new THREE.MeshPhysicalMaterial({
        map: mirrorTex,
        metalness: 0.9,
        roughness: 0.08,
        clearcoat: 1.0,
      })
    )
  );
  mGlass.position.set(0, mH * 0.5, 0.004);
  mPivot.add(mGlass);
  mirrorGroup.add(mPivot);
  group.add(mirrorGroup);

  // Curated Gallery Photo Collage Wall + Canvas Tote Bag (back-right above L-desk return)
  const galleryPrints: { x: number; y: number; w: number; h: number; tex: THREE.Texture }[] = [
    { x: 1.88, y: 2.18, w: 0.28, h: 0.34, tex: print0 },
    { x: 2.24, y: 2.22, w: 0.24, h: 0.28, tex: print3 },
    { x: 2.58, y: 2.16, w: 0.3, h: 0.36, tex: print1 },
    { x: 1.94, y: 1.76, w: 0.24, h: 0.28, tex: print2 },
    { x: 2.28, y: 1.82, w: 0.26, h: 0.22, tex: print1 },
    { x: 2.66, y: 1.76, w: 0.24, h: 0.28, tex: print3 },
    { x: 2.98, y: 2.02, w: 0.26, h: 0.32, tex: print0 },
  ];
  for (const gp of galleryPrints) {
    const card = new THREE.Mesh(
      track(new THREE.BoxGeometry(gp.w, gp.h, 0.012)),
      track(new THREE.MeshStandardMaterial({ map: gp.tex, roughness: 0.58 }))
    );
    card.position.set(gp.x, gp.y, Z_BACK + 0.012);
    group.add(card);
  }
  // Minimal hanging canvas tote bag
  const tote = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.32, 0.045)), creamBoucleMat);
  tote.position.set(1.86, 1.38, Z_BACK + 0.04);
  group.add(tote);
  const toteHandle = new THREE.Mesh(track(new THREE.TorusGeometry(0.085, 0.011, 8, 20, Math.PI)), creamBoucleMat);
  toteHandle.position.set(1.86, 1.54, Z_BACK + 0.04);
  group.add(toteHandle);

  // --- 7. HIGH-END L-SHAPED STUDIO PC SETUP (Right Wall Hero Showcase!) ---
  const deskH = 0.75;
  const pcGroup = new THREE.Group();

  // Main desk slab along right wall (Z: -2.42 .. +0.16, X: 2.78 .. 3.58)
  const mainDeskW = 0.78;
  const mainDeskL = 2.58;
  const mainDeskX = ROOM_W * 0.5 - mainDeskW * 0.5 - 0.02;
  const mainDeskZ = -1.13;

  const mainSlab = new THREE.Mesh(track(new THREE.BoxGeometry(mainDeskW, 0.036, mainDeskL)), matteWhiteMat);
  mainSlab.position.set(mainDeskX, deskH - 0.018, mainDeskZ);
  pcGroup.add(mainSlab);

  // L-return wing along back-right wall (X: 1.72 .. 3.58, Z: -2.96 .. -2.38)
  const retDeskW = 1.86;
  const retDeskD = 0.58;
  const retSlab = new THREE.Mesh(track(new THREE.BoxGeometry(retDeskW, 0.036, retDeskD)), matteWhiteMat);
  retSlab.position.set(2.65, deskH - 0.018, Z_BACK + retDeskD * 0.5 + 0.02);
  pcGroup.add(retSlab);

  // Slim matte-white / brushed steel desk legs grounded at Y = 0
  const dLegGeo = track(new THREE.BoxGeometry(0.044, deskH - 0.036, 0.044));
  for (const [lx, lz] of [
    [mainDeskX - 0.34, mainDeskZ + mainDeskL * 0.5 - 0.08],
    [mainDeskX + 0.34, mainDeskZ + mainDeskL * 0.5 - 0.08],
    [mainDeskX + 0.34, Z_BACK + 0.08],
    [1.78, Z_BACK + 0.08],
    [1.78, Z_BACK + retDeskD - 0.05],
  ]) {
    const leg = new THREE.Mesh(dLegGeo, matteWhiteMat);
    leg.position.set(lx, (deskH - 0.036) * 0.5, lz);
    pcGroup.add(leg);
  }
  // Subtle glowing warm/RGB under-desk LED bias strip facing room
  const deskBiasLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.014, mainDeskL - 0.24)), rgbMatA);
  deskBiasLed.position.set(mainDeskX - mainDeskW * 0.5 + 0.04, deskH - 0.042, mainDeskZ);
  pcGroup.add(deskBiasLed);

  // --- White Pegboard Wall above PC Desk (Image 2 signature detail!) ---
  const pegboard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.022, 0.86, 2.12)),
    track(new THREE.MeshStandardMaterial({ map: pegboardTex, roughness: 0.72 }))
  );
  pegboard.position.set(ROOM_W * 0.5 - 0.02, 1.5, -1.16);
  pcGroup.add(pegboard);

  // Mini pegboard shelves & hanging game controller
  const pegShelf1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.018, 0.34)), lightOakMat);
  pegShelf1.position.set(ROOM_W * 0.5 - 0.08, 1.66, -1.86);
  pcGroup.add(pegShelf1);
  const pegPlant = buildMiniPottedPlant(leafMatA, leafMatB, ceramicCreamMat, soilMat, track, 141, 0.65, 2, 0.26);
  pegPlant.position.set(ROOM_W * 0.5 - 0.08, 1.67, -1.88);
  pcGroup.add(pegPlant);

  const pegCard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.01, 0.2, 0.16)),
    track(new THREE.MeshStandardMaterial({ map: print2, roughness: 0.6 }))
  );
  pegCard.position.set(ROOM_W * 0.5 - 0.036, 1.66, -0.34);
  pcGroup.add(pegCard);

  // Hanging matte-black game controller on pegboard
  const ctrl = new THREE.Group();
  ctrl.position.set(ROOM_W * 0.5 - 0.045, 1.48, -0.44);
  ctrl.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.078, 0.13)), darkSlateMat));
  const gripGeo = track(new THREE.BoxGeometry(0.024, 0.07, 0.038));
  const gL = new THREE.Mesh(gripGeo, darkSlateMat);
  gL.position.set(0, -0.046, -0.048);
  gL.rotation.x = 0.26;
  ctrl.add(gL);
  const gR = gL.clone();
  gR.position.z = 0.048;
  gR.rotation.x = -0.26;
  ctrl.add(gR);
  pcGroup.add(ctrl);

  // --- Articulated Dual-Monitor Arm + 38" Curved Ultrawide OLED + Vertical Secondary ---
  const armBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.036, 0.42, 16)), blackMetalMat);
  armBase.position.set(3.46, deskH + 0.21, -0.96);
  pcGroup.add(armBase);
  const armBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.03, 0.034)), blackMetalMat);
  armBar.position.set(3.36, deskH + 0.38, -0.92);
  pcGroup.add(armBar);

  // Primary Curved Ultrawide OLED Monitor (facing -X directly into the room & camera 3/4 view!)
  const uwGroup = new THREE.Group();
  uwGroup.position.set(3.3, deskH + 0.42, -0.9);
  const uwW = 1.04;
  const uwH = 0.44;
  const curveScreen = (geo: THREE.PlaneGeometry | THREE.BoxGeometry, radius = 2.6) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const curveDepth = (z * z) / (2 * radius);
      pos.setX(i, pos.getX(i) - curveDepth);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const uwBezelGeo = curveScreen(track(new THREE.BoxGeometry(0.022, uwH + 0.022, uwW + 0.022, 1, 1, 20)));
  uwGroup.add(new THREE.Mesh(uwBezelGeo, blackMetalMat));
  const uwScreenGeo = track(new THREE.PlaneGeometry(uwW, uwH, 20, 1));
  uwScreenGeo.rotateY(-Math.PI / 2);
  curveScreen(uwScreenGeo);
  const uwScreen = new THREE.Mesh(uwScreenGeo, ultrawideScreenMat);
  uwScreen.position.x = -0.013;
  uwGroup.add(uwScreen);
  // Subtle LED monitor light bar mounted on top bezel
  const lightBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.016, 0.46)), blackMetalMat);
  lightBar.position.set(-0.022, uwH * 0.5 + 0.018, 0);
  uwGroup.add(lightBar);
  pcGroup.add(uwGroup);

  // Secondary 24" Vertical Side Monitor (angled gently toward the chair)
  const sideMon = new THREE.Group();
  sideMon.position.set(3.19, deskH + 0.42, -0.2);
  sideMon.rotation.y = 0.34;
  sideMon.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.02, 0.56, 0.33)), blackMetalMat));
  const vScr = new THREE.Mesh(track(new THREE.PlaneGeometry(0.31, 0.53)), verticalScreenMat);
  vScr.rotation.y = -Math.PI / 2;
  vScr.position.x = -0.012;
  sideMon.add(vScr);
  pcGroup.add(sideMon);

  // --- PANORAMIC TEMPERED-GLASS SHOWCASE PC TOWER (Dual-chamber, spinning RGB fans!) ---
  const pcTower = new THREE.Group();
  pcTower.position.set(3.16, deskH, -1.86);
  const tW = 0.29;
  const tH = 0.47;
  const tD = 0.46;

  // Machined aluminum feet
  for (const [fx, fz] of [
    [-0.1, -0.18],
    [0.1, -0.18],
    [-0.1, 0.18],
    [0.1, 0.18],
  ]) {
    const foot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.02, 0.022, 12)), brushedAluminumMat);
    foot.position.set(fx, 0.011, fz);
    pcTower.add(foot);
  }
  const baseY = 0.022;
  // Back solid white chassis wall (right side + rear + bottom + top frame)
  const rearWall = new THREE.Mesh(track(new THREE.BoxGeometry(tW, tH, 0.03)), matteWhiteMat);
  rearWall.position.set(0, baseY + tH * 0.5, -tD * 0.5 + 0.015);
  pcTower.add(rearWall);
  const moboTray = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, tH, tD)), matteWhiteMat);
  moboTray.position.set(tW * 0.5 - 0.03, baseY + tH * 0.5, 0);
  pcTower.add(moboTray);
  const chassisTop = new THREE.Mesh(track(new THREE.BoxGeometry(tW, 0.032, tD)), matteWhiteMat);
  chassisTop.position.set(0, baseY + tH - 0.016, 0);
  pcTower.add(chassisTop);
  const chassisBot = new THREE.Mesh(track(new THREE.BoxGeometry(tW, 0.032, tD)), matteWhiteMat);
  chassisBot.position.set(0, baseY + 0.016, 0);
  pcTower.add(chassisBot);

  // Dark interior motherboard + glowing RGB DDR5 RAM sticks
  const mobo = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.3, 0.25)), darkSlateMat);
  mobo.position.set(tW * 0.5 - 0.068, baseY + 0.25, -0.05);
  pcTower.add(mobo);

  for (let i = 0; i < 4; i++) {
    const ram = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.12, 0.008)), i % 2 === 0 ? rgbMatA : rgbMatB);
    ram.position.set(tW * 0.5 - 0.095, baseY + 0.3, 0.012 + i * 0.014);
    pcTower.add(ram);
  }

  // Flagship Triple-Fan GPU with glowing light bar
  const gpuBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.135, 0.062, 0.32)), darkSlateMat);
  gpuBody.position.set(-0.01, baseY + 0.165, -0.01);
  pcTower.add(gpuBody);
  const gpuLedBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.012, 0.26)), rgbMatA);
  gpuLedBar.position.set(-0.08, baseY + 0.184, -0.01);
  pcTower.add(gpuLedBar);

  // AIO Liquid Cooler CPU Pump Block with glowing circular OLED ring
  const aioBlock = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.044, 0.048, 22)), blackMetalMat);
  aioBlock.rotation.z = Math.PI / 2;
  aioBlock.position.set(tW * 0.5 - 0.1, baseY + 0.295, -0.08);
  pcTower.add(aioBlock);
  const aioRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.032, 0.005, 8, 24)), rgbMatB);
  aioRing.rotation.y = Math.PI / 2;
  aioRing.position.set(tW * 0.5 - 0.126, baseY + 0.295, -0.08);
  pcTower.add(aioRing);

  // Braided PSU/GPU cables curving cleanly inside
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, baseY + 0.135, 0.09),
    new THREE.Vector3(-0.05, baseY + 0.08, 0.1),
    new THREE.Vector3(0.04, baseY + 0.04, 0.1),
  ]);
  pcTower.add(new THREE.Mesh(track(new THREE.TubeGeometry(cableCurve, 10, 0.012, 6, false)), trimWhiteMat));

  // Animated Spinning RGB Case Fans (3 bottom/top + 2 front-side intake!)
  const spinningFans: THREE.Group[] = [];
  const createRgbFan = (ringMat: THREE.Material, radius = 0.056) => {
    const f = new THREE.Group();
    const housing = new THREE.Mesh(track(new THREE.TorusGeometry(radius, 0.009, 8, 24)), ringMat);
    f.add(housing);
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 12)), matteWhiteMat);
    hub.rotation.x = Math.PI / 2;
    f.add(hub);
    const spinner = new THREE.Group();
    const bladeGeo = track(new THREE.BoxGeometry(0.018, radius * 1.68, 0.004));
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(bladeGeo, matteWhiteMat);
      blade.rotation.z = (b / 3) * Math.PI;
      spinner.add(blade);
    }
    f.add(spinner);
    spinningFans.push(spinner);
    return f;
  };
  // 2 front-right glass-visible intake fans
  for (const fy of [baseY + 0.16, baseY + 0.31]) {
    const fan = createRgbFan(rgbMatA, 0.058);
    fan.rotation.y = Math.PI / 2;
    fan.position.set(tW * 0.5 - 0.072, fy, 0.155);
    pcTower.add(fan);
  }
  // 3 bottom intake fans facing upward
  for (const fz of [-0.12, 0.0, 0.12]) {
    const fan = createRgbFan(rgbMatB, 0.052);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(-0.02, baseY + 0.04, fz);
    pcTower.add(fan);
  }
  // 1 rear exhaust fan
  const rearFan = createRgbFan(rgbMatA, 0.052);
  rearFan.position.set(-0.02, baseY + 0.3, -tD * 0.5 + 0.042);
  pcTower.add(rearFan);

  // Panoramic tempered glass left side (-X) & front (+Z) panels
  const glassSide = new THREE.Mesh(track(new THREE.PlaneGeometry(tD - 0.02, tH - 0.04)), glassPaneMat);
  glassSide.rotation.y = -Math.PI / 2;
  glassSide.position.set(-tW * 0.5, baseY + tH * 0.5, 0);
  glassSide.renderOrder = 3;
  pcTower.add(glassSide);

  const glassFront = new THREE.Mesh(track(new THREE.PlaneGeometry(tW - 0.02, tH - 0.04)), glassPaneMat);
  glassFront.position.set(0, baseY + tH * 0.5, tD * 0.5);
  glassFront.renderOrder = 3;
  pcTower.add(glassFront);

  pcGroup.add(pcTower);

  // --- Desk Mat, 65% Mechanical Keyboard, Mouse, Studio Speakers, Mic, Headphones ---
  const deskMat = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 0.005, 0.96)), darkSlateMat);
  deskMat.position.set(2.96, deskH + 0.0025, -0.84);
  pcGroup.add(deskMat);

  const keyboard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.33, 0.024, 0.125)),
    [
      blackMetalMat,
      blackMetalMat,
      track(new THREE.MeshStandardMaterial({ map: keyboardTex, roughness: 0.48 })),
      blackMetalMat,
      blackMetalMat,
      blackMetalMat,
    ]
  );
  keyboard.position.set(2.96, deskH + 0.017, -0.92);
  keyboard.rotation.y = Math.PI / 2;
  pcGroup.add(keyboard);

  // Wireless ultralight gaming mouse
  const mouse = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.028, 0.115)), matteWhiteMat);
  mouse.position.set(2.96, deskH + 0.019, -0.56);
  mouse.rotation.y = Math.PI / 2;
  pcGroup.add(mouse);

  // Pair of compact studio monitor speakers on tilted isolation pads
  const buildSpeaker = (zPos: number, yaw: number) => {
    const sp = new THREE.Group();
    sp.position.set(3.32, deskH, zPos);
    sp.rotation.y = yaw;
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.19, 0.27, 0.165)), blackMetalMat);
    body.position.y = 0.15;
    sp.add(body);
    const woofer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 22)), brassMat);
    woofer.rotation.z = Math.PI / 2;
    woofer.position.set(-0.095, 0.12, 0);
    sp.add(woofer);
    const tweeter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 18)), brushedAluminumMat);
    tweeter.rotation.z = Math.PI / 2;
    tweeter.position.set(-0.095, 0.225, 0);
    sp.add(tweeter);
    return sp;
  };
  pcGroup.add(buildSpeaker(-1.46, 0.24));
  pcGroup.add(buildSpeaker(0.02, -0.32));

  // Audio interface DAC + rotary knob
  const dac = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.036, 0.15)), blackMetalMat);
  dac.position.set(3.18, deskH + 0.018, -1.24);
  pcGroup.add(dac);
  const knob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 16)), brushedAluminumMat);
  knob.position.set(3.18, deskH + 0.044, -1.24);
  pcGroup.add(knob);

  // Studio Condenser Mic on Articulated Boom Arm
  const boomCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.48, deskH + 0.02, -1.52),
    new THREE.Vector3(3.32, deskH + 0.34, -1.48),
    new THREE.Vector3(2.94, deskH + 0.36, -1.24),
  ]);
  pcGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(boomCurve, 16, 0.008, 6, false)), blackMetalMat));
  const micBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.022, 0.125, 16)), blackMetalMat);
  micBody.position.set(2.93, deskH + 0.31, -1.22);
  micBody.rotation.z = 0.26;
  pcGroup.add(micBody);

  // Open-back headphones on a walnut stand
  const hpStand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 10)), walnutMat);
  hpStand.position.set(2.92, deskH + 0.12, -0.22);
  pcGroup.add(hpStand);
  const hpBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.06, 0.016, 18)), walnutMat);
  hpBase.position.set(2.92, deskH + 0.008, -0.22);
  pcGroup.add(hpBase);
  const hpArc = new THREE.Mesh(track(new THREE.TorusGeometry(0.072, 0.012, 10, 24, Math.PI)), darkSlateMat);
  hpArc.position.set(2.92, deskH + 0.23, -0.22);
  pcGroup.add(hpArc);
  const cupGeo = track(new THREE.CylinderGeometry(0.044, 0.044, 0.032, 18));
  const cupL = new THREE.Mesh(cupGeo, darkSlateMat);
  cupL.rotation.z = Math.PI / 2;
  cupL.position.set(2.85, deskH + 0.185, -0.22);
  pcGroup.add(cupL);
  const cupR = cupL.clone();
  cupR.position.x = 2.99;
  pcGroup.add(cupR);

  // Ceramic espresso mug & tiny desk succulent
  const mug = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.032, 0.074, 16)), ceramicCreamMat);
  mug.position.set(3.04, deskH + 0.037, -1.42);
  pcGroup.add(mug);

  // L-return wing props: Sleek laptop on stand (from Image 2!), succulent, warm desk lamp
  const laptopStand = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.09, 0.18)), brushedAluminumMat);
  laptopStand.position.set(2.38, deskH + 0.045, Z_BACK + 0.34);
  pcGroup.add(laptopStand);
  const lapBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.012, 0.22)), brushedAluminumMat);
  lapBase.position.set(2.38, deskH + 0.095, Z_BACK + 0.34);
  lapBase.rotation.x = 0.24;
  pcGroup.add(lapBase);
  const lapLid = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.21, 0.01)), brushedAluminumMat);
  lapLid.position.set(2.38, deskH + 0.205, Z_BACK + 0.22);
  lapLid.rotation.x = -0.18;
  pcGroup.add(lapLid);
  const lapScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.29, 0.185)), ultrawideScreenMat);
  lapScreen.position.set(2.38, deskH + 0.205, Z_BACK + 0.227);
  lapScreen.rotation.x = -0.18;
  pcGroup.add(lapScreen);

  const retPlant = buildMiniPottedPlant(leafMatA, leafMatB, terracottaMat, soilMat, track, 173, 0.78, 0);
  retPlant.position.set(1.86, deskH, Z_BACK + 0.16);
  pcGroup.add(retPlant);

  const deskLampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.074, 0.022, 18)), brassMat);
  deskLampBase.position.set(2.8, deskH + 0.011, Z_BACK + 0.24);
  pcGroup.add(deskLampBase);
  const deskLampStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 10)), brassMat);
  deskLampStem.position.set(2.8, deskH + 0.2, Z_BACK + 0.24);
  pcGroup.add(deskLampStem);
  const deskLampShade = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.095, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    ledStripMat
  );
  deskLampShade.position.set(2.8, deskH + 0.36, Z_BACK + 0.24);
  pcGroup.add(deskLampShade);

  // --- Ergonomic Grey Mesh Swivel Office Chair (Image 2 signature piece!) ---
  const chair = new THREE.Group();
  chair.position.set(2.32, 0, -0.82);
  chair.rotation.y = -Math.PI / 2 - 0.34;

  // 5-spoke base + casters
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.022, 0.028)), brushedAluminumMat);
    arm.position.set(Math.cos(a) * 0.16, 0.065, Math.sin(a) * 0.16);
    arm.rotation.y = -a;
    chair.add(arm);
    const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12)), darkSlateMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.cos(a) * 0.3, 0.024, Math.sin(a) * 0.3);
    chair.add(wheel);
  }
  const piston = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.028, 0.4, 14)), brushedAluminumMat);
  piston.position.y = 0.26;
  chair.add(piston);

  // Sculpted rounded seat pan (ExtrudeGeometry with bevel)
  const makeRoundedRectShape = (w: number, h: number, r: number) => {
    const sh = new THREE.Shape();
    const hw = w * 0.5;
    const hh = h * 0.5;
    sh.moveTo(-hw + r, -hh);
    sh.lineTo(hw - r, -hh);
    sh.quadraticCurveTo(hw, -hh, hw, -hh + r);
    sh.lineTo(hw, hh - r);
    sh.quadraticCurveTo(hw, hh, hw - r, hh);
    sh.lineTo(-hw + r, hh);
    sh.quadraticCurveTo(-hw, hh, -hw, hh - r);
    sh.lineTo(-hw, -hh + r);
    sh.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return sh;
  };
  const cSeatGeo = track(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(0.46, 0.44, 0.08), {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 3,
    })
  );
  cSeatGeo.rotateX(Math.PI / 2);
  const seatPan = new THREE.Mesh(cSeatGeo, chairMeshMat);
  seatPan.position.set(0, 0.49, 0);
  chair.add(seatPan);

  const cBackFrameGeo = track(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(0.44, 0.54, 0.1), {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
    })
  );
  const backFrame = new THREE.Mesh(cBackFrameGeo, trimWhiteMat);
  backFrame.position.set(0, 0.78, -0.23);
  backFrame.rotation.x = -0.11;
  chair.add(backFrame);

  const cBackMeshGeo = track(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(0.37, 0.47, 0.08), {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    })
  );
  const backMesh = new THREE.Mesh(cBackMeshGeo, chairMeshMat);
  backMesh.position.set(0, 0.78, -0.228);
  backMesh.rotation.x = -0.11;
  chair.add(backMesh);

  for (const ax of [-0.26, 0.26]) {
    const aPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.18, 0.03)), trimWhiteMat);
    aPost.position.set(ax, 0.56, 0);
    chair.add(aPost);
    const aPadGeo = track(
      new THREE.ExtrudeGeometry(makeRoundedRectShape(0.06, 0.23, 0.022), {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      })
    );
    aPadGeo.rotateX(Math.PI / 2);
    const aPad = new THREE.Mesh(aPadGeo, darkSlateMat);
    aPad.position.set(ax, 0.658, 0.02);
    chair.add(aPad);
  }
  // Curved ergonomic headrest
  const headrestGeo = track(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(0.24, 0.1, 0.04), {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 3,
    })
  );
  const headrest = new THREE.Mesh(headrestGeo, chairMeshMat);
  headrest.position.set(0, 1.13, -0.24);
  chair.add(headrest);

  pcGroup.add(chair);
  group.add(pcGroup);

  // --- 8. Left-Mid Living Zone: Sculpted Curved Cream Bouclé Loveseat Sofa + Side Table + Monstera ---
  const sofa = new THREE.Group();
  sofa.position.set(-2.52, 0, 0.14);
  sofa.rotation.y = Math.PI / 2;

  const sofaBaseGeo = track(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(1.56, 0.82, 0.12), {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 3,
    })
  );
  sofaBaseGeo.rotateX(Math.PI / 2);
  const sofaBase = new THREE.Mesh(sofaBaseGeo, creamBoucleMat);
  sofaBase.position.set(0, 0.23, 0);
  sofa.add(sofaBase);

  const seatCushGeo = track(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(1.22, 0.66, 0.1), {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.026,
      bevelSegments: 4,
    })
  );
  seatCushGeo.rotateX(Math.PI / 2);
  const seatCush = new THREE.Mesh(seatCushGeo, creamBoucleMat);
  seatCush.position.set(0, 0.41, 0.08);
  sofa.add(seatCush);

  const backSofaGeo = track(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(1.54, 0.52, 0.12), {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.028,
      bevelSegments: 4,
    })
  );
  const backWallSofa = new THREE.Mesh(backSofaGeo, creamBoucleMat);
  backWallSofa.position.set(0, 0.52, -0.4);
  sofa.add(backWallSofa);

  const armSofaGeo = track(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(0.18, 0.8, 0.07), {
      depth: 0.38,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.026,
      bevelSegments: 4,
    })
  );
  armSofaGeo.rotateX(Math.PI / 2);
  for (const ax of [-0.68, 0.68]) {
    const arm = new THREE.Mesh(armSofaGeo, creamBoucleMat);
    arm.position.set(ax, 0.61, 0);
    sofa.add(arm);
  }
  // Draped waffle-knit oatmeal throw blanket & plush rounded sage accent pillow
  const throwTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.032, 0.44)), throwOatMat);
  throwTop.position.set(0.28, 0.446, 0.22);
  throwTop.rotation.y = 0.14;
  sofa.add(throwTop);
  const throwDrop = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.26, 0.032)), throwOatMat);
  throwDrop.position.set(0.3, 0.32, 0.43);
  throwDrop.rotation.y = 0.14;
  sofa.add(throwDrop);
  const pillowGeo = track(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(0.34, 0.3, 0.08), {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.025,
      bevelSegments: 4,
    })
  );
  const sofaPillow = new THREE.Mesh(pillowGeo, sageLinenMat);
  sofaPillow.position.set(-0.38, 0.56, -0.14);
  sofaPillow.rotation.set(-0.2, 0.25, -0.1);
  sofa.add(sofaPillow);
  group.add(sofa);

  // Small walnut side table beside sofa
  const sTable = new THREE.Group();
  sTable.position.set(-2.46, 0, 1.16);
  const stTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.028, 28)), walnutMat);
  stTop.position.y = 0.46;
  sTable.add(stTop);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.009, 0.46, 8)), walnutMat);
    leg.position.set(Math.cos(a) * 0.16, 0.23, Math.sin(a) * 0.16);
    sTable.add(leg);
  }
  const stMug = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.028, 0.068, 14)), ceramicCreamMat);
  stMug.position.set(-0.06, 0.506, 0.04);
  sTable.add(stMug);
  const stBook = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.024, 0.24)), darkSagePillowMat);
  stBook.position.set(0.06, 0.486, -0.02);
  stBook.rotation.y = 0.25;
  sTable.add(stBook);
  group.add(sTable);

  // Lush Monstera plant (front-left hero framing!)
  const monstera = buildMonsteraPlant(
    stemMat,
    leafMatA,
    leafMatB,
    terracottaMat,
    soilMat,
    walnutMat,
    track,
    1.22,
    31
  );
  monstera.position.set(-2.9, 0, 1.78);
  group.add(monstera);

  // --- 9. Right-Front Accent: Sage-Mint Sideboard Cabinet + Espresso Bar + Wall Clock ---
  const mintCab = new THREE.Group();
  mintCab.position.set(ROOM_W * 0.5 - 0.26, 0, 0.88);
  const cabBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.72, 0.62)), sageCabinetMat);
  cabBody.position.y = 0.36;
  mintCab.add(cabBody);
  const cabTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.03, 0.66)), lightOakMat);
  cabTop.position.y = 0.735;
  mintCab.add(cabTop);
  for (const kz of [-0.08, 0.08]) {
    const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 12, 10)), brassMat);
    knob.position.set(-0.22, 0.48, kz);
    mintCab.add(knob);
  }
  // Compact matte espresso maker + ceramic cup + mini plant
  const espresso = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.24, 0.18)), darkSlateMat);
  espresso.position.set(0, 0.87, -0.14);
  mintCab.add(espresso);
  const espTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.02, 0.1, 0.14)), brushedAluminumMat);
  espTrim.position.set(-0.11, 0.88, -0.14);
  mintCab.add(espTrim);
  const espCup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.024, 0.058, 14)), ceramicCreamMat);
  espCup.position.set(-0.08, 0.778, 0.04);
  mintCab.add(espCup);
  const cabPlant = buildMiniPottedPlant(leafMatA, leafMatB, ceramicCreamMat, soilMat, track, 211, 0.9, 2, 0.34);
  cabPlant.position.set(-0.04, 0.75, 0.2);
  cabPlant.rotation.y = -Math.PI / 2;
  mintCab.add(cabPlant);
  group.add(mintCab);

  // Minimalist round walnut wall clock (from Image 1 floorplan!)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(ROOM_W * 0.5 - 0.02, 1.88, 0.88);
  clockGroup.rotation.y = -Math.PI / 2;
  const clockRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.19, 0.036, 32)), walnutMat);
  clockRim.rotation.x = Math.PI / 2;
  clockGroup.add(clockRim);
  const clockFace = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.168, 32)),
    track(new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.5 }))
  );
  clockFace.position.z = 0.02;
  clockGroup.add(clockFace);
  const handPivot = new THREE.Group();
  handPivot.position.z = 0.024;
  const hourHand = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.088, 0.004)), blackMetalMat);
  hourHand.position.y = 0.038;
  hourHand.rotation.z = -0.8;
  handPivot.add(hourHand);
  const minHand = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.125, 0.004)), blackMetalMat);
  minHand.position.y = 0.056;
  minHand.rotation.z = 0.45;
  handPivot.add(minHand);
  clockGroup.add(handPivot);
  const secHand = new THREE.Group();
  secHand.position.set(0, 0, 0.028);
  const secBlade = new THREE.Mesh(track(new THREE.BoxGeometry(0.004, 0.135, 0.004)), terracottaMat);
  secBlade.position.y = 0.056;
  secHand.add(secBlade);
  const centerPin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.014, 12)), brassMat);
  centerPin.rotation.x = Math.PI / 2;
  secHand.add(centerPin);
  clockGroup.add(secHand);
  group.add(clockGroup);

  // --- 9b. Complete Front Wall (+Z): Studio Kitchenette, Entry Door & Shoe Bench ---
  // 1) Compact Modern Studio Kitchenette (Front-Left corner, inspired by floorplan Image 1!)
  const kitchen = new THREE.Group();
  kitchen.position.set(0, 0, Z_FRONT);

  // Matte-charcoal compact fridge (far front-left corner) + fruit bowl on top
  const fridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.66, 1.66, 0.62)), darkSlateMat);
  fridge.position.set(-3.2, 0.83, -0.34);
  kitchen.add(fridge);
  const fLine = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.014, 0.012)), blackMetalMat);
  fLine.position.set(-3.2, 1.12, -0.652);
  kitchen.add(fLine);
  for (const hy of [1.26, 0.94]) {
    const fHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 10)), brushedAluminumMat);
    fHandle.position.set(-2.96, hy, -0.67);
    kitchen.add(fHandle);
  }
  // Ceramic fruit bowl on top of fridge
  const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.085, 0.07, 20)), ceramicCreamMat);
  bowl.position.set(-3.18, 1.695, -0.36);
  kitchen.add(bowl);
  const fruitCols = [0xe8a23a, 0xd85543, 0x8bb04f, 0xf2c94c];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const fruit = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.036, 12, 10)),
      track(new THREE.MeshStandardMaterial({ color: fruitCols[i], roughness: 0.45 }))
    );
    fruit.position.set(-3.18 + Math.cos(a) * 0.055, 1.74, -0.36 + Math.sin(a) * 0.055);
    kitchen.add(fruit);
  }

  // Light-oak base cabinets + matte-white quartz countertop (X: -2.84 .. -1.16)
  const kWidth = 1.68;
  const kCenterX = -2.0;
  const kBase = new THREE.Mesh(track(new THREE.BoxGeometry(kWidth, 0.84, 0.6)), lightOakMat);
  kBase.position.set(kCenterX, 0.42, -0.32);
  kitchen.add(kBase);
  const kToe = new THREE.Mesh(track(new THREE.BoxGeometry(kWidth, 0.08, 0.54)), darkSlateMat);
  kToe.position.set(kCenterX, 0.04, -0.29);
  kitchen.add(kToe);
  const kCounter = new THREE.Mesh(track(new THREE.BoxGeometry(kWidth + 0.02, 0.036, 0.63)), matteWhiteMat);
  kCounter.position.set(kCenterX, 0.858, -0.325);
  kitchen.add(kCounter);
  // Minimalist cabinet door seams & brass pulls
  for (const cx of [-2.42, -1.99, -1.56]) {
    const seam = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.72, 0.008)), walnutMat);
    seam.position.set(cx + 0.21, 0.46, -0.623);
    kitchen.add(seam);
    const pull = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.014, 0.02)), brassMat);
    pull.position.set(cx, 0.74, -0.632);
    kitchen.add(pull);
  }

  // Soft tiled backsplash + upper cabinets + glowing warm under-cabinet LED strip
  const backsplash = new THREE.Mesh(track(new THREE.BoxGeometry(kWidth + 0.02, 0.66, 0.018)), ceramicCreamMat);
  backsplash.position.set(kCenterX, 1.2, -0.015);
  kitchen.add(backsplash);
  const upperCab = new THREE.Mesh(track(new THREE.BoxGeometry(kWidth, 0.72, 0.34)), matteWhiteMat);
  upperCab.position.set(kCenterX, 1.88, -0.18);
  kitchen.add(upperCab);
  const underLed = new THREE.Mesh(track(new THREE.BoxGeometry(kWidth - 0.14, 0.016, 0.022)), ledStripMat);
  underLed.position.set(kCenterX, 1.515, -0.26);
  kitchen.add(underLed);

  // Recessed stainless sink & brushed gooseneck faucet
  const sinkBasin = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.014, 0.36)), brushedAluminumMat);
  sinkBasin.position.set(-1.58, 0.878, -0.32);
  kitchen.add(sinkBasin);
  const faucetStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.012, 0.24, 10)), brushedAluminumMat);
  faucetStem.position.set(-1.58, 0.99, -0.14);
  kitchen.add(faucetStem);
  const faucetArch = new THREE.Mesh(track(new THREE.TorusGeometry(0.065, 0.009, 8, 18, Math.PI)), brushedAluminumMat);
  faucetArch.rotation.y = Math.PI / 2;
  faucetArch.position.set(-1.58, 1.11, -0.205);
  kitchen.add(faucetArch);

  // Sleek black 2-burner induction cooktop + minimalist gooseneck kettle
  const cooktop = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.012, 0.38)), blackMetalMat);
  cooktop.position.set(-2.42, 0.88, -0.32);
  kitchen.add(cooktop);
  for (const bx of [-2.56, -2.28]) {
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.075, 0.004, 6, 22)), darkSlateMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bx, 0.888, -0.32);
    kitchen.add(ring);
  }
  const kettle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.072, 0.14, 18)), ceramicCreamMat);
  kettle.position.set(-2.56, 0.956, -0.32);
  kitchen.add(kettle);
  const cuttingBoard = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.018, 0.2)), walnutMat);
  cuttingBoard.position.set(-2.0, 0.886, -0.34);
  kitchen.add(cuttingBoard);

  frontWallGroup.add(kitchen);

  // 2) Apartment Entry Door + Smart Lock + Wall Sconce + Doormat (Front-Center)
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-0.08, 0, Z_FRONT - 0.02);

  // Door frame casing
  const dW = 0.96;
  const dH = 2.18;
  const casingL = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, dH + 0.06, 0.06)), trimWhiteMat);
  casingL.position.set(-dW * 0.5 - 0.025, dH * 0.5 + 0.03, -0.02);
  doorGroup.add(casingL);
  const casingR = casingL.clone();
  casingR.position.x = dW * 0.5 + 0.025;
  doorGroup.add(casingR);
  const casingT = new THREE.Mesh(track(new THREE.BoxGeometry(dW + 0.125, 0.075, 0.06)), trimWhiteMat);
  casingT.position.set(0, dH + 0.035, -0.02);
  doorGroup.add(casingT);

  // Flush walnut apartment entry door leaf
  const doorLeaf = new THREE.Mesh(track(new THREE.BoxGeometry(dW, dH, 0.045)), walnutMat);
  doorLeaf.position.set(0, dH * 0.5, -0.012);
  doorGroup.add(doorLeaf);
  // Subtle recessed horizontal architectural reveal grooves
  for (const gy of [0.72, 1.44]) {
    const rev = new THREE.Mesh(track(new THREE.BoxGeometry(dW - 0.12, 0.012, 0.008)), darkSlateMat);
    rev.position.set(0, gy, -0.036);
    doorGroup.add(rev);
  }
  // Brushed brass lever handle + smart keypad lock + peephole
  const handlePlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.18, 0.014)), brassMat);
  handlePlate.position.set(0.36, 1.0, -0.038);
  doorGroup.add(handlePlate);
  const lever = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.02, 0.026)), brassMat);
  lever.position.set(0.32, 0.99, -0.056);
  doorGroup.add(lever);
  const smartLock = new THREE.Mesh(track(new THREE.BoxGeometry(0.064, 0.13, 0.024)), blackMetalMat);
  smartLock.position.set(0.36, 1.18, -0.042);
  doorGroup.add(smartLock);
  const peep = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 12)), brassMat);
  peep.rotation.x = Math.PI / 2;
  peep.position.set(0, 1.56, -0.038);
  doorGroup.add(peep);

  // Overhead minimalist brass & frosted globe sconce
  const sconceBack = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.056, 0.02, 18)), brassMat);
  sconceBack.rotation.x = Math.PI / 2;
  sconceBack.position.set(0, 2.48, -0.018);
  doorGroup.add(sconceBack);
  const sconceGlobe = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 18, 14)), ledStripMat);
  sconceGlobe.position.set(0, 2.48, -0.075);
  doorGroup.add(sconceGlobe);

  frontWallGroup.add(doorGroup);

  // Woven entry doormat right inside the front door (stays flat on floor at Y=0.005)
  const doormat = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 0.01, 0.56)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x8e7c66,
        roughness: 0.98,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  doormat.position.set(-0.08, 0.005, Z_FRONT - 0.36);
  frontWallGroup.add(doormat);

  // Matte-black wall coat hooks & framed print between kitchenette and door
  const hookRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.05, 0.024)), walnutMat);
  hookRail.position.set(-0.86, 1.62, Z_FRONT - 0.02);
  frontWallGroup.add(hookRail);
  for (const hx of [-1.01, -0.86, -0.71]) {
    const peg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.048, 10)), blackMetalMat);
    peg.rotation.x = Math.PI / 2;
    peg.position.set(hx, 1.62, Z_FRONT - 0.05);
    frontWallGroup.add(peg);
  }
  const entryScarf = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.54, 0.048)), throwOatMat);
  entryScarf.position.set(-1.01, 1.35, Z_FRONT - 0.068);
  frontWallGroup.add(entryScarf);
  const doorPrint = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.4, 0.016)),
    track(new THREE.MeshStandardMaterial({ map: print1, roughness: 0.58 }))
  );
  doorPrint.position.set(-0.86, 2.04, Z_FRONT - 0.014);
  frontWallGroup.add(doorPrint);

  // 3) Entry Oak Shoe Bench, Sneakers, Round Mirror & Key Tray (Front-Right, from Image 1!)
  const bench = new THREE.Group();
  bench.position.set(1.52, 0, Z_FRONT - 0.28);

  const bW = 1.48;
  const bD = 0.42;
  const bTop = new THREE.Mesh(track(new THREE.BoxGeometry(bW, 0.036, bD)), lightOakMat);
  bTop.position.y = 0.44;
  bench.add(bTop);
  const bCushion = new THREE.Mesh(track(new THREE.BoxGeometry(bW - 0.08, 0.056, bD - 0.04)), creamBoucleMat);
  bCushion.position.y = 0.486;
  bench.add(bCushion);
  // Slatted shoe rack shelf underneath
  const shoeShelf = new THREE.Mesh(track(new THREE.BoxGeometry(bW - 0.08, 0.022, bD - 0.08)), walnutMat);
  shoeShelf.position.y = 0.14;
  bench.add(shoeShelf);
  for (const [lx, lz] of [
    [-0.68, -0.16],
    [0.68, -0.16],
    [-0.68, 0.16],
    [0.68, 0.16],
  ]) {
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.44, 0.038)), walnutMat);
    leg.position.set(lx, 0.22, lz);
    bench.add(leg);
  }
  // 2 neat pairs of minimalist sneakers on the shoe shelf
  const shoeCols = [0xefede8, 0x26292e, 0xefede8, 0x26292e];
  const shoeXs = [-0.42, -0.26, 0.16, 0.32];
  for (let i = 0; i < 4; i++) {
    const shoe = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.075, 0.26)),
      track(new THREE.MeshStandardMaterial({ color: shoeCols[i], roughness: 0.68 }))
    );
    shoe.position.set(shoeXs[i], 0.19, 0);
    bench.add(shoe);
    const sole = new THREE.Mesh(track(new THREE.BoxGeometry(0.116, 0.02, 0.266)), ceramicCreamMat);
    sole.position.set(shoeXs[i], 0.16, 0);
    bench.add(sole);
  }
  frontWallGroup.add(bench);

  // Slim entry wall mirror + brass frame above the bench
  const entryMirror = new THREE.Group();
  entryMirror.position.set(1.52, 1.56, Z_FRONT - 0.025);
  entryMirror.rotation.y = Math.PI;
  const eRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.38, 0.022, 12, 48)), brassMat);
  entryMirror.add(eRim);
  const eGlass = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.37, 44)),
    track(
      new THREE.MeshPhysicalMaterial({
        map: mirrorTex,
        metalness: 0.9,
        roughness: 0.08,
        clearcoat: 1.0,
      })
    )
  );
  eGlass.position.z = 0.008;
  entryMirror.add(eGlass);
  frontWallGroup.add(entryMirror);

  // Small entry corner tall potted plant & woven basket (Front-Right corner)
  const frontPlant = buildMonsteraPlant(
    stemMat,
    leafMatA,
    leafMatB,
    ceramicCreamMat,
    soilMat,
    walnutMat,
    track,
    1.12,
    89
  );
  frontPlant.position.set(2.96, 0, Z_FRONT - 0.56);
  frontWallGroup.add(frontPlant);

  const basket = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.15, 0.34, 22)), throwOatMat);
  basket.position.set(2.44, 0.17, Z_FRONT - 0.4);
  frontWallGroup.add(basket);



  // --- 9c. Studio Wardrobe (Right-Front Wall, Z: 1.59..2.97, interactive hinged doors!) ---
  const wardrobeGroup = new THREE.Group();
  wardrobeGroup.name = "StudioWardrobe";
  wardrobeGroup.position.set(ROOM_W * 0.5 - 0.30, 0, 2.28);

  const wW = 1.38; // width along Z
  const wD = 0.60; // depth along X
  const wH = 2.30; // height along Y
  const wWallT = 0.032;
  const plinthH = 0.09;

  // Materials for wardrobe interior & garments
  const wdInteriorMat = track(new THREE.MeshStandardMaterial({ color: 0xe9dfd2, roughness: 0.86 }));
  const wdDoorMat = track(new THREE.MeshStandardMaterial({ color: 0xf4eee6, roughness: 0.52, metalness: 0.02 }));
  const wdLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff5e4,
      emissive: 0xffd7a3,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    })
  );

  // Recessed walnut plinth (toe kick)
  const wdPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(wD - 0.05, plinthH, wW - 0.02)), walnutMat);
  wdPlinth.position.set(0.02, plinthH * 0.5, 0);
  wardrobeGroup.add(wdPlinth);

  // Outer carcass: back, top, crown trim, bottom shelf, left/right sides
  const wdBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, wH - plinthH, wW)), wdInteriorMat);
  wdBack.position.set(wD * 0.5 - 0.013, plinthH + (wH - plinthH) * 0.5, 0);
  wardrobeGroup.add(wdBack);

  const wdTop = new THREE.Mesh(track(new THREE.BoxGeometry(wD, wWallT, wW)), walnutMat);
  wdTop.position.set(0, wH - wWallT * 0.5, 0);
  wardrobeGroup.add(wdTop);

  const wdCrown = new THREE.Mesh(track(new THREE.BoxGeometry(wD + 0.028, 0.045, wW + 0.028)), walnutMat);
  wdCrown.position.set(-0.014, wH + 0.022, 0);
  wardrobeGroup.add(wdCrown);

  const wdBottom = new THREE.Mesh(track(new THREE.BoxGeometry(wD, wWallT, wW)), walnutMat);
  wdBottom.position.set(0, plinthH + wWallT * 0.5, 0);
  wardrobeGroup.add(wdBottom);

  for (const sz of [-1, 1]) {
    const side = new THREE.Mesh(track(new THREE.BoxGeometry(wD, wH - plinthH, wWallT)), walnutMat);
    side.position.set(0, plinthH + (wH - plinthH) * 0.5, sz * (wW * 0.5 - wWallT * 0.5));
    wardrobeGroup.add(side);
  }

  // Center vertical divider separating hanging bay (Z: -0.66..+0.02) and shelf/drawer bay (Z: +0.02..+0.66)
  const wdDivider = new THREE.Mesh(track(new THREE.BoxGeometry(wD - 0.05, wH - plinthH - wWallT * 2, 0.024)), wdInteriorMat);
  wdDivider.position.set(0.01, plinthH + (wH - plinthH) * 0.5, 0.04);
  wardrobeGroup.add(wdDivider);

  // Upper full-width display shelf inside wardrobe
  const wdUpperShelf = new THREE.Mesh(track(new THREE.BoxGeometry(wD - 0.06, 0.024, wW - wWallT * 2)), wdInteriorMat);
  wdUpperShelf.position.set(0.01, 1.84, 0);
  wardrobeGroup.add(wdUpperShelf);

  // Right bay shelves + 2 pull-out walnut drawers with brass bar pulls
  for (const sy of [0.96, 1.4]) {
    const rsh = new THREE.Mesh(track(new THREE.BoxGeometry(wD - 0.06, 0.024, 0.61)), wdInteriorMat);
    rsh.position.set(0.01, sy, 0.355);
    wardrobeGroup.add(rsh);
  }
  for (const [dy, idx] of [
    [0.24, 0],
    [0.44, 1],
  ]) {
    const drawer = new THREE.Mesh(track(new THREE.BoxGeometry(wD - 0.06, 0.175, 0.60)), walnutMat);
    drawer.position.set(0.015 - idx * 0.012, dy, 0.355);
    wardrobeGroup.add(drawer);
    const pull = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.014, 0.16)), brassMat);
    pull.position.set(-wD * 0.5 + 0.018 - idx * 0.012, dy, 0.355);
    wardrobeGroup.add(pull);
  }

  // Brushed brass hanging rail in left bay + right lower bay
  const rail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.013, 0.68, 12)), brassMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(0.0, 1.72, -0.31);
  wardrobeGroup.add(rail);

  // 6 chic hanging garments on wooden hangers (bold & sultry studio palette!)
  const garments = [
    { z: -0.58, len: 0.96, w: 0.34, col: 0x9b1c3a, rough: 0.34 }, // crimson satin slip dress
    { z: -0.47, len: 0.58, w: 0.36, col: 0x1e1f24, rough: 0.38 }, // obsidian leather jacket
    { z: -0.36, len: 0.72, w: 0.35, col: 0xe6dacb, rough: 0.72 }, // cream tailored blazer
    { z: -0.25, len: 0.88, w: 0.33, col: 0x5c1830, rough: 0.55 }, // burgundy velvet dress
    { z: -0.14, len: 0.56, w: 0.30, col: 0xe7b6be, rough: 0.32 }, // blush silk camisole
    { z: -0.04, len: 0.92, w: 0.35, col: 0x6f7f6d, rough: 0.74 }, // sage trench coat
  ];
  for (const g of garments) {
    const hg = new THREE.Group();
    hg.position.set(0.0, 1.71, g.z);
    // Brass hanger hook & wooden crossbar
    const hook = new THREE.Mesh(track(new THREE.TorusGeometry(0.018, 0.004, 6, 12, Math.PI * 1.25)), brassMat);
    hook.position.set(0, 0.012, 0);
    hook.rotation.y = Math.PI / 2;
    hg.add(hook);
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.014, 0.014)), lightOakMat);
    bar.position.set(0, -0.042, 0);
    hg.add(bar);
    // Sculpted draped garment body
    const body = new THREE.Mesh(
      track(new THREE.BoxGeometry(g.w, g.len, 0.048)),
      track(new THREE.MeshStandardMaterial({ color: g.col, roughness: g.rough, metalness: g.rough < 0.4 ? 0.14 : 0.04 }))
    );
    body.position.set(0, -0.055 - g.len * 0.5, 0);
    body.rotation.y = (g.z * 0.9) % 0.08;
    hg.add(body);
    wardrobeGroup.add(hg);
  }

  // Folded knitwear stack on middle right shelf
  const sweaterCols = [0xf2ece4, 0xd8a8b2, 0x6d7c6b, 0x3b3538];
  let swY = 1.412 + 0.025;
  for (const col of sweaterCols) {
    const sw = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.048, 0.24)),
      track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 }))
    );
    sw.position.set(-0.02, swY, 0.24);
    wardrobeGroup.add(sw);
    swY += 0.05;
  }

  // Cream luxury structured handbag + blush hatbox on shelves
  const bagBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.14, 0.18, 0.24)),
    track(new THREE.MeshStandardMaterial({ color: 0xeae1d5, roughness: 0.45 }))
  );
  bagBody.position.set(-0.04, 1.06, 0.42);
  wardrobeGroup.add(bagBody);
  const bagHandle = new THREE.Mesh(track(new THREE.TorusGeometry(0.055, 0.008, 8, 18, Math.PI)), brassMat);
  bagHandle.position.set(-0.04, 1.15, 0.42);
  bagHandle.rotation.y = Math.PI / 2;
  wardrobeGroup.add(bagHandle);

  const hatBox = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.13, 0.13, 0.15, 22)),
    track(new THREE.MeshStandardMaterial({ color: 0xdcaeb8, roughness: 0.68 }))
  );
  hatBox.position.set(-0.02, 1.928, -0.32);
  wardrobeGroup.add(hatBox);
  const hatLid = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.136, 0.136, 0.032, 22)),
    track(new THREE.MeshStandardMaterial({ color: 0xf4eee6, roughness: 0.6 }))
  );
  hatLid.position.set(-0.02, 2.012, -0.32);
  wardrobeGroup.add(hatLid);

  // Two chic shoe boxes & ankle boots at bottom of hanging bay
  const sBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.28, 0.12, 0.22)),
    track(new THREE.MeshStandardMaterial({ color: 0x262428, roughness: 0.7 }))
  );
  sBox.position.set(-0.02, plinthH + wWallT + 0.06, -0.44);
  wardrobeGroup.add(sBox);
  for (const bz of [-0.22, -0.11]) {
    const boot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.20, 0.15, 0.085)),
      track(new THREE.MeshStandardMaterial({ color: 0x1e1d22, roughness: 0.35 }))
    );
    boot.position.set(-0.04, plinthH + wWallT + 0.075, bz);
    wardrobeGroup.add(boot);
  }

  // Top decor resting on crown of wardrobe (ceramic vase + framed print moved from old rShelf)
  const wdTopVase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.046, 0.06, 0.2, 16)), ceramicCreamMat);
  wdTopVase.position.set(-0.04, wH + 0.144, -0.42);
  wardrobeGroup.add(wdTopVase);
  const wdTopPrint = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.018, 0.32, 0.26)),
    track(new THREE.MeshStandardMaterial({ map: print3, roughness: 0.58 }))
  );
  wdTopPrint.position.set(0.04, wH + 0.204, 0.34);
  wardrobeGroup.add(wdTopPrint);

  // Warm recessed LED light bar + soft interior point light
  const wdLedBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.014, wW - 0.16)), wdLedMat);
  wdLedBar.position.set(-0.18, 1.824, 0);
  wardrobeGroup.add(wdLedBar);

  const wardrobeLight = new THREE.PointLight(0xffdfb0, 0.95, 2.8, 1.9);
  wardrobeLight.position.set(-0.14, 1.66, -0.12);
  wardrobeGroup.add(wardrobeLight);

  // Hinged doors: left door (Z pivot at -wW/2 + 0.028) has full-length mirror panel!
  const doorH = wH - plinthH - wWallT * 1.4;
  const doorW = (wW - wWallT * 2 - 0.01) * 0.5;
  const doorY = plinthH + wWallT * 0.7 + doorH * 0.5;

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-wD * 0.5 - 0.004, doorY, -(wW * 0.5 - wWallT));
  const leftDoorLeaf = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, doorH, doorW)), wdDoorMat);
  leftDoorLeaf.position.set(0, 0, doorW * 0.5);
  leftDoorPivot.add(leftDoorLeaf);
  // Inset full-length wardrobe mirror glass on exterior face
  const wdMirror = new THREE.Mesh(
    track(new THREE.PlaneGeometry(doorW - 0.14, doorH - 0.24)),
    track(
      new THREE.MeshPhysicalMaterial({
        map: mirrorTex,
        metalness: 0.9,
        roughness: 0.06,
        clearcoat: 1.0,
      })
    )
  );
  wdMirror.rotation.y = -Math.PI / 2;
  wdMirror.position.set(-0.014, 0.02, doorW * 0.5);
  leftDoorPivot.add(wdMirror);
  const leftPull = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 10)), brassMat);
  leftPull.position.set(-0.028, -0.12, doorW - 0.055);
  leftDoorPivot.add(leftPull);
  wardrobeGroup.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(-wD * 0.5 - 0.004, doorY, wW * 0.5 - wWallT);
  const rightDoorLeaf = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, doorH, doorW)), wdDoorMat);
  rightDoorLeaf.position.set(0, 0, -doorW * 0.5);
  rightDoorPivot.add(rightDoorLeaf);
  // Subtle recessed shaker frame bars on right door
  for (const rz of [-doorW * 0.5 + 0.06, -0.06, -doorW + 0.06]) {
    const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.01, doorH - 0.16, 0.022)), lightOakMat);
    slat.position.set(-0.014, 0, rz);
    rightDoorPivot.add(slat);
  }
  const rightPull = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 10)), brassMat);
  rightPull.position.set(-0.028, -0.12, -doorW + 0.055);
  rightDoorPivot.add(rightPull);
  wardrobeGroup.add(rightDoorPivot);

  wardrobeGroup.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) obj.userData.propId = "wardrobe" as RoomPropId;
  });
  group.add(wardrobeGroup);

  // Relocated sleek floating oak shelf above the espresso bar (clears the wardrobe!)
  const rShelf = new THREE.Group();
  rShelf.position.set(ROOM_W * 0.5 - 0.13, 1.32, 0.88);
  rShelf.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.032, 0.68)), lightOakMat));
  const rp = buildMiniPottedPlant(leafMatA, leafMatB, terracottaMat, soilMat, track, 233, 0.85, 2, 0.34);
  rp.position.set(0, 0.016, -0.2);
  rp.rotation.y = -Math.PI / 2;
  rShelf.add(rp);
  const rBookCols = [0x3d4348, 0x627360, 0xd8cfc2, 0xa86f50];
  let bz = 0.06;
  for (let i = 0; i < rBookCols.length; i++) {
    const bk = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.16, 0.2 + (i % 2) * 0.03, 0.034)),
      track(new THREE.MeshStandardMaterial({ color: rBookCols[i], roughness: 0.8 }))
    );
    bk.position.set(0, 0.016 + 0.1 + (i % 2) * 0.015, bz);
    rShelf.add(bk);
    bz += 0.042;
  }
  group.add(rShelf);

  // Left-front pantry wall shelf transitioning from window to kitchenette
  const pantryShelf = new THREE.Group();
  pantryShelf.position.set(-ROOM_W * 0.5 + 0.13, 1.54, 2.52);
  pantryShelf.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.032, 0.84)), lightOakMat));
  const lpPlant = buildMiniPottedPlant(leafMatA, leafMatB, ceramicCreamMat, soilMat, track, 251, 0.86, 2, 0.36);
  lpPlant.position.set(0, 0.016, -0.22);
  lpPlant.rotation.y = Math.PI / 2;
  pantryShelf.add(lpPlant);
  for (const jz of [0.06, 0.22]) {
    const jar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.046, 0.046, 0.12, 16)), ceramicCreamMat);
    jar.position.set(0, 0.076, jz);
    pantryShelf.add(jar);
    const lid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.049, 0.049, 0.018, 16)), walnutMat);
    lid.position.set(0, 0.145, jz);
    pantryShelf.add(lid);
  }
  group.add(pantryShelf);

  // --- 9d. Lazy-Girl Luxe & Sultry Boudoir Storytelling Props ---
  // Materials tailored for tactile silk, velvet, wine, crimson roses, neon & candlelight
  const burgundySatinMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x681224,
      roughness: 0.36,
      metalness: 0.08,
      sheen: 1.0,
      sheenRoughness: 0.32,
      sheenColor: new THREE.Color(0xc93855),
      clearcoat: 0.22,
    })
  );
  const crimsonVelvetMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7c152b,
      roughness: 0.82,
      metalness: 0.02,
      sheen: 0.9,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color(0xd64f6c),
    })
  );
  const blushPlushMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6c7c4,
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const glossyPatentMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x161418,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );
  const crimsonSoleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xa81228,
      roughness: 0.18,
      clearcoat: 0.9,
    })
  );
  const crystalGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0.08,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const smokedGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x382830,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.62,
    })
  );
  const wineRubyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x5c0918,
      emissive: new THREE.Color(0x28030a),
      emissiveIntensity: 0.35,
      roughness: 0.08,
      clearcoat: 0.9,
    })
  );
  const neonRoseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd1dc,
      emissive: new THREE.Color(0xff2e63),
      emissiveIntensity: 1.25,
      roughness: 0.2,
    })
  );
  const pearlMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4ece2,
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 0.85,
      iridescence: 0.6,
    })
  );
  const flameMat = track(new THREE.MeshBasicMaterial({ color: 0xffd479 }));
  const flickerFlames: THREE.Mesh[] = [];

  const addCandle = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    jarColor: number
  ) => {
    const jar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius, radius * 0.96, height, 18)),
      track(new THREE.MeshStandardMaterial({ color: jarColor, roughness: 0.26, metalness: 0.12 }))
    );
    jar.position.set(x, y + height * 0.5, z);
    parent.add(jar);
    const wax = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, 0.008, 16)),
      ceramicCreamMat
    );
    wax.position.set(x, y + height + 0.002, z);
    parent.add(wax);
    const flame = new THREE.Mesh(track(new THREE.SphereGeometry(0.011, 10, 8)), flameMat);
    flame.scale.set(0.7, 1.65, 0.7);
    flame.position.set(x, y + height + 0.022, z);
    parent.add(flame);
    flickerFlames.push(flame);
  };

  // Procedural crimson lips editorial print texture
  const makeLipArt = () => {
    const [lc, lctx] = makeCanvas(256, 320);
    lctx.fillStyle = "#efeae2";
    lctx.fillRect(0, 0, 256, 320);
    lctx.fillStyle = "#18151a";
    lctx.fillRect(18, 18, 220, 284);
    lctx.fillStyle = "#b81834";
    lctx.beginPath();
    lctx.moveTo(58, 162);
    lctx.quadraticCurveTo(96, 118, 128, 146);
    lctx.quadraticCurveTo(160, 118, 198, 162);
    lctx.quadraticCurveTo(128, 178, 58, 162);
    lctx.fill();
    lctx.fillStyle = "#910f27";
    lctx.beginPath();
    lctx.moveTo(60, 166);
    lctx.quadraticCurveTo(128, 218, 196, 166);
    lctx.quadraticCurveTo(128, 180, 60, 166);
    lctx.fill();
    lctx.fillStyle = "rgba(255,220,228,0.55)";
    lctx.beginPath();
    lctx.ellipse(110, 184, 18, 5, 0.15, 0, Math.PI * 2);
    lctx.fill();
    return track(configureTex(lc, aniso, { srgb: true, clamp: true }));
  };
  const lipArtTex = makeLipArt();

  // 1) Glowing Rose-Crimson Neon Heart Sign above the bed shelf
  const heartShapePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3) * 0.0155;
    const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.0155;
    heartShapePts.push(new THREE.Vector3(hx, hy, 0));
  }
  const heartCurve = new THREE.CatmullRomCurve3(heartShapePts, true);
  const neonHeart = new THREE.Mesh(track(new THREE.TubeGeometry(heartCurve, 64, 0.012, 8, true)), neonRoseMat);
  neonHeart.position.set(-2.22, 2.34, Z_BACK + 0.055);
  neonHeart.userData.propId = "neon" as RoomPropId;
  group.add(neonHeart);

  const neonGlowLight = new THREE.PointLight(0xff3366, 0.9, 3.8, 1.9);
  neonGlowLight.position.set(-2.22, 2.34, Z_BACK + 0.34);
  group.add(neonGlowLight);

  // 2) Warm Delicate Fairy String Lights draping underneath the bed shelf
  const fairyGroup = new THREE.Group();
  const fairyPts = [
    new THREE.Vector3(-2.96, 1.7, Z_BACK + 0.25),
    new THREE.Vector3(-2.58, 1.56, Z_BACK + 0.26),
    new THREE.Vector3(-2.22, 1.66, Z_BACK + 0.25),
    new THREE.Vector3(-1.86, 1.54, Z_BACK + 0.26),
    new THREE.Vector3(-1.48, 1.7, Z_BACK + 0.25),
  ];
  const fairyCurve = new THREE.CatmullRomCurve3(fairyPts);
  fairyGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(fairyCurve, 32, 0.0025, 4, false)), darkSlateMat));
  const bulbGeo = track(new THREE.SphereGeometry(0.014, 8, 8));
  for (let i = 1; i < 12; i++) {
    const bp = fairyCurve.getPoint(i / 12);
    const bulb = new THREE.Mesh(bulbGeo, ledStripMat);
    bulb.position.copy(bp);
    bulb.userData.propId = "fairy" as RoomPropId;
    fairyGroup.add(bulb);
  }
  group.add(fairyGroup);

  // 3) Deep Burgundy Satin Throw Blanket + Crimson Silk Sleep Mask on the Bed
  const satinThrowGeo = track(new THREE.BoxGeometry(1.18, 0.048, 0.62, 18, 2, 12));
  const stp = satinThrowGeo.attributes.position;
  for (let i = 0; i < stp.count; i++) {
    const sx = stp.getX(i);
    const sz = stp.getZ(i);
    stp.setY(i, stp.getY(i) + Math.sin(sx * 7.2 + sz * 4.5) * 0.016);
  }
  satinThrowGeo.computeVertexNormals();
  const bedSatinThrow = new THREE.Mesh(satinThrowGeo, burgundySatinMat);
  bedSatinThrow.position.set(-2.1, 0.515, -1.52);
  bedSatinThrow.rotation.y = 0.28;
  group.add(bedSatinThrow);

  // Sculpted silk sleep mask resting lazily on the striped lumbar pillow
  const maskGroup = new THREE.Group();
  maskGroup.position.set(-2.08, 0.635, -2.42);
  maskGroup.rotation.set(0.24, -0.35, 0.06);
  const maskEyeGeo = track(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 16));
  const maskL = new THREE.Mesh(maskEyeGeo, burgundySatinMat);
  maskL.position.x = -0.042;
  maskGroup.add(maskL);
  const maskR = maskL.clone();
  maskR.position.x = 0.042;
  maskGroup.add(maskR);
  const maskBridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.084, 0.014, 0.042)), burgundySatinMat);
  maskGroup.add(maskBridge);
  group.add(maskGroup);

  // 4) Plush Cream Faux-Fur Bedside Stepping Rug (clear of Sylvia's center rug)
  const fauxFurRug = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.46, 0.48, 0.02, 28)),
    creamBoucleMat
  );
  fauxFurRug.scale.set(0.84, 1, 1.38);
  fauxFurRug.position.set(-1.32, 0.01, -1.94);
  group.add(fauxFurRug);

  // 5) Tufted Burgundy Velvet Lounge Floor Pouf tucked between bed & cream sofa
  const pouf = new THREE.Group();
  pouf.position.set(-1.72, 0, -0.82);
  const poufTrim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.26, 0.26, 0.036, 26)), brassMat);
  poufTrim.position.y = 0.018;
  pouf.add(poufTrim);
  const poufCush = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.265, 0.28, 28)), crimsonVelvetMat);
  poufCush.position.y = 0.176;
  pouf.add(poufCush);
  const poufBtn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 12)), brassMat);
  poufBtn.position.y = 0.314;
  pouf.add(poufBtn);
  group.add(pouf);

  // 6) Low Brass & Smoked-Glass Wine Cocktail Table right beside the Cream Sofa (Hero Shot!)
  const wineTable = new THREE.Group();
  wineTable.position.set(-1.66, 0, 0.68);
  const wtY = 0.42;
  const wtTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 32)), smokedGlassMat);
  wtTop.position.y = wtY;
  wineTable.add(wtTop);
  const wtRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.282, 0.012, 10, 38)), brassMat);
  wtRim.rotation.x = Math.PI / 2;
  wtRim.position.y = wtY;
  wineTable.add(wtRim);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const wLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.008, wtY, 10)), brassMat);
    wLeg.position.set(Math.cos(a) * 0.21, wtY * 0.5, Math.sin(a) * 0.21);
    wineTable.add(wLeg);
  }

  // Dark emerald/ruby wine bottle (LatheGeometry silhouette + gold foil + minimalist label)
  const bottlePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.04, 0),
    new THREE.Vector2(0.042, 0.16),
    new THREE.Vector2(0.036, 0.2),
    new THREE.Vector2(0.015, 0.24),
    new THREE.Vector2(0.015, 0.305),
    new THREE.Vector2(0.018, 0.31),
  ];
  const bottleMat = track(
    new THREE.MeshPhysicalMaterial({ color: 0x162418, roughness: 0.12, metalness: 0.1, clearcoat: 0.9 })
  );
  const wineBottle = new THREE.Mesh(track(new THREE.LatheGeometry(bottlePts, 20)), bottleMat);
  wineBottle.position.set(-0.08, wtY + 0.01, -0.08);
  wineTable.add(wineBottle);
  const wineFoil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 14)), brassMat);
  wineFoil.position.set(-0.08, wtY + 0.29, -0.08);
  wineTable.add(wineFoil);
  const wineLabel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.043, 0.043, 0.078, 18, 1, true, 0.4, 2.2)),
    ceramicCreamMat
  );
  wineLabel.position.set(-0.08, wtY + 0.105, -0.08);
  wineTable.add(wineLabel);

  // Crystal wine glasses helper (used beside sofa & on PC desk!)
  const buildWineGlass = (filled = true) => {
    const wg = new THREE.Group();
    const gPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.034, 0),
      new THREE.Vector2(0.005, 0.008),
      new THREE.Vector2(0.004, 0.092),
      new THREE.Vector2(0.036, 0.122),
      new THREE.Vector2(0.04, 0.175),
      new THREE.Vector2(0.034, 0.205),
    ];
    wg.add(new THREE.Mesh(track(new THREE.LatheGeometry(gPts, 18)), crystalGlassMat));
    if (filled) {
      const fill = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.025, 0.042, 16)), wineRubyMat);
      fill.position.y = 0.132;
      wg.add(fill);
    }
    return wg;
  };
  const wg1 = buildWineGlass(true);
  wg1.position.set(0.06, wtY + 0.01, -0.02);
  wineTable.add(wg1);
  const wg2 = buildWineGlass(true);
  wg2.position.set(0.11, wtY + 0.01, 0.1);
  wineTable.add(wg2);
  addCandle(wineTable, -0.09, wtY + 0.01, 0.11, 0.036, 0.082, 0x6b1426);
  group.add(wineTable);

  // 7) Lazy Draped Burgundy Satin Robe cascading off the cream sofa armrest
  const robeTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.032, 0.44)), burgundySatinMat);
  robeTop.position.set(-2.5, 0.665, 0.84);
  robeTop.rotation.y = 0.22;
  group.add(robeTop);
  const robeDrape = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.42, 0.034)), burgundySatinMat);
  robeDrape.position.set(-2.46, 0.46, 1.05);
  robeDrape.rotation.set(0.14, 0.22, -0.05);
  group.add(robeDrape);

  // 8) Lazy Late-Night Takeout: Open Pizza Box w/ Slices on Sofa + Boba Cup & Snacks on PC Desk!
  const pizzaBox = new THREE.Group();
  pizzaBox.position.set(-2.22, 0.46, -0.34);
  pizzaBox.rotation.y = 0.34;
  const cardboardMat = track(new THREE.MeshStandardMaterial({ color: 0xc9a982, roughness: 0.92 }));
  const crustMat = track(new THREE.MeshStandardMaterial({ color: 0xd09a58, roughness: 0.82 }));
  const cheeseMat = track(new THREE.MeshStandardMaterial({ color: 0xe8b954, roughness: 0.56 }));
  const pepMat = track(new THREE.MeshStandardMaterial({ color: 0x9c2020, roughness: 0.48 }));
  const pBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.032, 0.34)), cardboardMat);
  pizzaBox.add(pBase);
  const pLid = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.012, 0.34)), cardboardMat);
  pLid.position.set(0, 0.16, -0.22);
  pLid.rotation.x = -1.18;
  pizzaBox.add(pLid);
  // 5 cheesy pepperoni slices left inside the box!
  for (let s = 0; s < 5; s++) {
    const sa = (s / 8) * Math.PI * 2 + 0.35;
    const slice = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.13, 0.13, 0.01, 10, 1, false, sa, 0.68)),
      cheeseMat
    );
    slice.position.y = 0.022;
    pizzaBox.add(slice);
    const pep = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 10)), pepMat);
    pep.position.set(Math.sin(sa + 0.34) * 0.072, 0.024, Math.cos(sa + 0.34) * 0.072);
    pizzaBox.add(pep);
  }
  const crustRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.128, 0.012, 6, 20, Math.PI * 1.25)),
    crustMat
  );
  crustRing.rotation.x = Math.PI / 2;
  crustRing.position.y = 0.024;
  pizzaBox.add(crustRing);
  group.add(pizzaBox);

  // Iced Boba Milk Tea Cup with Dome Lid, Pearls & Straw on PC desk edge!
  const boba = new THREE.Group();
  boba.position.set(2.86, deskH, -0.4);
  const teaMat = track(new THREE.MeshStandardMaterial({ color: 0xc29e78, roughness: 0.32 }));
  const bobaCup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.028, 0.128, 16)), teaMat);
  bobaCup.position.y = 0.064;
  boba.add(bobaCup);
  const bobaDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.041, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    crystalGlassMat
  );
  bobaDome.position.y = 0.126;
  boba.add(bobaDome);
  const bobaStraw = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.21, 8)), blackMetalMat);
  bobaStraw.position.set(0.008, 0.115, 0);
  bobaStraw.rotation.z = -0.14;
  boba.add(bobaStraw);
  pcGroup.add(boba);

  // Half-sipped glass of crimson wine right beside the PC setup!
  const deskWine = buildWineGlass(true);
  deskWine.position.set(2.86, deskH, -1.56);
  pcGroup.add(deskWine);

  // Snack chips bowl sitting beside the L-desk corner
  const snackBowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.058, 0.058, 18)), ceramicCharcoalMat);
  snackBowl.position.set(2.86, deskH + 0.029, -0.06);
  pcGroup.add(snackBowl);
  for (let c = 0; c < 6; c++) {
    const chip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 8)), crustMat);
    chip.position.set(
      2.86 + Math.cos(c * 1.1) * 0.032,
      deskH + 0.058 + (c % 2) * 0.008,
      -0.06 + Math.sin(c * 1.1) * 0.032
    );
    chip.rotation.set(0.45 + c * 0.15, c * 0.8, 0.35);
    pcGroup.add(chip);
  }

  // 9) Kicked-Off Fuzzy Slippers (beside sofa) & Glossy Crimson-Sole Stiletto Heels!
  const buildSlipper = () => {
    const sl = new THREE.Group();
    const sole = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.024, 0.23)), blushPlushMat);
    sole.position.y = 0.012;
    sl.add(sole);
    const band = new THREE.Mesh(track(new THREE.TorusGeometry(0.048, 0.022, 10, 18, Math.PI)), blushPlushMat);
    band.position.set(0, 0.024, 0.03);
    sl.add(band);
    return sl;
  };
  const sl1 = buildSlipper();
  sl1.position.set(-1.92, 0, 0.02);
  sl1.rotation.y = 1.2;
  group.add(sl1);
  const sl2 = buildSlipper();
  sl2.position.set(-1.84, 0, 0.28);
  sl2.rotation.y = 1.78;
  group.add(sl2);

  const buildStiletto = () => {
    const sh = new THREE.Group();
    // Sculpted arched red-bottom sole using curved CatmullRom spline
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.092, -0.072),
      new THREE.Vector3(0, 0.052, -0.025),
      new THREE.Vector3(0, 0.014, 0.032),
      new THREE.Vector3(0, 0.012, 0.098),
    ]);
    const archMesh = new THREE.Mesh(track(new THREE.TubeGeometry(archCurve, 18, 0.011, 8, false)), crimsonSoleMat);
    archMesh.scale.set(2.8, 0.55, 1);
    sh.add(archMesh);
    // Sleek glossy pointed toe vamp + delicate curved ankle strap + tapered stiletto pin
    const toeCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.034, 14, 10)), glossyPatentMat);
    toeCap.scale.set(1.05, 0.58, 1.45);
    toeCap.position.set(0, 0.026, 0.072);
    sh.add(toeCap);
    const heelCup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.028, 0.052, 14, 1, false, Math.PI * 0.5, Math.PI)), glossyPatentMat);
    heelCup.position.set(0, 0.114, -0.068);
    sh.add(heelCup);
    const strap = new THREE.Mesh(track(new THREE.TorusGeometry(0.032, 0.0045, 6, 20)), glossyPatentMat);
    strap.rotation.x = Math.PI / 2 - 0.15;
    strap.position.set(0, 0.145, -0.055);
    sh.add(strap);
    const spike = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0085, 0.0038, 0.096, 12)), glossyPatentMat);
    spike.position.set(0, 0.048, -0.074);
    sh.add(spike);
    return sh;
  };
  // Pair casually dropped beside the leaning full-length mirror (one playfully tipped!)
  const heel1 = buildStiletto();
  heel1.position.set(0.96, 0, -2.18);
  heel1.rotation.y = 0.42;
  group.add(heel1);
  const heel2 = buildStiletto();
  heel2.position.set(1.18, 0.032, -2.12);
  heel2.rotation.set(0.08, -0.58, 1.38);
  group.add(heel2);

  // Second pair neatly/casually tucked near the front entry bench
  const eHeel1 = buildStiletto();
  eHeel1.position.set(0.84, 0, Z_FRONT - 0.6);
  eHeel1.rotation.y = 2.7;
  frontWallGroup.add(eHeel1);
  const eHeel2 = buildStiletto();
  eHeel2.position.set(1.02, 0, Z_FRONT - 0.56);
  eHeel2.rotation.y = 3.05;
  frontWallGroup.add(eHeel2);

  // 10) Luxury Perfume, Crimson Lipstick & Pearl Necklace Vanity Tray (L-desk return!)
  const vanity = new THREE.Group();
  vanity.position.set(2.04, deskH, Z_BACK + 0.38);
  const vTray = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.014, 0.24)), brassMat);
  vTray.position.y = 0.007;
  vanity.add(vTray);
  const vMirrorBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 0.006, 0.21)), smokedGlassMat);
  vMirrorBase.position.y = 0.015;
  vanity.add(vMirrorBase);

  // 3 faceted glass perfume bottles with brass caps
  const pCols = [0xdba08e, 0xe8c47c, 0x3b2630];
  [-0.12, -0.02, 0.08].forEach((px, i) => {
    const body = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.048, 0.072 + i * 0.012, 0.044)),
      track(new THREE.MeshPhysicalMaterial({ color: pCols[i], roughness: 0.1, clearcoat: 1.0, transparent: true, opacity: 0.82 }))
    );
    body.position.set(px, 0.018 + (0.072 + i * 0.012) * 0.5, -0.04);
    vanity.add(body);
    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.028, 12)), brassMat);
    cap.position.set(px, 0.03 + 0.072 + i * 0.012, -0.04);
    vanity.add(cap);
  });

  // 2 sleek open crimson lipstick tubes
  for (const [lx, lz] of [
    [0.02, 0.055],
    [0.09, 0.048],
  ]) {
    const caseBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 12)), glossyPatentMat);
    caseBase.position.set(lx, 0.043, lz);
    vanity.add(caseBase);
    const goldBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 12)), brassMat);
    goldBand.position.set(lx, 0.072, lz);
    vanity.add(goldBand);
    const lipTip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.0075, 0.024, 12)), crimsonSoleMat);
    lipTip.position.set(lx, 0.088, lz);
    vanity.add(lipTip);
  }

  // Draped lustrous pearl necklace strand
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const pearl = new THREE.Mesh(track(new THREE.SphereGeometry(0.0075, 10, 8)), pearlMat);
    pearl.position.set(-0.08 + Math.cos(a) * 0.048, 0.024, 0.055 + Math.sin(a) * 0.038);
    vanity.add(pearl);
  }
  pcGroup.add(vanity);

  // 11) Smoked-Glass Vase of Long-Stemmed Crimson Roses on the Sage-Mint Cabinet
  const roseVase = new THREE.Group();
  roseVase.position.set(ROOM_W * 0.5 - 0.16, 0.75, 0.92);
  const rvGlass = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.058, 0.19, 18)), smokedGlassMat);
  rvGlass.position.y = 0.095;
  roseVase.add(rvGlass);
  const roseBudMat = track(
    new THREE.MeshStandardMaterial({ color: 0xa1142c, roughness: 0.42, metalness: 0.04 })
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 6)), stemMat);
    stem.position.set(Math.cos(a) * 0.022, 0.21, Math.sin(a) * 0.022);
    stem.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
    roseVase.add(stem);
    const bud = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 10, 8)), roseBudMat);
    bud.position.set(Math.cos(a) * 0.052, 0.34 + (i % 2) * 0.025, Math.sin(a) * 0.052);
    roseVase.add(bud);
  }
  group.add(roseVase);

  // 12) Flickering Scented Boudoir Candles (window sill + bookshelf)
  addCandle(winGroup, 0.13, winY0 + 0.022, -1.26, 0.038, 0.088, 0x681426);
  addCandle(winGroup, 0.14, winY0 + 0.022, -1.12, 0.028, 0.062, 0xd8a878);
  addCandle(shelfUnit, 0.18, 0.655, 0.04, 0.034, 0.078, 0x681426);

  // 13) Bold Crimson Lips Editorial Framed Print below the Wall Clock
  const lipPrint = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.016, 0.38, 0.3)),
    track(new THREE.MeshStandardMaterial({ map: lipArtTex, roughness: 0.45 }))
  );
  lipPrint.position.set(ROOM_W * 0.5 - 0.018, 1.38, 0.88);
  group.add(lipPrint);

  // --- 10. Minimalist Oak & Frosted-Glass Halo Pendant Light ---
  const pendant = new THREE.Group();
  pendant.position.set(0, 0, -0.15);
  const pCanopy = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.12, 0.026, 22)), trimWhiteMat);
  pCanopy.position.y = ROOM_H - 0.013;
  pendant.add(pCanopy);
  const pCord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.004, 0.004, 0.34, 8)), blackMetalMat);
  pCord.position.y = ROOM_H - 0.17;
  pendant.add(pCord);
  const pRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.46, 0.022, 12, 56)), lightOakMat);
  pRim.rotation.x = Math.PI / 2;
  pRim.position.y = ROOM_H - 0.34;
  pendant.add(pRim);
  const pGlow = new THREE.Mesh(track(new THREE.TorusGeometry(0.435, 0.012, 8, 56)), ledStripMat);
  pGlow.rotation.x = Math.PI / 2;
  pGlow.position.y = ROOM_H - 0.346;
  pendant.add(pGlow);
  group.add(pendant);

  // --- 11. Room Practical Lighting (with crisp soft shadows from windowLight!) ---
  const windowLight = new THREE.DirectionalLight(MOODS.night.windowLightColor, MOODS.night.windowLightIntensity);
  windowLight.position.set(-4.2, 2.75, 0.85);
  windowLight.castShadow = true;
  windowLight.shadow.mapSize.set(2048, 2048);
  windowLight.shadow.camera.left = -4.6;
  windowLight.shadow.camera.right = 4.6;
  windowLight.shadow.camera.top = 3.8;
  windowLight.shadow.camera.bottom = -3.8;
  windowLight.shadow.camera.near = 0.5;
  windowLight.shadow.camera.far = 14;
  windowLight.shadow.bias = -0.0005;
  windowLight.shadow.normalBias = 0.025;
  group.add(windowLight);

  const roomFill = new THREE.HemisphereLight(MOODS.night.ambientFillColor, 0x7b6a56, MOODS.night.ambientFillIntensity);
  group.add(roomFill);

  const deskLight = new THREE.PointLight(MOODS.night.pcRgbA, 2.4, 4.8, 1.8);
  deskLight.position.set(2.85, 1.15, -1.1);
  group.add(deskLight);

  const bedLampLight = new THREE.PointLight(MOODS.night.lampColor, MOODS.night.lampIntensity, 5.2, 1.8);
  bedLampLight.position.set(-2.2, 1.48, -2.55);
  group.add(bedLampLight);

  const entryLight = new THREE.PointLight(MOODS.night.lampColor, MOODS.night.lampIntensity * 0.9, 6.0, 1.7);
  entryLight.position.set(-0.2, 2.38, 2.95);
  group.add(entryLight);

  // Tag clickable prop meshes & configure soft shadows across the apartment
  const interactiveMeshes: THREE.Object3D[] = [];
  pcTower.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) obj.userData.propId = "pc" as RoomPropId;
  });
  for (const f of flickerFlames) {
    f.userData.propId = "candles" as RoomPropId;
    if (f.parent) {
      f.parent.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && !obj.userData.propId && obj.position.distanceTo(f.position) < 0.14) {
          obj.userData.propId = "candles" as RoomPropId;
        }
      });
    }
  }
  uwScreen.userData.propId = "pc" as RoomPropId;
  vScr.userData.propId = "pc" as RoomPropId;

  group.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const isTransparent = Boolean((mat as THREE.Material & { transparent?: boolean })?.transparent);
    const isBasic = mat instanceof THREE.MeshBasicMaterial;
    const isShell = mesh === floor || mesh === backWall || mesh === rightWall || mesh === frontWall || mesh === ceiling || mesh === skyline;
    if (!isTransparent && !isBasic) {
      mesh.receiveShadow = true;
      if (!isShell && mesh !== rug && mesh !== contactShadow) {
        mesh.castShadow = true;
      }
    }
    if (mesh.userData.propId) interactiveMeshes.push(mesh);
  });

  // --- 12. Subtle Floating Dust Motes in Window Light ---
  const dustCount = 46;
  const dustBase = new Float32Array(dustCount * 3);
  const dustPos = new Float32Array(dustCount * 3);
  const dustPhase = new Float32Array(dustCount);
  const dRand = mulberry32(9901);
  for (let i = 0; i < dustCount; i++) {
    const x = -3.1 + dRand() * 4.4;
    const y = 0.55 + dRand() * 2.15;
    const z = -2.2 + dRand() * 3.8;
    dustBase[i * 3] = x;
    dustBase[i * 3 + 1] = y;
    dustBase[i * 3 + 2] = z;
    dustPos[i * 3] = x;
    dustPos[i * 3 + 1] = y;
    dustPos[i * 3 + 2] = z;
    dustPhase[i] = dRand() * Math.PI * 2;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      color: MOODS.night.dustColor,
      map: dustTex,
      size: 0.048,
      transparent: true,
      opacity: MOODS.night.dustOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  group.add(dust);

  // --- Mood & Interactive Prop Controller ---
  let currentMood: RoomMood = "golden";
  const propStates: Record<RoomPropId, boolean> = {
    neon: true,
    candles: true,
    pc: true,
    rain: false,
    fairy: true,
    wardrobe: true,
  };
  let wardrobeOpenAmt = 1;
  let lastScreenRedraw = -1;

  function drawAnimatedScreens(t: number) {
    if (!propStates.pc) return;
    // Animate 38" ultrawide audio equalizer, rotating wireframe sphere & timeline playhead
    uwAnimCtx.fillStyle = "rgba(18, 22, 34, 0.96)";
    uwAnimCtx.fillRect(646, 74, 316, 134);
    for (let i = 0; i < 24; i++) {
      const bh = 16 + (0.5 + 0.5 * Math.sin(t * 3.6 + i * 0.55)) * (62 + 24 * Math.cos(t * 1.9 + i * 0.25));
      const hue = (currentMood === "crimson" ? 330 : 185) + i * 4.2 + Math.sin(t * 0.8) * 18;
      uwAnimCtx.fillStyle = `hsl(${hue}, 86%, 64%)`;
      uwAnimCtx.beginPath();
      uwAnimCtx.roundRect(654 + i * 12.5, 198 - bh, 7, bh, 3);
      uwAnimCtx.fill();
    }
    // Animated playhead bar in timeline card
    uwAnimCtx.fillStyle = "rgba(18, 22, 34, 0.96)";
    uwAnimCtx.fillRect(644, 260, 320, 102);
    uwAnimCtx.fillStyle = currentMood === "crimson" ? "rgba(255,46,99,0.85)" : "rgba(56,189,248,0.85)";
    uwAnimCtx.fillRect(652, 274, 210, 12);
    uwAnimCtx.fillStyle = "rgba(192,132,252,0.8)";
    uwAnimCtx.fillRect(692, 298, 240, 12);
    uwAnimCtx.fillStyle = "rgba(94,234,212,0.8)";
    uwAnimCtx.fillRect(652, 322, 165, 12);
    const px = 652 + ((t * 48) % 296);
    uwAnimCtx.fillStyle = "#ffffff";
    uwAnimCtx.fillRect(px, 266, 2, 86);
    // Gently rotating wireframe globe in viewport window
    uwAnimCtx.fillStyle = "rgba(18, 22, 34, 0.96)";
    uwAnimCtx.fillRect(216, 114, 212, 200);
    uwAnimCtx.strokeStyle = currentMood === "crimson" ? "#ff2e63" : "#38bdf8";
    uwAnimCtx.lineWidth = 2.5;
    uwAnimCtx.beginPath();
    uwAnimCtx.arc(322, 214, 72, 0, Math.PI * 2);
    uwAnimCtx.stroke();
    uwAnimCtx.beginPath();
    uwAnimCtx.ellipse(322, 214, 72, 22 + Math.sin(t * 1.4) * 16, t * 0.65, 0, Math.PI * 2);
    uwAnimCtx.stroke();
    uwAnimCtx.strokeStyle = "#c084fc";
    uwAnimCtx.beginPath();
    uwAnimCtx.ellipse(322, 214, 72, 22 + Math.cos(t * 1.1) * 16, -t * 0.45, 0, Math.PI * 2);
    uwAnimCtx.stroke();
    ultrawideTex.needsUpdate = true;

    // Animate vertical monitor live GPU/CPU/VRAM bars
    const vw = vtAnimC.width;
    vtAnimCtx.fillStyle = "#151b29";
    vtAnimCtx.fillRect(24, 480, vw - 48, 128);
    const rows = [
      { col: currentMood === "crimson" ? "#ff2e63" : "#38bdf8", pct: 0.62 + Math.sin(t * 1.7) * 0.2, y: 500 },
      { col: "#c084fc", pct: 0.78 + Math.cos(t * 1.1) * 0.16, y: 538 },
      { col: "#34d399", pct: 0.48 + Math.sin(t * 2.3 + 1.2) * 0.22, y: 576 },
    ];
    for (const r of rows) {
      vtAnimCtx.fillStyle = "rgba(255,255,255,0.12)";
      vtAnimCtx.beginPath();
      vtAnimCtx.roundRect(38, r.y, vw - 76, 12, 6);
      vtAnimCtx.fill();
      vtAnimCtx.fillStyle = r.col;
      vtAnimCtx.beginPath();
      vtAnimCtx.roundRect(38, r.y, (vw - 76) * Math.max(0.08, Math.min(0.98, r.pct)), 12, 6);
      vtAnimCtx.fill();
    }
    verticalScreenTex.needsUpdate = true;
  }



  function applyPropVisibility() {
    neonHeart.visible = propStates.neon;
    neonGlowLight.visible = propStates.neon;
    for (const f of flickerFlames) f.visible = propStates.candles;
    fairyGroup.visible = propStates.fairy;
    windowRainMesh.visible = propStates.rain;
    deskLight.visible = propStates.pc;
    const p = MOODS[currentMood] ?? MOODS.golden;
    ultrawideScreenMat.emissiveIntensity = propStates.pc ? p.screenGlowIntensity : 0.0;
    verticalScreenMat.emissiveIntensity = propStates.pc ? p.screenGlowIntensity * 0.95 : 0.0;
    ledStripMat.emissiveIntensity = propStates.fairy ? p.ledStripIntensity : 0.0;
    wardrobeLight.visible = propStates.wardrobe;
    wdLedMat.emissiveIntensity = propStates.wardrobe ? 1.85 : 0.0;
  }

  function applyMood(mood: RoomMood) {
    currentMood = mood;
    const p = MOODS[mood] ?? MOODS.golden;
    paintSkylineCanvas(skyCtx, 1024, 640, p);
    skylineTex.needsUpdate = true;

    wallMat.color.setHex(p.wallTint);
    ceilingMat.color.setHex(p.ceilingTint);
    windowLight.color.setHex(p.windowLightColor);
    windowLight.intensity = p.windowLightIntensity;
    roomFill.color.setHex(p.ambientFillColor);
    roomFill.intensity = p.ambientFillIntensity;
    bedLampLight.color.setHex(p.lampColor);
    bedLampLight.intensity = p.lampIntensity;
    entryLight.color.setHex(p.lampColor);
    entryLight.intensity = p.lampIntensity * 0.9;
    deskLight.color.setHex(p.pcRgbA);
    deskLight.intensity = mood === "golden" ? 0.95 : mood === "dusk" ? 2.1 : mood === "crimson" ? 2.85 : 2.8;

    ledStripMat.emissive.setHex(p.ledStripColor);
    rgbMatA.emissive.setHex(p.pcRgbA);
    rgbMatB.emissive.setHex(p.pcRgbB);

    dustMat.color.setHex(p.dustColor);
    dustMat.opacity = p.dustOpacity;

    const neonBase = mood === "golden" ? 0.88 : mood === "dusk" ? 1.35 : mood === "crimson" ? 1.95 : 1.55;
    neonRoseMat.emissiveIntensity = neonBase;
    neonGlowLight.intensity = mood === "golden" ? 0.35 : mood === "dusk" ? 1.0 : mood === "crimson" ? 2.25 : 1.45;
    rainMat.opacity = mood === "golden" ? 0.36 : mood === "crimson" ? 0.56 : 0.5;
    applyPropVisibility();
  }

  applyMood("golden");
  const clearView = roomSightline(group);

  return {
    group,
    setVisible(visible: boolean) {
      group.visible = visible;
    },
    setMood(mood: RoomMood) {
      applyMood(mood);
    },
    getMood() {
      return currentMood;
    },
    setPropState(id: RoomPropId, on: boolean) {
      propStates[id] = Boolean(on);
      applyPropVisibility();
    },
    getPropStates() {
      return { ...propStates };
    },
    handleClick(raycaster: THREE.Raycaster): RoomPropId | null {
      if (!group.visible) return null;
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length === 0) return null;
      const id = hits[0].object.userData.propId as RoomPropId | undefined;
      if (!id) return null;
      propStates[id] = !propStates[id];
      applyPropVisibility();
      return id;
    },
    update(delta: number, elapsed: number, activeCamera?: THREE.Camera, face?: THREE.Vector3) {
      if (!group.visible) return;

      // Smart cutaway: hide front-wall solid furnishings when zoomed outside past Z_FRONT
      if (activeCamera) {
        if (face) clearView(activeCamera,face);
        frontWallGroup.visible = activeCamera.position.z < Z_FRONT - 0.12;
      }

      // Spin all 6 RGB showcase PC case fans smoothly when PC is awake
      if (propStates.pc) {
        for (let i = 0; i < spinningFans.length; i++) {
          spinningFans[i].rotation.z += delta * (7.5 + (i % 2) * 1.4);
        }
        const pulse = 0.85 + Math.sin(elapsed * 1.9) * 0.25;
        rgbMatA.emissiveIntensity = (currentMood === "golden" ? 0.82 : currentMood === "crimson" ? 1.6 : 1.35) * pulse;
        rgbMatB.emissiveIntensity = (currentMood === "golden" ? 0.78 : currentMood === "crimson" ? 1.5 : 1.25) * (1.1 - (pulse - 0.85));

        if (elapsed - lastScreenRedraw > 0.075) {
          lastScreenRedraw = elapsed;
          drawAnimatedScreens(elapsed);
        }
      } else {
        rgbMatA.emissiveIntensity = 0.04;
        rgbMatB.emissiveIntensity = 0.04;
      }

      // Scrolling window rain streaks
      if (propStates.rain) {
        rainTex.offset.y = (rainTex.offset.y + delta * 0.72) % 1;
        rainTex.offset.x = (rainTex.offset.x + delta * 0.04) % 1;
      }


      // Gentle wall clock second-hand sweep
      secHand.rotation.z = -elapsed * 0.1047;

      // Smoothly swing wardrobe hinged doors open/closed
      const wdTarget = propStates.wardrobe ? 1 : 0;
      wardrobeOpenAmt += (wdTarget - wardrobeOpenAmt) * Math.min(1, delta * 5.2);
      leftDoorPivot.rotation.y = -wardrobeOpenAmt * 1.12; // swings left door open toward center
      rightDoorPivot.rotation.y = wardrobeOpenAmt * 0.56; // swings right door slightly ajar
      wardrobeLight.intensity = wardrobeOpenAmt * (currentMood === "golden" ? 0.65 : 1.15);

      // Subtle living flicker on boudoir candles & soft breathing pulse on neon heart
      if (propStates.candles) {
        for (let i = 0; i < flickerFlames.length; i++) {
          const f = flickerFlames[i];
          f.scale.set(
            0.68 + Math.sin(elapsed * 10.5 + i * 2.1) * 0.08,
            1.62 + Math.sin(elapsed * 14.3 + i * 1.7) * 0.18,
            0.68 + Math.cos(elapsed * 9.2 + i * 2.6) * 0.08
          );
        }
      }
      if (propStates.neon) {
        const nBase = currentMood === "golden" ? 0.88 : currentMood === "dusk" ? 1.35 : currentMood === "crimson" ? 1.95 : 1.55;
        neonRoseMat.emissiveIntensity = nBase + Math.sin(elapsed * 1.6) * 0.16;
      }

      // Bounded soft bokeh dust motes drift
      const posAttr = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const ph = dustPhase[i];
        posAttr.setXYZ(
          i,
          dustBase[i * 3] + Math.sin(elapsed * 0.26 + ph) * 0.12,
          dustBase[i * 3 + 1] + Math.sin(elapsed * 0.34 + ph * 1.2) * 0.09,
          dustBase[i * 3 + 2] + Math.cos(elapsed * 0.21 + ph * 0.8) * 0.11
        );
      }
      posAttr.needsUpdate = true;
    },
    dispose() {
      for (const item of disposables) item.dispose();
    },
  };
}

export function getRoomBackground(mood: RoomMood): { background: number; fog: number; fogDensity: number } {
  const p = MOODS[mood] ?? MOODS.golden;
  return { background: p.background, fog: p.fog, fogDensity: p.fogDensity };
}
