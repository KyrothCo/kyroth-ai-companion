# Clothing and UV workflow

Sylvia ships nine complete VRM looks. Their meshes, material names, and UVs vary;
textures and wardrobe mappings are safe to share only after a per-model audit.
The Outfit view loads each selected VRM into the live canvas. All VRMs use the
same material discovery rule in `wardrobe.json`; hidden material names are
filtered by its shared pattern.

## UV findings

Audited all nine files with `scripts/inspect-uv-mesh.mjs`. Clothing uses masked,
double-sided materials (`alphaMode: MASK`, cutoff `0.5`). Most garment UVs are
inside 0–1 with no overlap at the script's 64×64 sampling resolution. Exceptions
and model-specific mesh families:

| VRM | Clothing meshes | UV notes |
|---|---|---|
| `Sylvia.vrm` | Tops 002/003/004, Bottom 003, Shoes 008/004, hidden Onepiece 010 | Shoes 008 mirror left/right; Shoes 004 and Tops 002 overlap heavily; Onepiece 010 overlaps throughout and stays hidden. |
| `Sylvia_bodysuit_pants.vrm` | Onepiece 010, Bottom 011, Shoes 006 | Shoes mirror left/right. Separate geometry from base Sylvia. |
| `Sylvia_bodysuit_skirt.vrm` | Onepiece 010, Bottom 001_03 (two pieces), Shoes 006 | Bottom pieces are separate materials with matching UV bounds; audit each one. Shoes mirror. |
| `Sylvia_casual.vrm` | Top 003, Bottom 011, Shoes 004 | Garment UVs are separate from base despite similar material names. |
| `Sylvia_casual_short.vrm` | Top 003, Bottom 001_02, Shoes 006, Onepiece 010_02 | Onepiece 010_01 is a 4-triangle sliver; ignore it. Shoes mirror. |
| `Sylvia_casual_skirt.vrm` | Tops 003/002_04, Bottom 001_03 (two pieces), Shoes 004, Onepiece 010_02 | Bottom pieces are separate materials with matching UV bounds; audit each one. Shoes mirror. |
| `Sylvia_comfy.vrm` | Bottom 001_02, Shoes 006, Onepiece 010_02 | Shoes mirror; other clothing UVs sampled without overlap. |
| `Sylvia_dress_jacket.vrm` | Tops 002/005, Bottom 001_03 (two pieces), Onepiece 010_03, Shoes 004 | Bottom pieces are separate materials with matching UV bounds; audit each one. Outfit meshes differ from base. |
| `Sylvia_hoodie.vrm` | Top 005, Bottom 001_02, Shoes 004 | Garment UVs sampled without overlap; distinct body mesh. |

`ov>1`/`ov>2` are coarse raster counts, not proof of exact UV uniqueness. Review
the UV layout and inspect the target material in 3D before painting. Never reuse
a texture map across VRMs just because a material name matches.

## Add clothing

1. Inspect the target: `node scripts/inspect-uv-mesh.mjs --model model/Sylvia.vrm`
   Add a material name to limit output. Maps go to
   `viewer/out/uv-inspect/<model>/`.
2. Generate or paint a separate map against that exact material's UV inspection
   image. Preserve island positions and empty space; do not bake it into the VRM.
   For image-to-image, use the original `source.png` as the input and keep the
   prompt about fabric, not an object. Compose the result with
   `--alpha source.png` so the original garment silhouette stays intact:
   `node scripts/uv-texture.mjs compose --mask <mask> --art <img2img.png> --alpha <source.png> --out <map.png>`.
   Image-to-image changes the texture, not the garment geometry; a new mesh
   needs new UVs and a new material first.
3. Save it under `textures/wardrobe/<model>/` and register it under that model's
   `textureVariants` in `wardrobe.json`, keyed by exact material name. This keeps
   each garment choice independent and leaves `Original` intact. Add hidden base
   materials under that model's `hiddenMaterials` only when needed.
4. Preview the outfit in the target VRM from front, side, and back. A logical
   garment split across materials needs one UV map per material.

## Generated sets

Each of the nine VRMs has a coordinated top, bottom, and shoe map set. Skirts
split across two materials have a separate map for each panel. The maps are
standalone image-generation outputs guided by each model's UV inspection. Shoe
maps also use the original embedded shoe atlas to retain the correct shoe parts
and faces. They are not baked into the VRMs. `wardrobe.json` is the source of
per-model and per-material choices; `textures/wardrobe/` stores the generated
PNGs. The base Sylvia set uses the existing
`textures/custom/cream_blue_stripe_top.png` for its top and model-specific maps
for its skirt and boots.

Review each UV-to-map pairing with `node scripts/audit-wardrobe-maps.mjs` from
`viewer/`; it writes per-model comparison sheets to `viewer/out/wardrobe-map-audit/`.

The UV audit accepts any model under `model/` and writes per-model maps. It uses
the installed `sharp` package and no additional dependencies.

Extract every model's clothing channels with `npm run textures:clothing` from
`viewer/`. Files are grouped at `textures/vrm-layers/<model>/images/`; each
`layers.json` maps material names to base color, shade, matcap, normal, and other
embedded channels. Body-skin textures are included because some outfits are
painted onto the body. `images/` contains each source image once per model.
The current export covers nine VRMs: 331 material/channel assignments, 123
unique embedded images, and no missing image references. Extract one model with
`npm run textures:clothing -- --model Sylvia.vrm`.
