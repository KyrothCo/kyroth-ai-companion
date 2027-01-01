import {createWander} from "./wander.ts";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createRoom, getRoomBackground, type RoomMood, type RoomPropId } from "./room.ts";
import { createAmbientAudio } from "./audio.ts";
import { LIGHT_RIGS } from "./lightingRigs";
import { updateCelLight } from "./syltoon/celLight";
import {installFlatFace, updateFlatFace} from "./flatFace";
import {syncHems} from "./hem.ts";
import {backgroundControls} from "./background";
import {deleteLook as deleteSavedLook, saveLook, suggestedLookName, updateLook} from "./looks.ts";
import {finishModel,hdPath,clothPreview} from "./finishModel.ts";
import { loadFabrics, weave } from "./fabricDetail.ts";
import { styleControls } from "./appearance.ts";
import { clubLooks, portraitLooks, shirtLooks, runway, knitNames, runwayNames } from "./runway.ts";
import * as THREE from "three";
import { syncTailoring } from "./tailoring.ts";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { SSAOPass } from "three/examples/jsm/postprocessing/SSAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createStudio, normalizeMaterialBase } from "./studio.ts";
import type { WardrobeController, WardrobeTextureVariant } from "./setOutfit.ts";
import { mountDebugHandle } from "./debugHandle.ts";
import { AsciiPass } from "./ascii/AsciiPass.ts";
import { ColorGradePass } from "./post/ColorGradePass.ts";
import { SharpenPass } from "./post/SharpenPass.ts";
import { HalftonePass } from "./post/HalftonePass.ts";
import { PalettePass } from "./post/PalettePass.ts";
import { GlyphPass, GLYPH_LOOKS, GLYPH_PALETTES, GLYPH_CHARSETS } from "./glyph/GlyphPass.ts";
import { loadHostConfig } from "./host.ts";
import { setSkinGloss } from "./skinGloss.ts";
import { celControls } from "./syltoon/cel.glsl";
import { looks } from "./syltoon/looks";
import { applySylToon, listSylToonMaterials, removeSylToon, setSylToonValues } from "./syltoon/SylToonMaterial.ts";
import { mountShaderPanel } from "./syltoon/mountShaderPanel.ts";
import { InkPass } from "./post/InkPass.ts";
import { formatLoadError } from "./loadError.ts";
import { failLoader, finishLoader, onOpenVrmFile, resetLoader, setLoader } from "./loader.ts";

function byId<T = any>(id: string): T | null {
  return document.getElementById(id) as T | null;
}
function all<T = any>(selector: string): T[] {
  return [...document.querySelectorAll(selector)] as T[];
}

const SETTINGS_KEY = "sylvia.settings.v1";

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {};
  } catch {
    return {};
  }
}

function writeSettings(patch) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...readSettings(), ...patch }));
  } catch {
    // storage unavailable
  }
}

function snapshotSettings() {
  return {
    background: backgrounds.snapshot(),
    ascii: {
      enabled: asciiModeEl?.checked ?? false,
      cell: Number(asciiColumnsEl?.value ?? 6),
      color: asciiColorEl?.checked ?? true,
      edges: asciiEdgesEl?.checked ?? false,
      autoLevels: asciiAutoEl?.checked ?? true,
      edge: Number(asciiEdgeEl?.value ?? 0.55),
      exposure: Number(asciiExposureEl?.value ?? 1),
      ramp: Number(asciiRampEl?.value ?? 1.25),
      invert: asciiInvertEl?.checked ?? false,
      tall: asciiTallEl?.checked ?? false,
      dither: asciiDitherEl?.checked ?? false,
      crt: asciiCrtEl?.checked ?? false,
      vignette: asciiVignetteEl?.checked ?? false,
    },
    halftone: halftoneModeEl?.checked ?? false,
    halftoneCell: Number(halftoneCellEl?.value ?? 6),
    halftoneContrast: Number(halftoneContrastEl?.value ?? 1.18),
    palette: paletteModeEl?.checked ?? false,
    paletteLevels: Number(paletteLevelsEl?.value ?? 4),
    animSpeed: Number(animSpeedEl?.value ?? 1),
    lightRig: lightRigEl?.value ?? "studio",
    lightKey: Number(lightKeyEl?.value ?? 1),
    lightFill: Number(lightFillEl?.value ?? 1),
    lightRim: Number(lightRimEl?.value ?? 1),
    lightWarmth: Number(lightWarmthEl?.value ?? 0.75),
    keyAz: Math.round(lightAngles.key.az),
    keyEl: Math.round(lightAngles.key.el),
    fillAz: Math.round(lightAngles.fill.az),
    fillEl: Math.round(lightAngles.fill.el),
    rimAz: Math.round(lightAngles.rim.az),
    rimEl: Math.round(lightAngles.rim.el),
    secondLight: secondLightEl?.checked ?? true,
    backLight: backLightEl?.checked ?? false,
    saturation: Number(gradeSaturationEl?.value ?? 1),
    contrast: Number(gradeContrastEl?.value ?? 1),
    sharpen: Number(sharpenEl?.value ?? 0.25),
    glyph: {
      enabled: glyphModeEl?.checked ?? false,
      look: glyphLookEl?.value ?? "signal",
      density: Number(glyphDensityEl?.value ?? 146),
    worldLock: glyphLockEl?.checked ?? true,
      glow: Number(glyphGlowEl?.value ?? 1),
      strokes: Number(glyphStrokesEl?.value ?? 1),
      palette: glyphPaletteEl?.value ?? "source",
      charset: glyphCharsetEl?.value ?? "signal",
      custom: glyphCustomEl?.value ?? " .oO0@#",
      c1: glyphC1El?.value ?? "#3a1c8f",
      c2: glyphC2El?.value ?? "#ff5fd2",
      c3: glyphC3El?.value ?? "#fff3b0",
    },
    room: showRoomEl?.checked ?? true,
    roomMood: (roomMoodEl?.value as RoomMood) ?? "golden",
    showGrid: showGridEl?.checked ?? false,
    wander: wanderToggleEl.checked,
    props: room.getPropStates(),
    camera: cameraPresetEl?.value ?? "full",
    eyeBlink: eyeBlinkEl?.checked ?? true,
    quality: qualityEl?.value ?? "fast",
    aa: aaEl?.value ?? "0",
    bloom: Number(bloomEl?.value ?? 0),
    exposure: Number(exposureEl?.value ?? 0.98),
  };
}

function restoreSettings() {
  const params = new URLSearchParams(location.search);
  const saved = { ...readSettings(), ...Object.fromEntries(params) };
  if (!Object.keys(saved).length) return;
  if (params.has("ascii")) {
    saved.ascii = { ...(saved.ascii ?? {}), enabled: params.get("ascii") === "1" };
  }
  applySettings(saved, { immediate: true });
}

function applySettings(saved: Record<string, any> = {}, { immediate = false }: { immediate?: boolean } = {}) {
  backgrounds.restore(saved.background ?? { mode: "White", tint: "#ffffff", grid: false });
  const ascii = saved.ascii ?? {};

  if (asciiModeEl) asciiModeEl.checked = Boolean(ascii.enabled ?? false);
  if (asciiColumnsEl) {
    asciiColumnsEl.value = String(ascii.cell ?? saved.cell ?? asciiColumnsEl.value);
    asciiColumnsValueEl.textContent = `${asciiColumnsEl.value} px`;
  }
  if (asciiColorEl && ascii.color != null) asciiColorEl.checked = ascii.color;
  if (asciiEdgesEl && ascii.edges != null) asciiEdgesEl.checked = ascii.edges;
  if (asciiAutoEl && ascii.autoLevels != null) {
    asciiAutoEl.checked = ascii.autoLevels;
    asciiAutoEl.dispatchEvent(new Event("change"));
  }
  if (asciiEdgeEl && ascii.edge != null) {
    asciiEdgeEl.value = String(ascii.edge);
    asciiEdgeValueEl.textContent = Number(asciiEdgeEl.value).toFixed(2);
    asciiEdgeEl.dispatchEvent(new Event("input"));
  }
  if (asciiExposureEl && ascii.exposure != null) {
    asciiExposureEl.value = String(ascii.exposure);
    asciiExposureValueEl.textContent = Number(asciiExposureEl.value).toFixed(2);
    asciiExposureEl.dispatchEvent(new Event("input"));
  }
  if (asciiRampEl && ascii.ramp != null) {
    asciiRampEl.value = String(ascii.ramp);
    asciiRampValueEl.textContent = Number(asciiRampEl.value).toFixed(2);
    asciiRampEl.dispatchEvent(new Event("input"));
  }
  if (asciiInvertEl && ascii.invert != null) asciiInvertEl.checked = ascii.invert;
  if (asciiTallEl && ascii.tall != null) asciiTallEl.checked = ascii.tall;
  if (asciiDitherEl && ascii.dither != null) asciiDitherEl.checked = ascii.dither;
  if (asciiCrtEl && ascii.crt != null) asciiCrtEl.checked = ascii.crt;
  if (asciiVignetteEl && ascii.vignette != null) asciiVignetteEl.checked = ascii.vignette;

  const glyph = saved.glyph ?? {};
  if (glyphModeEl && glyph.enabled != null) glyphModeEl.checked = glyph.enabled;
  if (glyphDensityEl && glyph.density != null) {
    glyphDensityEl.value = String(glyph.density);
    glyphDensityValueEl.textContent = glyphDensityEl.value;
    glyphDensityEl.dispatchEvent(new Event("input"));
  }
  if (glyphLockEl && glyph.worldLock != null) {
    glyphLockEl.checked = glyph.worldLock;
    glyphLockEl.dispatchEvent(new Event("change"));
  }
  if (glyphGlowEl && glyph.glow != null) {
    glyphGlowEl.value = String(glyph.glow);
    glyphGlowValueEl.textContent = Number(glyphGlowEl.value).toFixed(2);
    glyphGlowEl.dispatchEvent(new Event("input"));
  }
  if (glyphStrokesEl && glyph.strokes != null) {
    glyphStrokesEl.value = String(glyph.strokes);
    glyphStrokesValueEl.textContent = Number(glyphStrokesEl.value).toFixed(2);
    glyphStrokesEl.dispatchEvent(new Event("input"));
  }
  if (glyphPaletteEl && glyph.palette != null) {
    glyphPaletteEl.value = String(glyph.palette);
    glyphPaletteEl.dispatchEvent(new Event("change"));
  }
  if (glyphCharsetEl && glyph.charset != null) {
    glyphCharsetEl.value = String(glyph.charset);
    glyphCharsetEl.dispatchEvent(new Event("change"));
  }
  if (glyphCustomEl && glyph.custom != null) glyphCustomEl.value = String(glyph.custom);
  if (glyphC1El && glyph.c1 != null) glyphC1El.value = String(glyph.c1);
  if (glyphC2El && glyph.c2 != null) glyphC2El.value = String(glyph.c2);
  if (glyphC3El && glyph.c3 != null) glyphC3El.value = String(glyph.c3);
  if (glyphLookEl && glyph.look != null) {
    glyphLookEl.value = String(glyph.look);
    glyphLookEl.dispatchEvent(new Event("change"));
  }

  if (halftoneModeEl && saved.halftone != null) halftoneModeEl.checked = saved.halftone;
  if (paletteModeEl && saved.palette != null) paletteModeEl.checked = saved.palette;
  if (halftoneCellEl && saved.halftoneCell != null) {
    halftoneCellEl.value = String(saved.halftoneCell);
    halftoneCellValueEl.textContent = `${halftoneCellEl.value} px`;
    halftoneCellEl.dispatchEvent(new Event("input"));
  }
  if (halftoneContrastEl && saved.halftoneContrast != null) {
    halftoneContrastEl.value = String(saved.halftoneContrast);
    halftoneContrastValueEl.textContent = Number(halftoneContrastEl.value).toFixed(2);
    halftoneContrastEl.dispatchEvent(new Event("input"));
  }
  if (paletteLevelsEl && saved.paletteLevels != null) {
    paletteLevelsEl.value = String(saved.paletteLevels);
    paletteLevelsValueEl.textContent = paletteLevelsEl.value;
    paletteLevelsEl.dispatchEvent(new Event("input"));
  }

  if (lightRigEl && saved.lightRig) lightRigEl.value = String(saved.lightRig);
  for (const [name, az, el] of [
    ["key", saved.keyAz, saved.keyEl],
    ["fill", saved.fillAz, saved.fillEl],
    ["rim", saved.rimAz, saved.rimEl],
  ]) {
    lightAngles[name] = {
      az: az != null ? Number(az) : lightAngles[name].az,
      el: el != null ? Number(el) : lightAngles[name].el,
    };
  }
  for (const [el, value] of [
    [lightKeyEl, saved.lightKey],
    [lightFillEl, saved.lightFill],
    [lightRimEl, saved.lightRim],
    [lightWarmthEl, saved.lightWarmth],
  ]) {
    if (!el || value == null) continue;
    el.value = String(value);
    el.dispatchEvent(new Event("input"));
  }
  if (secondLightEl && saved.secondLight != null) {
    secondLightEl.checked = Boolean(saved.secondLight);
    fill.visible = secondLightEl.checked;
  }
  if (backLightEl && saved.backLight != null) {
    backLightEl.checked = Boolean(saved.backLight);
    backLight.visible = backLightEl.checked;
  }
  updateLightOutputs();
  syncLightAim();
  applyLights();
  if (animSpeedEl && saved.animSpeed != null) {
    animSpeedEl.value = String(saved.animSpeed);
    animSpeedValueEl.textContent = Number(animSpeedEl.value).toFixed(2);
    animSpeedEl.dispatchEvent(new Event("input"));
  }
  if (gradeSaturationEl && saved.saturation != null) {
    gradeSaturationEl.value = String(saved.saturation);
    gradeSaturationEl.dispatchEvent(new Event("input"));
  }
  if (gradeContrastEl && saved.contrast != null) {
    gradeContrastEl.value = String(saved.contrast);
    gradeContrastEl.dispatchEvent(new Event("input"));
  }
  if (sharpenEl && saved.sharpen != null) {
    sharpenEl.value = String(saved.sharpen);
    sharpenEl.dispatchEvent(new Event("input"));
  }
  if (cameraPresetEl && saved.camera) {
    cameraPresetEl.value = String(saved.camera);
    syncCameraBar?.();
  }
  wanderToggleEl.checked = Boolean(saved.wander);
  for(const id of Object.keys(propSwitchEls) as RoomPropId[]){
    if(typeof saved.props?.[id] === "boolean") room.setPropState(id,saved.props[id]);
  }
  syncPropSwitches();
  if (showRoomEl && saved.room != null) {
    showRoomEl.checked = Boolean(saved.room);
  }
  if (roomMoodEl && saved.roomMood) {
    const m = String(saved.roomMood);
    if (m === "night" || m === "dusk" || m === "golden" || m === "crimson") {
      roomMoodEl.value = m;
      syncRoomMoodBar?.();
    }
  }
  if (showGridEl && saved.showGrid != null) {
    showGridEl.checked = Boolean(saved.showGrid);
    grid.visible = showGridEl.checked;
  }
  syncRoomState();
  if (eyeBlinkEl && saved.eyeBlink != null) {
    eyeBlinkEl.checked = Boolean(saved.eyeBlink);
    studio?.setAutoBlink?.(eyeBlinkEl.checked);
  }
  if (qualityEl && saved.quality) qualityEl.value = String(saved.quality);
  if (aaEl && saved.aa) aaEl.value = String(saved.aa);
  if (bloomEl && saved.bloom != null) {
    bloomEl.value = String(saved.bloom);
    bloomEl.dispatchEvent(new Event("input"));
  }
  if (exposureEl && saved.exposure != null) {
    exposureEl.value = String(saved.exposure);
    exposureEl.dispatchEvent(new Event("input"));
  }

  applyCameraView(cameraPresetEl?.value ?? "full", { immediate });
  syncComposer(true);
  applyShader();
  asciiModeEl?.dispatchEvent(new Event("change"));
}

function bindPersistence() {
  const root = byId("sidebar-panel");
  root?.addEventListener("change", () => writeSettings(snapshotSettings()));
  root?.addEventListener("input", () => writeSettings(snapshotSettings()));
  cameraPresetEl?.addEventListener("change", () => applyCameraView(cameraPresetEl.value));
}

const canvas = byId("canvas");
const playPauseBtn = byId("play-pause");
const animSpeedEl = byId("anim-speed");
const animSpeedValueEl = byId("anim-speed-value");
const animTimeEl = byId("anim-time");
const animTimeValueEl = byId("anim-time-value");
const loopEl = byId("loop");
const statusEl = byId("status");
const showGridEl = byId<HTMLInputElement>("show-grid");
const showRoomEl = byId<HTMLInputElement>("show-room");
const roomMoodEl = byId<HTMLSelectElement>("room-mood");

const eyeBlinkEl = byId("eye-blink");
const expressionNameEl = byId("expression-name");
const stageExpressionSelectEl = byId("stage-expression-select");
const stageExpressionPlayEl = byId("stage-expression-play");
const stageExpressionClearEl = byId("stage-expression-clear");
const modelSelectEl = byId<HTMLSelectElement>("model-select");
const outfitModelSelectEl = byId<HTMLSelectElement>("outfit-model-select");
const outfitModelNoteEl = byId("outfit-model-note");
const outfitWardrobeCardEl = byId("outfit-wardrobe-card");
const outfitWardrobeTitleEl = byId("outfit-wardrobe-title");
const outfitTextureTitleEl = byId("outfit-texture-title");
const outfitPresetFieldEl = byId("outfit-preset-field");
const outfitPresetSelectEl = byId<HTMLSelectElement>("outfit-preset-select");
const outfitSlotsEl = byId("outfit-slots");
const outfitTexturePiecesEl = byId("outfit-texture-pieces");
const customTextureFiles = new Map<string, File[]>();
const topSettings = new Map<string,{tint:string,opacity:number}>();
const topMaterials = new WeakMap<THREE.Object3D,Array<{
  material:THREE.MeshBasicMaterial, opacity:number, transparent:boolean, depthWrite:boolean
}>>();

// Compact garment silhouettes keep the cuts readable on small screens.
const layerIcons:Record<string,[string,string]>={
  Scoop:["#bcbab6","M28 15h4q2 35 18 35t18-35h4l6 37-5 28H27l-5-28z"],
  Campus:["#38363d","M39 19q11 9 22 0l18 6 14 30-17 6-7-14H31l-7 14-17-6 14-30z"],
  Sprint:["#c8b4e6","M39 12h22v10l19 30-6 24H26l-6-24 19-30z"],
  Slant:["#b4b1b2","M18 39l63-17 10 39-15 4-6-21-40 9-5 15-15-5z"],
  Chantilly:["#f0eef5","M29 16h4l1 21 16 10 16-10 1-21h4l6 33-3 38H26l-3-38z"],
  Chiffon:["#514c57","M40 15l5 69H25l3-45-9 42H7l8-55zM60 15l-5 69h20l-3-45 9 42h12l-8-55z"],
  Cloud:["#e9eaf1","M25 21q25 13 50 0l21 28-17 9-6-11 3 37H24l3-37-6 11-17-9z"],
  Ribbon:["#343039","M27 14h6q2 29 17 29t17-29h6l5 35-6 15 4 23H24l4-23-6-15z"],
  Boxy:["#39393b","M37 15q13 14 26 0l15 5 18 30-16 7-5-8 2 38H23l2-38-5 8-16-7 18-30z"],
  Cocoon:["#393742","M22 24h56q25 32 11 56H76l-3-31 2 37H25l2-37-3 31H11Q-3 56 22 24z"]
};
function layerGallery(title:string,host:HTMLElement,looks:Record<string,string>,mode:string|undefined,
  visible:boolean,choose:(key:string)=>void,toggle:(on:boolean)=>void){
  host.innerHTML='<div class="outfit-texture-header"><strong class="outfit-texture-name"></strong><label class="switch-row outfit-texture-toggle"><span>Visible</span><input type="checkbox" class="switch"></label></div><div class="texture-gallery"></div>';
  host.querySelector("strong")!.textContent=title;
  const check=host.querySelector("input")!;
  check.checked=visible;
  check.setAttribute("aria-label","Show "+title);
  check.onchange=()=>toggle(check.checked);
  for(const [key,label] of Object.entries(looks)){
    const [color,path]=layerIcons[key];
    const tile=document.createElement("button");
    tile.type="button";
    tile.className="texture-gallery-tile"+(mode===key?" is-selected":"");
    tile.title=label;
    tile.setAttribute("aria-pressed",String(mode===key));
    const img=document.createElement("img");
    img.alt="";
    img.src="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="'+color+'" stroke="#85818a" d="'+path+'"/></svg>');
    const caption=document.createElement("span");
    caption.textContent=key;
    tile.append(img,caption);
    tile.onclick=()=>choose(key);
    host.lastElementChild!.append(tile);
  }
}
const shirts=new WeakMap<THREE.Object3D,{mode:string,remove:()=>void,materials:THREE.MeshBasicMaterial[]}>();
function showShirts(root:THREE.Object3D){
  const host=byId("portrait-shirts");
  host.hidden=false;
  const current=shirts.get(root);
  function choose(mode:string){
    if(current?.mode===mode)current.materials.forEach(m=>m.visible=true);
    else{
      const materials:THREE.MeshBasicMaterial[]=[];
      const remove=runway(root,"Sylvia_bust.vrm",mode,materials);
      current?.remove();
      shirts.set(root,{mode,remove,materials});
    }
    showShirts(root);
  }
  layerGallery("Shirt",host,shirtLooks,current?.mode,current?.materials[0].visible ?? false,choose,on=>{
    if(current)current.materials.forEach(m=>m.visible=on);
    else choose("Cloud");
  });
}

function showTopSettings(root:THREE.Object3D, mode:string | undefined, choose:(name:string)=>void) {
  const current=topMaterials.get(root);
  layerGallery("Top",byId("portrait-top"),portraitLooks,mode,current?.[0]?.material.visible ?? false,
    key=>{
      if(key===mode){
        current?.forEach(({material})=>material.visible=true);
        showTopSettings(root,mode,choose);
      }else choose(key);
    },visible=>{
      if(!current)choose("Scoop");
      else current.forEach(({material})=>material.visible=visible);
    });
  showShirts(root);
  byId("portrait-adjustments").hidden=!mode;
  const tint=document.querySelector<HTMLInputElement>("#top-tint")!;
  const opacity=document.querySelector<HTMLInputElement>("#top-opacity")!;
  const reset=document.querySelector<HTMLButtonElement>("#top-reset")!;
  tint.oninput=opacity.oninput=reset.onclick=null;
  if(!mode)return;
  const saved=topSettings.get(mode);
  tint.value=saved?.tint ?? "#ffffff";
  opacity.value=String(saved?.opacity ?? 100);
  function apply(){
    const fraction=opacity.valueAsNumber/100;
    byId("top-percent").textContent=opacity.value+"%";
    for(const original of topMaterials.get(root) ?? []){
      const m=original.material;
      m.color.set(tint.value);
      m.opacity=original.opacity*fraction;
      m.depthWrite=original.depthWrite && fraction===1;
      const blend=original.transparent || fraction<1;
      if(m.transparent!==blend){m.transparent=blend;m.needsUpdate=true;}
    }
  }
  tint.oninput=opacity.oninput=()=>{
    topSettings.set(mode,{tint:tint.value,opacity:opacity.valueAsNumber});
    apply();
  };
  reset.onclick=()=>{
    topSettings.delete(mode);
    tint.value="#ffffff";
    opacity.value="100";
    apply();
  };
  apply();
}

const fittedMode = new WeakMap<THREE.Object3D,string>();
const runwayState = new WeakMap<THREE.Object3D,()=>void>();
const activeTextureSelections = new Map<string, string>();
const initializedTextureKeys = new Set<string>();
const textureFileUrls = new WeakMap<File, string>();
const customTextureLoadTokens = new Map<string, number>();
const originalMaterialMaps = new WeakMap<object, THREE.Texture | null>();
const originalShadeMultiplyTextures = new WeakMap<object, THREE.Texture | null>();
const originalNormalMaps = new WeakMap<object, THREE.Texture | null>();
const originalMatcapTextures = new WeakMap<object, THREE.Texture | null>();
const originalEmissiveMaps = new WeakMap<object, THREE.Texture | null>();
const originalSylToonOverrides = new WeakMap<object, Map<string, any>>();

let currentModelFile: string | null = null;
let modelSwitchInProgress = false;

function switchModel(file: string) {
  if (!file || modelSwitchInProgress || file === currentModelFile) return;
  if (document.querySelector('[data-panel="outfit"]')?.hasAttribute("hidden") === false) {
    try { localStorage.setItem(TAB_STORAGE_KEY, "outfit"); } catch { /* storage unavailable */ }
  }
  modelSwitchInProgress = true;
  resetLoader(`Loading ${file.replace(/\.vrm$/i, "")}`);
  loadVrm(undefined, file)
    .then(() => {
      const next = new URL(window.location.href);
      next.searchParams.set("model", file);
      window.history.replaceState(null, "", next);
    })
    .catch((error) => handleLoadError(error, () => switchModel(file)))
    .finally(() => { modelSwitchInProgress = false; });
}

modelSelectEl?.addEventListener("change", () => switchModel(modelSelectEl.value));
outfitModelSelectEl?.addEventListener("change", () => switchModel(outfitModelSelectEl.value));
const expressionWeightEl = byId("expression-weight");
const expressionWeightValueEl = byId("expression-weight-value");
const expressionApplyEl = byId("expression-apply");
const expressionReleaseEl = byId("expression-release");
const flatFaceEl = byId("flat-face");
const skinGlossEl = byId("skin-gloss");
function skinSwitch(id: string) {
  const input = byId(id) as HTMLInputElement;
  const key = "sylvia." + id;
  try { input.checked = localStorage.getItem(key) === "on"; } catch {}
  const uniform = { value: Number(input.checked) };
  input.addEventListener("change", () => {
    uniform.value = Number(input.checked);
    try { localStorage.setItem(key, input.checked ? "on" : "off"); } catch {}
  });
  return uniform;
}
const skinEffects = { sweat: skinSwitch("sweat-skin"), blush: skinSwitch("face-blush") };
const wetness = byId("wetness") as HTMLInputElement;
const wetSwitch = byId("sweat-skin") as HTMLInputElement;
try { wetness.value = localStorage.getItem("sylvia.wetness") ?? "100"; } catch {}
function updateWetness() {
  wetness.disabled = !wetSwitch.checked;
  skinEffects.sweat.value = wetSwitch.checked ? wetness.valueAsNumber / 100 : 0;
  byId("wetness-value").textContent = wetness.value + "%";
}
wetSwitch.addEventListener("change", updateWetness);
wetness.addEventListener("input", () => {
  updateWetness();
  try { localStorage.setItem("sylvia.wetness", wetness.value); } catch {}
});
updateWetness();
const sidebarEl = byId("sidebar");
const sidebarToggle = byId("sidebar-toggle");
const asciiModeEl = byId("ascii-mode");
const asciiColorEl = byId("ascii-color");
const asciiEdgesEl = byId("ascii-edges");
const asciiInvertEl = byId("ascii-invert");
const asciiAutoEl = byId("ascii-auto-levels");
const asciiColumnsEl = byId("ascii-columns");
const asciiColumnsValueEl = byId("ascii-columns-value");
const asciiTallEl = byId("ascii-tall");
const gradeSaturationEl = byId("grade-saturation");
const gradeContrastEl = byId("grade-contrast");
const gradeSaturationValueEl = byId("grade-saturation-value");
const gradeContrastValueEl = byId("grade-contrast-value");
const sharpenEl = byId("sharpen");
const sharpenValueEl = byId("sharpen-value");
const autoExposureEl = byId("auto-exposure");
const asciiDitherEl = byId("ascii-dither");
const asciiCrtEl = byId("ascii-crt");
const asciiVignetteEl = byId("ascii-vignette");
const lightKeyEl = byId("light-key");
const lightKeyValueEl = byId("light-key-value");
const lightFillEl = byId("light-fill");
const lightFillValueEl = byId("light-fill-value");
const lightRimEl = byId("light-rim");
const lightRimValueEl = byId("light-rim-value");
const lightWarmthEl = byId("light-warmth");
const lightWarmthValueEl = byId("light-warmth-value");
const lightRigEl = byId("light-rig");
const lightTargetEl = byId("light-target");
const lightAzimuthEl = byId("light-azimuth");
const lightAzimuthValueEl = byId("light-azimuth-value");
const lightElevationEl = byId("light-elevation");
const lightElevationValueEl = byId("light-elevation-value");
const lookPresetEl = byId("look-preset");
const lookNameEl = byId("look-name");
const lookSaveBtn = byId("look-save");
const lookUpdateBtn = byId("look-update");
const lookDeleteBtn = byId("look-delete");
const lookExportBtn = byId("look-export");
const lookImportBtn = byId("look-import");
const lookFileEl = byId("look-file");

const LOOKS_KEY = "sylvia.looks.v1";

function readLooks() {
  try {
    return JSON.parse(localStorage.getItem(LOOKS_KEY)) ?? {};
  } catch {
    return {};
  }
}

function writeLooks(looks) {
  try {
    localStorage.setItem(LOOKS_KEY, JSON.stringify(looks));
  } catch {
    // storage unavailable
  }
}

function syncLookActions() {
  const selected = Boolean(lookPresetEl?.value);
  if (lookUpdateBtn) lookUpdateBtn.disabled = !selected;
  if (lookDeleteBtn) lookDeleteBtn.disabled = !selected;
}

function refreshLookOptions(selected = "") {
  if (!lookPresetEl) return;
  const looks = readLooks();
  lookPresetEl.innerHTML = '<option value="">—</option>';
  for (const name of Object.keys(looks).sort()) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    lookPresetEl.appendChild(option);
  }
  lookPresetEl.value = selected;
  if (lookNameEl) lookNameEl.value = selected;
  syncLookActions();
}

lookPresetEl?.addEventListener("change", () => {
  const name = lookPresetEl.value;
  if (lookNameEl) lookNameEl.value = name;
  syncLookActions();
  const look = readLooks()[name];
  if (look) applySettings(look);
});
lookSaveBtn?.addEventListener("click", () => {
  const looks = readLooks();
  const typed = lookNameEl?.value.trim() ?? "";
  const name = typed || lookPresetEl?.value || suggestedLookName(looks);
  try {
    const next = saveLook(looks, name, snapshotSettings());
    writeLooks(next);
    refreshLookOptions(name);
    setStatus(`Saved look: ${name}`);
  } catch (error) {
    setStatus(String(error.message || error), true);
  }
});
lookUpdateBtn?.addEventListener("click", () => {
  const current = lookPresetEl?.value;
  if (!current) return;
  const nextName = lookNameEl?.value.trim() || current;
  try {
    const next = updateLook(readLooks(), current, nextName, snapshotSettings());
    writeLooks(next);
    refreshLookOptions(nextName);
    setStatus(`Updated look: ${nextName}`);
  } catch (error) {
    setStatus(String(error.message || error), true);
  }
});
lookDeleteBtn?.addEventListener("click", () => {
  const name = lookPresetEl?.value;
  if (!name) return;
  try {
    writeLooks(deleteSavedLook(readLooks(), name));
    refreshLookOptions("");
    setStatus(`Deleted look: ${name}`);
  } catch (error) {
    setStatus(String(error.message || error), true);
  }
});
lookExportBtn?.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(readLooks(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "sylvia-looks.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
lookImportBtn?.addEventListener("click", () => lookFileEl?.click());
lookFileEl?.addEventListener("change", async () => {
  const file = lookFileEl.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("not a looks object");
    writeLooks({ ...readLooks(), ...data });
    refreshLookOptions("");
    setStatus("Imported looks.");
  } catch (error) {
    setStatus(String(error.message || error), true);
  } finally {
    lookFileEl.value = "";
  }
});
const halftoneModeEl = byId("halftone-mode");
const paletteModeEl = byId("palette-mode");
const asciiEdgeEl = byId("ascii-edge");
const asciiEdgeValueEl = byId("ascii-edge-value");
const asciiExposureEl = byId("ascii-exposure");
const asciiExposureValueEl = byId("ascii-exposure-value");
const asciiRampEl = byId("ascii-ramp");
const asciiRampValueEl = byId("ascii-ramp-value");
const halftoneCellEl = byId("halftone-cell");
const halftoneCellValueEl = byId("halftone-cell-value");
const halftoneContrastEl = byId("halftone-contrast");
const halftoneContrastValueEl = byId("halftone-contrast-value");
const paletteLevelsEl = byId("palette-levels");
const paletteLevelsValueEl = byId("palette-levels-value");
const glyphModeEl = byId("glyph-mode");
const glyphLookEl = byId("glyph-look");
const glyphDensityEl = byId("glyph-density");
const glyphDensityValueEl = byId("glyph-density-value");
const glyphLockEl = byId("glyph-lock");
const glyphGlowEl = byId("glyph-glow");
const glyphGlowValueEl = byId("glyph-glow-value");
const glyphStrokesEl = byId("glyph-strokes");
const glyphStrokesValueEl = byId("glyph-strokes-value");
const glyphPaletteEl = byId("glyph-palette");
const glyphCustomRowEl = byId("glyph-custom-row");
const glyphC1El = byId("glyph-c1");
const glyphC2El = byId("glyph-c2");
const glyphC3El = byId("glyph-c3");
const glyphCharsetEl = byId("glyph-charset");
const glyphCustomEl = byId("glyph-custom");
const glyphCustomTextRowEl = byId("glyph-custom-text-row");
const cameraPresetEl = byId("camera-preset");
const fpsValueEl = byId("fps-value");
const shaderPanelEl = byId("shader-panel");
const shaderConfigToggle = byId("shader-config-toggle");
const shaderConfigClose = byId("shader-config-close");
const shaderControlsEl = byId("shader-controls");
const shaderResetEl = byId("shader-reset");
const shaderExportEl = byId("shader-export");
const shaderTargetEl = byId("shader-target");
const contactEl = byId("contact-shading");
const aaEl = byId("aa-select");
const bloomEl = byId("bloom");
const bloomValueEl = byId("bloom-value");
const exposureEl = byId("exposure");
const exposureValueEl = byId("exposure-value");
const qualityEl = byId("quality-select");
const secondLightEl = byId("second-light");
const backLightEl = byId("back-light");

let asciiPass = null;
let gradePass = null;
let sharpenPass = null;
let halftonePass = null;
let palettePass = null;
let glyphPass = null;
const asciiState: { config: any; enabled: boolean; controls?: any } = { config: null, enabled: false };
let shaderPanelListeners = null;
let shaderPanelMounted = false;

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.title = text;
  statusEl.classList.toggle("error", isError);
}

canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  setStatus("WebGL context lost.", true);
});
canvas.addEventListener("webglcontextrestored", () => {
  setStatus("WebGL restored.");
  syncComposer(true);
});

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: true,
});
const mobileDisplay = window.matchMedia("(pointer: coarse)").matches;
const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;

const scene = new THREE.Scene();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
scene.background = new THREE.Color(0x0c0e14);
const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
pmremGenerator.dispose();


const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
const animeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, camera.near, camera.far);
const inkPass = new InkPass(scene, animeCamera);
camera.position.set(0, 1.35, 2.8);

let modelBox = null;
let headPoint = null;

function cameraView(name) {
  const box = modelBox ?? new THREE.Box3(new THREE.Vector3(-0.4, 0, -0.2), new THREE.Vector3(0.4, 1.7, 0.2));
  const h = Math.max(0.6, box.max.y - box.min.y);
  const cx = (box.min.x + box.max.x) * 0.5;
  const cz = (box.min.z + box.max.z) * 0.5;
  const base = box.min.y;
  const head = headPoint ? headPoint.y : base + h * 0.88;
  const hx = headPoint ? headPoint.x : cx;
  const hz = headPoint ? headPoint.z : cz;
  const views = {
    full: { pos: [cx, base + h * 0.55, cz + h * 2.07], target: [cx, base + h * 0.5, cz] },
    front: { pos: [cx, base + h * 0.62, cz + h * 1.35], target: [cx, base + h * 0.58, cz] },
    "three-quarter": { pos: [cx + h * 0.7, base + h * 0.64, cz + h * 1.2], target: [cx, base + h * 0.58, cz] },
    bust: { pos: [hx, head - h * 0.01, hz + h * 1.02], target: [hx, head - h * 0.14, hz] },
    portrait: { pos: [hx, head + 0.045, hz + 0.58], target: [hx, head + 0.045, hz] },
    face: { pos: [hx, head + h * 0.02, hz + h * 0.56], target: [hx, head + h * 0.02, hz] },
  };
  return views[name] ?? views.full;
}

function createCubicBezier(x1, y1, x2, y2) {
  const sample = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  const slope = (a, b, t) => 3 * (1 - 3 * b + 3 * a) * t * t + 2 * (3 * b - 6 * a) * t + 3 * a;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i += 1) {
      const err = sample(x1, x2, t) - x;
      if (Math.abs(err) < 1e-6) return sample(y1, y2, t);
      const d = slope(x1, x2, t);
      if (Math.abs(d) < 1e-6) break;
      t = Math.max(0, Math.min(1, t - err / d));
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 14; i += 1) {
      const cur = sample(x1, x2, t);
      if (Math.abs(cur - x) < 1e-6) break;
      if (cur < x) lo = t;
      else hi = t;
      t = 0.5 * (lo + hi);
    }
    return sample(y1, y2, t);
  };
}

const CAMERA_TRANSITION_MS = 680;
const easeCamera = createCubicBezier(0.22, 1, 0.36, 1);
let cameraTransition = null;
const _camOffset = new THREE.Vector3();
const _camSpherical = new THREE.Spherical();

function setCameraPose(pos, target) {
  const wasDamping = controls.enableDamping;
  controls.enableDamping = false;
  camera.position.copy(pos);
  controls.target.copy(target);
  controls.update();
  controls.enableDamping = wasDamping;
}

function stepCameraTransition(now) {
  if (!cameraTransition) return false;
  const t = Math.min(1, Math.max(0, (now - cameraTransition.start) / cameraTransition.duration));
  const k = easeCamera(t);
  _camSpherical.set(
    cameraTransition.startSph.radius + (cameraTransition.endSph.radius - cameraTransition.startSph.radius) * k,
    cameraTransition.startSph.phi + (cameraTransition.endSph.phi - cameraTransition.startSph.phi) * k,
    cameraTransition.startSph.theta + cameraTransition.dTheta * k,
  );
  _camOffset.setFromSpherical(_camSpherical);
  controls.target.lerpVectors(cameraTransition.startTarget, cameraTransition.endTarget, k);
  camera.position.copy(controls.target).add(_camOffset);
  const wasDamping = controls.enableDamping;
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = wasDamping;
  if (t >= 1) cameraTransition = null;
  return true;
}

function applyCameraView(name, { immediate = false } = {}) {
  const view = cameraView(name);
  const endPos = new THREE.Vector3(...view.pos);
  const endTarget = new THREE.Vector3(...view.target);
  if(studio && showRoomEl.checked){
    endTarget.add(studio.vrm.scene.position);
    endPos.add(studio.vrm.scene.position);
  }
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (immediate || reducedMotion) {
    cameraTransition = null;
    setCameraPose(endPos, endTarget);
    return;
  }
  const startTarget = controls.target.clone();
  const startSph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(startTarget));
  const endSph = new THREE.Spherical().setFromVector3(endPos.clone().sub(endTarget));
  const dTheta = Math.atan2(Math.sin(endSph.theta - startSph.theta), Math.cos(endSph.theta - startSph.theta));
  cameraTransition = {
    start: performance.now(),
    duration: CAMERA_TRANSITION_MS,
    startTarget,
    endTarget,
    startSph,
    endSph,
    dTheta,
  };
}


const EXPRESSION_ORDER = ["smile", "laugh", "wink", "startled", "pout", "sleepy", "shy"];

let activeStageExpression = "";

function populateExpressionOptions() {
  if (!studio) return;
  const names = studio.listExpressions();
  const ordered = [
    ...EXPRESSION_ORDER.filter((name) => names.includes(name)),
    ...names.filter((name) => !EXPRESSION_ORDER.includes(name)).sort(),
  ];
  const has = ordered.length > 0;
  if (expressionNameEl) {
    expressionNameEl.innerHTML = "";
    for (const name of ordered) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      expressionNameEl.appendChild(option);
    }
    expressionNameEl.disabled = !has;
  }
  if (stageExpressionSelectEl) {
    const prev = stageExpressionSelectEl.value;
    stageExpressionSelectEl.innerHTML = `<option value="">— (Clip / Neutral)</option>`;
    for (const name of ordered) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name.replace(/_/g, " ");
      stageExpressionSelectEl.appendChild(option);
    }
    stageExpressionSelectEl.disabled = !has;
    if (prev && ordered.includes(prev)) stageExpressionSelectEl.value = prev;
  }
  if (expressionApplyEl) expressionApplyEl.disabled = !has;
  if (expressionReleaseEl) expressionReleaseEl.disabled = !has;
  if (stageExpressionClearEl) stageExpressionClearEl.disabled = !has;
}

function applyStageExpression() {
  if (!studio || !stageExpressionSelectEl) return;
  const next = stageExpressionSelectEl.value;
  if (activeStageExpression && activeStageExpression !== next) {
    studio.releaseExpression(activeStageExpression);
  }
  activeStageExpression = next;
  stageExpressionPlayEl.disabled = !next;
  if (!next) return;
  studio.playExpression(next);
}

stageExpressionSelectEl?.addEventListener("change", applyStageExpression);
stageExpressionPlayEl?.addEventListener("click", applyStageExpression);
stageExpressionClearEl?.addEventListener("click", () => {
  if (activeStageExpression && studio) {
    studio.releaseExpression(activeStageExpression);
  }
  stageExpressionPlayEl.disabled = true;
  activeStageExpression = "";
  if (stageExpressionSelectEl) stageExpressionSelectEl.value = "";
});

function applyExpressionFromUI() {
  const name = expressionNameEl?.value;
  if (!name || !studio) return;
  if (studio.setExpression(name, Number(expressionWeightEl?.value ?? 1))) {
    if (expressionReleaseEl) expressionReleaseEl.disabled = false;
  }
}

function releaseExpressionFromUI() {
  const name = expressionNameEl?.value;
  if (!name || !studio) return;
  studio.releaseExpression(name);
}

expressionWeightEl?.addEventListener("input", () => {
  if (expressionWeightValueEl) expressionWeightValueEl.textContent = Number(expressionWeightEl.value).toFixed(2);
});
expressionApplyEl?.addEventListener("click", () => applyExpressionFromUI());
expressionReleaseEl?.addEventListener("click", () => releaseExpressionFromUI());

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1.1, 0);
controls.enableDamping = true;
controls.minDistance = 0.48;
controls.maxDistance = 8;
controls.update();
controls.addEventListener("start", () => {
  cameraTransition = null;
});
const CAMERA_REF_DISTANCE = camera.position.distanceTo(controls.target);

const ambient = new THREE.AmbientLight(0xdfe6ff, 0.42);
scene.add(ambient);
const key = new THREE.DirectionalLight(0xfff1e2, Math.PI * 0.8);
key.position.set(1.2, 2, 1.5);
scene.add(key);
const fill = new THREE.DirectionalLight(0x9db8ff, Math.PI * 0.28);
fill.position.set(-2, 0.5, -1);
scene.add(fill);
const backLight = new THREE.DirectionalLight(0xffd2b0, Math.PI * 0.6);
backLight.position.set(-0.8, 1.7, -2.4);
backLight.visible = false;
scene.add(backLight);

const LIGHT_BASE = { key: Math.PI * 0.8, fill: Math.PI * 0.28, rim: Math.PI * 0.6 };
const LIGHT_RADIUS = 3;
const KEY_COOL = new THREE.Color(0xc9d9ff);
const KEY_WARM = new THREE.Color(0xffd9b8);

const lightAngles = {
  key: { ...LIGHT_RIGS.studio.angles.key },
  fill: { ...LIGHT_RIGS.studio.angles.fill },
  rim: { ...LIGHT_RIGS.studio.angles.rim },
};

const LIGHT_NODES = { key, fill, rim: backLight };

function placeLight(light, { az, el }) {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  light.position.set(
    LIGHT_RADIUS * Math.cos(e) * Math.sin(a),
    LIGHT_RADIUS * Math.sin(e),
    LIGHT_RADIUS * Math.cos(e) * Math.cos(a)
  );
}

function aimTarget() {
  const name = lightTargetEl?.value;
  return lightAngles[name] ? name : "key";
}

function syncLightAim() {
  const name = aimTarget();
  const { az, el } = lightAngles[name];
  if (lightAzimuthEl) lightAzimuthEl.value = String(Math.round(az));
  if (lightElevationEl) lightElevationEl.value = String(Math.round(el));
  if (lightAzimuthValueEl) lightAzimuthValueEl.textContent = `${Math.round(az)}°`;
  if (lightElevationValueEl) lightElevationValueEl.textContent = `${Math.round(el)}°`;
}

function applyLightAim() {
  const name = aimTarget();
  const az = Number(lightAzimuthEl?.value ?? 0);
  const el = Number(lightElevationEl?.value ?? 0);
  lightAngles[name] = { az, el };
  placeLight(LIGHT_NODES[name], lightAngles[name]);
  if (lightAzimuthValueEl) lightAzimuthValueEl.textContent = `${Math.round(az)}°`;
  if (lightElevationValueEl) lightElevationValueEl.textContent = `${Math.round(el)}°`;
}

function updateLightOutputs() {
  if (lightKeyValueEl) lightKeyValueEl.textContent = Number(lightKeyEl.value).toFixed(2);
  if (lightFillValueEl) lightFillValueEl.textContent = Number(lightFillEl.value).toFixed(2);
  if (lightRimValueEl) lightRimValueEl.textContent = Number(lightRimEl.value).toFixed(2);
  if (lightWarmthValueEl) lightWarmthValueEl.textContent = Number(lightWarmthEl.value).toFixed(2);
}

function applyLights() {
  if (!lightKeyEl) return;
  key.intensity = LIGHT_BASE.key * Number(lightKeyEl.value);
  fill.intensity = LIGHT_BASE.fill * Number(lightFillEl.value);
  backLight.intensity = LIGHT_BASE.rim * Number(lightRimEl.value);
  key.color.copy(KEY_COOL).lerp(KEY_WARM, Number(lightWarmthEl.value));
  for (const [name, light] of Object.entries(LIGHT_NODES)) placeLight(light, lightAngles[name]);
}

function applyLightRig(name) {
  const rig = LIGHT_RIGS[name] ?? LIGHT_RIGS.studio;
  lightKeyEl.value = String(rig.key);
  lightFillEl.value = String(rig.fill);
  lightRimEl.value = String(rig.rim);
  lightWarmthEl.value = String(rig.warmth);
  for (const key of Object.keys(lightAngles)) lightAngles[key] = { ...rig.angles[key] };
  secondLightEl.checked = rig.second;
  backLightEl.checked = rig.back;
  fill.visible = rig.second;
  backLight.visible = rig.back;
  updateLightOutputs();
  syncLightAim();
  applyLights();
}

let composer = null;
let bloom = null;
let ssao = null;

function glyphParams() {
  return {
    density: Number(glyphDensityEl?.value ?? 146),
    worldLock: glyphLockEl?.checked ?? true,
    glow: Number(glyphGlowEl?.value ?? 1),
    strokes: Number(glyphStrokesEl?.value ?? 1),
    palette: glyphPaletteEl?.value ?? "source",
    charset: glyphCharsetEl?.value ?? "signal",
    custom: glyphCustomEl?.value ?? " .oO0@#",
    c1: glyphC1El?.value ?? "#3a1c8f",
    c2: glyphC2El?.value ?? "#ff5fd2",
    c3: glyphC3El?.value ?? "#fff3b0",
  };
}

function applyGlyphParams() {
  if (!glyphPass) return;
  Object.assign(glyphPass.P, glyphParams());
  glyphPass.setCharset(glyphPass.P.charset);
}

function buildComposer() {
  asciiPass?.dispose();
  asciiPass = null;
  gradePass?.dispose();
  gradePass = null;
  sharpenPass?.dispose();
  sharpenPass = null;
  halftonePass?.dispose();
  halftonePass = null;
  palettePass?.dispose();
  palettePass = null;
  glyphPass?.dispose();
  glyphPass = null;
  ssao?.dispose();
  bloom?.dispose();
  ssao = bloom = null;
  composer?.dispose();
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(liveRatio);
  composer.addPass(inkPass);
  syncLightingPasses();
  composer.addPass(new OutputPass());
  gradePass = new ColorGradePass({
    saturation: Number(gradeSaturationEl?.value ?? 1),
    contrast: Number(gradeContrastEl?.value ?? 1),
  });
  composer.addPass(gradePass);
  if (asciiState.config) {
    asciiPass = new AsciiPass(asciiState.config);
    asciiPass.setPixelRatio(liveRatio);
    asciiPass.setDepthTexture(inkPass.depth);
    asciiPass.enabled = asciiState.enabled;
    if (asciiState.controls) {
      asciiPass.setCellSize(asciiState.controls.cellSize);
      asciiPass.setColor(asciiState.controls.color);
      asciiPass.setEdges(asciiState.controls.edges);
      asciiPass.setAutoLevels(asciiState.controls.autoLevels ?? true);
      asciiPass.setEdgeThreshold(asciiState.controls.edge);
      asciiPass.setRamp({
        exposure: asciiState.controls.exposure,
        attenuation: asciiState.controls.ramp,
      });
      asciiPass.setInvert(asciiState.controls.invert);
    }
    syncAsciiEffects();
    composer.addPass(asciiPass);
  }
  halftonePass = new HalftonePass({
    cell: Number(halftoneCellEl?.value ?? 6),
    contrast: Number(halftoneContrastEl?.value ?? 1.18),
  });
  halftonePass.setPixelRatio(liveRatio);
  halftonePass.enabled = Boolean(halftoneModeEl?.checked);
  composer.addPass(halftonePass);
  palettePass = new PalettePass({ levels: Number(paletteLevelsEl?.value ?? 4) });
  palettePass.enabled = Boolean(paletteModeEl?.checked);
  composer.addPass(palettePass);
  glyphPass = new GlyphPass(glyphParams());
  glyphPass.setCamera(camera, controls.target, CAMERA_REF_DISTANCE);
  glyphPass.setDepthTexture(inkPass.depth);
  glyphPass.enabled = Boolean(glyphModeEl?.checked);
  composer.addPass(glyphPass);
  sharpenPass = new SharpenPass({ amount: Number(sharpenEl?.value ?? 0.25) });
  composer.addPass(sharpenPass);
  syncColorPasses();
}

function syncLightingPasses() {
  if (!composer) return;
  // Keep lighting between the ink and output passes.
  if (contactEl?.checked && !ssao) {
    ssao = new SSAOPass(scene, animeCamera, 1, 1);
    ssao.kernelRadius = 6;
    ssao.minDistance = 0.001;
    ssao.maxDistance = 0.06;
    composer.insertPass(ssao, 1);
  } else if (ssao && !contactEl?.checked) {
    composer.removePass(ssao);
    ssao.dispose();
    ssao = null;
  }
  const strength = Number(bloomEl?.value ?? 0);
  if (strength > 0 && !bloom) {
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), strength, 0.35, 0.8);
    composer.insertPass(bloom, ssao ? 2 : 1);
  } else if (bloom && !strength) {
    composer.removePass(bloom);
    bloom.dispose();
    bloom = null;
  }
  if (bloom) bloom.strength = strength;
}

function syncColorPasses() {
  if (gradePass) gradePass.enabled = Number(gradeSaturationEl.value) !== 1 || Number(gradeContrastEl.value) !== 1;
  if (sharpenPass) sharpenPass.enabled = Number(sharpenEl.value) > 0;
}

function stylisedOutput() {
  return Boolean(asciiModeEl?.checked || halftoneModeEl?.checked || paletteModeEl?.checked || glyphModeEl?.checked);
}

function syncComposer(rebuild = false) {
  inkPass.samples = Number(aaEl?.value ?? 4);
  if (rebuild || !composer) buildComposer();
  composer?.setSize(canvas.clientWidth, canvas.clientHeight);
}

const grid = new THREE.GridHelper(4, 16, 0x333540, 0x25262c);
grid.material.depthWrite = false;
scene.add(grid);
const backgrounds=backgroundControls(scene,grid,canvas,showGridEl,()=>{showRoomEl.checked=false;syncRoomState();writeSettings(snapshotSettings())});

const room = createRoom(renderer);
scene.add(room.group);

function syncRoomState() {
  const showRoom = showRoomEl?.checked ?? true;
  const rawMood = roomMoodEl?.value ?? "golden";
  const mood: RoomMood =
    rawMood === "dusk" || rawMood === "night" || rawMood === "crimson" ? rawMood : "golden";
  room.setMood(mood);
  room.setVisible(showRoom);
  if (showRoom) {
    const { background, fog, fogDensity } = getRoomBackground(mood);
    scene.background = new THREE.Color(background);
    scene.fog = new THREE.FogExp2(fog, fogDensity);
    scene.environmentIntensity = mood === "golden" ? 0.68 : mood === "dusk" ? 0.48 : mood === "crimson" ? 0.44 : 0.4;
  } else {
    backgrounds.reapply();
    if(studio && walker){
      camera.position.sub(studio.vrm.scene.position);
      controls.target.sub(studio.vrm.scene.position);
      walker.reset();
    }
    scene.fog = null;
    scene.environmentIntensity = 0.55;
  }
}


// --- Interactive Props, Ambient Audio & Autonomous Wandering Controller ---
const ambientAudio = createAmbientAudio();
const propSwitchEls: Record<RoomPropId, HTMLInputElement | null> = {
  neon: document.getElementById("prop-neon") as HTMLInputElement | null,
  candles: document.getElementById("prop-candles") as HTMLInputElement | null,
  pc: document.getElementById("prop-pc") as HTMLInputElement | null,
  rain: document.getElementById("prop-rain") as HTMLInputElement | null,
  fairy: document.getElementById("prop-fairy") as HTMLInputElement | null,
  wardrobe: document.getElementById("prop-wardrobe") as HTMLInputElement | null,
};

function syncPropSwitches() {
  const states = room.getPropStates();
  (Object.keys(propSwitchEls) as RoomPropId[]).forEach((id) => {
    const el = propSwitchEls[id];
    if (el) el.checked = states[id];
  });
}

(Object.keys(propSwitchEls) as RoomPropId[]).forEach((id) => {
  propSwitchEls[id]?.addEventListener("change", () => {
    const on = Boolean(propSwitchEls[id]?.checked);
    room.setPropState(id, on);
    writeSettings(snapshotSettings());
  });
});

// Raycast 3D clickable room props (ignore orbit drags)
const propRaycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let downX = 0;
let downY = 0;
canvas.addEventListener("pointerdown", (e) => {
  downX = e.clientX;
  downY = e.clientY;
});
canvas.addEventListener("pointerup", (e) => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
  if (!(showRoomEl?.checked ?? true)) return;
  const rect = canvas.getBoundingClientRect();
  pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  propRaycaster.setFromCamera(pointerNdc, camera);
  const toggled = room.handleClick(propRaycaster);
  if (toggled) { syncPropSwitches(); writeSettings(snapshotSettings()); }
});

// Web Audio lo-fi synth & rain controls
const audioLofiEl = document.getElementById("audio-lofi") as HTMLInputElement | null;
const audioLofiVolEl = document.getElementById("audio-lofi-vol") as HTMLInputElement | null;
const audioLofiVolValEl = document.getElementById("audio-lofi-vol-value");
const audioRainEl = document.getElementById("audio-rain") as HTMLInputElement | null;
const audioRainVolEl = document.getElementById("audio-rain-vol") as HTMLInputElement | null;
const audioRainVolValEl = document.getElementById("audio-rain-vol-value");

audioLofiEl?.addEventListener("change", () => {
  ambientAudio.setLofiEnabled(audioLofiEl.checked);
});
audioLofiVolEl?.addEventListener("input", () => {
  const v = Number(audioLofiVolEl.value);
  ambientAudio.setLofiVolume(v);
  if (audioLofiVolValEl) audioLofiVolValEl.textContent = v.toFixed(2);
});
audioRainEl?.addEventListener("change", () => {
  ambientAudio.setRainEnabled(audioRainEl.checked);
  if (audioRainEl.checked && !room.getPropStates().rain) {
    room.setPropState("rain", true);
    syncPropSwitches();
  }
});
audioRainVolEl?.addEventListener("input", () => {
  const v = Number(audioRainVolEl.value);
  ambientAudio.setRainVolume(v);
  if (audioRainVolValEl) audioRainVolValEl.textContent = v.toFixed(2);
});

// Sylvia Room Spot Movement & Autonomous Wandering State
const wanderToggleEl = document.getElementById("sylvia-wander") as HTMLInputElement | null;
const roomSpotsBarEl = document.getElementById("room-spots-bar");
let walker: ReturnType<typeof createWander> | undefined;
function playSpotClip(fileName: string, fade = 0.35) {
  if (!studio) return;
  void studio.playAnimation(fileName, { fade, loop: true }).catch(error => {
    console.warn("Room animation failed", fileName, error);
    if (fileName !== "idle.vrma") void playIdle();
  });
}

function setSpotButtonActive(spotId: string) {
  if (!roomSpotsBarEl) return;
  for (const btn of roomSpotsBarEl.querySelectorAll<HTMLButtonElement>("[data-room-spot]")) {
    btn.classList.toggle("is-active", btn.dataset.roomSpot === spotId);
  }
}

roomSpotsBarEl?.addEventListener("click", e=>{
  const id=(e.target as HTMLElement).closest<HTMLButtonElement>("[data-room-spot]")?.dataset.roomSpot;
  if(id && showRoomEl.checked) walker?.move(id);
});
wanderToggleEl.onchange = () => writeSettings(snapshotSettings());
/** @type {Awaited<ReturnType<typeof createStudio>> | null} */
let studio = null;
let textureBaseUrl = "/textures/";
const clock = new THREE.Clock();

showGridEl.addEventListener("change", () => {
  grid.visible = showGridEl.checked;
});

showRoomEl?.addEventListener("change", () => {
  syncRoomState();
  writeSettings(snapshotSettings());
});

roomMoodEl?.addEventListener("change", () => {
  syncRoomState();
  writeSettings(snapshotSettings());
});

eyeBlinkEl?.addEventListener("change", () => {
  studio?.setAutoBlink?.(eyeBlinkEl.checked);
});

secondLightEl.addEventListener("change", () => {
  fill.visible = secondLightEl.checked;
});

backLightEl.addEventListener("change", () => {
  backLight.visible = backLightEl.checked;
});

lightRigEl?.addEventListener("change", () => applyLightRig(lightRigEl.value));
for (const el of [lightKeyEl, lightFillEl, lightRimEl, lightWarmthEl]) {
  el?.addEventListener("input", () => {
    updateLightOutputs();
    applyLights();
  });
}
lightTargetEl?.addEventListener("change", () => {
  if (lightTargetEl.value === "rim" && !backLightEl.checked) {
    backLightEl.checked = true;
    backLightEl.dispatchEvent(new Event("change"));
  }
  if (lightTargetEl.value === "fill" && !secondLightEl.checked) {
    secondLightEl.checked = true;
    secondLightEl.dispatchEvent(new Event("change"));
  }
  syncLightAim();
});
lightAzimuthEl?.addEventListener("input", applyLightAim);
lightElevationEl?.addEventListener("input", applyLightAim);



shaderConfigToggle?.addEventListener("click", () => {
  if (!shaderPanelEl || !studio) return;
  shaderPanelEl.hidden = !shaderPanelEl.hidden;
  if (!shaderPanelEl.hidden && !shaderPanelMounted) {
    mountSylToonPanel(studio.vrm.scene);
    shaderPanelMounted = true;
  }
});
shaderConfigClose?.addEventListener("click", () => {
  if (shaderPanelEl) shaderPanelEl.hidden = true;
});


function applyQuality(level) {
  if (!aaEl || !bloomEl) return;
  const preset = level === "fast"
    ? { aa: "0", bloom: "0" }
    : level === "quality"
      ? { aa: "2", bloom: "0.22" }
      : { aa: "0", bloom: "0" };
  aaEl.value = preset.aa;
  bloomEl.value = preset.bloom;
  aaEl.dispatchEvent(new Event("change"));
  bloomEl.dispatchEvent(new Event("input"));
}

qualityEl?.addEventListener("change", () => {
  applyQuality(qualityEl.value);
  setLiveRatio(qualityEl.value === "fast" ? 1 : pixelRatio);
});

let autoExposureTimer = null;
let lumaCanvas: HTMLCanvasElement | null = null;
function sampleCanvasLuma() {
  const scratch = lumaCanvas ?? (lumaCanvas = document.createElement("canvas"));
  scratch.width = 32;
  scratch.height = 32;
  const ctx = scratch.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, 32, 32);
  const { data } = ctx.getImageData(0, 0, 32, 32);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  return sum / (data.length / 4) / 255;
}

autoExposureEl?.addEventListener("change", () => {
  if (autoExposureTimer) {
    clearInterval(autoExposureTimer);
    autoExposureTimer = null;
  }
  if (!autoExposureEl.checked) return;
  autoExposureTimer = setInterval(() => {
    const luma = sampleCanvasLuma();
    if (!luma) return;
    const target = 0.33;
    const next = Math.min(1.8, Math.max(0.4, renderer.toneMappingExposure * Math.sqrt(target / luma)));
    renderer.toneMappingExposure += (next - renderer.toneMappingExposure) * 0.4;
    exposureEl.value = String(renderer.toneMappingExposure.toFixed(2));
    if (exposureValueEl) exposureValueEl.textContent = renderer.toneMappingExposure.toFixed(2);
  }, 1000);
});

gradeSaturationEl?.addEventListener("input", () => {
  gradeSaturationValueEl.textContent = Number(gradeSaturationEl.value).toFixed(2);
  gradePass?.setSaturation(gradeSaturationEl.value);
  syncColorPasses();
});
gradeContrastEl?.addEventListener("input", () => {
  gradeContrastValueEl.textContent = Number(gradeContrastEl.value).toFixed(2);
  gradePass?.setContrast(gradeContrastEl.value);
  syncColorPasses();
});
sharpenEl?.addEventListener("input", () => {
  sharpenValueEl.textContent = Number(sharpenEl.value).toFixed(2);
  sharpenPass?.setAmount(sharpenEl.value);
  syncColorPasses();
});


contactEl?.addEventListener("change", () => {
  syncLightingPasses();
});

aaEl?.addEventListener("change", () => {
  syncComposer(true);
});

bloomEl?.addEventListener("input", () => {
  const value = Number(bloomEl.value);
  if (bloomValueEl) bloomValueEl.textContent = value.toFixed(2);
  syncLightingPasses();
});

exposureEl?.addEventListener("input", () => {
  const value = Number(exposureEl.value);
  if (exposureValueEl) exposureValueEl.textContent = value.toFixed(2);
  renderer.toneMappingExposure = value;
});

const flatSettings = byId("flat-face-settings");
for (const toggle of [flatFaceEl, flatSettings]) {
  toggle.addEventListener("change", () => {
    flatFaceEl.checked = flatSettings.checked = toggle.checked;
  });
}
byId("preview-flat-face").addEventListener("click", () => applyCameraView("portrait"));

skinGlossEl.addEventListener("change", () => {
  if (studio) setSkinGloss(studio.vrm.scene, skinGlossEl.checked, textureBaseUrl);
});

const sidebarTab = byId("sidebar-tab");

function bindSegmentedSelect(selectEl, barEl, attr) {
  if (!selectEl || !barEl) return () => {};
  const buttons = [...barEl.querySelectorAll(`[${attr}]`)];
  const sync = () => {
    const value = selectEl.value;
    for (const btn of buttons) {
      const active = btn.getAttribute(attr) === value;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    }
  };
  for (const btn of buttons) {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute(attr);
      if (!next) return;
      selectEl.value = next;
      sync();
      selectEl.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  selectEl.addEventListener("change", sync);
  sync();
  return sync;
}

const syncCameraBar = bindSegmentedSelect(
  cameraPresetEl,
  byId("camera-preset-bar"),
  "data-camera-preset",
);
const syncRoomMoodBar = bindSegmentedSelect(
  roomMoodEl,
  byId("room-mood-bar"),
  "data-room-mood",
);
bindSegmentedSelect(
  lightTargetEl,
  byId("light-target-bar"),
  "data-light-target",
);

const TAB_STORAGE_KEY = "sylvia.tab.v1";
const tabButtons = [...all(".sidebar-tabs [data-tab]")];
const tabPanels = [...all("#sidebar-panel [data-panel]")];

function activateTab(name, persist = true) {
  const valid = tabButtons.some((btn) => btn.dataset.tab === name) ? name : "stage";
  byId("app").dataset.activeView = valid;
  for (const btn of tabButtons) {
    const active = btn.dataset.tab === valid;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
    btn.id = "tab-" + btn.dataset.tab;
    btn.setAttribute("aria-controls", "panel-" + btn.dataset.tab);
    btn.tabIndex = active ? 0 : -1;
  }
  for (const panel of tabPanels) {
    panel.id = "panel-" + panel.dataset.panel;
    panel.setAttribute("aria-labelledby", "tab-" + panel.dataset.panel);
    panel.hidden = panel.dataset.panel !== valid;
  }
  const scrollRoot = byId("sidebar-panel");
  if (scrollRoot) scrollRoot.scrollTop = 0;
  if (persist) {
    try {
      localStorage.setItem(TAB_STORAGE_KEY, valid);
    } catch {
      // storage unavailable
    }
  }
}

for (const [index, btn] of tabButtons.entries()) {
  btn.addEventListener("click", () => activateTab(btn.dataset.tab));
  btn.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIndex = (index + (event.key === "ArrowRight" ? 1 : -1) + tabButtons.length) % tabButtons.length;
    const nextBtn = tabButtons[nextIndex];
    activateTab(nextBtn.dataset.tab);
    nextBtn.focus();
  });
}

function populateOutfitControls(modelFiles: string[], selectedModel: string, isLocalFile = false) {
  const labelFor = (file: string) => file.replace(/\.vrm$/i, "").replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  for (const select of [modelSelectEl, outfitModelSelectEl]) {
    if (!select) continue;
    select.replaceChildren();
    for (const file of modelFiles) {
      const option = document.createElement("option");
      option.value = file;
      option.textContent = labelFor(file);
      select.appendChild(option);
    }
    select.value = selectedModel;
    select.disabled = isLocalFile || modelFiles.length < 2;
  }

  if (outfitModelNoteEl) outfitModelNoteEl.hidden = !isLocalFile;
  if (outfitWardrobeCardEl) outfitWardrobeCardEl.hidden = !studio;
  if (outfitWardrobeTitleEl) outfitWardrobeTitleEl.textContent = "Wardrobe";
  if (!studio) return;
  if (!outfitPresetSelectEl || !outfitSlotsEl) return;

  const controller = studio.wardrobeCtl;
  const presets = controller.listPresets();
  if (outfitPresetFieldEl) outfitPresetFieldEl.hidden = presets.length === 0;
  outfitPresetSelectEl.replaceChildren();
  const currentPreset = controller.findMatchingPreset();
  for (const preset of presets) {
    const option = document.createElement("option");
    option.value = preset.id;
    option.textContent = preset.label;
    outfitPresetSelectEl.appendChild(option);
  }
  const customPreset = document.createElement("option");
  customPreset.value = "";
  customPreset.textContent = "Custom mix";
  outfitPresetSelectEl.appendChild(customPreset);
  outfitPresetSelectEl.value = currentPreset ?? "";
  outfitPresetSelectEl.onchange = () => {
    if (!outfitPresetSelectEl.value) return;
    controller.applyPreset(outfitPresetSelectEl.value);
    syncOutfitSlots();
  };

  const slotSelects = new Map<string, HTMLSelectElement>();
  outfitSlotsEl.replaceChildren();
  const slots = controller.listSlots();
  if (outfitWardrobeTitleEl) outfitWardrobeTitleEl.textContent = "Clothing";
  if (outfitTextureTitleEl) outfitTextureTitleEl.hidden = false;
  const textureItems = new Map<string, {
    label: string;
    category: string;
    material: string;
    textureVariants: WardrobeTextureVariant[];
    toggle?: { slotId: string; enabledValue?: string; disabledValue?: string };
  }>();
  for (const slot of slots) {
    for (const item of slot.items) {
      for (const material of item.materials) {
        const base = normalizeMaterialBase(material);
        if (!textureItems.has(base)) {
          textureItems.set(base, {
            label: slot.control === "toggle" ? slot.label : `${slot.label} · ${item.label}`,
            category: slot.category ?? "Clothing",
            material: base,
            textureVariants: slot.textureVariants ?? [],
            toggle: slot.control === "toggle"
              ? { slotId: slot.id, enabledValue: slot.enabledValue, disabledValue: slot.disabledValue }
              : undefined,
          });
        }
      }
    }
  }
  for (const slot of slots) {
    if (slot.control === "toggle") continue;
    const label = document.createElement("label");
    label.className = "field";
    const title = document.createElement("span");
    title.textContent = slot.label;
    const select = document.createElement("select");
    select.className = "select-wide";
    select.setAttribute("aria-label", slot.label);
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "None";
    select.appendChild(none);
    for (const item of slot.items) {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = item.label;
      select.appendChild(option);
    }
    select.addEventListener("change", () => {
      const selection = controller.getSelection();
      selection[slot.id] = select.value || null;
      controller.apply(selection);
      outfitPresetSelectEl.value = controller.findMatchingPreset() ?? "";
    });
    slotSelects.set(slot.id, select);
    label.append(title, select);
    outfitSlotsEl.appendChild(label);
  }
  function syncOutfitSlots() {
    const selection = controller.getSelection();
    for (const [id, select] of slotSelects) select.value = selection[id] ?? "";
  }
  syncOutfitSlots();
  populateOutfitTextureControls([...textureItems.values()], currentModelFile ?? selectedModel, controller);
}

function texturePreviewSource(material: any) {
  const texture = material?.map as THREE.Texture | undefined;
  const image = (texture?.image ?? texture?.source?.data) as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!image?.width || !image?.height) return "";
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext("2d");
    if (!context) return "";
    const scale = Math.min(128 / image.width, 128 / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    context.drawImage(image, (128 - width) / 2, (128 - height) / 2, width, height);
    return canvas.toDataURL("image/png");
  } catch {
    return "";
  }
}

function snapshotMaterialChannels(material: any) {
  if (!originalMaterialMaps.has(material)) originalMaterialMaps.set(material, material.map ?? null);
  if (!originalNormalMaps.has(material)) originalNormalMaps.set(material, material.normalMap ?? null);
  if (!originalEmissiveMaps.has(material)) originalEmissiveMaps.set(material, material.emissiveMap ?? null);
  if (material.isMToonMaterial) {
    if (!originalShadeMultiplyTextures.has(material)) {
      originalShadeMultiplyTextures.set(material, material.shadeMultiplyTexture ?? null);
    }
    if (!originalMatcapTextures.has(material)) {
      originalMatcapTextures.set(material, material.matcapTexture ?? null);
    }
  }
}

function setUniformValue(uniform: { value: any } | undefined, value: any) {
  if (!uniform) return;
  if (uniform.value?.isVector2) uniform.value.set(value[0], value[1]);
  else if (uniform.value?.isColor || uniform.value?.isVector3) uniform.value.set(value[0], value[1], value[2]);
  else if (uniform.value?.isVector4) uniform.value.set(value[0], value[1], value[2], value[3]);
  else uniform.value = value;
}

function cloneUniformVal(value: any) {
  if (value?.isVector2) return [value.x, value.y];
  if (value?.isColor || value?.isVector3) return [value.x, value.y, value.z];
  if (value?.isVector4) return [value.x, value.y, value.z, value.w];
  return value;
}

function applyVariantSylToon(materials: any[], overrides?: Record<string, number | number[]>) {
  for (const material of materials) {
    const uniforms = material.userData?.sylToon?.uniforms as Record<string, { value: any }> | undefined;
    if (!uniforms) continue;
    let saved = originalSylToonOverrides.get(material);
    if (saved) {
      for (const [k, prev] of saved) setUniformValue(uniforms[k], prev);
      saved.clear();
    }
    if (!overrides) continue;
    if (!saved) {
      saved = new Map();
      originalSylToonOverrides.set(material, saved);
    }
    for (const [k, val] of Object.entries(overrides)) {
      if (!uniforms[k]) continue;
      saved.set(k, cloneUniformVal(uniforms[k].value));
      setUniformValue(uniforms[k], val);
    }
  }
}

const opaqueSettings=new WeakMap<THREE.Material,{transparent:boolean,alphaTest:number,alphaToCoverage:boolean}>();
function setSheerFabric(material:THREE.Material,enabled:boolean){
  const prior=opaqueSettings.get(material);
  if(enabled&&!prior){
    const {transparent,alphaTest,alphaToCoverage}=material;
    opaqueSettings.set(material,{transparent,alphaTest,alphaToCoverage});
    material.transparent=true;
    material.alphaTest=.04;
    material.alphaToCoverage=false;
  }else if(!enabled&&prior){
    Object.assign(material,prior);
    opaqueSettings.delete(material);
  }else return;
  material.needsUpdate=true;
}

function setMaterialChannel(
  materials: any[],
  channel: "map" | "normalMap" | "shadeMultiply" | "matcap" | "emissiveMap",
  texture: THREE.Texture | null
) {
  for (const material of materials) {
    snapshotMaterialChannels(material);
    if (channel === "map") {
      setSheerFabric(material,texture?.userData.sheerFabric===true);
      material.map = texture;
      if (material.uniforms?.map) material.uniforms.map.value = texture;
    } else if (channel === "normalMap") {
      material.normalMap = texture;
      if (material.uniforms?.normalMap) material.uniforms.normalMap.value = texture;
    } else if (channel === "emissiveMap") {
      material.emissiveMap = texture;
      if (material.uniforms?.emissiveMap) material.uniforms.emissiveMap.value = texture;
    } else if (channel === "shadeMultiply" && material.isMToonMaterial) {
      material.shadeMultiplyTexture = texture;
      if (material.uniforms?.shadeMultiplyTexture) material.uniforms.shadeMultiplyTexture.value = texture;
    } else if (channel === "matcap" && material.isMToonMaterial) {
      material.matcapTexture = texture;
      if (material.uniforms?.matcapTexture) material.uniforms.matcapTexture.value = texture;
    }
    material.needsUpdate = true;
  }
}

function restoreMaterialChannels(materials: any[]) {
  applyVariantSylToon(materials, undefined);
  for (const material of materials) {
    const map = originalMaterialMaps.get(material) ?? null;
    setSheerFabric(material,false);
    material.map = map;
    if (material.uniforms?.map) material.uniforms.map.value = map;
    if (originalNormalMaps.has(material)) {
      const nm = originalNormalMaps.get(material) ?? null;
      material.normalMap = nm;
      if (material.uniforms?.normalMap) material.uniforms.normalMap.value = nm;
    }
    if (originalEmissiveMaps.has(material)) {
      const em = originalEmissiveMaps.get(material) ?? null;
      material.emissiveMap = em;
      if (material.uniforms?.emissiveMap) material.uniforms.emissiveMap.value = em;
    }
    if (material.isMToonMaterial) {
      if (originalShadeMultiplyTextures.has(material)) {
        const shadeMap = originalShadeMultiplyTextures.get(material) ?? null;
        material.shadeMultiplyTexture = shadeMap;
        if (material.uniforms?.shadeMultiplyTexture) material.uniforms.shadeMultiplyTexture.value = shadeMap;
      }
      if (originalMatcapTextures.has(material)) {
        const mc = originalMatcapTextures.get(material) ?? null;
        material.matcapTexture = mc;
        if (material.uniforms?.matcapTexture) material.uniforms.matcapTexture.value = mc;
      }
    }
    material.needsUpdate = true;
  }
}

function setMaterialMap(materials: any[], texture: THREE.Texture) {
  setMaterialChannel(materials, "map", texture);
  for (const material of materials) {
    if (material.isMToonMaterial) {
      material.shadeMultiplyTexture = null;
      if (material.uniforms?.shadeMultiplyTexture) material.uniforms.shadeMultiplyTexture.value = null;
      material.needsUpdate = true;
    }
  }
}

function textureAssetUrl(path: string) {
  return `${String(textureBaseUrl).replace(/\/?$/, "/")}${encodeURI(path)}`;
}

function loadTexAsync(loader: THREE.TextureLoader, url: string, linear = false, reference?: THREE.Texture | null) {
  return new Promise<THREE.Texture>((resolve, reject) => {
    loader.load(
      url,
      (texture) => {
        texture.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        texture.flipY = false;
        texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), mobileDisplay ? 2 : 4);
        if (reference) {
          texture.channel = reference.channel;
          texture.wrapS = reference.wrapS;
          texture.wrapT = reference.wrapT;
          texture.offset.copy(reference.offset);
          texture.repeat.copy(reference.repeat);
          texture.center.copy(reference.center);
          texture.rotation = reference.rotation;
        }
        texture.needsUpdate = true;
        resolve(texture);
      },
      undefined,
      reject
    );
  });
}

function loadVariantForMaterial(model: string, materialName: string, variant: WardrobeTextureVariant) {
  if (!studio) return;
  const target = normalizeMaterialBase(materialName);
  const materials: any[] = [];
  studio.vrm.scene.traverse((object: any) => {
    const list = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    for (const material of list) {
      if (normalizeMaterialBase(material?.name) === target) materials.push(material);
    }
  });
  if (!materials.length) return;

  const key = `${model}::${target}`;
  const token = (customTextureLoadTokens.get(key) ?? 0) + 1;
  customTextureLoadTokens.set(key, token);
  const targetStudio = studio;
  const loader = new THREE.TextureLoader();

  const jobs: Promise<void>[] = [];
  jobs.push(
    loadTexAsync(loader, textureAssetUrl(hdPath(variant.map)), false, originalMaterialMaps.get(materials[0])).then((tex) => {
      if (studio !== targetStudio || customTextureLoadTokens.get(key) !== token) {
        tex.dispose();
        return;
      }
      tex.userData.sheerFabric=variant.map.startsWith("autumn/Sheer");
      setMaterialChannel(materials, "map", tex);
      if (variant.shadeMultiply === variant.map) setMaterialChannel(materials, "shadeMultiply", tex);
    })
  );
  if (variant.normalMap) {
    jobs.push(
      loadTexAsync(loader, textureAssetUrl(variant.normalMap), true, originalNormalMaps.get(materials[0])).then((tex) => {
        if (studio !== targetStudio || customTextureLoadTokens.get(key) !== token) {
          tex.dispose();
          return;
        }
        setMaterialChannel(materials, "normalMap", tex);
      })
    );
  } else {
    for (const m of materials) {
      snapshotMaterialChannels(m);
      const nm = originalNormalMaps.get(m) ?? null;
      m.normalMap = nm;
      if (m.uniforms?.normalMap) m.uniforms.normalMap.value = nm;
    }
  }
  if (variant.shadeMultiply && variant.shadeMultiply !== variant.map) {
    jobs.push(
      loadTexAsync(loader, textureAssetUrl(variant.shadeMultiply), false).then((tex) => {
        if (studio !== targetStudio || customTextureLoadTokens.get(key) !== token) {
          tex.dispose();
          return;
        }
        setMaterialChannel(materials, "shadeMultiply", tex);
      })
    );
  } else if (!variant.shadeMultiply) {
    setMaterialChannel(materials, "shadeMultiply", null);
  }
  if (variant.matcap) {
    jobs.push(
      loadTexAsync(loader, textureAssetUrl(variant.matcap), false).then((tex) => {
        if (studio !== targetStudio || customTextureLoadTokens.get(key) !== token) {
          tex.dispose();
          return;
        }
        setMaterialChannel(materials, "matcap", tex);
      })
    );
  } else {
    for (const m of materials) {
      snapshotMaterialChannels(m);
      if (m.isMToonMaterial) {
        const mc = originalMatcapTextures.get(m) ?? null;
        m.matcapTexture = mc;
        if (m.uniforms?.matcapTexture) m.uniforms.matcapTexture.value = mc;
      }
    }
  }
  if (variant.emissiveMap) {
    jobs.push(
      loadTexAsync(loader, textureAssetUrl(variant.emissiveMap), false).then((tex) => {
        if (studio !== targetStudio || customTextureLoadTokens.get(key) !== token) {
          tex.dispose();
          return;
        }
        setMaterialChannel(materials, "emissiveMap", tex);
      })
    );
  } else {
    for (const m of materials) {
      snapshotMaterialChannels(m);
      const em = originalEmissiveMaps.get(m) ?? null;
      m.emissiveMap = em;
      if (m.uniforms?.emissiveMap) m.uniforms.emissiveMap.value = em;
    }
  }

  applyVariantSylToon(materials, variant.sylToon);

  Promise.all(jobs)
    .then(() => {
      if (studio === targetStudio && customTextureLoadTokens.get(key) === token) {
        setStatus(`Applied ${variant.label} to ${target}.`);
      }
    })
    .catch((error) => {
      setStatus(`Could not load texture: ${formatLoadError(error)}`, true);
    });
}

function loadTextureForMaterial(model: string, materialName: string, url: string) {
  if (!studio) return;
  const target = normalizeMaterialBase(materialName);
  const materials: any[] = [];
  studio.vrm.scene.traverse((object: any) => {
    const list = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    for (const material of list) {
      if (normalizeMaterialBase(material?.name) === target) materials.push(material);
    }
  });
  if (!materials.length) return;

  const key = `${model}::${target}`;
  const token = (customTextureLoadTokens.get(key) ?? 0) + 1;
  customTextureLoadTokens.set(key, token);
  const targetStudio = studio;
  const loader = new THREE.TextureLoader();
  loader.load(url, (texture) => {
    if (studio !== targetStudio || customTextureLoadTokens.get(key) !== token) {
      texture.dispose();
      return;
    }
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), mobileDisplay ? 2 : 4);
    texture.needsUpdate = true;
    setMaterialMap(materials, texture);
    setStatus(`Applied texture to ${target}.`);
  }, undefined, (error) => {
    setStatus(`Could not load texture: ${formatLoadError(error)}`, true);
  });
}

function loadCustomTexture(model: string, materialName: string, file: File) {
  const url = textureFileUrls.get(file) ?? URL.createObjectURL(file);
  textureFileUrls.set(file, url);
  loadTextureForMaterial(model, materialName, url);
}

function populateOutfitTextureControls(
  items: {
    label: string;
    category: string;
    material: string;
    textureVariants: WardrobeTextureVariant[];
    toggle?: { slotId: string; enabledValue?: string; disabledValue?: string };
  }[],
  model: string,
  controller: WardrobeController,
  onModelLoad = true,
) {
  if (!outfitTexturePiecesEl || !studio) return;
  byId("portrait-tops").hidden=true;
  byId("portrait-shirts").hidden=true;
  outfitTexturePiecesEl.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "field-note";
    empty.textContent = "No clothing textures found for this model.";
    outfitTexturePiecesEl.appendChild(empty);
    return;
  }

  const materialGroups = new Map<string, any[]>();
  const setItems = items.filter(item => item.textureVariants.length);
  // Resolve defaults before building the collection buttons and visibility controls.
  for (const item of setItems) {
    const key = model + "::" + item.material;
    if (initializedTextureKeys.has(key)) continue;
    initializedTextureKeys.add(key);
    const index = item.textureVariants.findIndex(variant => variant.default);
    if (index >= 0 && !activeTextureSelections.has(key)) activeTextureSelections.set(key, "variant:" + index);
  }
  function updateTailoring() {
    const current = new Map<string,string>();
    const state = controller.getSelection();
    // The tank's outline is a child mesh and survives a material-only toggle.
    if (tank) studio.vrm.scene.traverse((mesh:any)=>{
      if (mesh.material?.name?.includes("010_01_Onepiece"))
        mesh.visible = state[tank.slotId] === tank.enabledValue;
    });
    for (const item of setItems) {
      if (item.toggle && state[item.toggle.slotId] !== item.toggle.enabledValue) continue;
      const selected = activeTextureSelections.get(model + "::" + item.material);
      if (!selected?.startsWith("variant:")) continue;
      const mode = item.textureVariants[Number(selected.slice(8))]?.collection;
      if (mode) current.set(item.material,mode);
    }
    syncTailoring(studio.vrm.scene, model, current);
  }
  const root = studio.vrm.scene;
  const wearing = runwayState.has(root);
  const replacements = setItems.filter(item => item.textureVariants.some(v => v.replaces));
  const casualTop = model === "Sylvia_casual.vrm" && items.find(i=>i.material.includes("003_01_Tops"));
  const tank = casualTop && items.find(i=>i.material.includes("010_01_Onepiece"))?.toggle;
  function ivoryTop() {
    if (!casualTop || wearing) return false;
    const choice = activeTextureSelections.get(model+"::"+casualTop.material);
    const mode = choice?.startsWith("variant:") && casualTop.textureVariants[Number(choice.slice(8))]?.collection;
    return mode === "Gothic";
  }
  function syncReplacements() {
    const selection = controller.getSelection();
    const hidden = new Set<string>();
    for (const item of replacements) {
      const key = model + "::" + item.material;
      if (!item.toggle) continue;
      const enabled = activeTextureSelections.has(key);
      selection[item.toggle.slotId] = enabled ? "visible" : "hidden";
      if (enabled) hidden.add(item.textureVariants.find(v => v.replaces)!.replaces!);
    }
    for (const item of items) {
      if (item.toggle && replacements.some(peer => peer.textureVariants.some(v => v.replaces === item.material))) {
        selection[item.toggle.slotId] = hidden.has(item.material) ? "hidden" : "visible";
      }
    }
    if (tank) selection[tank.slotId] = ivoryTop() ? tank.disabledValue : tank.enabledValue;
    if (tank || replacements.length) controller.apply(selection);
  }
  if (onModelLoad && ivoryTop()) syncReplacements();
  else if (onModelLoad && replacements.some(item => activeTextureSelections.has(model + "::" + item.material))) syncReplacements();
  if (setItems.length) {
    const actions = document.createElement("div");
    actions.className = "outfit-collections";
    const variants = setItems.flatMap(i => i.textureVariants);
    const catalog = variants.filter(v => !v.atelier && !v.collection);
    const collections = new Set(variants.flatMap(v => v.collection ? [v.collection] : []));
    const modes = ["Originals"];
    if (catalog.length && catalog.every(v => v.label.includes(" · "))) modes.push(catalog[0].label.split(" · ")[0]);
    if (setItems.some(i => i.textureVariants.some(v => v.atelier))) modes.push("Atelier");
    // Keep material tiles available even when a full look repeats another cut.
    const omit:Record<string,string[]>={
      "Sylvia.vrm":["Midnight"],
      "Sylvia_casual_skirt.vrm":["Gothic"],
      "Sylvia_casual.vrm":["Gothic"],
      "Sylvia_comfy.vrm":["Midnight"],
      "Sylvia_hoodie.vrm":["Midnight","Gothic"],
    };
    const visibleLook=(label:string)=>!omit[model]?.includes(label);
    modes.push(...Array.from(collections).filter(visibleLook));
    for (const mode of modes) {
      const indexFor = (item: typeof items[number]) => {
        if (mode === "Originals") return -1;
        if (collections.has(mode)) return item.textureVariants.findIndex(v => v.collection === mode);
        const tailored = item.textureVariants.findIndex(v => v.atelier);
        if (mode === "Atelier" && tailored >= 0) return tailored;
        return item.textureVariants.findIndex(v => !v.atelier && !v.collection);
      };
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn-secondary";
      button.textContent = mode;
      button.setAttribute("aria-pressed", String(!wearing && items.every(item => {
        const index = indexFor(item);
        return activeTextureSelections.get(model + "::" + item.material) === (index < 0 ? undefined : "variant:" + index);
      })));
      button.onclick = () => {
        runwayState.get(root)?.();
        for (const item of items) {
          const key = model + "::" + item.material;
          const index = indexFor(item);
          if (index >= 0) activeTextureSelections.set(key, "variant:" + index);
          else {
            activeTextureSelections.delete(key);
            customTextureLoadTokens.set(key, (customTextureLoadTokens.get(key) ?? 0) + 1);
            restoreMaterialChannels(materialGroups.get(key) ?? []);
          }
        }
        syncReplacements();
        renderGallery();
      };
      actions.appendChild(button);
    }
    const design = runwayNames[model.replace(/\.vrm$/i,"")];
    const portrait = model === "Sylvia_bust.vrm";
    const looks = portrait ? portraitLooks : clubLooks;
    const fitted = portrait ? Object.keys(looks) : design ? ["Knits","Runway","Midnight",...Object.keys(looks)] : [];
    const chooseLayer = new Map<string,()=>void>();
    for(const mode of fitted.filter(visibleLook)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn-secondary";
      const active=fittedMode.get(root)===mode;
      button.textContent = mode;
      button.title = looks[mode] ?? (mode==="Midnight"?"Crossed halter and pleated mini":(mode==="Knits"?knitNames:runwayNames)[model.replace(/\.vrm$/i,"")]);
      button.setAttribute("aria-pressed",String(active));
      button.onclick = () => {
        runwayState.get(root)?.();
        if(!active) {
          const restore = {...controller.getSelection()};
          const selection = {...restore};
          for(const item of items)if(item.toggle && /Tops|Bottoms|Onepiece/i.test(item.material))
            selection[item.toggle.slotId] = "hidden";
          const materials:THREE.MeshBasicMaterial[]=[];
          const remove=runway(root,model,mode,materials);
          if(portrait)topMaterials.set(root,materials.map(material=>({
            material,opacity:material.opacity,transparent:material.transparent,depthWrite:material.depthWrite
          })));
          fittedMode.set(root,mode);
          syncTailoring(root,model,new Map());
          controller.apply(selection);
          runwayState.set(root,()=>{remove();topMaterials.delete(root);fittedMode.delete(root);controller.apply(restore);runwayState.delete(root)});
        }
        renderGallery();
      };
      if(portrait)chooseLayer.set(mode,()=>button.click());
      else actions.appendChild(button);
    }
    if(portrait){
      byId("portrait-tops").hidden=false;
      showTopSettings(root,fittedMode.get(root),name=>chooseLayer.get(name)?.());
    }
    outfitTexturePiecesEl.appendChild(actions);
    styleControls(outfitTexturePiecesEl,root,model,fittedMode.get(root) ?? actions.querySelector('button[aria-pressed="true"]')?.textContent ?? "Custom",textureBaseUrl,ivoryTop() || Object.hasOwn(clubLooks,fittedMode.get(root) ?? ""));
    if(wearing){
      const title=document.createElement("strong");
      title.textContent=looks[fittedMode.get(root) ?? ""] || actions.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.title || design;
      outfitTexturePiecesEl.appendChild(title);
      return;
    }
  }
  const groups = new Map<string, HTMLElement>();
  for (const item of items) {
    let group = groups.get(item.category);
    if (!group) {
      const section = document.createElement("section");
      section.className = "outfit-texture-group";
      const heading = document.createElement("h3");
      heading.className = "outfit-texture-group-title";
      heading.textContent = item.category;
      group = document.createElement("div");
      group.className = "outfit-texture-group-items";
      section.append(heading, group);
      groups.set(item.category, group);
      outfitTexturePiecesEl.appendChild(section);
    }
    const card = document.createElement("article");
    card.className = "outfit-texture-item";
    const name = document.createElement("strong");
    name.className = "outfit-texture-name";
    name.textContent = item.label;
    const header = document.createElement("div");
    header.className = "outfit-texture-header";
    header.appendChild(name);
    if (item.toggle) {
      const row = document.createElement("label");
      row.className = "switch-row outfit-texture-toggle";
      const visible = document.createElement("span");
      visible.textContent = "Visible";
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.className = "switch";
      toggle.checked = controller.getSelection()[item.toggle.slotId] === item.toggle.enabledValue;
      toggle.setAttribute("aria-label", `Show ${item.label}`);
      toggle.addEventListener("change", () => {
        const selection = controller.getSelection();
        selection[item.toggle!.slotId] = toggle.checked
          ? item.toggle!.enabledValue ?? null
          : item.toggle!.disabledValue ?? null;
        controller.apply(selection);
        updateTailoring();
        if (outfitPresetSelectEl) outfitPresetSelectEl.value = controller.findMatchingPreset() ?? "";
      });
      row.append(visible, toggle);
      header.appendChild(row);
    }
    const gallery = document.createElement("div");
    gallery.className = "texture-gallery";
    const materials: any[] = [];
    studio.vrm.scene.traverse((object: any) => {
      const list = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
      for (const material of list) if (normalizeMaterialBase(material?.name) === item.material) materials.push(material);
    });
    const key = `${model}::${item.material}`;
    materialGroups.set(key, materials);
    const files = customTextureFiles.get(key) ?? [];
    const variants = item.textureVariants;
    const active = activeTextureSelections.get(key);
    for (const material of materials) {
      snapshotMaterialChannels(material);
    }

    const selectTexture = (selection?: string) => {
      const target = variants.find(v => v.replaces)?.replaces ?? item.material;
      const peers = replacements.filter(peer => peer.textureVariants.some(v => v.replaces === target));
      for (const peer of peers) {
        if (peer !== item && (selection || item.material === target)) {
          activeTextureSelections.delete(model + "::" + peer.material);
        }
      }
      if (!selection) {
        activeTextureSelections.delete(key);
        customTextureLoadTokens.set(key, (customTextureLoadTokens.get(key) ?? 0) + 1);
        restoreMaterialChannels(materials);
      } else {
        activeTextureSelections.set(key, selection);
      }
      if (peers.length || item === casualTop) syncReplacements();
      renderGallery();
    };

    const addTile = (file: File) => {
      files.push(file);
      customTextureFiles.set(key, files);
      selectTexture(`file:${files.length - 1}`);
    };

    const tileButton = (source: string, label: string, selected: boolean, action: () => void) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = `texture-gallery-tile${selected ? " is-selected" : ""}`;
      tile.setAttribute("aria-pressed", String(selected));
      tile.setAttribute("aria-label", label);
      tile.title = label;
      const image = document.createElement("img");
      image.alt = "";
      image.hidden = !source;
      image.loading = "lazy";
      if (source) image.src = source;
      const caption = document.createElement("span");
      caption.textContent = label;
      tile.append(image, caption);
      tile.addEventListener("click", action);
      gallery.appendChild(tile);
    };

    const originalPreview = texturePreviewSource({ map: materials[0] ? originalMaterialMaps.get(materials[0]) : null });
    tileButton(originalPreview, "Original", active == null, () => selectTexture());
    variants.forEach((variant, index) => {
      const selection = `variant:${index}`;
      tileButton(textureAssetUrl(clothPreview(variant.map)), variant.label, active === selection, () => selectTexture(selection));
    });
    files.forEach((file, index) => {
      const url = textureFileUrls.get(file) ?? URL.createObjectURL(file);
      textureFileUrls.set(file, url);
      tileButton(url, file.name, active === `file:${index}`, () => selectTexture(`file:${index}`));
    });
    if (active?.startsWith("variant:")) {
      const variant = variants[Number(active.slice("variant:".length))];
      if (variant) loadVariantForMaterial(model, item.material, variant);
    } else if (active?.startsWith("file:")) {
      const file = files[Number(active.slice("file:".length))];
      if (file) loadCustomTexture(model, item.material, file);
    }

    const add = document.createElement("label");
    add.className = "texture-gallery-add";
    add.setAttribute("aria-label", `Add a texture for ${item.label}`);
    add.title = "Add texture";
    const plus = document.createElement("span");
    plus.className = "texture-gallery-plus";
    plus.textContent = "+";
    const addText = document.createElement("small");
    addText.textContent = "Add";
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    input.hidden = true;
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      input.value = "";
      if (file) addTile(file);
    });
    add.append(plus, addText, input);
    gallery.appendChild(add);
    card.append(header, gallery);
    group.appendChild(card);
  }

  updateTailoring();
  function renderGallery() {
    populateOutfitTextureControls(items, model, controller, false);
  }
}

try {
  activateTab(localStorage.getItem(TAB_STORAGE_KEY) || "stage", false);
} catch {
  activateTab("stage", false);
}

function setSidebarCollapsed(collapsed) {
  sidebarEl.classList.toggle("collapsed", collapsed);
  sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
  sidebarToggle.setAttribute("aria-label", collapsed ? "Expand panel" : "Collapse panel");
  sidebarToggle.title = collapsed ? "Expand panel" : "Collapse panel";
  if (sidebarTab) {
    sidebarTab.setAttribute("aria-hidden", String(!collapsed));
    sidebarTab.tabIndex = collapsed ? 0 : -1;
  }
}

sidebarToggle.setAttribute("aria-expanded", "true");

sidebarToggle.addEventListener("click", () => {
  setSidebarCollapsed(!sidebarEl.classList.contains("collapsed"));
});

sidebarTab?.addEventListener("click", () => setSidebarCollapsed(false));

function resize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  camera.aspect = w / h;
  backgrounds.resize();
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer?.setSize(w, h);
}
new ResizeObserver(resize).observe(canvas);
window.addEventListener("resize", resize);
resize();


const celDefaults = Object.fromEntries(celControls.map(c => [c.key, c.value]));
let celGlobal = { ...celDefaults };
const celOverrides = new Map<string, Record<string, number>>();

function applyLook(root) {
  setSylToonValues(root, celGlobal);
  for (const [target, values] of celOverrides) setSylToonValues(root, values, { target });
}

function cleanLook(values) {
  const result: Record<string, number> = {};
  for (const { key, min, max } of celControls) {
    if (Number.isFinite(values?.[key])) result[key] = Math.min(max, Math.max(min, values[key]));
  }
  return result;
}

function applyShader() {
  if (!studio) return;
  removeSylToon(studio.vrm.scene);
  installFlatFace(studio.vrm.scene);
  applySylToon(studio.vrm.scene, { config: studio.syltoonConfig, celOnly: true, skinEffects, bustShading: currentModelFile === "Sylvia_bust.vrm" });
  applyLook(studio.vrm.scene);
}

function mountSylToonPanel(root) {
  if (!shaderPanelEl || !shaderControlsEl) return;
  shaderPanelListeners?.abort();
  shaderPanelListeners = new AbortController();
  const { signal } = shaderPanelListeners;

  let target = null;
  const current = () => target ? { ...celGlobal, ...celOverrides.get(target) } : celGlobal;
  const panel = mountShaderPanel({
    container: shaderControlsEl,
    resetButton: shaderResetEl,
    controls: celControls.map(c => ({ ...c, value: celGlobal[c.key] })),
    onChange: (key, value) => {
      if (target) {
        celOverrides.set(target, { ...celOverrides.get(target), [key]: value });
      } else {
        celGlobal[key] = value;
        for (const values of celOverrides.values()) delete values[key];
      }
      setSylToonValues(root, { [key]: value }, { target });
    },
    onReset: () => {
      if (target) celOverrides.delete(target);
      else {
        celGlobal = { ...celDefaults };
        celOverrides.clear();
      }
      applyLook(root);
      panel?.syncAll(current());
    },
  });

  const slot = byId("shader-slot");
  const title = byId("shader-name");
  const save = byId("shader-save");
  const load = byId("shader-load");
  const note = byId("shader-note");
  const snapshot = () => ({ values: celGlobal, overrides: Object.fromEntries(celOverrides), flat: flatSettings.checked });
  const storageKey = i => "sylvia.shader.v1." + i;
  const preset = byId("shader-preset");
  preset.replaceChildren(new Option("Try a preset…", ""));
  looks.forEach((look,i) => preset.add(new Option(look.name, String(i))));
  const read = i => JSON.parse(localStorage.getItem(storageKey(i)) || "null") ?? looks[Number(i)-1];
  function refreshSlots() {
    const selected = slot.value || "1";
    try {
      slot.replaceChildren();
      for (let i = 1; i <= looks.length; i++) {
        const saved = read(i);
        slot.add(new Option(i + " · " + (saved?.name || "Empty"), String(i)));
      }
      slot.value = selected;
      const saved = read(selected);
      title.value = saved?.name || "";
      load.disabled = !saved;
      const custom = localStorage.getItem(storageKey(selected)) !== null;
      save.textContent = custom ? "Overwrite" : "Save";
      note.textContent = custom ? "Saved in this browser" : "Built-in preset · Select Load to apply";
    } catch {
      note.textContent = "Cannot read saved looks";
    }
  }
  refreshSlots();
  slot.addEventListener("change", refreshSlots, { signal });
  save.addEventListener("click", () => {
    try {
      const name = title.value.trim() || "Look " + slot.value;
      localStorage.setItem(storageKey(slot.value), JSON.stringify({ name, ...snapshot() }));
      refreshSlots();
      note.textContent = "Saved " + name;
    } catch {
      note.textContent = "Could not save in this browser";
    }
  }, { signal });
  function applyPreset(saved) {
    try {
      if (!saved?.values) throw new Error("Missing look");
      celGlobal = { ...celDefaults, ...cleanLook(saved.values) };
      celOverrides.clear();
      for (const [name, values] of Object.entries(saved.overrides || {})) celOverrides.set(name, cleanLook(values));
      if (typeof saved.flat === "boolean") {
        flatSettings.checked = saved.flat;
        flatSettings.dispatchEvent(new Event("change"));
      }
      applyLook(root);
      panel?.syncAll(current());
      title.value = saved.name;
      note.textContent = "Loaded " + saved.name;
    } catch {
      note.textContent = "Could not load this look";
    }
  }
  load.addEventListener("click", () => {
    try { applyPreset(read(slot.value)); }
    catch { note.textContent = "Cannot read saved looks"; }
  }, { signal });
  preset.addEventListener("change", () => {
    if (!preset.value) return;
    applyPreset(looks[Number(preset.value)]);
    preset.value = "";
  }, { signal });

  if (shaderTargetEl) {
    shaderTargetEl.textContent = "";
    const all = document.createElement("option");
    all.value = "";
    all.textContent = "All";
    shaderTargetEl.appendChild(all);
    for (const name of listSylToonMaterials(root)) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name.replace(/\s*\(Instance\)\s*/i, "");
      shaderTargetEl.appendChild(option);
    }
    shaderTargetEl.addEventListener("change", () => {
      target = shaderTargetEl.value || null;
      panel?.syncAll(current());
    }, { signal });
  }

  if (shaderExportEl) {
    shaderExportEl.addEventListener("click", async () => {
      const data = snapshot();
      if (!data) return;
      const text = JSON.stringify(data, null, 2);
      try {
        await navigator.clipboard.writeText(text);
        shaderExportEl.textContent = "Copied";
      } catch {
        const blob = new Blob([text], { type: "application/json" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "syltoon.json";
        link.click();
        URL.revokeObjectURL(link.href);
        shaderExportEl.textContent = "Saved";
      }
      setTimeout(() => {
        shaderExportEl.textContent = "Copy JSON";
      }, 1200);
    }, { signal });
  }
}

async function loadVrm(overrideUrl?: string, modelOverride?: string) {
  const fabrics = loadFabrics().catch(error => ({ error }));
  const host = await loadHostConfig();
  const modelFiles = host.modelFiles.length ? host.modelFiles : [host.modelFile];
  const requestedModel = modelOverride ?? new URLSearchParams(location.search).get("model");
  const selectedModel = requestedModel && modelFiles.includes(requestedModel)
    ? requestedModel
    : host.modelFile;
  const modelBaseUrl = host.vrmUrl.slice(0, host.vrmUrl.lastIndexOf("/") + 1);
  textureBaseUrl = host.textureBaseUrl;
  const nextStudio = await createStudio({
    parent: scene,
    hairOutline: { enabled: false },
    vrmUrl: overrideUrl ?? `${modelBaseUrl}${encodeURIComponent(selectedModel)}`,
    wardrobeUrl: host.wardrobeUrl,
    textureBaseUrl: host.textureBaseUrl,
    animationBaseUrl: host.animationBaseUrl,
    onProgress: setLoader,
  });
  if(!overrideUrl)await finishModel(nextStudio.vrm.scene,selectedModel,textureAssetUrl);
  const previousStudio = studio;
  if (previousStudio) {
    previousStudio.dispose();
  }
  studio = nextStudio;
  walker = createWander(studio.vrm.scene,playSpotClip,setSpotButtonActive);
  setSpotButtonActive("center");
  studio.vrm.scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = false;
    }
  });
  currentModelFile = overrideUrl ? currentModelFile : selectedModel;
  populateOutfitControls(modelFiles, selectedModel, Boolean(overrideUrl));
  studio.setSpeed(animSpeedEl?.value ?? 1);
  studio.setAutoBlink(eyeBlinkEl?.checked ?? true);
  populateExpressionOptions();
  {
    const exprParams = new URLSearchParams(location.search);
    if (exprParams.has("expression")) {
      studio.setExpression(exprParams.get("expression"), Number(exprParams.get("weight") ?? 1));
      if (expressionNameEl) {
        const canonical = studio.listExpressions().includes(exprParams.get("expression")) ? exprParams.get("expression") : null;
        if (canonical) expressionNameEl.value = canonical;
      }
      if (exprParams.has("weight") && expressionWeightEl) {
        expressionWeightEl.value = String(Math.max(0, Math.min(1, Number(exprParams.get("weight")) || 0)));
        if (expressionWeightValueEl) expressionWeightValueEl.textContent = Number(expressionWeightEl.value).toFixed(2);
      }
    }
  }

  const audit = studio.wardrobeCtl.audit();
  if (audit.missing.length) {
    console.warn("Wardrobe materials not found on model:", audit.missing);
  }

  const [fabricResult] = await Promise.all([fabrics, setSkinGloss(studio.vrm.scene, skinGlossEl.checked, textureBaseUrl)]);
  if (fabricResult) throw fabricResult.error;
  const woven = new Set<THREE.Material>();
  studio.vrm.scene.traverse(obj=>{
    const mesh=obj as THREE.Mesh;
    if(!mesh.isMesh)return;
    for(const mat of [mesh.material].flat()){
      if(woven.has(mat)||/outline/i.test(mat.name))continue;
      const body=/_Body_00_SKIN/.test(mat.name);
      if(body)weave(mat,mat.name,true);

      woven.add(mat);
    }
  });
  applyShader();
  if (shaderPanelMounted) mountSylToonPanel(studio.vrm.scene);

  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), mobileDisplay ? 2 : 4);
  studio.vrm.scene.traverse((obj) => {
    for (const mat of [].concat(obj.material ?? [])) {
      // MToon exposes most textures through accessors rather than enumerable fields.
      for (const value of new Set<any>([mat.map,mat.normalMap,mat.shadeMultiplyTexture,
        mat.emissiveMap,mat.matcapTexture,...Object.values(mat)])) {
        if (!value?.isTexture) continue;
        if (!value.image || value.image.width <= 8 || value.isDataTexture) continue;
        value.generateMipmaps = true;
        value.minFilter = THREE.LinearMipmapLinearFilter;
        value.magFilter = THREE.LinearFilter;
        value.anisotropy = maxAnisotropy;
        value.needsUpdate = true;
      }
    }
  });

  skinGlossEl.disabled = false;

  playPauseBtn.disabled = true;
  void playIdle();

  mountDebugHandle({ studio });
  studio.vrm.scene.updateMatrixWorld(true);
  modelBox = new THREE.Box3().setFromObject(studio.vrm.scene);
  const headBone = studio.vrm.humanoid?.getNormalizedBoneNode?.("head");
  headPoint = headBone ? headBone.getWorldPosition(new THREE.Vector3()) : null;
  applyCameraView(cameraPresetEl?.value ?? "full", { immediate: true });

  if (studio.textureErrors.length) {
    console.warn("Texture load issues:", studio.textureErrors);
    setStatus(`Model OK. ${studio.textureErrors.length} texture(s) failed — see console.`);
  } else {
    setStatus("Ready.");
  }
  finishLoader();
}

async function playIdle() {
  if (!studio) return;
  const fileName = "idle.vrma";
  setStatus(`Loading ${fileName}…`);
  try {
    studio.setPaused(false);
    const current = studio;
    const action = await current.playAnimation(fileName, { loop: loopEl.checked });
    if (!action || current !== studio) return;
    playPauseBtn.disabled = false;
    // Keep relaxed hands outside wide skirts and trousers in the viewer's idle pose.
    for (const side of ["left", "right"] as const) {
      const arm = current.vrm.humanoid.getNormalizedBoneNode(`${side}UpperArm`);
      const elbow = current.vrm.humanoid.getNormalizedBoneNode(`${side}LowerArm`);
      if (!arm || !elbow) continue;
      const track = action.getClip().tracks.find(t => t.name === arm.name + ".quaternion");
      if (!track || track.getValueSize() !== 4) continue;
      const angle = THREE.MathUtils.degToRad(8) * Math.sign(elbow.position.x);
      const offset = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
      const rotation = new THREE.Quaternion();
      for (let i = 0; i < track.values.length; i += 4) {
        rotation.fromArray(track.values, i).premultiply(offset).toArray(track.values, i);
      }
    }
    playPauseBtn.textContent = "Pause";
    if (animTimeEl) animTimeEl.value = "0";
    updateAnimationTime(0);
    setStatus(`Playing: ${fileName.replace(/\.vrma$/, "")}`);
  } catch (e) {
    setStatus(String(e.message || e), true);
  }
}

playPauseBtn.addEventListener("click", () => {
  if (!studio?.action) return;
  studio.setPaused(!studio.paused);
  playPauseBtn.textContent = studio.paused ? "Play" : "Pause";
});

loopEl.addEventListener("change", () => {
  studio?.setLoop(loopEl.checked);
});

let scrubbing = false;
let lastTimeLabel = "";

function formatAnimTime(seconds) {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function updateAnimationTime(fraction) {
  if (!animTimeValueEl) return;
  const duration = studio?.action?.getClip().duration ?? 0;
  const text = formatAnimTime(duration * fraction);
  if (text !== lastTimeLabel) {
    lastTimeLabel = text;
    animTimeValueEl.textContent = text;
  }
}

animSpeedEl?.addEventListener("input", () => {
  animSpeedValueEl.textContent = Number(animSpeedEl.value).toFixed(2);
  studio?.setSpeed(animSpeedEl.value);
});
animTimeEl?.addEventListener("input", () => {
  scrubbing = true;
  studio?.seek(animTimeEl.value);
  updateAnimationTime(Number(animTimeEl.value));
});
animTimeEl?.addEventListener("change", () => {
  scrubbing = false;
});

function syncAsciiEffects() {
  if (!asciiPass) return;
  asciiPass.setCellAspect(asciiTallEl.checked ? 2 : 1);
  asciiPass.setDither(asciiDitherEl.checked);
  asciiPass.setCrt(asciiCrtEl.checked);
  asciiPass.setVignette(asciiVignetteEl.checked ? 0.75 : 0);
}

async function setupAscii() {
  let config = null;
  try {
    const response = await fetch("/ascii.json");
    if (response.ok) config = await response.json();
  } catch {
    config = null;
  }
  config ??= {};
  asciiState.config = config;
  asciiState.enabled = Boolean(config.enabled);

  asciiModeEl.checked = asciiState.enabled;
  asciiColorEl.checked = config.color !== false;
  asciiEdgesEl.checked = config.edges !== false;
  if (asciiAutoEl) asciiAutoEl.checked = config.autoLevels !== false;
  asciiInvertEl.checked = Boolean(config.invert);
  asciiColumnsEl.value = String(config.cellSize ?? 8);
  asciiColumnsValueEl.textContent = `${asciiColumnsEl.value} px`;
  asciiEdgeEl.value = String(config.edgeThreshold ?? 0.55);
  asciiEdgeValueEl.textContent = Number(asciiEdgeEl.value).toFixed(2);
  asciiExposureEl.value = String(config.exposure ?? 1);
  asciiExposureValueEl.textContent = Number(asciiExposureEl.value).toFixed(2);
  asciiRampEl.value = String(config.attenuation ?? 1.25);
  asciiRampValueEl.textContent = Number(asciiRampEl.value).toFixed(2);

  const apply = () => {
    asciiState.controls = {
      cellSize: Number(asciiColumnsEl.value),
      color: asciiColorEl.checked,
      edges: asciiEdgesEl.checked,
      autoLevels: asciiAutoEl?.checked ?? true,
      edge: Number(asciiEdgeEl.value),
      exposure: Number(asciiExposureEl.value),
      ramp: Number(asciiRampEl.value),
      invert: asciiInvertEl.checked,
    };
    if (!asciiPass) return;
    asciiPass.setCellSize(asciiState.controls.cellSize);
    asciiPass.setColor(asciiState.controls.color);
    asciiPass.setEdges(asciiState.controls.edges);
    asciiPass.setAutoLevels(asciiState.controls.autoLevels ?? true);
    asciiPass.setEdgeThreshold(asciiState.controls.edge);
    asciiPass.setRamp({
      exposure: asciiState.controls.exposure,
      attenuation: asciiState.controls.ramp,
    });
    asciiPass.setInvert(asciiState.controls.invert);
  };

  asciiModeEl.addEventListener("change", () => {
    asciiState.enabled = asciiModeEl.checked;
    if (asciiModeEl.checked) {
      halftoneModeEl.checked = false;
      paletteModeEl.checked = false;
      if (glyphModeEl) glyphModeEl.checked = false;
    }
    apply();
    syncComposer(true);
    applyOutputModes();
  });
  asciiColorEl.addEventListener("change", apply);
  for (const toggle of [asciiTallEl, asciiDitherEl, asciiCrtEl, asciiVignetteEl]) {
    toggle.addEventListener("change", syncAsciiEffects);
  }
  asciiEdgesEl.addEventListener("change", apply);
  asciiAutoEl?.addEventListener("change", apply);
  asciiInvertEl.addEventListener("change", apply);
  asciiColumnsEl.addEventListener("input", () => {
    asciiColumnsValueEl.textContent = `${asciiColumnsEl.value} px`;
    apply();
  });
  asciiEdgeEl.addEventListener("input", () => {
    asciiEdgeValueEl.textContent = Number(asciiEdgeEl.value).toFixed(2);
    apply();
  });
  asciiExposureEl.addEventListener("input", () => {
    asciiExposureValueEl.textContent = Number(asciiExposureEl.value).toFixed(2);
    apply();
  });
  asciiRampEl.addEventListener("input", () => {
    asciiRampValueEl.textContent = Number(asciiRampEl.value).toFixed(2);
    apply();
  });

  apply();
  if (asciiState.enabled) syncComposer(true);
}

let fpsFrames = 0;
let fpsSince = performance.now();
let autoTier = null;
let liveRatio = pixelRatio;
let healthySince = 0;

function setLiveRatio(next) {
  const ratio = Math.min(pixelRatio, Math.max(1, next));
  if (ratio === liveRatio) return;
  liveRatio = ratio;
  renderer.setPixelRatio(ratio);
  composer?.setPixelRatio(ratio);
  asciiPass?.setPixelRatio(ratio);
  halftonePass?.setPixelRatio(ratio);
  resize();
}

function tunePerformance(fps) {
  if (!qualityEl || qualityEl.value !== "auto") return;
  const tier = fps < 35 ? "fast" : fps < 50 ? "balanced" : "quality";
  if (tier !== autoTier) {
    autoTier = tier;
    applyQuality(tier);
  }
  const now = performance.now();
  if (fps < 30) {
    healthySince = 0;
    setLiveRatio(liveRatio - .25);
  } else if (fps >= 55) {
    if (!healthySince) healthySince = now;
    else if (now - healthySince > 4000) {
      setLiveRatio(liveRatio + .25);
      healthySince = now;
    }
  } else {
    healthySince = 0;
  }
}

function syncOutputParams() {
  const sections = [
    ["output-ascii-params", asciiModeEl],
    ["output-halftone-params", halftoneModeEl],
    ["output-palette-params", paletteModeEl],
    ["output-glyph-params", glyphModeEl],
  ];
  for (const [id, el] of sections) {
    const node = byId(id);
    if (node) node.hidden = !el?.checked;
  }
}

function applyOutputModes() {
  if (asciiPass) asciiPass.enabled = Boolean(asciiModeEl?.checked);
  if (halftonePass) halftonePass.enabled = Boolean(halftoneModeEl?.checked);
  if (palettePass) palettePass.enabled = Boolean(paletteModeEl?.checked);
  if (glyphPass) glyphPass.enabled = Boolean(glyphModeEl?.checked);
  syncOutputParams();
}
syncOutputParams();

halftoneModeEl?.addEventListener("change", () => {
  if (halftoneModeEl.checked) {
    asciiModeEl.checked = false;
    paletteModeEl.checked = false;
    if (glyphModeEl) glyphModeEl.checked = false;
    asciiState.enabled = false;
  }
  syncComposer(true);
  applyOutputModes();
});
paletteModeEl?.addEventListener("change", () => {
  if (paletteModeEl.checked) {
    asciiModeEl.checked = false;
    halftoneModeEl.checked = false;
    if (glyphModeEl) glyphModeEl.checked = false;
    asciiState.enabled = false;
  }
  syncComposer(true);
  applyOutputModes();
});
halftoneCellEl?.addEventListener("input", () => {
  halftoneCellValueEl.textContent = `${halftoneCellEl.value} px`;
  halftonePass?.setCell(Number(halftoneCellEl.value));
});
halftoneContrastEl?.addEventListener("input", () => {
  halftoneContrastValueEl.textContent = Number(halftoneContrastEl.value).toFixed(2);
  halftonePass?.setContrast(Number(halftoneContrastEl.value));
});
paletteLevelsEl?.addEventListener("input", () => {
  paletteLevelsValueEl.textContent = paletteLevelsEl.value;
  palettePass?.setLevels(Number(paletteLevelsEl.value));
});

// Glyph (afterglyph port): populate selects, mode exclusivity, live params.
{
  const option = document.createElement("option");
  option.value = "";
  option.textContent = "Custom";
  glyphLookEl?.appendChild(option);
}
for (const [key, label] of GLYPH_LOOKS) {
  const option = document.createElement("option");
  option.value = key;
  option.textContent = label;
  glyphLookEl?.appendChild(option);
}
for (const key of ["source", ...Object.keys(GLYPH_PALETTES), "custom"]) {
  const option = document.createElement("option");
  option.value = key;
  option.textContent = key === "source" ? "Source" : GLYPH_PALETTES[key]?.label ?? "Custom";
  glyphPaletteEl?.appendChild(option);
}
const GLYPH_CHARSET_LABELS = {
  signal: "Signal", ascii: "Classic ASCII", dense: "Full ASCII (70)", dots: "Halftone dots",
  blocks: "Shade blocks", lines: "Lines only", digits: "Digits", binary: "Binary",
  letters: "Letters (random)", oldskool: "Oldskool", newskool: "Newskool", braille: "Braille", custom: "Custom",
};
for (const key of GLYPH_CHARSETS) {
  const option = document.createElement("option");
  option.value = key;
  option.textContent = GLYPH_CHARSET_LABELS[key] ?? key;
  glyphCharsetEl?.appendChild(option);
}
function syncGlyphRows() {
  if (glyphCustomRowEl) glyphCustomRowEl.hidden = glyphPaletteEl?.value !== "custom";
  if (glyphCustomTextRowEl) glyphCustomTextRowEl.hidden = glyphCharsetEl?.value !== "custom";
}
glyphModeEl?.addEventListener("change", () => {
  if (glyphModeEl.checked) {
    asciiModeEl.checked = false;
    halftoneModeEl.checked = false;
    paletteModeEl.checked = false;
    asciiState.enabled = false;
  }
  syncComposer(true);
  applyOutputModes();
  if (glyphModeEl.checked) glyphPass?.restart();
});
glyphLookEl?.addEventListener("change", () => {
  if (!glyphPass) return;
  const P = glyphPass.applyLook(glyphLookEl.value);
  if (glyphPaletteEl) glyphPaletteEl.value = P.palette;
  if (glyphCharsetEl) glyphCharsetEl.value = P.charset;
  if (glyphGlowEl) { glyphGlowEl.value = String(P.glow); glyphGlowValueEl.textContent = Number(P.glow).toFixed(2); }
  if (glyphStrokesEl) { glyphStrokesEl.value = String(P.strokes); glyphStrokesValueEl.textContent = Number(P.strokes).toFixed(2); }
  syncGlyphRows();
});
glyphLockEl?.addEventListener("change", () => {
  if (glyphPass) glyphPass.P.worldLock = glyphLockEl.checked;
});
glyphDensityEl?.addEventListener("input", () => {
  glyphDensityValueEl.textContent = glyphDensityEl.value;
  if (glyphPass) glyphPass.setDensity(Number(glyphDensityEl.value));
});
glyphGlowEl?.addEventListener("input", () => {
  glyphGlowValueEl.textContent = Number(glyphGlowEl.value).toFixed(2);
  if (glyphPass) glyphPass.P.glow = Number(glyphGlowEl.value);
});
glyphStrokesEl?.addEventListener("input", () => {
  glyphStrokesValueEl.textContent = Number(glyphStrokesEl.value).toFixed(2);
  if (glyphPass) glyphPass.P.strokes = Number(glyphStrokesEl.value);
});
glyphPaletteEl?.addEventListener("change", () => {
  syncGlyphRows();
  if (glyphPass) glyphPass.setPalette(glyphPaletteEl.value);
  if (glyphLookEl) glyphLookEl.value = "";
});
glyphCharsetEl?.addEventListener("change", () => {
  syncGlyphRows();
  if (glyphPass) glyphPass.setCharset(glyphCharsetEl.value);
  if (glyphLookEl) glyphLookEl.value = "";
});
glyphCustomEl?.addEventListener("input", () => { applyGlyphParams(); });
for (const el of [glyphC1El, glyphC2El, glyphC3El]) {
  el?.addEventListener("input", () => { applyGlyphParams(); });
}
syncGlyphRows();

const loadingOverlay = document.getElementById("loader");
const roomFace = new THREE.Vector3();
const focusDelta = new THREE.Vector3();
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  if (loadingOverlay && !loadingOverlay.classList.contains("done")) {
    fpsSince = performance.now();
    fpsFrames = 0;
    return;
  }
  fpsFrames += 1;
  const now = performance.now();
  if (now - fpsSince >= 1000) {
    const fps = (fpsFrames * 1000) / (now - fpsSince);
    fpsFrames = 0;
    fpsSince = now;
    if (fpsValueEl) fpsValueEl.textContent = `${Math.round(fps)} fps`;
    tunePerformance(fps);
  }
  if (!stepCameraTransition(now)) controls.update();
  if(showRoomEl.checked && studio){
    const pos=studio.vrm.scene.position;
    const x=pos.x,z=pos.z;
    walker?.step(Math.min(delta,.1),wanderToggleEl.checked);
    camera.position.x+=pos.x-x;camera.position.z+=pos.z-z;
    controls.target.x+=pos.x-x;controls.target.z+=pos.z-z;
  }

  studio?.update(delta);
  const head = studio?.vrm?.humanoid?.getRawBoneNode("head");
  if(showRoomEl.checked && head){
    head.updateWorldMatrix(true,false);
    roomFace.set(0,.055,.045).applyMatrix4(head.matrixWorld);
    if(!cameraTransition){
      const distance=camera.position.distanceTo(controls.target);
      const tight=1-THREE.MathUtils.smoothstep(distance,1.3,2.3);
      focusDelta.subVectors(roomFace,controls.target).multiplyScalar(tight*(1-Math.exp(-8*delta)));
      controls.target.add(focusDelta);
      camera.position.add(focusDelta);
    }
    room.update(delta,clock.elapsedTime,camera,roomFace);
  }
  updateFlatFace(head, flatFaceEl?.checked);
  updateCelLight(head, key, fill, backLight);
  if(studio)syncHems(studio.vrm.scene);
  if (studio?.action && !scrubbing && animTimeEl) {
    const { fraction } = studio.progress();
    animTimeEl.value = String(fraction);
    updateAnimationTime(fraction);
  }
  const distance = camera.position.distanceTo(controls.target);
  const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2));
  animeCamera.position.copy(camera.position);
  animeCamera.quaternion.copy(camera.quaternion);
  animeCamera.top = halfHeight;
  animeCamera.bottom = -halfHeight;
  animeCamera.right = halfHeight * camera.aspect;
  animeCamera.left = -animeCamera.right;
  animeCamera.updateProjectionMatrix();

  const toneMapping = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  if (backgrounds.transparent()) renderer.setClearColor(0x000000, 0);
  try {
    if (!backgrounds.transparent() && composer && (stylisedOutput() || gradePass?.enabled || sharpenPass?.enabled || bloom || ssao)) {
      composer.render();
    } else {
      inkPass.renderView(renderer);
    }
  } finally {
    renderer.toneMapping = toneMapping;
  }
  backgrounds.afterRender();
}
setupAscii().then(() => {
  restoreSettings();
  bindPersistence();
  refreshLookOptions();
  if (!composer) syncComposer(true);
});

animate();

function handleLoadError(e, retry?: () => void) {
  console.error(e);
  const message = formatLoadError(e);
  failLoader(message, retry);
  setStatus(`Failed to load VRM: ${message}`, true);
}

onOpenVrmFile((file) => {
  const blobUrl = URL.createObjectURL(file);
  resetLoader(`Opening ${file.name}`);
  loadVrm(blobUrl)
    .catch(handleLoadError)
    .finally(() => URL.revokeObjectURL(blobUrl));
});

loadVrm().catch(handleLoadError);
