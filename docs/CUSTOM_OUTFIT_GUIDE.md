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

Choose a VRM in **Outfit**. In **Textures**, use **Originals** to restore the
embedded maps, the named collection to apply coordinated fabrics, or **Atelier**
to use the alternate cuts with matching pieces. Each material also has its own
gallery. Leave the model's clothing visibility at its defaults for the full set.

Select **Seoul** for the neutral collection. It includes an asymmetric knit,
silver hardware, tailored shorts, pinstripes and a cropped blazer. The palette
uses ink, graphite, chalk, stone, taupe, pearl and silver. The collection
selects its own maps and keeps the embedded original on any unassigned layer.
Rebuild it independently from `viewer/` with
`node scripts/generate-sensual-wardrobe.mjs --seoul`, then run `npm run uv:audit`.

| Model | Collection | Atelier pieces |
|---|---|---|
| Sylvia | Bordeaux | Ivory bolero and gilded scallop skirt |
| Bodysuit pants | Gunmetal | Cargo track trousers |
| Bodysuit skirt | Rosewood | Petal underskirt |
| Casual short | Crimson | Varsity shorts |
| Casual skirt | Damson | Lace petticoat |
| Casual | Espresso | Sailor blouse |
| Comfy | Blush | Petal bloomers |
| Dress jacket | Emerald | Brocade tailcoat |
| Hoodie | After hours | Racing shorts |

Sylvia's hidden Tops 004 and Bottoms 001_03 have fully transparent source
images. Atelier paints their UV islands and switches off the sweater and wrap
skirt. Seoul pairs hidden Tops 003 with a different cut on Bottoms 001_03.
Tops 001_02, Shoes 004 and the excluded Onepiece 010_02
remain dormant. The other eight files have no complete spare clothing mesh.
Ignore the four-triangle onepiece fragments in Casual short, Casual skirt,
Comfy and Dress jacket. Their remaining cuts use the existing panels. Alpha
can change a hem within the mesh but cannot extend it or add volume.

Select **Noir** for black separates, **Gothic** for satin and lace, or
**Soft** for knits and fitted separates. Run
`node scripts/generate-sensual-wardrobe.mjs --fashion` from `viewer/` to
refresh these three sets. Set `FASHION_MODEL` to a model basename without
the extension to regenerate the three looks on one model.

`src/tailoring.ts` adds fitted sleeves, necklines and wrap straps
to compatible pieces in the viewer. These use the arm surface, waist
profile and skin weights of the loaded model. The original VRMs and
individual PNG files do not include the additions. Check them by rotating
the model and playing an animation, then switch to Originals to check removal.

### Runway meshes

Choose **Outfit → Runway** to fit the current model. Click **Runway**
again to return to the previous selection. The viewer builds the meshes
in memory and leaves the VRM files unchanged. The base shoes, hosiery
and details baked into skin textures can remain visible.

`viewer/src/runway.ts` defines one design for each VRM. The fitted
panels are subdivided and clipped in bind space. Skirts use circumferential
samples from the waist and hip surfaces and blend in thigh influences near
the hem. The hoodie uses its jacket as the fitting surface because the
body underneath is incomplete. To review a change, rotate the avatar,
play a VRMA clip and switch to Originals to check removal. The UV audit
covers PNG variants and does not test these vertex-colored meshes.

### Rebuild from the source VRMs

Run from `viewer/`. Back up any manual variant entries first. The catalog
command replaces the texture lists for these nine models.

```powershell
npm run textures
npm run textures:clothing
foreach ($file in Get-ChildItem ../model -Filter *.vrm) {
  $model = "model/$($file.Name)"
  node scripts/inspect-uv-mesh.mjs --model $model
  $layers = Get-Content "../textures/vrm-layers/$($file.BaseName)/layers.json" -Raw | ConvertFrom-Json
  foreach ($layer in $layers.materials) {
    $name = $layer.name.Split(' ')[0]
    if ($name -notmatch 'CLOTH' -or $name -match 'Onepiece_00_CLOTH_01$') { continue }
    node scripts/uv-texture.mjs extract --model $model --material $name
    node scripts/uv-texture.mjs mask --model $model --material $name
  }
}
node scripts/generate-sensual-wardrobe.mjs --catalog
npm run uv:audit
npm run build
```

For cut changes alone, run the generator with `--atelier` and repeat the audit.
The catalog uses the fabric swatches under `src/assets/images/`, source alpha,
and the original shoe atlases. Atelier uses the target triangle positions and
UVs to draw new edges and trim. Each piece has an RGBA color map and a tangent
normal map. Bind the color map to both base and shade channels so that the back
keeps its dye in shadow. Inspect both sides and the back in motion, especially
where the hair crosses the jacket, and verify that Originals restores the pair.

The Seoul fabrics use four generated square swatches in `src/assets/images/`
named `fabric_cashmere.jpg`, `fabric_fine_wool.jpg`, `fabric_silk_crepe.jpg`
and `fabric_pearl_lace.jpg`. The generator divides each swatch by its blurred
luminance to remove broad lighting gradients. It samples the detail once
across the longest axis of the atlas, keeping equal texel pitch on both
axes. Repeating a reflected swatch inside the panel can turn a diagonal
weave into diamonds. Check the trouser hips and the shorts waistband up
close. On the casual skirt, hide the outer layer to inspect the lace hem.

Review each UV-to-map pairing with `node scripts/audit-wardrobe-maps.mjs` from
`viewer/`; it writes per-model comparison sheets to `viewer/out/wardrobe-map-audit/`.

### Validate the cut

Run `node --test scripts/uv-texture.test.mjs` and `npm run uv:audit` in
`viewer/`. The audit rebuilds masks and source maps from the VRMs referenced
by the wardrobe. It writes per-variant results to `out/uv-mask/audit.json`.
The mask includes one texel of padding for linear filtering. The island
preview and coverage statistic describe the unpadded UV footprint.

The supported clothing layout uses indexed triangles, one primitive per
material, float UV0 in the unit square, identity texture transforms and
MASK alpha at 0.5. Inspect unsupported layouts before adding a model.
The audit samples seven locations per triangle, skipping positions within
0.002 of an authored hem in the pattern's units. Catalog alpha is compared
with the embedded image. Custom cuts are compared with the pattern specified
in `scripts/lib/garment-cuts.mjs` at the interpolated position. A missing
or extra visible sample fails the audit. Check the per-map notes for
appearance changes, especially on mirrored atlases.

The audit tests base-level opacity. It cannot establish that a design fits
the body, that a pattern matches across seams, or that poses are free of
clipping. Inspect the rendered garment at different distances and angles.

Extract every model's clothing channels with `npm run textures:clothing` from
`viewer/`. Files are grouped at `textures/vrm-layers/<model>/images/`; each
`layers.json` maps material names to base color, shade, matcap, normal, and other
embedded channels. Body-skin textures are included because some outfits are
painted onto the body. `images/` contains each source image once per model.
The current export covers nine VRMs: 331 material/channel assignments, 123
unique embedded images, and no missing image references. Extract one model with
`npm run textures:clothing -- --model Sylvia.vrm`.
