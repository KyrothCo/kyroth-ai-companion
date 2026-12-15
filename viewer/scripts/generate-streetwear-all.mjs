#!/usr/bin/env node
/**
 * Generates modern streetwear textures for all 9 Sylvia VRM models using Sharp,
 * composes them onto each material's exact UV mask, and registers them in wardrobe.json.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const ROOT = path.resolve(import.meta.dirname, "../..");
const MASK_ROOT = path.join(ROOT, "viewer/out/uv-mask");
const WARDROBE_PATH = path.join(ROOT, "wardrobe.json");

const STYLES = {
  charcoal_denim: { base: "#2b2e33", weave: "#3a3e45", stitch: "#c89d54", kind: "denim" },
  washed_indigo: { base: "#24344d", weave: "#33496b", stitch: "#d4a65a", kind: "denim" },
  olive_cargo: { base: "#3a4232", weave: "#49533f", stitch: "#23281e", kind: "cargo" },
  cream_ribbed: { base: "#e6dfd3", weave: "#d6cebf", stitch: "#b8ae9e", kind: "ribbed" },
  noir_fleece: { base: "#1c1d21", weave: "#27292f", stitch: "#4a4d57", kind: "fleece" },
  burgundy_street: { base: "#591d2b", weave: "#6e2536", stitch: "#2b0d14", kind: "ribbed" },
};

function makeFabricSvg(w, h, style, garmentType) {
  const { base, weave, stitch } = STYLES[style];
  const lines = [];

  // Subtle fabric weave / ribbing
  const step = style === "ribbed" ? 6 : 8;
  for (let x = 0; x < w; x += step) {
    lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${weave}" stroke-opacity="0.35" stroke-width="2"/>`);
  }
  if (STYLES[style].kind === "denim" || STYLES[style].kind === "cargo") {
    for (let y = 0; y < h; y += 10) {
      lines.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${weave}" stroke-opacity="0.22" stroke-width="1.5"/>`);
    }
  }

  // Garment-specific streetwear construction details
  const details = [];
  if (garmentType === "bottoms") {
    const wb = Math.round(h * 0.08);
    details.push(
      `<rect x="0" y="0" width="${w}" height="${wb}" fill="rgba(0,0,0,0.22)"/>`,
      `<line x1="0" y1="${wb}" x2="${w}" y2="${wb}" stroke="${stitch}" stroke-width="2.5" stroke-dasharray="7,4"/>`,
      `<line x1="0" y1="${Math.round(h * 0.92)}" x2="${w}" y2="${Math.round(h * 0.92)}" stroke="${stitch}" stroke-width="2.5" stroke-dasharray="7,4"/>`,
      `<line x1="${Math.round(w * 0.25)}" y1="${wb}" x2="${Math.round(w * 0.25)}" y2="${h}" stroke="${stitch}" stroke-opacity="0.6" stroke-width="2" stroke-dasharray="6,4"/>`,
      `<line x1="${Math.round(w * 0.75)}" y1="${wb}" x2="${Math.round(w * 0.75)}" y2="${h}" stroke="${stitch}" stroke-opacity="0.6" stroke-width="2" stroke-dasharray="6,4"/>`
    );
  } else if (garmentType === "tops") {
    const hem = Math.round(h * 0.92);
    details.push(
      `<rect x="0" y="${hem}" width="${w}" height="${h - hem}" fill="rgba(0,0,0,0.18)"/>`,
      `<line x1="0" y1="${hem}" x2="${w}" y2="${hem}" stroke="${stitch}" stroke-width="2" stroke-dasharray="6,4"/>`,
      `<line x1="${Math.round(w * 0.5)}" y1="0" x2="${Math.round(w * 0.5)}" y2="${hem}" stroke="${stitch}" stroke-opacity="0.4" stroke-width="2" stroke-dasharray="6,4"/>`
    );
  } else if (garmentType === "shoes") {
    const sole = Math.round(h * 0.86);
    details.push(
      `<rect x="0" y="${sole}" width="${w}" height="${h - sole}" fill="#e8e8ec"/>`,
      `<line x1="0" y1="${sole}" x2="${w}" y2="${sole}" stroke="#18181b" stroke-width="2"/>`
    );
  }

  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <rect width="${w}" height="${h}" fill="${base}"/>
      ${lines.join("\n")}
      ${details.join("\n")}
    </svg>
  `);
}

async function generateForMaterial(modelName, materialName, outRel, style, garmentType) {
  const maskPath = path.join(MASK_ROOT, modelName, `${materialName}.mask.png`);
  if (!fs.existsSync(maskPath)) {
    console.warn(`SKIP missing mask: ${maskPath}`);
    return false;
  }
  const maskImg = sharp(maskPath).ensureAlpha();
  const { width: w, height: h } = await maskImg.metadata();
  const alphaBuf = await maskImg.clone().extractChannel(3).toBuffer();

  const fabricSvg = makeFabricSvg(w, h, style, garmentType);
  const rgbBuf = await sharp(fabricSvg).removeAlpha().toBuffer();

  const outFull = path.join(ROOT, outRel);
  fs.mkdirSync(path.dirname(outFull), { recursive: true });
  await sharp(rgbBuf).joinChannel(alphaBuf).png().toFile(outFull);
  console.log(`GENERATED ${outRel} (${w}x${h})`);
  return true;
}

const PLAN = [
  // 1. Sylvia.vrm
  ["Sylvia", "N00_003_01_Tops_01_CLOTH", "textures/wardrobe/Sylvia/street_cream_ribbed_crop.png", "Cream ribbed street crop", "cream_ribbed", "tops"],
  ["Sylvia", "N00_003_01_Bottoms_01_CLOTH", "textures/wardrobe/Sylvia/street_charcoal_denim_skirt.png", "Charcoal denim street skirt", "charcoal_denim", "bottoms"],
  ["Sylvia", "N00_008_01_Shoes_01_CLOTH", "textures/wardrobe/Sylvia/street_noir_sneaker_boots.png", "Noir street sneaker boots", "noir_fleece", "shoes"],
  // 2. Sylvia_bodysuit_pants.vrm
  ["Sylvia_bodysuit_pants", "N00_010_01_Onepiece_00_CLOTH", "textures/wardrobe/Sylvia_bodysuit_pants/street_cream_ribbed_bodysuit.png", "Cream ribbed street bodysuit", "cream_ribbed", "tops"],
  ["Sylvia_bodysuit_pants", "N00_011_03_Bottoms_01_CLOTH", "textures/wardrobe/Sylvia_bodysuit_pants/street_olive_cargo_pants.png", "Olive cargo street pants", "olive_cargo", "bottoms"],
  ["Sylvia_bodysuit_pants", "N00_006_01_Shoes_01_CLOTH", "textures/wardrobe/Sylvia_bodysuit_pants/street_noir_kicks.png", "Noir street kicks", "noir_fleece", "shoes"],
  // 3. Sylvia_bodysuit_skirt.vrm
  ["Sylvia_bodysuit_skirt", "N00_010_01_Onepiece_00_CLOTH", "textures/wardrobe/Sylvia_bodysuit_skirt/street_noir_ribbed_bodysuit.png", "Noir ribbed street bodysuit", "noir_fleece", "tops"],
  ["Sylvia_bodysuit_skirt", "N00_001_03_Bottoms_01_CLOTH_01", "textures/wardrobe/Sylvia_bodysuit_skirt/street_washed_indigo_skirt_01.png", "Washed indigo denim skirt", "washed_indigo", "bottoms"],
  // 4. Sylvia_casual.vrm
  ["Sylvia_casual", "N00_003_01_Tops_01_CLOTH", "textures/wardrobe/Sylvia_casual/street_burgundy_crop_tee.png", "Burgundy street crop tee", "burgundy_street", "tops"],
  ["Sylvia_casual", "N00_011_03_Bottoms_01_CLOTH", "textures/wardrobe/Sylvia_casual/street_charcoal_denim_pants.png", "Charcoal denim street pants", "charcoal_denim", "bottoms"],
  // 5. Sylvia_casual_short.vrm
  ["Sylvia_casual_short", "N00_003_01_Tops_01_CLOTH", "textures/wardrobe/Sylvia_casual_short/street_cream_ribbed_tee.png", "Cream ribbed street tee", "cream_ribbed", "tops"],
  ["Sylvia_casual_short", "N00_001_02_Bottoms_01_CLOTH", "textures/wardrobe/Sylvia_casual_short/street_washed_indigo_shorts.png", "Washed indigo denim shorts", "washed_indigo", "bottoms"],
  // 6. Sylvia_casual_skirt.vrm
  ["Sylvia_casual_skirt", "N00_003_01_Tops_01_CLOTH", "textures/wardrobe/Sylvia_casual_skirt/street_noir_crop_tee.png", "Noir street crop tee", "noir_fleece", "tops"],
  ["Sylvia_casual_skirt", "N00_001_03_Bottoms_01_CLOTH_01", "textures/wardrobe/Sylvia_casual_skirt/street_olive_cargo_skirt.png", "Olive cargo street skirt", "olive_cargo", "bottoms"],
  // 7. Sylvia_comfy.vrm
  ["Sylvia_comfy", "N00_010_01_Onepiece_00_CLOTH_02", "textures/wardrobe/Sylvia_comfy/street_cream_lounge_top.png", "Cream street lounge top", "cream_ribbed", "tops"],
  ["Sylvia_comfy", "N00_001_02_Bottoms_01_CLOTH", "textures/wardrobe/Sylvia_comfy/street_noir_fleece_shorts.png", "Noir fleece street shorts", "noir_fleece", "bottoms"],
  // 8. Sylvia_dress_jacket.vrm
  ["Sylvia_dress_jacket", "N00_005_01_Tops_01_CLOTH", "textures/wardrobe/Sylvia_dress_jacket/street_olive_cropped_jacket.png", "Olive street cropped jacket", "olive_cargo", "tops"],
  ["Sylvia_dress_jacket", "N00_002_01_Tops_01_CLOTH", "textures/wardrobe/Sylvia_dress_jacket/street_noir_ribbed_dress_top.png", "Noir ribbed street dress top", "noir_fleece", "tops"],
  // 9. Sylvia_hoodie.vrm
  ["Sylvia_hoodie", "N00_005_01_Tops_01_CLOTH", "textures/wardrobe/Sylvia_hoodie/street_burgundy_oversized_hoodie.png", "Burgundy street oversized hoodie", "burgundy_street", "tops"],
  ["Sylvia_hoodie", "N00_001_02_Bottoms_01_CLOTH", "textures/wardrobe/Sylvia_hoodie/street_charcoal_denim_shorts.png", "Charcoal denim street shorts", "charcoal_denim", "bottoms"],
];

const wardrobe = JSON.parse(fs.readFileSync(WARDROBE_PATH, "utf8"));

for (const [model, mat, rel, label, style, gtype] of PLAN) {
  const ok = await generateForMaterial(model, mat, rel, style, gtype);
  if (!ok) continue;
  const vrmKey = `${model}.vrm`;
  wardrobe.models[vrmKey] ??= { textureVariants: {} };
  wardrobe.models[vrmKey].textureVariants ??= {};
  wardrobe.models[vrmKey].textureVariants[mat] ??= [];
  const mapVal = rel.replace(/^textures\//, "");
  const exists = wardrobe.models[vrmKey].textureVariants[mat].some((v) => v.map === mapVal);
  if (!exists) {
    wardrobe.models[vrmKey].textureVariants[mat].push({ label, map: mapVal });
  }
}

fs.writeFileSync(WARDROBE_PATH, JSON.stringify(wardrobe, null, 2) + "\n");
console.log("Updated wardrobe.json with modern streetwear variants for all 9 VRMs.");
