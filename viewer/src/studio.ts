import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMExpression, VRMExpressionMorphTargetBind, VRMUtils } from "@pixiv/three-vrm";
import type { VRM, VRMExpressionManager } from "@pixiv/three-vrm";
import {
  createVRMAnimationClip,
  VRMAnimationLoaderPlugin,
  VRMLookAtQuaternionProxy,
} from "@pixiv/three-vrm-animation";
import { createWardrobeController, discoverWardrobe } from "./setOutfit.ts";
import type { OutfitSelection, Wardrobe } from "./setOutfit.ts";
import { createTextureManager } from "./applyTextures.ts";
import type { MaterialParams, TextureManifest } from "./applyTextures.ts";
import { createHairOutlinePlugin } from "./hairOutline.ts";
import type { HairOutlineOptions } from "./hairOutline.ts";
import { buildSpeechTimeline, speechSegmentAtChar, speechVisemeAt, VISEME_NAMES } from "./speech.ts";
import { CUSTOM_EXPRESSIONS, TALK_EXPRESSION, customExpressionKey } from "./expressions.ts";
import type { SylToonConfig } from "./syltoon/syltoonConfig.ts";

export { createWardrobeController, setOutfit, normalizeMaterialBase } from "./setOutfit.ts";
export { createTextureManager } from "./applyTextures.ts";
export { setHairOutline, hairOutlineDefaults } from "./hairOutline.ts";

export type StudioOptions = {
  parent: THREE.Object3D;
  vrmUrl: string;
  wardrobe?: Wardrobe;
  wardrobeUrl?: string;
  syltoon?: SylToonConfig;
  syltoonUrl?: string;
  textureBaseUrl?: string;
  manifest?: TextureManifest;
  materialParams?: MaterialParams | null;
  defaultOutfit?: string;
  animationBaseUrl?: string;
  loader?: GLTFLoader;
  autoBlink?: boolean;
  hairOutline?: Partial<HairOutlineOptions>;
  onProgress?: (label: string, amount: number) => void;
};

export type AnimationOptions = { fade?: number; loop?: boolean };
export type ExpressionOptions = { duration?: number; durationMs?: number };

function joinUrl(base: string, file: string) {
  return `${String(base).replace(/\/$/, "")}/${String(file).replace(/^\//, "")}`;
}

async function fetchJson<T = unknown>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} (${res.status})`);
  return res.json() as Promise<T>;
}

async function fetchJsonOptional<T = unknown>(url: string): Promise<T | null> {
  try {
    return await fetchJson<T>(url);
  } catch {
    return null;
  }
}

export function createVrmLoader(
  options: Partial<HairOutlineOptions> = {},
  manager?: THREE.LoadingManager
) {
  const loader = new GLTFLoader(manager);
  loader.crossOrigin = "anonymous";
  loader.register(
    (parser) =>
      new VRMLoaderPlugin(parser, {
        mtoonMaterialPlugin: createHairOutlinePlugin(parser, options),
      })
  );
  loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
  return loader;
}

export async function createStudio(options: StudioOptions) {
  const parent = options.parent;
  const vrmUrl = options.vrmUrl;
  if (!parent) throw new Error("createStudio: parent is required");
  if (!vrmUrl) throw new Error("createStudio: vrmUrl is required");

  const textureBaseUrl = options.textureBaseUrl ?? "/textures/";
  const animationBaseUrl = options.animationBaseUrl ?? "/animations/";
  const loader = options.loader ?? createVrmLoader();

  const report = options.onProgress ?? (() => {});
  report("Opening model", 0.04);
  const wardrobePromise = options.wardrobe
    ? Promise.resolve(options.wardrobe)
    : options.wardrobeUrl
      ? fetchJson<Wardrobe>(options.wardrobeUrl)
      : Promise.resolve(null);
  const syltoonPromise = options.syltoon
    ? Promise.resolve(options.syltoon)
    : fetchJsonOptional<SylToonConfig>(options.syltoonUrl ?? "/syltoon.json");
  const manifestPromise = options.manifest
    ? Promise.resolve(options.manifest)
    : fetchJsonOptional<TextureManifest>(joinUrl(textureBaseUrl, "manifest.json"));
  const materialParamsPromise: Promise<{ model?: string; materials?: MaterialParams } | null> = options.materialParams
    ? Promise.resolve({ materials: options.materialParams })
    : fetchJsonOptional<{ model?: string; materials?: MaterialParams }>(joinUrl(textureBaseUrl, "material-params.json"));
  const gltf = await loader.loadAsync(vrmUrl, (event) => {
    if (!event.total) {
      report("Opening model", 0.15);
      return;
    }
    report("Opening model", 0.05 + (event.loaded / event.total) * 0.55);
  });
  const vrm: VRM | undefined = gltf.userData.vrm;
  if (!vrm) throw new Error("createStudio: no VRM in file");
  const expressions = vrm.expressionManager;
  if (!expressions) throw new Error("createStudio: VRM has no expression manager");
  const em: VRMExpressionManager = expressions;

  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.removeUnnecessaryJoints(vrm.scene);
  vrm.scene.traverse((obj) => {
    obj.frustumCulled = false;
  });
  if (vrm.lookAt) {
    const proxy = new VRMLookAtQuaternionProxy(vrm.lookAt);
    proxy.name = "lookAtQuaternionProxy";
    vrm.scene.add(proxy);
  }
  parent.add(vrm.scene);

  report("Wardrobe", 0.66);
  const modelName = decodeURIComponent(vrmUrl.split(/[?#]/, 1)[0].split("/").pop() ?? "");
  const sourceWardrobe = await wardrobePromise;
  if (!sourceWardrobe?.discoveryPattern) throw new Error("createStudio: wardrobe discovery configuration is missing");
  const modelWardrobe = sourceWardrobe.models?.[modelName] ?? {};
  const wardrobe = discoverWardrobe(vrm, sourceWardrobe.discoveryPattern, {
    ...modelWardrobe,
    hiddenPattern: sourceWardrobe.hiddenPattern,
  });

  const syltoonConfig = await syltoonPromise;

  const wardrobeCtl = createWardrobeController(vrm, wardrobe);
  const textures = createTextureManager({
    manifest: options.manifest ?? { materials: {} },
    materialParams: options.materialParams ?? null,
    baseUrl: textureBaseUrl,
  });

  report("Textures", 0.74);
  if (!options.manifest) {
    const man = await manifestPromise;
    if (man && (!man.model || man.model.split("/").pop() === modelName)) textures.setManifest(man);
  }
  if (!options.materialParams) {
    const params = await materialParamsPromise;
    if (params && (!params.model || params.model.split("/").pop() === modelName)) textures.setMaterialParams(params);
  }

  const defaultPreset = options.defaultOutfit ?? wardrobe.defaultPreset;
  if (defaultPreset && wardrobe.presets[defaultPreset]) wardrobeCtl.applyPreset(defaultPreset);
  report("Textures", 0.86);
  const applied = await textures.applyAll(vrm.scene);
  report("Ready", 1);
  wardrobeCtl.apply(wardrobeCtl.getSelection());

  const mixer = new THREE.AnimationMixer(vrm.scene);
  let currentAction: THREE.AnimationAction | null = null;
  let retiring: THREE.AnimationAction | null = null;
  let retireAt = 0;
  let paused = false;

  const hasBlink = Boolean(em.getExpression("blink"));
  let autoBlink = options.autoBlink ?? true;
  let blinkPhase: "wait" | "blink" = "wait";
  let blinkTimer = 0;
  let blinkWait = 1.4 + Math.random() * 2.2;
  let blinkWeight = 0;
  const BLINK_CLOSE = 0.055;
  const BLINK_HOLD = 0.025;
  const BLINK_OPEN = 0.085;
  const BLINK_TOTAL = BLINK_CLOSE + BLINK_HOLD + BLINK_OPEN;

  function smoothstep(t: number) {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  }

  function nextBlinkWait() {
    return 2.2 + Math.random() * 3.3;
  }

  function applyBlinkWeight(weight: number) {
    if (!hasBlink || weight === blinkWeight) return;
    blinkWeight = weight;
    em.setValue("blink", weight);
  }

  function stepBlink(delta: number) {
    if (!hasBlink) return;
    if (!autoBlink && blinkPhase === "wait") {
      applyBlinkWeight(0);
      return;
    }
    const dt = Math.min(Math.max(delta, 0), 0.1);
    blinkTimer += dt;
    if (blinkPhase === "wait") {
      if (blinkTimer >= blinkWait) {
        blinkPhase = "blink";
        blinkTimer = 0;
      }
      return;
    }
    if (blinkTimer >= BLINK_TOTAL) {
      applyBlinkWeight(0);
      blinkPhase = "wait";
      blinkTimer = 0;
      blinkWait = Math.random() < 0.16 ? 0.13 : nextBlinkWait();
      return;
    }
    if (blinkTimer < BLINK_CLOSE) {
      applyBlinkWeight(smoothstep(blinkTimer / BLINK_CLOSE));
    } else if (blinkTimer < BLINK_CLOSE + BLINK_HOLD) {
      applyBlinkWeight(1);
    } else {
      applyBlinkWeight(1 - smoothstep((blinkTimer - BLINK_CLOSE - BLINK_HOLD) / BLINK_OPEN));
    }
  }

  const mouthNames = VISEME_NAMES.filter((name) => em.getExpression(name));
  const mouthWeights: Record<string, number> = Object.fromEntries(
    VISEME_NAMES.map((name) => [name, 0])
  );
  let speechTimeline: ReturnType<typeof buildSpeechTimeline> | null = null;
  let speechElapsed = 0;

  function stepSpeech(delta: number) {
    const dt = Math.min(Math.max(delta, 0), 0.1);
    let active: string | null = null;
    if (speechTimeline) {
      speechElapsed += dt;
      if (speechElapsed >= speechTimeline.duration) speechTimeline = null;
      else active = speechVisemeAt(speechTimeline, speechElapsed);
    }
    if (!mouthNames.length) return;
    const k = 1 - Math.exp(-dt * 16);
    for (const name of mouthNames) {
      const target = name === active ? 1 : 0;
      const prev = mouthWeights[name];
      let next = prev + (target - prev) * k;
      if (Math.abs(next - target) < 0.002) next = target;
      if (next !== prev) {
        mouthWeights[name] = next;
        em.setValue(name, next);
      }
    }
  }

  const morphMeshes: { mesh: THREE.Mesh; dict: Record<string, number> }[] = [];
  vrm.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      morphMeshes.push({ mesh, dict: mesh.morphTargetDictionary });
    }
  });
  const customHeld = new Map<string, number>();
  const customWeights = new Map<string, number>();
  const customTimers = new Map<string, ReturnType<typeof setTimeout>>();
  let talkWeight = 0;

  function registerCustomExpression(name: string, recipe: Record<string, number>) {
    const expression = new VRMExpression(name);
    for (const { mesh, dict } of morphMeshes) {
      for (const [morph, weight] of Object.entries(recipe)) {
        const index = dict[morph];
        if (index == null) continue;
        expression.addBind(new VRMExpressionMorphTargetBind({ primitives: [mesh], index, weight }));
      }
    }
    em.registerExpression(expression);
  }

  for (const [name, recipe] of Object.entries(CUSTOM_EXPRESSIONS)) {
    registerCustomExpression(name, recipe);
  }
  registerCustomExpression("_talkBase", TALK_EXPRESSION);

  function clearCustomTimer(key: string) {
    const timer = customTimers.get(key);
    if (timer) {
      clearTimeout(timer);
      customTimers.delete(key);
    }
  }

  function setCustomExpression(name: string, weight = 1) {
    const key = customExpressionKey(name);
    if (!key) return null;
    const w = Math.max(0, Math.min(1, Number(weight)));
    if (Number.isNaN(w)) return null;
    clearCustomTimer(key);
    customHeld.set(key, w);
    return key;
  }

  function releaseCustomExpression(name: string) {
    const key = customExpressionKey(name);
    if (!key) return false;
    clearCustomTimer(key);
    customHeld.delete(key);
    return true;
  }

  function stepCustomExpressions(delta: number) {
    const dt = Math.min(Math.max(delta, 0), 0.1);
    const k = 1 - Math.exp(-dt * 10);
    const names = new Set([...customWeights.keys(), ...customHeld.keys()]);
    for (const name of names) {
      const target = customHeld.get(name) ?? 0;
      const prev = customWeights.get(name) ?? 0;
      let next = prev + (target - prev) * k;
      if (Math.abs(next - target) < 0.002) next = target;
      if (next !== prev) em.setValue(name, next);
      if (next === 0) customWeights.delete(name);
      else customWeights.set(name, next);
    }
    const talkTarget = speechTimeline && customHeld.size === 0 ? 1 : 0;
    const prevTalk = talkWeight;
    talkWeight += (talkTarget - talkWeight) * k;
    if (Math.abs(talkWeight - talkTarget) < 0.002) talkWeight = talkTarget;
    if (talkWeight !== prevTalk) em.setValue("_talkBase", talkWeight);
  }

  function resolveAnimUrl(fileOrUrl: string) {
    if (/^(https?:|blob:|\/)/.test(fileOrUrl)) return fileOrUrl;
    return joinUrl(animationBaseUrl, encodeURIComponent(fileOrUrl));
  }

  return {
    vrm,
    loader,
    wardrobe,
    wardrobeCtl,
    syltoonConfig,
    textures,
    mixer,
    get action() {
      return currentAction;
    },
    get paused() {
      return paused;
    },
    setPaused(next: boolean) {
      paused = !!next;
      if (currentAction) currentAction.paused = paused;
    },
    get autoBlink() {
      return autoBlink;
    },
    setAutoBlink(next: boolean) {
      autoBlink = !!next;
      if (!autoBlink) {
        blinkPhase = "wait";
        blinkTimer = 0;
        applyBlinkWeight(0);
      } else {
        blinkWait = Math.min(blinkWait, 0.8);
      }
    },
    blink() {
      if (!hasBlink) return;
      blinkPhase = "blink";
      blinkTimer = 0;
    },
    get speaking() {
      return Boolean(speechTimeline);
    },
    get mouthWeights() {
      return { ...mouthWeights };
    },
    speak(text: string, opts: { rate?: number } = {}) {
      if (!mouthNames.length) return 0;
      const timeline = buildSpeechTimeline(String(text ?? ""), opts);
      if (!timeline.duration) return 0;
      speechTimeline = timeline;
      speechElapsed = 0;
      return timeline.duration;
    },
    stopSpeaking() {
      speechTimeline = null;
    },
    syncSpeech(charIndex: number) {
      if (!speechTimeline) return false;
      const seg = speechSegmentAtChar(speechTimeline, charIndex);
      if (!seg) return false;
      speechElapsed = seg.start + Math.min(0.03, (seg.end - seg.start) * 0.25);
      return true;
    },
    listExpressions() {
      return Object.keys(CUSTOM_EXPRESSIONS);
    },
    getExpression(name: string) {
      const key = customExpressionKey(name);
      if (!key) return null;
      return customWeights.get(key) ?? 0;
    },
    setExpression(name: string, weight = 1) {
      return Boolean(setCustomExpression(name, weight));
    },
    releaseExpression(name: string) {
      return releaseCustomExpression(name);
    },
    triggerExpression(name: string, weight = 1, opts: ExpressionOptions | number = {}) {
      const key = setCustomExpression(name, weight);
      if (!key) return false;
      const duration = Math.max(
        0,
        Number(typeof opts === "number" ? opts : opts?.duration ?? opts?.durationMs ?? 1500) || 0
      );
      if (duration > 0) {
        customTimers.set(key, setTimeout(() => releaseCustomExpression(key), duration));
      }
      return true;
    },
    applyOutfit(outfit: string | OutfitSelection) {
      if (typeof outfit === "string") return wardrobeCtl.applyPreset(outfit);
      return wardrobeCtl.apply(outfit);
    },
    async playAnimation(fileOrUrl?: string | null, opts: AnimationOptions = {}) {
      const fade = Math.max(0, Number(opts.fade ?? 0.25));
      const previous = currentAction;
      if (previous) {
        if (fade > 0) {
          previous.fadeOut(fade);
          retiring = previous;
          retireAt = performance.now() + fade * 1000 + 50;
        } else {
          previous.stop();
        }
        currentAction = null;
      }
      if (!fileOrUrl) {
        retiring?.stop();
        retiring = null;
        return null;
      }
      const loop = opts.loop !== false;
      const animGltf = await loader.loadAsync(resolveAnimUrl(fileOrUrl));
      const vrmAnimation = animGltf.userData.vrmAnimations?.[0];
      if (!vrmAnimation) throw new Error(`No VRMA in ${fileOrUrl}`);
      const clip = createVRMAnimationClip(vrmAnimation, vrm);
      const action = mixer.clipAction(clip);
      action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      action.clampWhenFinished = !loop;
      action.reset();
      if (fade > 0) action.fadeIn(fade);
      action.play();
      action.paused = paused;
      currentAction = action;
      return action;
    },
    stopAnimation() {
      currentAction?.stop();
      retiring?.stop();
      currentAction = null;
      retiring = null;
    },
    setLoop(loop: boolean) {
      if (!currentAction) return;
      currentAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      currentAction.clampWhenFinished = !loop;
    },
    setSpeed(scale: number | string) {
      mixer.timeScale = Math.max(0.1, Math.min(3, Number(scale) || 1));
    },
    seek(fraction: number | string) {
      if (!currentAction) return 0;
      const duration = currentAction.getClip().duration || 1;
      const t = Math.max(0, Math.min(1, Number(fraction) || 0));
      currentAction.time = t * duration;
      mixer.update(0);
      return currentAction.time;
    },
    progress() {
      if (!currentAction) return { time: 0, duration: 0, fraction: 0 };
      const duration = currentAction.getClip().duration || 0;
      return {
        time: currentAction.time,
        duration,
        fraction: duration ? currentAction.time / duration : 0,
      };
    },
    update(delta: number) {
      if (retiring && performance.now() >= retireAt) {
        retiring.stop();
        retiring = null;
      }
      if (!paused) {
        mixer.update(delta);
        stepBlink(delta);
      }
      stepSpeech(delta);
      stepCustomExpressions(delta);
      vrm.update(delta);
    },
    dispose() {
      speechTimeline = null;
      for (const timer of customTimers.values()) clearTimeout(timer);
      customTimers.clear();
      customHeld.clear();
      customWeights.clear();
      for (const name of mouthNames) {
        mouthWeights[name] = 0;
        em.setValue(name, 0);
      }
      currentAction?.stop();
      currentAction = null;
      parent.remove(vrm.scene);
      if (typeof (VRMUtils as any).deepDispose === "function") (VRMUtils as any).deepDispose(vrm.scene);
    },
    textureErrors: applied.failed ?? [],
  };
}

export type StudioHandle = Awaited<ReturnType<typeof createStudio>>;

export async function listAnimationFiles(indexUrl = "/animations/index.json"): Promise<string[]> {
  const data = await fetchJsonOptional<{ files?: string[] }>(
    `${indexUrl}${indexUrl.includes("?") ? "&" : "?"}v=${Date.now()}`
  );
  return Array.isArray(data?.files) ? data.files : [];
}
