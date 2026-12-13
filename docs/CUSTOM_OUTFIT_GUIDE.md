# Clothing and UV workflow

Sylvia ships nine complete VRM looks. Their meshes, material names, and UVs vary;
textures and wardrobe mappings are safe to share only after a per-model audit.
The Outfit view loads each selected VRM into the live canvas. Piece-by-piece
curated slots apply to the model declared in `wardrobe.json`. Imported VRMs use
the same Outfit panel and controller, with clothing pieces discovered from the
shared material-name rule in that file.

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
the generated maps and inspect the target material in 3D before painting. Never
reuse a bake across VRMs just because a material name matches.

## Add clothing

1. Inspect the target: `node scripts/inspect-uv-mesh.mjs --model model/Sylvia.vrm`
   Add a material name to limit output. Maps go to
   `viewer/out/uv-inspect/<model>/`.
2. Bake indexed triangles from that VRM's `POSITION` and `TEXCOORD_0`. Use 3D
   height, front/back position, and boundary segments for hems, seams, and trims.
   For mirrored UVs, split left/right geometry or keep the design symmetrical.
   Preserve masked alpha and dilate edge colors to reduce mip seams.
3. For base Sylvia, save maps under `textures/custom/`, bind both `map` and
   `shadeMultiply` in `textures/manifest.json`, then add material visibility to
   `wardrobe.json`. Keep the reserved onepiece hidden. Other looks currently use
   embedded VRM textures; create a new VRM variant to author their clothing.
4. Preview front/back/side and run `npm run wardrobe:sync-tops` only when syncing
   base-model top slots. Confirm the target model in the viewer before shipping.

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
