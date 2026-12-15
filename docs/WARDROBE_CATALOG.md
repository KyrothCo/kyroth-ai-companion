# Advanced Sensual Wardrobe Design Catalog

Coordinated adult fashion collections across all nine VRM models (`Sylvia.vrm` + 8 variants), pairing realistic manufactured fabric textures (`map`), surface relief (`normalMap`), and tuned shader finishes (`sylToon`).

---

## Collection Overview

| Collection | Code | Aesthetic & Palette | Signature Materials |
|---|---|---|---|
| **A. Gothic Seduction** | `gothic` | Obsidian `#141318`, Oxblood `#5e1422`, Silver `#c6cbd4`, Deep Plum `#2d162c` | Crushed Velvet, Chantilly Lace, Calfskin Leather, Silver Hardware, Brocade Embroidery |
| **B. Elegant Lingerie-Inspired** | `lingerie` | Midnight Black `#151419`, Champagne `#decab8`, Rosewood `#b0727a`, Crimson `#6b1829` | Silk Satin, Sheer Mesh/Tulle, Floral Lace Scallops, Satin Ribbon Piping |
| **C. Dark Alternative** | `alt` | Pitch Black `#111115`, Charcoal `#292a32`, Gunmetal `#8e94a0`, Wine `#4e1524` | Patent/Latex-Sheen, Fishnet Panels, Buckled Harness Straps, Distressed Denim |
| **D. Luxury Eveningwear** | `evening` | Velvet Noir `#131217`, Deep Emerald `#13382c`, Bordeaux `#591324`, Champagne Gold `#cbb282` | Bias-Cut Silk Satin, Velvet, Raised Gold/Silver Embroidery, Sheer Tulle |
| **E. Casual Seductive** | `casual` | Espresso `#2e2022`, Charcoal `#2f3038`, Blush Silk `#d4a8ae`, Bone `#ded8ce` | Fine Ribbed Knitwear, Soft Cotton Jersey, Coated Denim, French Terry |

---

## Model-by-Model Outfit Matrix

### 1. `Sylvia.vrm` (Flagship + New 3D Geometry)
- **Existing Meshes:**
  - `N00_002_01_Tops_01_CLOTH_01` (Sweater): Gothic Velvet Knit, Burgundy Mohair Knit, Sheer-Mesh Paneled Noir Knit
  - `N00_003_01_Tops_01_CLOTH` (Crop Top): Gothic Velvet Corset-Seamed Crop, Burgundy Satin Plunge Crop, Black Chantilly Lace Crop, Champagne Silk Camisole Crop
  - `N00_004_01_Tops_01_CLOTH` (Long Tunic): Gothic Velvet Mini-Dress Tunic, Noir Latex-Trimmed Tunic, Bordeaux Satin Slip Tunic
  - `N00_003_01_Bottoms_01_CLOTH` (Wrap Skirt): Noir Satin & Chantilly Lace Wrap, Dark Burgundy Velvet Wrap, Alt Buckled Leather & Fishnet Wrap, Emerald Silk Evening Wrap
  - `N00_001_03_Bottoms_01_CLOTH` (Pleated Skirt): Noir Satin Pleated Skirt, Burgundy Velvet Pleated Skirt
  - `N00_008_01_Shoes_01_CLOTH` (Knee Boots): Gothic Black Leather & Silver Buckle Boots (replaces broken map), Glossy Patent Latex Knee Boots, Oxblood Velvet-Laced Boots
- **New 3D Skinned Garment Geometry:**
  - `N00_901_01_Tops_01_CLOTH` (**Sculpted Bustier Corset**): Black Velvet & Silver Boning, Dark Burgundy Satin Corset, Black Chantilly Lace Corset, Midnight Purple Satin Corset, Glossy Black Patent Corset
  - `N00_902_01_EveningGown_01_CLOTH` (**Open-Back Thigh-Slit Evening Gown**): Bordeaux Silk Satin Gown, Midnight Obsidian Velvet Gown, Emerald Silk & Gold Embroidery Gown, Black Lace-Over-Champagne Gown
  - `N00_903_01_Bottoms_01_CLOTH` (**Thigh-High Stockings & Garters**): Sheer Black Nylon & Lace Top, Gothic Fishnet & Garter Bands, Burgundy Velvet-Cuff Stockings
  - `N00_904_01_Accessory_01_CLOTH` (**Choker Collar & Harness Straps**): Black Leather & Silver O-Ring, Oxblood Velvet & Gold Charm, Glossy Patent Studded Harness

### 2. `Sylvia_bodysuit_pants.vrm`
- `N00_010_01_Onepiece_00_CLOTH` (Bodysuit): Black Lace & Satin Lingerie Bodysuit, Glossy Black Latex-Sheen Bodysuit, Deep Burgundy Velvet Corset Bodysuit, Midnight Silk Plunge Bodysuit
- `N00_011_03_Bottoms_01_CLOTH` (Trousers): Coated Black Leather-Sheen Trousers, Alt Harness-Strapped Cargo Pants, Deep Wine Satin Tailored Trousers
- `N00_006_01_Shoes_01_CLOTH` (High-Tops): Glossy Patent Noir High-Tops, Oxblood Suede & Silver Eyelet High-Tops

### 3. `Sylvia_bodysuit_skirt.vrm`
- `N00_010_01_Onepiece_00_CLOTH` (Bodysuit): Black Chantilly Lace Lingerie Bodysuit (fixes failed map), Noir Latex-Sheen Bodysuit, Bordeaux Velvet Embroidered Bodysuit
- `N00_001_03_Bottoms_01_CLOTH_01` + `_02` (Outer Skirt + Lace Petticoat): Coordinated Gothic Velvet + Lace Petticoat, Bordeaux Satin + Black Tulle Petticoat, Alt Leather-Trimmed + Fishnet Petticoat
- `N00_006_01_Shoes_01_CLOTH` (High-Tops): Gothic Patent Noir High-Tops, Crimson Satin-Trimmed High-Tops

### 4. `Sylvia_casual.vrm`
- `N00_003_01_Tops_01_CLOTH` (Crop Tee): Sheer-Mesh Paneled Noir Crop, Seductive Ribbed Burgundy Crop, Satin Wrap-Look Espresso Crop
- `N00_010_01_Onepiece_00_CLOTH` (Inner Bralette — previously 0 variants!): Black Chantilly Lace Bralette, Champagne Silk Lingerie Bralette, Burgundy Velvet Strap Bralette, Noir Satin & Mesh Bralette
- `N00_011_03_Bottoms_01_CLOTH` (Trousers): Coated Black Faux-Leather Pants, Distressed Dark Denim with Fishnet Panels, Deep Plum Velvet Trousers
- `N00_004_01_Shoes_01_CLOTH` (Sneakers): Black Calfskin Low-Tops, Burgundy Velvet & Leather Sneakers

### 5. `Sylvia_casual_short.vrm`
- `N00_010_01_Onepiece_00_CLOTH_02` (Inner Cami): Black Chantilly Lace Cami, Deep Wine Satin Cami, Midnight Velvet Lace-Trim Cami
- `N00_003_01_Tops_01_CLOTH` (Off-Shoulder Crop): Sheer-Sleeved Black Knit Off-Shoulder, Crimson Silk Off-Shoulder Crop, Gothic Lace-Hemmed Off-Shoulder
- `N00_001_02_Bottoms_01_CLOTH` (Shorts): Black Leather Belted Shorts, Dark Denim Lace-Hem Shorts, Velvet High-Waist Shorts
- `N00_006_01_Shoes_01_CLOTH` (High-Tops): Glossy Black Patent High-Tops, Burgundy Suede High-Tops

### 6. `Sylvia_casual_skirt.vrm`
- `N00_010_01_Onepiece_00_CLOTH_02` (Inner Cami): Black Chantilly Lace Cami, Bordeaux Silk Cami
- `N00_003_01_Tops_01_CLOTH` (Off-Shoulder Top): Deep Plum Velvet Off-Shoulder, Sheer-Mesh Sleeve Noir Top
- `N00_002_04_Tops_01_CLOTH` (Waist Corset): Burgundy Satin & Brass Grommet Corset, Black Velvet Embroidered Corset, Glossy Patent Harness Corset
- `N00_001_03_Bottoms_01_CLOTH_01` + `_02` (Mini Layered Skirt): Gothic Velvet + Lace Tier Mini, Burgundy Satin + Sheer Tulle Tier Mini, Alt Leather + Fishnet Tier Mini
- `N00_004_01_Shoes_01_CLOTH` (Shoes): Gothic Buckled Black Mary Janes, Glossy Patent Low-Tops

### 7. `Sylvia_comfy.vrm`
- `N00_010_01_Onepiece_00_CLOTH_02` (Lingerie Cami): Black Chantilly Lace Bralette, Deep Wine Silk & Ribbon Cami, Charcoal Sheer-Mesh Lounge Cami
- `N00_001_02_Bottoms_01_CLOTH` (Lounge Shorts): Black Satin & Lace-Trim Boudoir Shorts, Deep Burgundy Silk Tap Shorts, Sheer-Paneled Velvet Shorts
- `N00_006_01_Shoes_01_CLOTH` (High-Tops): Noir Velvet Lounge High-Tops, Bordeaux Satin-Trim High-Tops

### 8. `Sylvia_dress_jacket.vrm`
- `N00_005_01_Tops_01_CLOTH` (Tailored Jacket): Burgundy Velvet Evening Blazer, Glossy Black Leather Moto-Corset Jacket, Midnight Brocade Embroidered Jacket
- `N00_002_01_Tops_01_CLOTH` (Corset Blouse): Deep Crimson Satin Evening Bodice, Black Chantilly Lace & Silk Corset Blouse, Emerald Silk Evening Bodice
- `N00_010_01_Onepiece_00_CLOTH_03` (Neck Ribbon): Black Velvet & Silver-Charm Choker Bow, Bordeaux Silk Evening Ribbon, Chantilly Lace Collar Ribbon
- `N00_001_03_Bottoms_01_CLOTH_01` + `_02` (Evening Skirt + Petticoat): Emerald Silk + Black Tulle Petticoat, Midnight Velvet + Chantilly Lace Petticoat
- `N00_004_01_Shoes_01_CLOTH` (Shoes): Glossy Black Patent Evening Shoes, Oxblood Satin-Laced Ankle Shoes

### 9. `Sylvia_hoodie.vrm`
- `N00_005_01_Tops_01_CLOTH` (Oversized Hoodie): Black Crushed Velvet Luxury Hoodie, Alt Fishnet-Paneled Noir Hoodie, Deep Burgundy Off-Hours Fleece Hoodie
- `N00_001_02_Bottoms_01_CLOTH` (Shorts): Black Leather-Trimmed Shorts, Dark Denim Lace-Hem Shorts, Velvet Lounge Shorts
- `N00_004_01_Shoes_01_CLOTH` (Sneakers): Black Leather & Gunmetal Low-Tops, Wine Suede Street Sneakers
