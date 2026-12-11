# Custom UV-Mapped Outfit Guide for Sylvia VRM Studio

This guide documents the complete methodology, 3D geometry insights, stored scripts, and pipeline steps for designing and integrating a new, UV-accurate outfit for **Sylvia** (`model/Sylvia.vrm`) without modifying the underlying `.vrm` geometry or adding wardrobe UI.

---

## 1. Stored Scripts & Reference Files

All scripts used to inspect geometry, bake UV-accurate textures, preview 3D alignment, and validate wardrobe configs are stored in the repository:

| Purpose | File Path | Command (from repo root) |
|---|---|---|
| Inspect VRM cloth UV islands, overlap, & 3D bounds | `viewer/scripts/inspect-uv-mesh.mjs` | `node viewer/scripts/inspect-uv-mesh.mjs [MaterialName ...]` |
| Bake UV-mapped textures from VRM 3D triangles | `viewer/scripts/generate-new-outfit.mjs` | `node viewer/scripts/generate-new-outfit.mjs` |
| Software-rasterize Front/Back/Side 3D preview | `viewer/scripts/render-outfit-preview.mjs` | `node viewer/scripts/render-outfit-preview.mjs [presetId]` |
| Validate `wardrobe.json` materials against `.vrm` | `viewer/scripts/wardrobe-validate.mjs` | `node viewer/scripts/wardrobe-validate.mjs` |
| Baked outfit textures (1024×1024 RGBA) | `textures/custom/` | `varsity_tee_top.png`, `tartan_pleat_skirt.png`, `street_hightop_shoes.png` |
| Texture bindings (`map` + `shadeMultiply`) | `textures/manifest.json` | Read at runtime by `viewer/src/applyTextures.ts` |
| MToon lighting/tint parameters | `textures/material-params.json` | Applied by `viewer/src/applyTextures.ts` |
| Material visibility presets | `wardrobe.json` | Applied by `viewer/src/setOutfit.ts` |
| Default outfit selector | `viewer/src/main.ts` | `const DEFAULT_OUTFIT = "separates_002";` |

---

## 2. Core Mental Model ("Way of Thinking")

### Why 2D-only painting fails on VRM / VRoid meshes
Painting directly onto a flat 2D UV PNG blindly almost always causes stretched logos, jagged collars, misaligned waistlines, or broken back seams because:
1. UV islands are non-uniformly scaled, curved, or split across front/back seams.
2. Unused cloth materials in VRoid exports often have blank (`0×0` alpha) PNGs, hiding where islands actually sit.
3. Some VRoid shoe/body meshes stack multiple incompatible garment templates inside the same `[0, 1] × [0, 1]` UV space.

### The 3D-First Baking Solution
Instead of guessing 2D pixel positions, **invert the rasterization pipeline**:
1. Parse `model/Sylvia.vrm` (GLB binary) and iterate each target primitive's **indexed** triangles (`indices`, `POSITION`, `NORMAL`, `TEXCOORD_0`).
2. Rasterize every triangle into the `[0, 1024) × [0, 1024)` UV texture, interpolating true **3D world position `(x, y, z)`** and **surface normal `(nx, ny, nz)`** across barycentric coordinates `(w0, w1, w2)`.
3. Evaluate procedural patterns, trims, seams, graphics, pleats, and alpha cutouts using **3D geometry metrics** (3D height `y`, cylindrical angle `atan2(x, z)`, distance to 3D mesh boundary edge loops, front/back `z` sign) rather than fragile UV guesses.
4. Pad UV island borders via morphological RGB dilation so WebGL bilinear sampling and mipmapping never bleed black/transparent seam artifacts.

---

## 3. Sylvia Mesh Anatomy & Findings (`model/Sylvia.vrm`)

All cloth primitives share a single large vertex buffer (56,283 vertices). **Always index vertices through `prim.indices`**—scanning raw vertex attributes without indices mixes unrelated garments.

Every cloth material in `model/Sylvia.vrm` uses `alphaMode: "MASK"` (`alphaCutoff: 0.5`) and `doubleSided: true`. This guarantees clean silhouette cutouts via the texture's alpha channel (`0` vs `255`) with zero alpha-sorting artifacts.

### Mesh Inventory (from `inspect-uv-mesh.mjs`)

| Material Base Name | Tris | 3D Height `Y` (m) | UV Overlap | Notes |
|---|---|---|---|---|
| `N00_000_00_Body_00_SKIN` | 10,022 | `0.042 .. 1.885` | `0` | Skin texture includes painted choker, black innerwear, lower-torso tattoo (`y ≈ 1.05..1.16`), and dark thigh-high stockings. |
| `N00_004_01_Tops_01_CLOTH` | 1,296 | `1.067 .. 1.648` | `0` | **Clean unused short-sleeve tee.** Two clean UV islands: Front (`v ≈ 0.08..0.44`, `z > 0`) and Back (`v ≈ 0.56..0.94`, `z < 0`). |
| `N00_003_01_Tops_01_CLOTH` | 626 | `1.331 .. 1.606` | `0` | **Clean unused cropped shrug/collar overlay.** |
| `N00_002_01_Tops_01_CLOTH_01` | 10,610 | `0.739 .. 1.645` | `>2` | Heavy long-sleeve cable-knit sweater (uses layered thickness/hood shells). |
| `N00_003_01_Bottoms_01_CLOTH` | 1,106 | `0.392 .. 1.339` | `0` | **Clean skirt cylinder.** Smooth oval cross-section (`r_front ≈ 0.12`, `r_side ≈ 0.19`); `u=0.068` and `u=0.932` meet at back center (`x=0, z<0`). |
| `N00_001_03_Bottoms_01_CLOTH` | 700 | `0.919 .. 1.321` | `0` | Clean inner-bottom wrap mesh. |
| `N00_008_01_Shoes_01_CLOTH` | 1,492 | `0.004 .. 0.585` | `2` (L/R mirror, `ov>2: 0`) | **Clean boot/sneaker mesh.** Left & right share mirrored UV (`ov>2: 0`). Can be alpha-cropped cleanly at `y ≈ 0.20` into high-top sneakers. |
| `N00_004_01_Shoes_01_CLOTH` | 3,856 | `0.000 .. 0.189` | **`>2` (2,728 cells)** | **TRAP:** Multi-template mesh stacking sneaker, wedge, and stiletto ankle boot on overlapping UVs. Do not enable with solid alpha without mesh edits. |
| `N00_010_01_Onepiece_00_CLOTH_02` | 43,980 | `0.054 .. 1.703` | `>2` | Reserved hidden material (`wardrobe.json` `hiddenMaterials`). Keep hidden per `AGENTS.md`. |

### Layering & Collision Radii
Always verify outer garments sit outside inner garments at shared heights so animations never cause clipping or bare-skin gaps:
- At `y ∈ [1.05, 1.16]` (waist):
  - `Body_00_SKIN`: `X ∈ [-0.179, 0.179]`, `Z ∈ [-0.109, 0.102]`
  - `N00_003_01_Bottoms_01_CLOTH`: `X ∈ [-0.188, 0.188]`, `Z ∈ [-0.132, 0.129]`
  - `N00_004_01_Tops_01_CLOTH`: `X ∈ [-0.220, 0.220]`, `Z ∈ [-0.186, 0.203]`
- Because `Tops_004` sits cleanly outside `Bottoms_003`, cropping `Tops_004` at `y = 1.135` while keeping `Bottoms_003` opaque up to `y = 1.24` creates a clean tucked overlap: the skirt's belt (`y = 1.092..1.132`) sits immediately below the cropped hem, and no skin/tattoo shows even when arms raise.
- At `y ∈ [0.14, 0.19]` (ankles):
  - `Body_00_SKIN`: `X ∈ [0.046, 0.099]`, `Z ∈ [-0.077, -0.005]`
  - `N00_008_01_Shoes_01_CLOTH`: `X ∈ [0.039, 0.109]`, `Z ∈ [-0.093, 0.002]`

---

## 4. Baking Techniques Used in `generate-new-outfit.mjs`

### A. Continuous 3D Boundary Edge Segments (Not Discrete Vertices)
When painting trims around mesh openings (such as the crew neckline or short-sleeve cuffs on `N00_004_01_Tops_01_CLOTH`):
- **Pitfall:** Computing Euclidean distance to discrete boundary *vertices* produces scalloped/bumpy circles along sparse triangle edges.
- **Fix:** Collect all open boundary edges (`edgeCount === 1`) in `boundarySegments(prim, filterFn)` and compute exact point-to-segment distance in 3D via `minDistToSegments3D(x, y, z, segs)`. This produces smooth, continuous collars and cuffs across front and back UV seams.

### B. Seamless Cylindrical Mapping Across Back Seams
On wrap meshes like `N00_003_01_Bottoms_01_CLOTH`, the back seam splits across `u = 0.068` and `u = 0.932`.
- Using `theta = Math.atan2(x, z * 1.45)` wraps `[-π, π]` continuously around the 3D waist/skirt, keeping all 24 knife pleats, tartan plaid lines, twill weave, hem stripes, belt loops, and the front-centered gold buckle aligned seamlessly across the UV seam.
- Smooth any fold phase discontinuity across `theta = 0` (`smoothstep(0.0, 0.22, pPhase)`) so the front-center pleat does not kink.

### C. Mirrored Shoe UV Filtering & Alpha-Sculpted Silhouette Reshaping
On `N00_008_01_Shoes_01_CLOTH`, both the left foot (`x < 0`) and right foot (`x > 0`) map to the same `[0, 1]` UV space:
- Filter triangles to **one side only** (`pos[i0 * 3] > -0.005`) during baking so left and right coordinates do not overwrite each other.
- Isolate the UV sub-islands carefully:
  - Outsole bottom oval: `u > 0.80 && v > 0.675 && v < 0.898 && y < 0.075` (note the `y < 0.075` guard prevents darkening the lower heel upper at `v ≈ 0.65`).
  - Insole oval: `u < 0.21 && v > 0.675 && v < 0.898 && y < 0.075`.
  - Sole sidewall strip: `v >= 0.90`.
- Alpha-crop the tall boot shaft at a sculpted 3D collar curve (`collarY = 0.194 + 0.020 * smoothstep(-0.02, 0.03, z) - 0.010 * smoothstep(-0.03, -0.08, z)`) to turn the knee-high boot mesh into a high-top sneaker.

### D. Morphological UV Border Dilation (`dilateAndSave`)
After rasterizing triangle interiors (`alpha > 0`), run 6 passes of 8-neighbor RGB dilation into adjacent uncovered texels (keeping their `alpha` at `0` for intentional cutouts, or extending RGB cleanly across UV seams). This eliminates dark mipmap/bilinear seam lines on GPU rendering.

---

## 5. Runtime Wiring & Shader Gotchas

### 1. Always override BOTH `map` and `shadeMultiply`
In `model/Sylvia.vrm`, every MToon material embeds its original image on **both** `map` and `shadeMultiplyTexture`. If you only update `"map"` in `textures/manifest.json`, the old outfit pattern (e.g., black leather or brown lace) will bleed through in shadowed areas.
Always set both:
```json
"N00_003_01_Bottoms_01_CLOTH": {
  "map": "custom/tartan_pleat_skirt.png",
  "shadeMultiply": "custom/tartan_pleat_skirt.png"
}
```

### 2. Check `textures/material-params.json`
`applyTextures.js` applies `baseColorFactor`, `shadeColorFactor`, `shadingShiftFactor`, and `shadingToonyFactor` on top of the loaded PNGs.
- Keep `baseColorFactor` at `[1, 1, 1, 1]` so texture colors are not darkened or tinted unintentionally.
- Tune `shadeColorFactor` to suit the outfit palette (for example, `N00_008_01_Shoes_01_CLOTH` was raised from `[0.48, 0.55, 0.70]` to `[0.65, 0.68, 0.86]` so cream leather and white midsoles stay bright in shadow).

### 3. Respect Repository Constraints (`AGENTS.md`)
- Do **not** add a wardrobe or texture switcher to the sidebar UI.
- Keep `N00_010_01_Onepiece_00_CLOTH_02` in `wardrobe.json` `hiddenMaterials`.
- Wire the outfit preset in `wardrobe.json` and update `DEFAULT_OUTFIT` in `viewer/src/main.ts`.

---

## 6. Step-by-Step Workflow for Future Agents

1. **Inspect target VRM meshes** (never guess UVs or overlap):
   ```bash
   node viewer/scripts/inspect-uv-mesh.mjs
   ```
   Review the generated UV-to-3D maps in `viewer/out/uv-inspect/` and confirm `ov>2` is `0`.
2. **Author or modify the 3D-aware texture baker**:
   Edit `viewer/scripts/generate-new-outfit.mjs` (or create a sibling baker script in `viewer/scripts/`), bake PNGs into `textures/custom/`, and run:
   ```bash
   node viewer/scripts/generate-new-outfit.mjs
   ```
3. **Wire configs**:
   - Point `"map"` and `"shadeMultiply"` for the target materials in `textures/manifest.json`.
   - Verify `"baseColorFactor"` and `"shadeColorFactor"` in `textures/material-params.json`.
   - Define or update the preset in `wardrobe.json` and set `DEFAULT_OUTFIT` in `viewer/src/main.ts`.
4. **Render 3D verification & validate**:
   ```bash
   node viewer/scripts/render-outfit-preview.mjs street_varsity
   node viewer/scripts/wardrobe-validate.mjs
   ```
   Inspect `viewer/out/preview-street_varsity.png` (Front, Back, Side) for collar/cuff smoothness, seam continuity, pleat alignment, lace alignment, and zero torso/ankle gaps. Remove temporary `viewer/out/` artifacts before finishing.
5. **Build & serve check**:
   ```bash
   npm run build
   ```
   Verify `200 OK` on `/wardrobe.json`, `/textures/manifest.json`, `/textures/material-params.json`, and all new `textures/custom/*.png` files.
