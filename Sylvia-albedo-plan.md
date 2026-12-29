# Sylvia wardrobe and albedo plan

Scope covers the nine local VRMs and their viewer controls. Footwear is deferred. This is an inventory and production plan only.

## Production order

1. **Map the surfaces.** Preserve original files. Record UV channels, alpha, material IDs, mesh sharing and texture color space. Check each cut with a numbered UV grid. Give generated panels without UVs continuous coordinates, with seams at the sides or back. Keep the existing silhouettes, skin weights and expressions.
2. **Pilot on Comfy and Hoodie.** Start with Papillon, Riot and Orbit plus the Feathered hair cut. Use ImageGen to paint complete UV-aligned albedos with seams, cloth, motifs and highlights in the image. Review the tartan join, butterfly symmetry, hair roots and cropped hoodie before expanding.
3. **Finish the shared sets.** Do sleepwear, daywear and evening looks, then Midnight and Siren. Keep translucent material opacity separate from RGB. Replace procedural plaid, lace color, weave and vertex tint for converted pieces. Do not multiply the generated image by a second design or bake in scene lighting.
4. **Complete the model-specific collections.** Work through Knits, Rave, Runway and the original catalog below. Reuse maps only for equivalent UVs and artwork. Keep original choices available.
5. **Separate underwear and hosiery from skin.** The current controls paint onto the body atlas. Use fitted, independently selectable surfaces with dedicated UVs and complete generated albedos. Check clearances, hiding under clothing and all original/off settings. Preserve the Hoodie bra exception.
6. **Finish hair and accessories.** Group compatible cuts by UV layout. Generate full root-to-tip maps per distinct colorway, including a separate back check. Preserve cutout edges. Keep lens transparency and face controls independent. Treat skin, face and tattoos as a separate optional pass.
7. **Verify and package.** Bind each generated image directly as the sRGB base color. Check neutral white and dark backgrounds, front, rear, profiles and three-quarter views, plus walking, sitting, arm raises and head turns. Check material switching, lip sync, exported VRM reload, mobile memory and loading against the original. Test one set before batch conversion.

## Shared viewer outfits

The 13 named presets below plus Midnight and Siren are shared designs. Hoodie has a cropped sleeve layer on the newer presets.


### Y2K

- **Papillon** — Butterfly bustier and low-rise indigo shorts
- **Riot** — Black pointed corset and layered cherry tartan
- **Orbit** — Ice blue cutout mini and silver star

### Sleepwear and lingerie

- **Rosette** — Berry corset and scalloped lace
- **Moonlight** — Violet split nightie with lined shorts
- **Truffle** — Plum wrap set with champagne trim

### Daywear and date night

- **Riviera** — Blue twist top and ivory skort
- **Olive** — Sage pointed top and charcoal crossover shorts
- **Soiree** — Black sweetheart dress with a contrast neckline
- **Dollface** — Dusty rose sweetheart knit and charcoal pleats
- **Vesper** — Merlot open-back mini dress
- **Voltage** — Black bandeau and low-rise denim shorts
- **Eclipse** — Ivory asymmetric knit and espresso skirt

### Clubwear

- **Midnight** — Crossed halter, pleated mini and detached sleeves
- **Siren** — Asymmetric top, single sleeve and shorts

## Model-specific viewer outfits

| VRM | Knits | Rave | Runway |
|---|---|---|---|
| Sylvia | Smoke cable | Tartan crush | Midnight corsage |
| Sylvia_bodysuit_pants | Pink noise | Afterhours | Eclipse unitard |
| Sylvia_bodysuit_skirt | Nightfall | Cherry bomb | Violet cascade |
| Sylvia_casual_short | Strawberry milk | Strobe | Cutaway sprint |
| Sylvia_casual_skirt | Black cherry | Static | Pearl wrap |
| Sylvia_casual | Charcoal wrap | Blackout | Obsidian cross |
| Sylvia_comfy | Cloud nine | Candy riot | Sage ballet |
| Sylvia_dress_jacket | Moonlight | Redline | Cathedral train |
| Sylvia_hoodie | Sugar rush | Bass drop | Storm bolero |

## Underwear, legwear and body details

Original remains a choice where available. Braless, Bare and None are states, not extra textures. Underwear also supports Match outfit, Ink, Ivory, Plum, Sage, Navy and Mocha.

- **bras** — Bandeau, Balconette, Triangle, Halter, Sport, Keyhole, Longline, Wrap, Strappy, Sweetheart
- **briefs** — Classic, Hipster, High rise, High leg, V front, Double hip, Boyshort, Scallop, Cross hip, Retro
- **tattoos** — None, Ornament, Crescent, Butterfly, Stars, Botanical, Moth, Lotus
- **hosiery** — Bare, Ankle, Crew, Knee, Over knee, Thigh, Lace top, Sheer, Stripe
- **placements** — Waist, Collarbone, Hip, Thigh, Forearm, Back

## Hair and accessories

- **Cuts** — Original, Bob (except Hoodie), Feathered, Curtain, Pixie, Short Wolf, Slant Bob, Tucked
- **Colors** — Original, Onyx, Black, Midnight, Espresso, Raven, Honey, Rose, Lilac, Silver, Pearl, Sakura, Copper, Merlot, Denim, Mint
- **Highlights** — Matte, Silk, Pearl, Rose gold
- **Glasses** — Original, None, Gold round, Cat eye

## Optional face controls

- **Pupils** — Star, Round, Cat, Heart
- **makeup** — Idol rose, Idol peach, Soft mauve
- **iris** — Black, Obsidian, Midnight, Coffee, Jadeite, Brown, Hazel, Amber, Jade, Olive, Ice, Ocean, Teal, Violet, Lilac, Slate, Graphite
- **brow** — Black, Charcoal, Espresso, Onyx, Brown, Taupe, Ash, Auburn, Blonde, Lilac, Silver
- **liner** — Black, Charcoal, Espresso, Onyx, Brown, Taupe, Ash, Auburn, Plum, Navy
- **lips** — Black cherry, Mulberry, Latte, Nude, Peach, Rose, Mauve, Berry, Coral, Plum, Cocoa

## Embedded materials and catalog variants

Each row is a material slot, not necessarily a separate garment. Hidden rows are retained for audit. Catalog names come from wardrobe.json. A dash means no catalog variant. Footwear omitted.

### Sylvia.vrm

| Material | Initial state | Catalog variants |
|---|---|---|
| Accessory_GlassesLowFrame_01_MATCAP | Available | — |
| Accessory_GlassesLowLens_01_MATCAP | Available | — |
| N00_001_02_Tops_01_CLOTH | Hidden by default | — |
| N00_010_01_Onepiece_00_CLOTH_02 | Excluded | — |
| N00_002_01_Tops_01_CLOTH_01 | Available | Bordeaux · velvet, Autumn · Wine cable knit |
| N00_003_01_Bottoms_01_CLOTH | Available | Bordeaux · satin |
| N00_001_03_Bottoms_01_CLOTH | Hidden by default | Seoul · Wrap mini, Atelier · Gilded scallop skirt, Noir · Pleated skirt, Gothic · Pleated skirt, Soft · Pleated skirt |
| N00_004_01_Tops_01_CLOTH | Hidden by default | Atelier · Ivory bolero |
| N00_003_01_Tops_01_CLOTH | Hidden by default | Seoul · Bias knit, Noir · Bandeau, Gothic · Pointed bodice, Soft · Bardot knit |

### Sylvia_bodysuit_pants.vrm

| Material | Initial state | Catalog variants |
|---|---|---|
| Accessory_GlassesLowFrame_01_MATCAP | Available | — |
| Accessory_GlassesLowLens_01_MATCAP | Available | — |
| N00_010_01_Onepiece_00_CLOTH | Available | Gunmetal · satin, Seoul · Satin body, Noir · Bodysuit, Gothic · Bodysuit, Soft · Bodysuit, Autumn · Noir merino |
| N00_011_03_Bottoms_01_CLOTH | Available | Gunmetal · leather, Seoul · Suit trousers, Atelier · Cargo track trousers, Noir · Wide leg, Gothic · Wide leg, Soft · Tailored shorts, Autumn · Faded denim |

### Sylvia_bodysuit_skirt.vrm

| Material | Initial state | Catalog variants |
|---|---|---|
| Accessory_GlassesLowFrame_01_MATCAP | Available | — |
| Accessory_GlassesLowLens_01_MATCAP | Available | — |
| N00_010_01_Onepiece_00_CLOTH | Available | Rosewood · satin, Seoul · Satin body, Noir · Bodysuit, Gothic · Bodysuit, Soft · Bodysuit, Autumn · Noir merino |
| N00_001_03_Bottoms_01_CLOTH_01 | Available | Rosewood · velvet, Seoul · Wrap mini, Noir · Pleated skirt, Gothic · Pleated skirt, Soft · Pleated skirt |
| N00_001_03_Bottoms_01_CLOTH_02 | Available | Rosewood · lace, Seoul · Lace tier, Atelier · Rose petal underskirt, Noir · Lace slip, Gothic · Lace slip, Soft · Lace slip |

### Sylvia_casual_short.vrm

| Material | Initial state | Catalog variants |
|---|---|---|
| N00_010_01_Onepiece_00_CLOTH_01 | Available | — |
| Accessory_GlassesLowFrame_01_MATCAP | Available | — |
| Accessory_GlassesLowLens_01_MATCAP | Available | — |
| N00_003_01_Tops_01_CLOTH | Available | Crimson · rib, Seoul · Bias knit, Noir · Slant crop, Gothic · Lace shrug, Soft · Cropped cardigan, Autumn · Olive ribbon |
| N00_001_02_Bottoms_01_CLOTH | Available | Crimson · denim, Seoul · Hot pants, Atelier · Varsity shorts, Noir · Shorts, Gothic · Shorts, Soft · Shorts |
| N00_010_01_Onepiece_00_CLOTH_02 | Available | Crimson · rib, Seoul · Cami, Noir · Camisole, Gothic · Camisole, Soft · Camisole, Autumn · Midnight rib |

### Sylvia_casual_skirt.vrm

| Material | Initial state | Catalog variants |
|---|---|---|
| N00_010_01_Onepiece_00_CLOTH_01 | Available | — |
| Accessory_GlassesLowFrame_01_MATCAP | Available | — |
| Accessory_GlassesLowLens_01_MATCAP | Available | — |
| N00_001_03_Bottoms_01_CLOTH_01 | Available | Damson · satin, Seoul · Wrap mini, Noir · Pleated skirt, Gothic · Pleated skirt, Soft · Pleated skirt |
| N00_003_01_Tops_01_CLOTH | Available | Damson · velvet, Seoul · Bias knit, Noir · Bralette, Gothic · Corset blouse, Soft · Bias wrap, Autumn · Cocoa cable knit |
| N00_001_03_Bottoms_01_CLOTH_02 | Available | Damson · lace, Seoul · Lace tier, Atelier · Lace petticoat, Noir · Lace slip, Gothic · Lace slip, Soft · Lace slip |
| N00_002_04_Tops_01_CLOTH | Available | Damson · leather, Seoul · Waist cincher, Noir · Corset, Gothic · Corset, Soft · Corset |
| N00_010_01_Onepiece_00_CLOTH_02 | Available | Damson · velvet, Seoul · Cami, Noir · Camisole, Gothic · Camisole, Soft · Camisole, Autumn · Midnight rib |

### Sylvia_casual.vrm

| Material | Initial state | Catalog variants |
|---|---|---|
| Accessory_GlassesLowFrame_01_MATCAP | Available | — |
| Accessory_GlassesLowLens_01_MATCAP | Available | — |
| N00_010_01_Onepiece_00_CLOTH | Available | — |
| N00_011_03_Bottoms_01_CLOTH | Available | Espresso · denim, Seoul · Suit trousers, Noir · City shorts, Gothic · Wide leg, Soft · Wide leg, Autumn · Faded denim |
| N00_003_01_Tops_01_CLOTH | Available | Espresso · rib, Seoul · Bias knit, Atelier · Sailor blouse, Noir · One shoulder, Gothic · V-neck shell, Soft · Boatneck, Autumn · Chestnut knit |

### Sylvia_comfy.vrm

| Material | Initial state | Catalog variants |
|---|---|---|
| N00_010_01_Onepiece_00_CLOTH_01 | Available | — |
| Accessory_GlassesLowFrame_01_MATCAP | Available | — |
| Accessory_GlassesLowLens_01_MATCAP | Available | — |
| N00_001_02_Bottoms_01_CLOTH | Available | Blush · satin, Seoul · Hot pants, Atelier · Petal bloomers, Noir · Shorts, Gothic · Shorts, Soft · Shorts |
| N00_010_01_Onepiece_00_CLOTH_02 | Available | Blush · cotton, Seoul · Cami, Noir · Strappy cami, Gothic · Satin cami, Soft · Ivory cami, Autumn · Midnight rib |

### Sylvia_dress_jacket.vrm

| Material | Initial state | Catalog variants |
|---|---|---|
| Accessory_GlassesLowFrame_01_MATCAP | Available | — |
| Accessory_GlassesLowLens_01_MATCAP | Available | — |
| N00_010_01_Onepiece_00_CLOTH_01 | Available | — |
| N00_001_03_Bottoms_01_CLOTH_01 | Available | Emerald · satin, Seoul · Wrap mini, Noir · Pleated skirt, Gothic · Pleated skirt, Soft · Pleated skirt |
| N00_001_03_Bottoms_01_CLOTH_02 | Available | Emerald · lace, Seoul · Lace tier, Noir · Lace slip, Gothic · Lace slip, Soft · Lace slip |
| N00_010_01_Onepiece_00_CLOTH_03 | Available | Emerald · leather, Seoul · Silk bow, Noir · Satin ribbon, Gothic · Satin ribbon, Soft · Satin ribbon |
| N00_002_01_Tops_01_CLOTH | Available | Emerald · satin, Seoul · Blouse, Noir · Bustier, Gothic · High collar, Soft · Scoop blouse |
| N00_005_01_Tops_01_CLOTH | Available | Emerald · velvet, Seoul · Short blazer, Atelier · Brocade tailcoat, Noir · Bolero, Gothic · Bolero, Soft · Bolero, Autumn · Mocha check |

### Sylvia_hoodie.vrm

| Material | Initial state | Catalog variants |
|---|---|---|
| N00_001_02_Bottoms_01_CLOTH | Available | After hours · denim, Seoul · Hot pants, Atelier · Racing shorts, Noir · Shorts, Gothic · Shorts, Soft · Shorts |
| N00_005_01_Tops_01_CLOTH | Available | After hours · terry, Seoul · Zip hoodie, Noir · Hooded knit, Gothic · Hooded knit, Soft · Hooded knit, Autumn · Oat knit |
