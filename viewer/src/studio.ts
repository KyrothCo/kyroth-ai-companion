import {springManagers} from "./emberRig.ts";
import { standingIdle } from "./standingIdle.ts";
import { armClearance } from "./armClearance.ts";
import { faceBeat, smoothMotion, closeLoop } from "./motion.ts";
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
import { FACE_ANGLES, blinkMix, protectsLids, CHEEK_TINT, CUSTOM_EXPRESSIONS, TALK_EXPRESSION, customExpressionKey } from "./expressions.ts";
import type { SylToonConfig } from "./syltoon/syltoonConfig.ts";
import defaultSylToonConfig from "../../syltoon.json";
import {
  buildTurnTimeline,
  normalizeTurn,
  turnDurationMs,
  turnVisemeAt,
  type CompanionTurn,
  type NormalizedTurn,
  type TurnEndReason,
  type TurnPlaybackOptions
} from "./turn.ts";
export type { CompanionTurn, TurnPlaybackOptions, TurnEndReason } from "./turn.ts";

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
  const loader = options.loader ?? createVrmLoader(options.hairOutline);

  const report = options.onProgress ?? (() => {});
  report("Opening model", 0.04);
  const wardrobePromise = options.wardrobe
    ? Promise.resolve(options.wardrobe)
    : options.wardrobeUrl
      ? fetchJson<Wardrobe>(options.wardrobeUrl)
      : Promise.resolve(null);
  const syltoonPromise: Promise<SylToonConfig | null> = options.syltoon
    ? Promise.resolve(options.syltoon)
    : options.syltoonUrl
      ? fetchJsonOptional<SylToonConfig>(options.syltoonUrl).then(
          (config) => config ?? (defaultSylToonConfig as unknown as SylToonConfig)
        )
      : Promise.resolve(defaultSylToonConfig as unknown as SylToonConfig);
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
  // Staged or renamed files still resolve by the VRM's own model name.
  const metaName = String((vrm.meta as { name?: string } | undefined)?.name ?? "").replace(/[_-]+/g, " ").toLowerCase();
  const modelWardrobe = sourceWardrobe.models?.[modelName]
    ?? (modelName === "Sylvia_bust.vrm" ? sourceWardrobe.models?.["Sylvia_comfy.vrm"] : undefined)
    ?? Object.entries(sourceWardrobe.models ?? {}).find(([file]) =>
      file.replace(/\.vrm$/i, "").replace(/[_-]+/g, " ").toLowerCase() === metaName
    )?.[1]
    ?? {};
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
  let requestId = 0;
  let performanceFace: {name:string; time:number} | null = null;
  const retiring = new Map<THREE.AnimationAction, number>();
  let transitionTime = 0, transitionDuration = 0;

  function discard(action: THREE.AnimationAction) {
    action.stop();
    mixer.uncacheClip(action.getClip());
  }
  function stopActions() {
    if (currentAction) discard(currentAction);
    currentAction = null;
    for (const action of retiring.keys()) discard(action);
    retiring.clear();
  }
  function blendActions(delta:number) {
    if (!currentAction || !retiring.size) return;
    transitionTime += delta;
    const t = Math.min(1,transitionTime/transitionDuration);
    const mix = t*t*(3-2*t);
    currentAction.setEffectiveWeight(mix);
    for (const [action,weight] of retiring) {
      action.setEffectiveWeight(weight*(1-mix));
      if (t===1) discard(action);
    }
    if (t===1) retiring.clear();
  }
  let paused = false;

  const hasBlink = Boolean(em.getExpression("blink"));
  let autoBlink = options.autoBlink ?? true;
  let blinkPhase: "wait" | "blink" = "wait";
  let blinkTimer = 0;
  let blinkWait = 1.4 + Math.random() * 2.2;
  let blinkWeight = 0;
  const authoredBlinks = new WeakSet<THREE.AnimationClip>();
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

  }

  function stepBlink(delta: number) {
    if (!hasBlink) return;
    const animated = currentAction && authoredBlinks.has(currentAction.getClip());
    if (blinkPhase === "wait" && (!autoBlink || animated || [...customHeld].some(([name,w])=>w>0 && protectsLids(name)))) {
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

  type ActiveTurn = {
    turn: NormalizedTurn;
    elapsedMs: number;
    timeline: ReturnType<typeof buildSpeechTimeline> | null;
    durationMs: number;
    audioEl: HTMLAudioElement | null;
    audioFailed: boolean;
    audioEnded: boolean;
    exprKeys: Map<string, number>;
    onEnded: (() => void) | null;
    onError: (() => void) | null;
    resolve: (reason: TurnEndReason) => void;
  };
  let activeTurn: ActiveTurn | null = null;

  function turnHasSpeech(turn: ActiveTurn | null): boolean {
    return Boolean(turn && (turn.turn.audio || turn.timeline));
  }

  function stepSpeech(delta: number) {
    const dt = Math.min(Math.max(delta, 0), 0.1);
    let active: string | null = null;
    let activeWeight = 1;
    if (activeTurn) {
      const elapsedMs = activeTurn.elapsedMs;
      if (activeTurn.turn.audio?.visemes?.length) {
        const cue = turnVisemeAt(activeTurn.turn.audio.visemes, elapsedMs);
        active = cue?.name ?? null;
        activeWeight = cue?.weight ?? 1;
      } else if (activeTurn.timeline) {
        active = speechVisemeAt(activeTurn.timeline, elapsedMs / 1000);
      }
    } else if (speechTimeline) {
      speechElapsed += dt;
      if (speechElapsed >= speechTimeline.duration) speechTimeline = null;
      else active = speechVisemeAt(speechTimeline, speechElapsed);
    }
    if (!mouthNames.length) return;
    const k = 1 - Math.exp(-dt * 16);
    for (const name of mouthNames) {
      const target = name === active ? activeWeight : 0;
      const prev = mouthWeights[name];
      let next = prev + (target - prev) * k;
      if (Math.abs(next - target) < 0.002) next = target;
      if (next !== prev) {
        mouthWeights[name] = next;
        em.setValue(name, next);
      }
    }
  }

  if(vrm.springBoneManager)springManagers.set(vrm.scene,vrm.springBoneManager);
  vrm.scene.userData.sylviaBody = gltf.asset.extras?.sylviaBody;
  const arms = armClearance(vrm);
  const stance = vrm.meta.metaVersion === "1" && (vrm.meta.name === "Sylvia 175" || vrm.scene.userData.sylviaBody === 175) ? standingIdle(vrm) : null;
  const head = vrm.humanoid.getNormalizedBoneNode("head");
  const baseHead = new THREE.Quaternion(), offset = new THREE.Quaternion();
  const angles = new THREE.Euler();
  const cheekTint = { value: 0 };
  const morphMeshes: { mesh: THREE.Mesh; dict: Record<string, number> }[] = [];
  vrm.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      morphMeshes.push({ mesh, dict: mesh.morphTargetDictionary });
      for (const mat of [mesh.material].flat()) {
        if (/_Face_00_SKIN/.test(mat.name)) mat.userData.cheekTint = cheekTint;
      }
    }
  });
  // Blend two fully closed shapes near the end of a blink. Keep the
  // combined lid weight unchanged, including on one-sided winks.
  const lids = morphMeshes.flatMap(({mesh,dict}) =>
    ["","_L","_R"].flatMap(side=>{
      const close=dict["Fcl_EYE_Close"+side],joy=dict["Fcl_EYE_Joy"+side];
      return close==null||joy==null ? [] : [{weights:mesh.morphTargetInfluences!,close,joy,curve:side?.60:.32}];
    })
  );
  const customHeld = new Map<string, number>();
  const customWeights = new Map<string, number>();
  const customTimers = new Map<string, ReturnType<typeof setTimeout>>();
  let talkWeight = 0;
  let eyeRoom = 1, mouthRoom = 1, poseScale = 1;

  function registerCustomExpression(name: string, recipe: Record<string, number>) {
    const expression = new VRMExpression(name);
    for (const { mesh, dict } of morphMeshes) {
      for (const [morph, weight] of Object.entries(recipe)) {
        const index = dict[morph];
        if (index == null) continue;
        const bind = new VRMExpressionMorphTargetBind({ primitives: [mesh], index, weight });
        const eye = morph.startsWith("Fcl_EYE_");
        const mouth = /^Fcl_(MTH|HA)_/.test(morph);
        expression.addBind({
          applyWeight: value => bind.applyWeight(value * poseScale * (eye ? eyeRoom : mouth ? mouthRoom : 1)),
          clearAppliedWeight: () => bind.clearAppliedWeight(),
        });
      }
    }
    em.registerExpression(expression);
  }

  for (const [name, recipe] of Object.entries(CUSTOM_EXPRESSIONS)) {
    registerCustomExpression(name === "relaxed" ? "_relaxed" : name, recipe);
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
    if (performanceFace?.name === key) performanceFace = null;
    customHeld.set(key, w);
    return key;
  }

  function releaseCustomExpression(name: string) {
    const key = customExpressionKey(name);
    if (!key) return false;
    clearCustomTimer(key);
    if (performanceFace?.name === key) performanceFace = null;
    customHeld.delete(key);
    return true;
  }

  function stepCustomExpressions(delta: number) {
    const dt = Math.min(Math.max(delta, 0), 0.1);
    let smile = 0;
    if (performanceFace) {
      const face = performanceFace;
      face.time += dt;
      const weight = faceBeat(face.name,face.time);
      // Lead the kiss with a smile, then let it linger as the lips relax.
      if (face.name === "air_kiss" || face.name.startsWith("wink")) {
        const kiss = face.name === "air_kiss";
        const follow = face.time - (kiss ? 1.03 : .39);
        smile = (kiss ? .42 * faceBeat("wink",face.time) : 0)
          + .65 * faceBeat("wink",follow);
        if (follow >= 0 && follow < .72 && !weight) {
          customHeld.set(face.name,0);
        } else if (!weight && face.time > 0) releaseCustomExpression(face.name);
      }
      if (weight > 0) customHeld.set(face.name,weight);
      else if (face.time > 0 && !smile && performanceFace) releaseCustomExpression(face.name);
    }
    const k = 1 - Math.exp(-dt * 10);
    const names = new Set([...customWeights.keys(), ...customHeld.keys()]);
    if (smile) names.add("smile");
    for (const name of names) {
      const target = Math.max(customHeld.get(name) ?? 0, name === "smile" ? smile : 0);
      const prev = customWeights.get(name) ?? 0;
      let next = prev + (target - prev) * k;
      if (Math.abs(next - target) < 0.002) next = target;
      if (next !== prev) em.setValue(name === "relaxed" ? "_relaxed" : name, next);
      if (next === 0) customWeights.delete(name);
      else customWeights.set(name, next);
    }
    const talkTarget = (speechTimeline || turnHasSpeech(activeTurn)) && customHeld.size === 0 ? 1 : 0;
    const prevTalk = talkWeight;
    talkWeight += (talkTarget - talkWeight) * k;
    if (Math.abs(talkWeight - talkTarget) < 0.002) talkWeight = talkTarget;
    if (talkWeight !== prevTalk) em.setValue("_talkBase", talkWeight);
  }

  function resolveAnimUrl(fileOrUrl: string) {
    if (/^(https?:|blob:|\/)/.test(fileOrUrl)) return fileOrUrl;
    const name = /\.vrma(?=$|[?#])/i.test(fileOrUrl) ? fileOrUrl : `${fileOrUrl}.vrma`;
    return joinUrl(animationBaseUrl, encodeURIComponent(name));
  }

  const playAnimationFn = async (
    fileOrUrl?: string | null,
    opts: AnimationOptions = {}
  ): Promise<THREE.AnimationAction | null> => {
    const fade = Math.max(0, Number(opts.fade ?? 0.25));
    const id = ++requestId;
    if (!fileOrUrl) {
      stopActions();
      return null;
    }
    const loop = opts.loop !== false;
    const animGltf = await loader.loadAsync(resolveAnimUrl(fileOrUrl));
    if (id !== requestId) return null;
    const vrmAnimation = animGltf.userData.vrmAnimations?.[0];
    if (!vrmAnimation) throw new Error(`No VRMA in ${fileOrUrl}`);
    const clip = createVRMAnimationClip(vrmAnimation, vrm);
    if (/(^|\/)idle\.vrma$/i.test(fileOrUrl)) stance?.clips.add(clip);
    smoothMotion(clip);
    if (loop) closeLoop(clip);
    if (clip.tracks.some(track => /blink(Left|Right)?\.weight$/i.test(track.name))) authoredBlinks.add(clip);
    const action = mixer.clipAction(clip);
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.reset();
    if (currentAction && fade > 0 && !paused) {
      for (const old of retiring.keys()) retiring.set(old,old.getEffectiveWeight());
      retiring.set(currentAction,currentAction.getEffectiveWeight());
      transitionTime = 0;
      transitionDuration = fade;
      action.setEffectiveWeight(0);
    } else stopActions();
    action.play();
    action.paused = paused;
    currentAction = action;
    return action;
  };

  function stepTurnExpressions(turn: ActiveTurn) {
    const active = new Map<string, number>();
    const elapsed = turn.elapsedMs;
    for (const cue of turn.turn.expression) {
      const end = cue.holdMs > 0 ? cue.startMs + cue.holdMs : Infinity;
      if (elapsed < cue.startMs || elapsed >= end) continue;
      const key = customExpressionKey(cue.name);
      if (!key) continue;
      active.set(key, Math.max(active.get(key) ?? 0, cue.weight));
    }
    for (const key of turn.exprKeys.keys()) {
      if (!active.has(key)) releaseCustomExpression(key);
    }
    for (const [key, weight] of active) {
      if (turn.exprKeys.get(key) !== weight) setCustomExpression(key, weight);
    }
    turn.exprKeys = active;
  }

  function finishTurn(turn: ActiveTurn, reason: TurnEndReason) {
    if (activeTurn !== turn) return;
    activeTurn = null;
    const audio = turn.audioEl;
    if (audio) {
      if (turn.onEnded) audio.removeEventListener("ended", turn.onEnded);
      if (turn.onError) audio.removeEventListener("error", turn.onError);
      try {
        audio.pause();
      } catch {
        // ignore audio teardown errors
      }
    }
    for (const key of turn.exprKeys.keys()) releaseCustomExpression(key);
    turn.exprKeys.clear();
    turn.resolve(reason);
  }

  function stopActiveTurn(reason: TurnEndReason) {
    if (activeTurn) finishTurn(activeTurn, reason);
  }

  function startTurn(input: CompanionTurn, opts: TurnPlaybackOptions = {}): Promise<TurnEndReason> {
    const turn = normalizeTurn(input);
    stopActiveTurn("replaced");
    speechTimeline = null;
    speechElapsed = 0;
    let resolveTurn: (reason: TurnEndReason) => void = () => {};
    const done = new Promise<TurnEndReason>((resolve) => {
      resolveTurn = resolve;
    });
    const timeline = buildTurnTimeline(turn, turn.audio?.durationMs || undefined);
    const state: ActiveTurn = {
      turn,
      elapsedMs: 0,
      timeline,
      durationMs: turnDurationMs(turn, timeline),
      audioEl: null,
      audioFailed: false,
      audioEnded: false,
      exprKeys: new Map(),
      onEnded: null,
      onError: null,
      resolve: resolveTurn
    };
    activeTurn = state;
    if (turn.body?.clip) {
      void playAnimationFn(turn.body.clip, {
        loop: turn.body.loop,
        fade: turn.body.fadeMs / 1000
      }).catch(() => {});
    }
    if (turn.audio?.url) {
      let el = opts.audio ?? null;
      if (!el && typeof Audio !== "undefined") {
        try {
          el = new Audio(turn.audio.url);
        } catch {
          el = null;
        }
      }
      if (el) {
        el.preload = "auto";
        const volume = Number(opts.volume ?? 1);
        el.volume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
        state.audioEl = el;
        state.onEnded = () => {
          if (activeTurn === state) state.audioEnded = true;
        };
        state.onError = () => {
          if (activeTurn === state) state.audioFailed = true;
        };
        el.addEventListener("ended", state.onEnded);
        el.addEventListener("error", state.onError);
        if (!paused) {
          try {
            const played = el.play();
            if (played && typeof played.catch === "function") {
              played.catch(() => {
                if (activeTurn === state) {
                  state.audioFailed = true;
                  try {
                    el.pause();
                  } catch {
                    // ignore
                  }
                }
              });
            }
          } catch {
            state.audioFailed = true;
          }
        }
      } else {
        state.audioFailed = true;
      }
    }
    stepTurnExpressions(state);
    return done;
  }

  function stepTurn(delta: number) {
    if (!activeTurn || paused) return;
    const state = activeTurn;
    const dtMs = Math.min(Math.max(delta, 0), 0.1) * 1000;
    const audio = state.audioEl;
    if (audio && !state.audioFailed && !state.audioEnded) {
      if (audio.ended) state.audioEnded = true;
      else if (
        Number.isFinite(audio.duration) &&
        audio.duration > 0 &&
        audio.currentTime >= audio.duration - 0.02
      ) {
        state.audioEnded = true;
      }
    }
    const audioPlaying = Boolean(state.turn.audio && audio && !state.audioFailed && !state.audioEnded);
    if (audioPlaying && audio) {
      state.elapsedMs = Math.max(0, audio.currentTime * 1000);
    } else {
      state.elapsedMs += dtMs;
    }
    const audioDurationMs =
      audio && !state.audioFailed && Number.isFinite(audio.duration)
        ? audio.duration * 1000
        : state.turn.audio?.durationMs ?? 0;
    const duration = Math.max(state.durationMs, audioDurationMs);
    stepTurnExpressions(state);
    if (activeTurn !== state) return;
    if (audioPlaying) return;
    if (duration <= 0 || state.elapsedMs >= duration - 0.5) {
      finishTurn(state, "ended");
    }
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
      const audio = activeTurn?.audioEl;
      if (audio && activeTurn && !activeTurn.audioFailed) {
        if (paused) {
          try {
            audio.pause();
          } catch {
            // ignore
          }
        } else if (!activeTurn.audioEnded) {
          try {
            const played = audio.play();
            if (played && typeof played.catch === "function") {
              played.catch(() => {
                if (activeTurn) activeTurn.audioFailed = true;
              });
            }
          } catch {
            activeTurn.audioFailed = true;
          }
        }
      }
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
      return Boolean(speechTimeline || turnHasSpeech(activeTurn));
    },
    get turn() {
      if (!activeTurn) return null;
      return {
        turnId: activeTurn.turn.turnId,
        seq: activeTurn.turn.seq,
        elapsedMs: activeTurn.elapsedMs
      };
    },
    get mouthWeights() {
      return { ...mouthWeights };
    },
    speak(text: string, opts: { rate?: number } = {}) {
      stopActiveTurn("replaced");
      if (!mouthNames.length) return 0;
      const timeline = buildSpeechTimeline(String(text ?? ""), opts);
      if (!timeline.duration) return 0;
      speechTimeline = timeline;
      speechElapsed = 0;
      return timeline.duration;
    },
    stopSpeaking() {
      speechTimeline = null;
      stopActiveTurn("stopped");
    },
    playTurn(turn: CompanionTurn, opts: TurnPlaybackOptions = {}) {
      return startTurn(turn, opts);
    },
    stopTurn() {
      stopActiveTurn("stopped");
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
    playExpression(name: string) {
      const key = customExpressionKey(name);
      if (!key) return false;
      if (performanceFace) releaseCustomExpression(performanceFace.name);
      clearCustomTimer(key);
      performanceFace = {name:key,time:0};
      return true;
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
    playAnimation: playAnimationFn,
    stopAnimation() {
      requestId++;
      stopActions();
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
      blendActions(delta);
      if (!paused) {
        mixer.update(delta);
      }
      if (!paused || blinkPhase === "blink") stepBlink(delta);
      stepTurn(delta);
      stepSpeech(delta);
      stepCustomExpressions(delta);
      // Reserve eyelid and mouth movement for blinking and speech during crossfades.

      mouthRoom = Math.max(0, 1 - mouthNames.reduce((sum, key) => sum + (em.getValue(key) ?? 0), 0));
      let total = talkWeight;
      let tint = 0, held = 0;
      angles.set(0,0,0);
      for (const [name, weight] of customWeights) {
        total += weight;
        const [pitch,turn,tilt] = FACE_ANGLES[name];
        angles.x += pitch * weight;
        angles.y += turn * weight;
        angles.z += tilt * weight;
        if (protectsLids(name)) held += weight;
        tint += (CHEEK_TINT[name] ?? 0) * weight;
      }
      cheekTint.value = tint / Math.max(1, total);
      poseScale = 1 / Math.max(1, total);
      const both = em.getValue("blink") ?? 0;
      const left = em.getValue("blinkLeft") ?? 0;
      const right = em.getValue("blinkRight") ?? 0;
      const mix = blinkMix(blinkWeight,both,left,right,held * poseScale);
      eyeRoom = mix.room;
      const rad = THREE.MathUtils.DEG2RAD * poseScale;
      if (head) {
        baseHead.copy(head.quaternion);
        head.quaternion.multiply(offset.setFromEuler(angles.set(angles.x*rad,angles.y*rad,angles.z*rad)));
      }
      em.setValue("blink",mix.both);
      em.setValue("blinkLeft",mix.left);
      em.setValue("blinkRight",mix.right);
      try {
        stance?.apply(currentAction,retiring);
        for (const arm of arms) arm.apply();
        vrm.update(delta);
        for(const {weights,close,joy,curve} of lids){
          const amount=curve*THREE.MathUtils.smoothstep(weights[close],.55,1);
          weights[close]-=amount;
          weights[joy]+=amount;
        }
      } finally {
        for (const arm of arms) arm.restore();
        stance?.restore();
        // Keep the mixer pose intact for paused frames and clip transitions.
        if (head) head.quaternion.copy(baseHead);
        em.setValue("blink",both);
        em.setValue("blinkLeft",left);
        em.setValue("blinkRight",right);
      }
    },
    dispose() {
      requestId++;
      stopActions();
      stopActiveTurn("stopped");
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
