import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  imageExtension,
  loadAllImages,
  parseGlb,
  safeFileStem,
  textureSourceImageIndex,
} from "./lib/glb-parse.mjs";
import { vrm0MainTextureIndex } from "./lib/vrm-editor-parser.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const modelDir = path.join(root, "model");
const outRoot = path.join(root, "textures", "vrm-layers");
const args = process.argv.slice(2);
const modelFlag = args.indexOf("--model");
if (modelFlag >= 0 && (!args[modelFlag + 1] || args[modelFlag + 1].startsWith("--"))) {
  throw new Error("Usage: node scripts/extract-vrm-clothing-layers.mjs [--model Sylvia.vrm]");
}
const modelNames = modelFlag >= 0
  ? [args[modelFlag + 1]]
  : fs.readdirSync(modelDir).filter((name) => name.toLowerCase().endsWith(".vrm")).sort();

const clothingMaterial = /CLOTH|Tops|Bottoms|Onepiece|Shoes|Glasses|Accessory/i;
const bodyMaterial = /Body.*SKIN/i;

function textureChannels(json, mat, materialIndex) {
  const pbr = mat.pbrMetallicRoughness ?? {};
  const mtoon = mat.extensions?.VRMC_materials_mtoon ?? {};
  return {
    map: pbr.baseColorTexture?.index ?? vrm0MainTextureIndex(json, mat, materialIndex),
    shadeMultiply: mtoon.shadeMultiplyTexture?.index,
    matcap: mtoon.matcapTexture?.index,
    rimMultiply: mtoon.rimMultiplyTexture?.index,
    outlineWidthMultiply: mtoon.outlineWidthMultiplyTexture?.index,
    emissive: mat.emissiveTexture?.index,
    normal: mat.normalTexture?.index,
    occlusion: mat.occlusionTexture?.index,
    metallicRoughness: pbr.metallicRoughnessTexture?.index,
  };
}

function extractModel(fileName) {
  const modelPath = path.resolve(modelDir, fileName);
  if (!modelPath.startsWith(`${modelDir}${path.sep}`) || !fileName.toLowerCase().endsWith(".vrm")) {
    throw new Error(`Model must be a .vrm file inside model/: ${fileName}`);
  }
  const bytes = fs.readFileSync(modelPath);
  const { json, binChunk } = parseGlb(bytes);
  const images = loadAllImages(json, binChunk);
  const stem = path.basename(fileName, path.extname(fileName));
  const outDir = path.join(outRoot, stem);
  const imageDir = path.join(outDir, "images");
  fs.mkdirSync(imageDir, { recursive: true });

  const materials = [];
  const imageFiles = new Map();
  let layerCount = 0;
  let missingImages = 0;
  for (const [index, mat] of (json.materials ?? []).entries()) {
    const name = mat.name ?? `material_${index}`;
    const isCloth = clothingMaterial.test(name);
    const isBodyTexture = bodyMaterial.test(name);
    if (!isCloth && !isBodyTexture) continue;

    const channels = [];
    for (const [role, textureIndex] of Object.entries(textureChannels(json, mat, index))) {
      if (typeof textureIndex !== "number" || textureIndex < 0) continue;
      const imageIndex = textureSourceImageIndex(json, textureIndex);
      const image = imageIndex == null ? null : images[imageIndex];
      const ext = image ? imageExtension(image.bytes, image.mimeType) : null;
      let file = imageIndex == null ? null : imageFiles.get(imageIndex) ?? null;
      if (!file && image?.bytes?.length) {
        const imageName = safeFileStem(path.basename(image.name ?? `image-${imageIndex}`, path.extname(image.name ?? "")));
        file = `images/${String(imageIndex).padStart(3, "0")}_${imageName}.${ext}`;
        fs.writeFileSync(path.join(outDir, file), image.bytes);
        imageFiles.set(imageIndex, file);
      }
      if (file && image?.bytes?.length) {
        layerCount++;
      } else {
        missingImages++;
      }
      channels.push({
        role,
        textureIndex,
        imageIndex,
        imageName: image?.name ?? null,
        mimeType: image?.mimeType ?? null,
        bytes: image?.bytes?.length ?? 0,
        file,
        uri: image?.uri ?? null,
      });
    }
    materials.push({
      index,
      name,
      kind: isCloth ? "clothing" : "body texture (may include painted clothing)",
      alphaMode: mat.alphaMode ?? "OPAQUE",
      alphaCutoff: mat.alphaCutoff ?? null,
      doubleSided: Boolean(mat.doubleSided),
      channels,
    });
  }

  const manifest = {
    version: 1,
    model: `model/${fileName}`,
    embeddedImageCount: images.filter((image) => image.bytes?.length).length,
    extractedImageCount: imageFiles.size,
    materialCount: materials.length,
    layerCount,
    missingOrExternalImageCount: missingImages,
    materials,
  };
  fs.writeFileSync(path.join(outDir, "layers.json"), JSON.stringify(manifest, null, 2));
  console.log(`${fileName}: ${materials.length} materials, ${layerCount} texture assignments, ${imageFiles.size} unique images${missingImages ? `, ${missingImages} missing/external` : ""}`);
}

for (const name of modelNames) extractModel(name);
