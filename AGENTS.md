# Agent handoff — Sylvia VRM Studio

**Start here** if you are a new agent on this repo.

Human runbook: `README.md`.

## Goal

Local WebGL renderer for **Sylvia** (`model/Sylvia.vrm`) and imported VRM variants: model switching, a dedicated Outfit view with shared material discovery, VRMA playback, SylToon shader, and scene/quality controls.

## Run / verify

```powershell
cd E:\kyroth\sylvia
npm install
npm run dev
```

Use Vite dev server only. After VRM or texture pipeline changes: `npm run textures` from `viewer/`.
After shader changes: `npm run build` and `npm run shader:shots -- --check` from `viewer/` (dev server must be up).

## User preferences (do not regress)

- **No meaningless comments** in code or long sidebar essays; keep UI labels minimal.
- Keep outfit selection in its own Outfit view. All VRMs use the same discovery pattern and wardrobe controller; do not add model-specific UI branches.
- **Dress/onepiece**: `hiddenPattern` in `wardrobe.json` hides onepiece materials across models.
- **Git**: commit only when asked; never change `git config`, no force-push to main.

## Architecture

| Area | Location | Notes |
|------|----------|--------|
| Public module | `viewer/src/studio.ts` | `createStudio`, `createVrmLoader`, `listAnimationFiles`. Package name `sylvia-vrm-studio`, `exports` in `viewer/package.json`. Demo UI stays in `main.js`. Animation: `playAnimation` (0.25 s crossfade, `fade` option), `setSpeed`, `seek`, `progress`, `setLoop`, `setPaused`. Speech: `speak`/`stopSpeaking`/`syncSpeech` (viseme mouth animation, see Companion row). Expressions: custom only (not VRM presets) — `setExpression(name, weight)` hold, `releaseExpression(name)`, `triggerExpression(name, weight, {durationMs})` timed pulse, `getExpression`/`listExpressions`. Recipes in `viewer/src/expressions.ts` registered as own `VRMExpression`s over raw face morphs (`smile/laugh/wink/startled/pout/sleepy/shy`); smoothed in `studio.update`, layered by the expression manager under blink/speech. While speaking with no custom expression held, an internal `_talkBase` gentle smile fades in under the visemes. |
| Viewer entry | `viewer/src/main.ts` | Thin shell over `createStudio`; Stage owns the model selector and scene controls. Outfit view renders the shared wardrobe controller for every VRM. Also owns the composer chain, camera presets, lighting rig, named looks, quality tier, and URL/localStorage settings. |
| Outfit | `viewer/src/setOutfit.ts`, `wardrobe.json` | Visibility + material selection |
| Textures runtime | `viewer/src/applyTextures.ts` | Manifest apply of the extracted map per material |
| MCP | `viewer/mcp/sylvia-mcp.mjs`, `viewer/src/debugHandle.ts` | stdio MCP server (zero new deps, Puppeteer) driving `window.sylvia`, mounted only in dev; tools for status/screenshot/materials/visibility/animation/ascii/look/camera/output/light. Docs: `docs/MCP.md`. |
| Shader | `viewer/src/syltoon/` | `applySylToon` is on by default and driven entirely from the sidebar (SylToon toggle, preset, per-uniform sliders; no URL flags); config in root `syltoon.json` (defaults/materials/presets), loaded by `createStudio` as `studio.syltoonConfig`. Scene panel also owns SylToon on/off, glitter, outline, MSAA, bloom, exposure. Panel = `mountShaderPanel.js` (grouped sliders, per-material target, Copy JSON); controls are generated from the live uniforms via `listSylToonControls`, so every `syl*` uniform a material holds is editable. Property map + drops in `SylToon.map.md`, work list in `SylToon.plan.md`, headless A/B in `scripts/syltoon-shots.mjs` + `tools/syltoon-test.html`; runtime hull outline in `outlineHull.js` (config `outline`, Scene toggle). |
| ASCII output | `viewer/src/ascii/AsciiPass.ts`, `viewer/src/ascii/atlas/`, `ascii.json` | AcerolaFX ASCII architecture (MIT): 8x8 fill/edge glyph strips (10 fill levels, 5 edge directions), 10-step fill ramp, colour blend. Cell analysis (afterglyph, MIT): mask-weighted 3x4 subsamples + depth mask, structure tensor (energy/coherence, 4-axis direction, 3x3 smoothing) in two cell-res sub-passes, histogram auto-levels (4%/97%, temporally smoothed). Composer pass; Scene → Output: ASCII with Cell 2–16, Colour, Edges, Auto levels, Edge threshold, Exposure, Ramp, Invert, Tall, Dither, CRT, Vignette; Halftone with Dots/Tone; Palette with Levels. Renderer draws at device pixel ratio (cap 2). |
| WuWa shader | `viewer/src/wuwa/WuwaMaterial.ts` | Port of ZaneAtega/Three-js-Anime-Shader (credited in header; repo has no LICENSE): GT-tonemap anime shading, hair ramp + derived HM, body matcap metal + subsurface, screen-space rim depth prepass or Fresnel. Shader-group toggle, mutually exclusive with SylToon; SylToon panel edits inert while WuWa active. |
| Glyph output | `viewer/src/glyph/GlyphPass.ts` | afterglyph port (MIT): shared GPU cell analysis (AsciiPass ANALYSIS_A/B) → CPU compose (structure-tensor decision tree, procedural 7×9 atlas, palettes/charsets/16 looks) → glyph atlas pass → 4-level blur → composite (glow/fringe/scan/grain/curve/glitch/paper). Scene → Output: Glyph with look/density/glow/strokes/palette/characters; density is world-locked by default (glyph size constant on the model when zooming out past the startup camera distance; zooming in stays at slider density). |
| Companion + speech | `viewer/src/speech.ts` (viseme timeline), `main.js` | Standalone 1:1 view on the Companion sidebar tab (tab persisted via `sylvia.tab.v1`, or `?view=companion`): centered square stage left of the sidebar rendered through a head-tracking face camera, composer/Output passes bypassed; Speech textarea + Speak/Stop (Ctrl+Enter), Voice toggle, browser TTS (`speechSynthesis`) resynced via boundary events, caption inside the frame. Mouth driven in `studio.update` via `aa/ih/ou/ee/oh` expressions; animates on the estimated timeline even without TTS voices. |
| Post FX | `viewer/src/post/ColorGradePass.ts`, `SharpenPass.js`, `HalftonePass.js`, `PalettePass.js` | Grade (Look presets + saturation/contrast/vibrance) after OutputPass, auto exposure, unsharp after ASCII, Halftone and dithered Palette output modes; Render controls. ASCII edges use the structure tensor + composer depth mask. MSAA is skipped while a stylised pass is active. |
| Vite | `viewer/vite.config.js` | Serves `/model`, `/textures`, `/wardrobe.json`, `/animations`, and dynamic model/animation indexes. Dev URL `http://127.0.0.1:3000` (`--host 0.0.0.0 --port 3000`). |
| Desktop | `src-tauri/` | Tauri 2. Rust module `studio.rs` (`find_studio_root`, `resolve_asset`, `list_animation_files`). Host command `studio_layout` and `http://sylvia.localhost/` asset protocol. `npm run dev` from repo root. |

## Texture pipeline (Node)

1. `extract-vrm-textures.mjs` — BIN `bufferView` slice (ported from `_ref/VRMEditorTools` `VRMParser.loadImages`). Writes `textures/embedded/`, `manifest.json` (map only per material), `images-manifest.json` (`layers` = baseColor rows).
2. `generate-shade-textures.mjs` — VRoid often shares map/shade image; usually skip synthetic shade unless `--force`.
3. `npm run textures:clothing` — extracts clothing/body texture channels for every VRM into `textures/vrm-layers/<model>/` with a material/channel manifest.

Core lib: `viewer/scripts/lib/vrm-editor-parser.mjs`, `listVRMEditorMaterialTextureUi()`.

## Clothing textures (image gen rules)

`image_gen__imagegen` has **no size or alpha control**: it returns arbitrary dimensions (e.g. 887x1774), no alpha channel, and paints the *object* instead of the UV islands. Never copy its output into `textures/` or reference it from `wardrobe.json`.

**Ground truth first** (`viewer/scripts/uv-texture.mjs`):

```powershell
node scripts/uv-texture.mjs extract --model model/Sylvia.vrm --material N00_008_01_Shoes_01_CLOTH  # native baked map
node scripts/uv-texture.mjs mask    --model model/Sylvia.vrm --material N00_008_01_Shoes_01_CLOTH  # islands + mask
```

Writes `viewer/out/uv-mask/<Model>/<Material>.{source.png,mask.png,islands.png,json}`.

- `.islands.png` is the only reference worth attaching to image gen (flat island colors, no rainbow wireframe).
- Shoes/boots are a **1:2** UV (e.g. 512x1024) and their baked map is a boot drawing; skirts are 2:1. Authoring on a 1254x1254 square stretches them.
- image gen may only make: a seamless fabric swatch, or a **recolour of `.source.png` with every shape left in place**. Never "a picture of the shoe".

**Compose, then gate** — never paste:

```powershell
node scripts/uv-texture.mjs compose --mask <mask> --art <gen> --out textures/wardrobe/<Model>/<name>.png
node scripts/uv-texture.mjs check --texture <png> --mask <mask> --baseline <source> --material <M>
node scripts/uv-texture.mjs audit      # every wardrobe.json map
```

`check` fails on: non-PNG, no alpha, fully opaque, aspect stretch >2% vs the UV map, paint outside islands, transparent holes where the original was solid, and layout similarity <0.60 for `Shoes|Boot|Onepiece` (parts moved/mirrored = inward-facing panels). Run `audit` before claiming a texture is done.

## VRoid gotchas

- Mask/Color/Line/Layer in VRoid Studio bake to **one** map PNG per garment in the VRM (~34 `images[]`, not 42 separate layer files).

## Not in repo / ignore

- `node_modules/`, `viewer/node_modules/`, `viewer/dist/` — `.gitignore`
- `_ref/VRMEditorTools/` — local reference clone; untracked
- `vroid-top-map.json` — untracked if present

## Common tasks

| Task | Where |
|------|--------|
| Author UV texture | `docs/CUSTOM_OUTFIT_GUIDE.md`, `viewer/scripts/inspect-uv-mesh.mjs` |
| New animation | drop `.vrma` in `animations/` |
| Re-extract after new `.vrm` | `npm run textures` |
| Extract clothing channels from all VRMs | `npm run textures:clothing` (`-- --model Sylvia.vrm` for one file) |
| Hide material family | `wardrobe.json` `hiddenPattern` |
| Tune shader look | `syltoon.json` (`defaults` / `materials` / `presets`) or `?preset=` |
| Add shader param | uniform in `syltoon.glsl.js`, default in `SylToonMaterial.js`, slider in `sylToonControls`, shot in `syltoon-shots.mjs` |

## State at handoff

- Git: `master`. `_ref/` is a local reference clone (ignored, never commit).
- Outfit visibility starts from each VRM's embedded material state and uses discovered clothing toggles.
- Sidebar: Stage, Outfit, Companion, Light, Shader, Output.
- Shader: SylToon v4 fork of MingToon 0.1.14 + lilToon 2.4.1, `SylToon.plan.md` is the live checklist; stock parity 0.68/255 via `npm run shader:shots -- --check`.
