# Sylvia — VRM Studio

A local WebGL studio for the **Sylvia** VRM — SylToon shading, wardrobe outfits,
VRMA animation, cinematic lighting, and stylised output passes.

> Agents: start with [AGENTS.md](./AGENTS.md).

## Quick start

```powershell
cd E:\kyroth\sylvia
npm install
npm run dev     # vite --host 0.0.0.0 --port 3000
```

Open the URL Vite prints (default `http://127.0.0.1:3000`).
Serve it through Vite — never open `index.html` from disk.

## The sidebar

| Panel | Controls |
|---|---|
| **Outfit** | Switch VRM looks and manage clothing through one shared wardrobe panel |
| **Animation** | Clip picker, prev/next, play/pause, loop, **Speed** (0.25–2×), **Position** scrubber — clips crossfade over 0.25 s |
| **Looks** | Named scene presets (`sylvia.looks.v1`) — create/save, apply, update/rename, delete, export/import JSON |
| **Shader** | SylToon preset/panel, or the **WuWa** anime shader (ZaneAtega port, screen-space rim) |
| **Scene** | SylToon on/off, glitter, outline, floor grid, skin gloss, lighting rig, AA, bloom, exposure, output mode |

**Lighting** — rigs *Studio · Soft · Backlit · Neutral*, Key/Fill/Rim gains, Warmth,
and per-light Azimuth/Elevation aiming.

**Output** — Normal, **ASCII** (AcerolaFX glyphs, structure-tensor edges), **Glyph** (afterglyph port: tensor analysis, CPU glyph choice, bloom composite), **Halftone**
screentone, **Palette** posterise — plus colour grade, auto exposure, sharpen,
and camera presets (Full / Front / Three-quarter / Bust / Face).

Everything persists in `localStorage` (`sylvia.settings.v1`, URL params override).

## Animations & outfits

Drop `.vrma` files into `animations/` and refresh. The **Outfit** view loads the
selected model in the canvas. Every VRM uses the shared material discovery rule
in `wardrobe.json` to build clothing visibility controls; `hiddenPattern` filters
material families across models.

Drop `.vrm` variants into `model/` and refresh. UV findings and the clothing
workflow are in [`CUSTOM_OUTFIT_GUIDE.md`](./docs/CUSTOM_OUTFIT_GUIDE.md).

## SylToon

A single-pass toon shader forked from **MingToon** + **lilToon**, on by default,
driven entirely from the sidebar. Look is seeded from the VRM's MToon values and
shaped by `syltoon.json` (`defaults` / `materials` / `presets`).

```powershell
cd viewer
npm run shader:shots -- --check   # headless parity check vs stock MToon
```

Property map and dropped features: [`SylToon.map.md`](./viewer/src/syltoon/SylToon.map.md).

## Textures

After changing `model/Sylvia.vrm` or the pipeline:

```powershell
cd viewer
npm run textures
```

Extracted maps land in `textures/embedded/` with a viewer manifest.

To extract editable clothing channels from every VRM, run
`npm run textures:clothing` from `viewer/`. Results are separated by model in
`textures/vrm-layers/` and indexed by `layers.json`.

## Module & MCP

`viewer/` is the package **`sylvia-vrm-studio`** (`createStudio`, `createVrmLoader`,
`listAnimationFiles`) — embed it in another Vite app, or drive the running viewer
through the stdio MCP server. See [docs/MCP.md](./docs/MCP.md).

## Layout

```
model/Sylvia.vrm    Avatar
wardrobe.json       Outfit config
animations/*.vrma   Motion clips
textures/           Extracted maps + manifest
viewer/             Vite + Three.js app
src-tauri/          Tauri 2 desktop shell
```
