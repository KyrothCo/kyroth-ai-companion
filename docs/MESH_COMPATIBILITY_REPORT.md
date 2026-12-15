# Mesh & Material Compatibility Report (All Nine VRM Models)

Generated from live GLB/VRM inspection (`viewer/scripts/inspect-uv-mesh.mjs`, `viewer/scripts/uv-texture.mjs`, `textures/vrm-layers/*/layers.json`, and `viewer/scripts/uv-texture.mjs audit`).

---

## Executive Summary

- **Mesh Architecture:** Every model stores all body, accessory, and clothing primitives inside a single merged skinned mesh named `Body (merged)` (separate from `Face (merged)` and `Hair`), bound to the VRM humanoid skeleton.
- **Baseline Texture Audit:** Out of 133 existing `wardrobe.json` texture entries, **32 currently fail** `uv-texture.mjs audit` (legacy square `1254x1254` skirts on `1024x512` UVs, 3-channel shoes lacking alpha, or unmasked `image_gen` attempts with layout similarity `< 0.60` such as `gothic_black_leather_boots_uv.png` and `lingerie_black_lace_bodysuit.png`).
- **Existing Embedded Channels:** Every clothing material ships with `map`, `shadeMultiply` (identical to `map`), `matcap` (69B placeholder `MatcapWarp`), `emissive` (69B `Shader_NoneBlack`), and `normal` (79B `Shader_NoneNormal`). Only `N00_000_00_Body_00_SKIN` has a full 2048x2048 normal map (`~2.89 MB`), and `Accessory_GlassesLow*` have dedicated matcap maps.
- **Why New Geometry Is Required:** Existing clothing meshes cover sweaters, tees, cropped tops, shorts, pleated/wrap skirts, blazers, hoodies, joggers, and sneakers/boots. They **cannot** cleanly represent:
  1. **Form-fitting open-back / thigh-slit luxury evening gowns** (base `Sylvia.vrm` `N00_004_01_Tops_01_CLOTH` is a loose T-shirt tunic; skirt meshes stop at mid-thigh/knee and lack a fitted waist-to-ankle silhouette).
  2. **Standalone sheer stockings / fishnets / garters** (currently baked directly onto `N00_000_00_Body_00_SKIN` on several models, so they cannot be toggled or swapped independently in Outfit view).
  3. **Structured bustier/corset + decorative harness straps & choker** (only `Sylvia_casual_skirt` has a flat waist belt `N00_002_04_Tops_01_CLOTH`; other models lack sculpted corset/harness geometry).

---

## Per-Model Compatibility Analysis

### 1. `model/Sylvia.vrm`

UV inspection images: `viewer/out/uv-inspect/Sylvia/<material>.png`
Original channels: `textures/vrm-layers/Sylvia/layers.json`

| Mesh | Material | Tris | Tex Size | Islands | UV Overlap | Alpha / DS | Existing Channels | Supported Styles | New Texture Variants Recommended | New Geometry? |
|---|---|---:|---|---:|---|---|---|---|---|---|
| `Body (merged)` | `N00_000_00_Body_00_SKIN` | 10022 | 2048x2048 | 42 | None (`ov>1:0`) | MASK(0.5) / F | `map`, `shadeMultiply`, `normal` (2.89MB), placeholder `matcap`/`emissive` | Base skin + baked Gothic lingerie/tattoos/thigh-highs | Preserve base skin; avoid painting outfits over skin | Yes — add standalone stockings/harness meshes so body stays clean |
| `Body (merged)` | `N00_002_01_Tops_01_CLOTH_01` | 10610 | 2048x2048 | 9 | **Heavy** (`ov>1:2950, ov>2:2950`) | MASK(0.5) / T | `map` (2.38MB), `shadeMultiply`, placeholders | Oversized off-shoulder/ribbed sweater | Gothic black velvet knit, Burgundy mohair knit, Noir fishnet-layered knit | No |
| `Body (merged)` | `N00_003_01_Bottoms_01_CLOTH` | 1106 | 1024x1024 | 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (948KB), `shadeMultiply`, placeholders | Asymmetric wrap mini-skirt + lace trim | Noir satin & Chantilly lace, Dark burgundy velvet wrap, Harness-belted leather wrap | No |
| `Body (merged)` | `N00_008_01_Shoes_01_CLOTH` | 1492 | 512x1024 | 4 | **Mirrored L/R** (`ov>1:3320, ov>2:0`) | MASK(0.5) / T | `map` (187KB), `shadeMultiply`, placeholders | Knee-high lace-up combat/platform boots | Fix failed `gothic_black_leather_boots_uv.png`; Oxblood patent leather, Velvet & silver buckle boots | No |
| `Body (merged)` | `N00_003_01_Tops_01_CLOTH` | 626 | 1024x1024 | 2 | None (`ov>1:0`) | MASK(0.5) / T | `map` (18KB empty), `shadeMultiply`, placeholders | Fitted crop tee / lace bralette top (`defaultHidden`) | Velvet corset-seamed crop, Burgundy satin plunge top, Sheer lace overlay top | No |
| `Body (merged)` | `N00_004_01_Tops_01_CLOTH` | 1296 | 1024x2048 | 2 | None (`ov>1:0`) | MASK(0.5) / T | `map` (36KB empty), `shadeMultiply`, placeholders | Tunic / mini-dress top (`defaultHidden`) | Gothic velvet tunic dress, Satin slip tunic, Lace-paneled alt tunic | No (or use new evening dress mesh for full length) |
| `Body (merged)` | `N00_001_03_Bottoms_01_CLOTH` | 700 | 1024x512 | 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (9KB empty), `shadeMultiply`, placeholders | Pleated mini-skirt (`defaultHidden`) | Black satin pleated skirt, Burgundy velvet pleated skirt | No |
| `Body (merged)` | `N00_001_02_Tops_01_CLOTH` | 19676 | 2048x2048 | 45 | **Severe** (`ov>1:3630, ov>2:2644`) | MASK(0.5) / T | `map` (72KB empty) | Unused/hidden VRoid hair-like cloth shell | Keep `defaultHidden` | No |
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH_02` | 43980 | 2048x2048 | 21 | **Severe** (`ov>1:3150, ov>2:3150`) | MASK(0.5) / T | `map` (72KB empty) | Unused high-poly shell (`hiddenMaterials`) | Keep hidden | No |
| `Body (merged)` | `N00_004_01_Shoes_01_CLOTH` | 3856 | 512x512 | 23 | **Severe** (`ov>1:3691, ov>2:2728`) | MASK(0.5) / T | `map` (5KB empty) | Secondary hidden low shoes (`defaultHidden`) | Keep `defaultHidden` | No |
| `Body (merged)` | `Accessory_GlassesLowFrame_01_MATCAP`, `Accessory_GlassesLowLens_01_MATCAP` | 220 / 78 | - | - | - | MASK / BLEND | `map`, `shadeMultiply`, `matcap` (35KB / 48KB) | Eyewear | Keep existing | No |

**New Geometry Targets for `Sylvia.vrm`:** Add toggleable **Structured Corset Bodice**, **Open-Back Slit Evening Dress**, **Sheer Thigh-High Stockings**, and **Leather Choker & Harness Straps** (`N00_901_*`–`N00_904_*`).

---

### 2. `model/Sylvia_bodysuit_pants.vrm`

UV inspection images: `viewer/out/uv-inspect/Sylvia_bodysuit_pants/<material>.png`
Original channels: `textures/vrm-layers/Sylvia_bodysuit_pants/layers.json`

| Mesh | Material | Tris | Tex Size | Islands | UV Overlap | Alpha / DS | Existing Channels | Supported Styles | New Texture Variants Recommended | New Geometry? |
|---|---|---:|---|---:|---|---|---|---|---|---|
| `Body (merged)` | `N00_000_00_Body_00_SKIN` | 10022 | 2048x2048 | 42 | None | MASK(0.5) / F | `map` (3.38MB), `shadeMultiply`, `normal` (2.89MB) | Base skin + baked dark briefs/stocking bands | Preserve base skin | Optional stockings overlay |
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH` | 1919 | 2048x2048 | 4 | None (`ov>1:0`) | MASK(0.5) / T | `map` (426KB), `shadeMultiply`, placeholders | Fitted bodysuit top + shoulder straps | Fix 3 failing legacy variants; Black lace & satin lingerie bodysuit, Latex-sheen nocturnal bodysuit, Burgundy velvet corset bodysuit | No |
| `Body (merged)` | `N00_011_03_Bottoms_01_CLOTH` | 4090 | 1024x1024 | 2 | None (`ov>1:0`) | MASK(0.5) / T | `map` (773KB), `shadeMultiply`, placeholders | Full-length tailored pants / joggers | Coated black leather-sheen trousers, Harness-strapped cargo pants, Deep wine satin wide-leg trousers | No |
| `Body (merged)` | `N00_006_01_Shoes_01_CLOTH` | 724 | 512x512 | 8 | **Mirrored L/R** (`ov>1:2042, ov>2:0`) | MASK(0.5) / T | `map` (142KB), `shadeMultiply`, placeholders | High-top lace-up sneakers | Fix failing legacy sneaker variants; Glossy black patent high-tops, Burgundy suede & silver eyelet kicks | No |

---

### 3. `model/Sylvia_bodysuit_skirt.vrm`

UV inspection images: `viewer/out/uv-inspect/Sylvia_bodysuit_skirt/<material>.png`
Original channels: `textures/vrm-layers/Sylvia_bodysuit_skirt/layers.json`

| Mesh | Material | Tris | Tex Size | Islands | UV Overlap | Alpha / DS | Existing Channels | Supported Styles | New Texture Variants Recommended | New Geometry? |
|---|---|---:|---|---:|---|---|---|---|---|---|
| `Body (merged)` | `N00_000_00_Body_00_SKIN` | 10022 | 2048x2048 | 42 | None | MASK(0.5) / F | `map` (2.38MB), `shadeMultiply`, `normal` (2.89MB) | Skin + baked Gothic lace briefs, choker & thigh-highs | Preserve base skin | No |
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH` | 1919 | 2048x2048 | 4 | None (`ov>1:0`) | MASK(0.5) / T | `map` (426KB), `shadeMultiply`, placeholders | Fitted bodysuit top | Fix failing `lingerie_black_lace_bodysuit.png` + `lilac`/`street`; Midnight silk & lace bodysuit, Latex-sheen corset bodysuit, Velvet embroidered bodysuit | No |
| `Body (merged)` | `N00_001_03_Bottoms_01_CLOTH_01` (outer) + `_02` (inner petticoat) | 700 + 627 | 1024x512 each | 1 + 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (133KB / 273KB), `shadeMultiply`, placeholders | **Two-material layered pleated skirt + lace petticoat** | Fix 1254x1254 aspect on `periwinkle`; Coordinated Black Velvet + Sheer Lace Petticoat, Satin Pleat + Silk Underskirt, Leather-Trimmed Alt Skirt | No |
| `Body (merged)` | `N00_006_01_Shoes_01_CLOTH` | 724 | 512x512 | 8 | **Mirrored L/R** (`ov>1:2042, ov>2:0`) | MASK(0.5) / T | `map` (142KB), `shadeMultiply`, placeholders | High-top sneakers | Fix `plum_ankle_sneakers_uv.png`; Gothic patent & lace high-tops, Crimson satin-lined kicks | No |

---

### 4. `model/Sylvia_casual.vrm`

UV inspection images: `viewer/out/uv-inspect/Sylvia_casual/<material>.png`
Original channels: `textures/vrm-layers/Sylvia_casual/layers.json`

| Mesh | Material | Tris | Tex Size | Islands | UV Overlap | Alpha / DS | Existing Channels | Supported Styles | New Texture Variants Recommended | New Geometry? |
|---|---|---:|---|---:|---|---|---|---|---|---|
| `Body (merged)` | `N00_003_01_Tops_01_CLOTH` | 469 | 1024x1024 | 2 | None (`ov>1:0`) | MASK(0.5) / T | `map` (230KB), `shadeMultiply`, placeholders | Fitted short crop tee | Seductive ribbed crop knit, Sheer-mesh paneled crop, Satin wrap-look crop top | No |
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH` | 1038 | 2048x2048 | 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (132KB), `shadeMultiply`, placeholders | **Inner sports/bralette crop cami** (currently 0 variants!) | Black Chantilly lace bralette, Silk champagne cami, Velvet strap bralette, Crimson satin innerwear | No |
| `Body (merged)` | `N00_011_03_Bottoms_01_CLOTH` | 4090 | 1024x1024 | 2 | None (`ov>1:0`) | MASK(0.5) / T | `map` (773KB), `shadeMultiply`, placeholders | Full trousers / wide denim | Coated faux-leather trousers, Distressed dark denim with fishnet cutouts, Velvet lounge trousers | No |
| `Body (merged)` | `N00_004_01_Shoes_01_CLOTH` | 712 | 512x512 | 8 | **Mirrored L/R** (`ov>1:1924, ov>2:0`) | MASK(0.5) / T | `map` (152KB), `shadeMultiply`, placeholders | Low-top sneakers | Fix `ivory_teal_sneakers_uv.png`; Black leather low-tops, Burgundy velvet/leather sneakers | No |

---

### 5. `model/Sylvia_casual_short.vrm`

UV inspection images: `viewer/out/uv-inspect/Sylvia_casual_short/<material>.png`
Original channels: `textures/vrm-layers/Sylvia_casual_short/layers.json`

| Mesh | Material | Tris | Tex Size | Islands | UV Overlap | Alpha / DS | Existing Channels | Supported Styles | New Texture Variants Recommended | New Geometry? |
|---|---|---:|---|---:|---|---|---|---|---|---|
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH_01` | 4 | 2048x2048 | 2 | Sliver (`uvCov:0%`) | MASK(0.5) / T | `map` (72KB empty) | 4-triangle artifact — ignore | Keep untouched | No |
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH_02` | 954 | 2048x2048 | 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (312KB), `shadeMultiply`, placeholders | Inner lace cami / bralette | Black silk & lace bralette, Deep wine satin cami, Ivory bridal-lace bralette | No |
| `Body (merged)` | `N00_003_01_Tops_01_CLOTH` | 459 | 1024x1024 | 2 | None (`ov>1:0`) | MASK(0.5) / T | `map` (472KB), `shadeMultiply`, placeholders | Off-shoulder cropped top | Noir sheer-sleeved off-shoulder knit, Crimson silk off-shoulder crop, Gothic lace-trimmed top | No |
| `Body (merged)` | `N00_001_02_Bottoms_01_CLOTH` | 555 | 1024x1024 | 2 | None (`ov>1:0`) | MASK(0.5) / T | `map` (169KB), `shadeMultiply`, placeholders | High-waisted fitted shorts + belt | Black leather belted shorts, Dark indigo lace-hem denim shorts, Velvet high-waist shorts | No |
| `Body (merged)` | `N00_006_01_Shoes_01_CLOTH` | 724 | 512x512 | 8 | **Mirrored L/R** (`ov>1:2042, ov>2:0`) | MASK(0.5) / T | `map` (142KB), `shadeMultiply`, placeholders | High-top sneakers | Fix `sky_canvas_high_tops_uv.png`; Black patent & silver stud high-tops, Wine suede high-tops | No |

---

### 6. `model/Sylvia_casual_skirt.vrm`

UV inspection images: `viewer/out/uv-inspect/Sylvia_casual_skirt/<material>.png`
Original channels: `textures/vrm-layers/Sylvia_casual_skirt/layers.json`

| Mesh | Material | Tris | Tex Size | Islands | UV Overlap | Alpha / DS | Existing Channels | Supported Styles | New Texture Variants Recommended | New Geometry? |
|---|---|---:|---|---:|---|---|---|---|---|---|
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH_01` | 4 | 2048x2048 | 2 | Sliver (`uvCov:0%`) | MASK(0.5) / T | `map` (72KB empty) | 4-triangle artifact — ignore | Keep untouched | No |
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH_02` | 954 | 2048x2048 | 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (312KB), `shadeMultiply`, placeholders | Inner cami / bralette | Black Chantilly lace cami, Burgundy silk cami, Charcoal sheer mesh bralette | No |
| `Body (merged)` | `N00_003_01_Tops_01_CLOTH` | 459 | 1024x1024 | 2 | None (`ov>1:0`) | MASK(0.5) / T | `map` (472KB), `shadeMultiply`, placeholders | Off-shoulder top | Deep plum velvet off-shoulder, Sheer-lace sleeve black top, Ivory silk off-shoulder | No |
| `Body (merged)` | `N00_002_04_Tops_01_CLOTH` | 264 | 2048x2048 | 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (243KB), `shadeMultiply`, placeholders | **Laced waist corset belt** | Burgundy satin & brass grommet corset, Black velvet embroidered corset, Glossy patent harness corset | No |
| `Body (merged)` | `N00_001_03_Bottoms_01_CLOTH_01` + `_02` | 560 + 560 | 1024x512 each | 1 + 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (80KB / 52KB), `shadeMultiply`, placeholders | **Two-material mini pleated skirt (`V:[0.483,0.980]`)** | Fix 1254x1254 aspect on `moss_floral_skirt_a/b`; Velvet + Lace double-layer mini skirt, Satin + Sheer mesh tier skirt | No |
| `Body (merged)` | `N00_004_01_Shoes_01_CLOTH` | 712 | 512x512 | 8 | **Mirrored L/R** (`ov>1:1924, ov>2:0`) | MASK(0.5) / T | `map` (152KB), `shadeMultiply`, placeholders | Low-top sneakers / Mary Janes | Fix `caramel_mary_janes_uv.png` + `navy_sky`; Gothic buckled Mary Janes, Glossy black leather low-tops | No |

---

### 7. `model/Sylvia_comfy.vrm`

UV inspection images: `viewer/out/uv-inspect/Sylvia_comfy/<material>.png`
Original channels: `textures/vrm-layers/Sylvia_comfy/layers.json`

| Mesh | Material | Tris | Tex Size | Islands | UV Overlap | Alpha / DS | Existing Channels | Supported Styles | New Texture Variants Recommended | New Geometry? |
|---|---|---:|---|---:|---|---|---|---|---|---|
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH_01` | 4 | 2048x2048 | 2 | Sliver (`uvCov:0%`) | MASK(0.5) / T | `map` (72KB empty) | 4-triangle artifact — ignore | Keep untouched | No |
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH_02` | 954 | 2048x2048 | 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (312KB), `shadeMultiply`, placeholders | **Lace lingerie cami / bralette** | Fix `lavender`/`street` layout similarity; Black Chantilly lace bralette, Midnight velvet & ribbon cami, Rose-silk sheer-trim cami | No |
| `Body (merged)` | `N00_001_02_Bottoms_01_CLOTH` | 558 | 1024x1024 | 4 | None (`ov>1:0`) | MASK(0.5) / T | `map` (31KB), `shadeMultiply`, placeholders | **Satin/lace lounge shorts** | Black satin & lace-hem lingerie shorts, Deep burgundy silk tap shorts, Sheer-paneled boudoir shorts | No |
| `Body (merged)` | `N00_006_01_Shoes_01_CLOTH` | 724 | 512x512 | 8 | **Mirrored L/R** (`ov>1:2042, ov>2:0`) | MASK(0.5) / T | `map` (142KB), `shadeMultiply`, placeholders | High-top sneakers | Fix `lilac_house_sneakers_uv.png`; Soft velvet lounge sneakers, Noir satin-ribbon high-tops | No |

---

### 8. `model/Sylvia_dress_jacket.vrm`

UV inspection images: `viewer/out/uv-inspect/Sylvia_dress_jacket/<material>.png`
Original channels: `textures/vrm-layers/Sylvia_dress_jacket/layers.json`

| Mesh | Material | Tris | Tex Size | Islands | UV Overlap | Alpha / DS | Existing Channels | Supported Styles | New Texture Variants Recommended | New Geometry? |
|---|---|---:|---|---:|---|---|---|---|---|---|
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH_01` | 4 | 2048x2048 | 2 | Sliver (`uvCov:0%`) | MASK(0.5) / T | `map` (72KB empty) | 4-triangle artifact — ignore | Keep untouched | No |
| `Body (merged)` | `N00_005_01_Tops_01_CLOTH` | 1958 | 2048x2048 | 6 | None (`ov>1:0`) | MASK(0.5) / T | `map` (2.24MB), `shadeMultiply`, placeholders | Tailored cropped jacket / corset-laced blazer | Dark burgundy velvet evening blazer, Glossy black leather moto-corset jacket, Embroidered brocade jacket | No |
| `Body (merged)` | `N00_002_01_Tops_01_CLOTH` | 1101 | 2048x2048 | 4 | None (`ov>1:0`) | MASK(0.5) / T | `map` (2.02MB), `shadeMultiply`, placeholders | Inner corset blouse + scalloped peplum | Deep crimson satin evening bodice, Black Chantilly lace & silk corset blouse, Midnight emerald silk bodice | No |
| `Body (merged)` | `N00_010_01_Onepiece_00_CLOTH_03` | 245 | 2048x2048 | 7 | None (`ov>1:0`) | MASK(0.5) / T | `map` (186KB), `shadeMultiply`, placeholders | **Neck ribbon / choker bow** | Black velvet & silver-charm ribbon, Burgundy silk evening bow, Lace choker ribbon | No |
| `Body (merged)` | `N00_001_03_Bottoms_01_CLOTH_01` + `_02` | 700 + 627 | 1024x512 each | 1 + 1 | None (`ov>1:0`) | MASK(0.5) / T | `map` (119KB / 273KB), `shadeMultiply`, placeholders | **Two-material layered evening/pleated skirt + lace petticoat** | Fix 1254x1254 aspect on `charcoal_plaid_skirt_a/b`; Coordinated Midnight Velvet + Lace Petticoat, Emerald Silk + Black Tulle Petticoat | No |
| `Body (merged)` | `N00_004_01_Shoes_01_CLOTH` | 712 | 512x512 | 8 | **Mirrored L/R** (`ov>1:1924, ov>2:0`) | MASK(0.5) / T | `map` (152KB), `shadeMultiply`, placeholders | Low-top shoes / ankle boots | Fix `plum_ankle_boots_uv.png` + `navy_gold`; Glossy black patent evening ankle shoes, Oxblood satin-laced shoes | No |

---

### 9. `model/Sylvia_hoodie.vrm`

UV inspection images: `viewer/out/uv-inspect/Sylvia_hoodie/<material>.png`
Original channels: `textures/vrm-layers/Sylvia_hoodie/layers.json`

| Mesh | Material | Tris | Tex Size | Islands | UV Overlap | Alpha / DS | Existing Channels | Supported Styles | New Texture Variants Recommended | New Geometry? |
|---|---|---:|---|---:|---|---|---|---|---|---|
| `Body (merged)` | `N00_000_00_Body_00_SKIN` | 7638 | 2048x2048 | 47 | None | MASK(0.5) / F | `map` (3.63MB), `shadeMultiply`, `normal` (2.89MB) | Distinct reduced-poly body mesh under hoodie | Preserve base skin | No |
| `Body (merged)` | `N00_005_01_Tops_01_CLOTH` | 3016 | 2048x2048 | 9 | None (`ov>1:0`) | MASK(0.5) / T | `map` (3.14MB), `shadeMultiply`, placeholders | Oversized hoodie with hood, pocket, drawstrings | Black velvet luxury oversized hoodie, Fishnet/mesh-paneled alt hoodie, Deep burgundy fleece off-hours hoodie | No |
| `Body (merged)` | `N00_001_02_Bottoms_01_CLOTH` | 555 | 1024x1024 | 2 | None (`ov>1:0`) | MASK(0.5) / T | `map` (176KB), `shadeMultiply`, placeholders | Fitted street shorts + belt | Leather-trimmed black shorts, Dark denim lace-hem shorts, Velvet lounge shorts | No |
| `Body (merged)` | `N00_004_01_Shoes_01_CLOTH` | 712 | 512x512 | 8 | **Mirrored L/R** (`ov>1:1924, ov>2:0`) | MASK(0.5) / T | `map` (152KB), `shadeMultiply`, placeholders | Low-top sneakers | Fix `forest_street_sneakers_uv.png` + `berry_cream`; Black leather & gunmetal sneakers, Wine suede street kicks | No |

---

## Cross-Model UV Compatibility Matrix

Never share textures without verifying identical UV topology:

- **Tops `N00_003_01_Tops_01_CLOTH`:** `Sylvia_casual_short` and `Sylvia_casual_skirt` share identical UV bounds (`U:[0.118,0.882], V:[0.063,0.993]`, 459 tris). `Sylvia` (626 tris) and `Sylvia_casual` (469 tris) are **different** UV layouts — never cross-share.
- **Cami `N00_010_01_Onepiece_00_CLOTH_02`:** `Sylvia_casual_short`, `Sylvia_casual_skirt`, and `Sylvia_comfy` share identical UV layout (`954 tris, U:[0.242,0.758], V:[0.096,0.338]`). `Sylvia_casual` (`N00_010_01_Onepiece_00_CLOTH`, 1038 tris) is distinct.
- **Bodysuit `N00_010_01_Onepiece_00_CLOTH`:** `Sylvia_bodysuit_pants` and `Sylvia_bodysuit_skirt` share identical UV layout (`1919 tris, 4 islands`).
- **Two-Panel Skirt `N00_001_03_Bottoms_01_CLOTH_01/_02`:** `Sylvia_bodysuit_skirt` and `Sylvia_dress_jacket` share full-height UVs (`700/627 tris, V:[0.032,0.980]`), whereas `Sylvia_casual_skirt` uses half-height mini-skirt UVs (`560/560 tris, V:[0.483,0.980]`).
- **Shorts `N00_001_02_Bottoms_01_CLOTH`:** `Sylvia_casual_short` and `Sylvia_hoodie` share `555 tris, 2 islands`; `Sylvia_comfy` uses a separate `558 tris, 4 islands` lounge shorts UV.
- **Shoes:** `N00_008_01` (Sylvia boots, `512x1024`), `N00_006_01` (high-tops, `512x512` on `bodysuit_pants`, `bodysuit_skirt`, `casual_short`, `comfy`), and `N00_004_01` (low sneakers, `512x512` on `casual`, `casual_skirt`, `dress_jacket`, `hoodie`). Every shoe material mirrors left/right UVs.
