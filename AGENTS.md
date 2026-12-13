# Agent handoff — Sylvia VRM Studio

**Start here** if you are a new agent on this repo.

Human runbook: `README.md`.

## Goal

Local WebGL renderer for **Sylvia** (`model/Sylvia.vrm`) and imported VRM variants: model switching, a dedicated Outfit view, base wardrobe via `wardrobe.json`, VRMA playback, SylToon shader, and scene/quality controls. Variants use their embedded clothing and textures.

## Run / verify

```powershell
cd E:\sylvia\viewer
npm install
npm run dev
```

Use Vite dev server only. After VRM or texture pipeline changes: `npm run textures` from `viewer/`.
After shader changes: `npm run build` and `npm run shader:shots -- --check` from `viewer/` (dev server must be up).

## User preferences (do not regress)

- **No meaningless comments** in code or long sidebar essays; keep UI labels minimal.
- Keep outfit selection in its own Outfit view. All VRMs use the same wardrobe controller: configured model data supplies presets/slots, and the configured discovery pattern builds visibility toggles for other VRMs.
- **Dress/onepiece**: `hiddenMaterials` includes `N00_010_01_Onepiece_00_CLOTH_02`; no onepiece slot in wardrobe UI.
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
| Vite | `viewer/vite.config.js` | Serves `/model`, `/textures`, `/wardrobe.json`, `/animations`, and dynamic model/animation indexes. Dev URL `http://127.0.0.1:5173`. |
| Desktop | `src-tauri/` | Tauri 2. Rust module `studio.rs` (`find_studio_root`, `resolve_asset`, `list_animation_files`). Host command `studio_layout` and `http://sylvia.localhost/` asset protocol. `npm run dev` from repo root. |

## Texture pipeline (Node)

1. `extract-vrm-textures.mjs` — BIN `bufferView` slice (ported from `_ref/VRMEditorTools` `VRMParser.loadImages`). Writes `textures/embedded/`, `manifest.json` (map only per material), `images-manifest.json` (`layers` = baseColor rows).
2. `generate-shade-textures.mjs` — VRoid often shares map/shade image; usually skip synthetic shade unless `--force`.
3. `npm run textures:clothing` — extracts clothing/body texture channels for every VRM into `textures/vrm-layers/<model>/` with a material/channel manifest.

Core lib: `viewer/scripts/lib/vrm-editor-parser.mjs`, `listVRMEditorMaterialTextureUi()`.

## VRoid gotchas

- Mask/Color/Line/Layer in VRoid Studio bake to **one** map PNG per garment in the VRM (~34 `images[]`, not 42 separate layer files).

## Not in repo / ignore

- `viewer/node_modules/`, `viewer/dist/` — `.gitignore`
- `_ref/VRMEditorTools/` — local reference clone; untracked
- `vroid-top-map.json` — untracked if present

## Common tasks

| Task | Where |
|------|--------|
| Change default outfit | `DEFAULT_OUTFIT` + `wardrobe.json` |
| Author UV-mapped outfit | `docs/CUSTOM_OUTFIT_GUIDE.md`, `viewer/scripts/generate-new-outfit.mjs`, `inspect-uv-mesh.mjs`, `render-outfit-preview.mjs` |
| New animation | drop `.vrma` in `animations/` |
| Re-extract after new `.vrm` | `npm run textures` |
| Extract clothing channels from all VRMs | `npm run textures:clothing` (`-- --model Sylvia.vrm` for one file) |
| Hide material | `wardrobe.json` `hiddenMaterials` |
| Tune shader look | `syltoon.json` (`defaults` / `materials` / `presets`) or `?preset=` |
| Add shader param | uniform in `syltoon.glsl.js`, default in `SylToonMaterial.js`, slider in `sylToonControls`, shot in `syltoon-shots.mjs` |

## State at handoff

- Git: `master`. `_ref/` is a local reference clone (ignored, never commit).
- Default outfit: `separates_002` in `wardrobe.json` / `main.js`.
- Sidebar: Stage, Outfit, Companion, Light, Shader, Output.
- Shader: SylToon v4 fork of MingToon 0.1.14 + lilToon 2.4.1, `SylToon.plan.md` is the live checklist; stock parity 0.68/255 via `npm run shader:shots -- --check`.
