import fs from 'node:fs';
import { resolve } from 'node:path';

// Regenerate wardrobe.json's Sylvia_bust.vrm config from the garment specs.
// Run after build-bust.mjs so items without surviving geometry can be dropped.
const root = resolve(import.meta.dirname, '../..');
const specsDir = resolve(import.meta.dirname, 'garments');
const wardrobePath = resolve(root, 'wardrobe.json');
const modelPath = resolve(root, 'model/Sylvia_bust.vrm');
const wardrobe = JSON.parse(fs.readFileSync(wardrobePath, 'utf8'));
const bust = wardrobe.models['Sylvia_bust.vrm'];

let presentMaterials = null;
if (fs.existsSync(modelPath)) {
  const model = fs.readFileSync(modelPath);
  const jsonLength = model.readUInt32LE(12);
  const gltf = JSON.parse(model.subarray(20, 20 + jsonLength).toString('utf8'));
  presentMaterials = new Set(
    (gltf.materials || []).map((material) =>
      String(material.name || '').replace(/\s*\(Instance\)\s*$/i, '')
    )
  );
}

const specs = fs
  .readdirSync(specsDir)
  .filter((file) => file.endsWith('.json'))
  .sort()
  .flatMap((file) => {
    const spec = JSON.parse(fs.readFileSync(resolve(specsDir, file), 'utf8'));
    return (spec.items || []).map((item) => ({ ...item, model: spec.model }));
  });

const cami = 'N00_010_01_Onepiece_00_CLOTH_02';
const labels = { [cami]: bust.labels?.[cami] ?? 'Lace-trim cami' };
const categories = { [cami]: bust.categories?.[cami] ?? 'Tops' };
const variants = {};
const camiVariants = [];
const camiSeen = new Set();
for (const list of [
  bust.textureVariants?.[cami] ?? [],
  ...Object.values(wardrobe.models).map((model) => model?.textureVariants?.[cami] ?? []),
]) {
  for (const variant of list) {
    if (camiSeen.has(variant.label)) continue;
    camiSeen.add(variant.label);
    const copy = { ...variant };
    delete copy.replaces;
    camiVariants.push(copy);
  }
}
if (camiVariants.length) variants[cami] = camiVariants;
const defaultHidden = [];

for (const item of specs) {
  if (presentMaterials && !presentMaterials.has(item.name)) continue;
  labels[item.name] = item.label;
  categories[item.name] = item.category || 'Tops';
  if (item.variants?.length) variants[item.name] = item.variants;
  if (item.defaultHidden !== false) defaultHidden.push(item.name);
}

const orderedVariants = {};
if (variants[cami]) orderedVariants[cami] = variants[cami];
for (const key of Object.keys(variants).filter((key) => key !== cami).sort()) {
  orderedVariants[key] = variants[key];
}

bust.textureVariants = orderedVariants;
bust.labels = labels;
bust.categories = categories;
bust.defaultHiddenMaterials = defaultHidden;
bust.hiddenMaterials = ['N00_010_01_Onepiece_00_CLOTH_01', 'N00_001_02_Bottoms_01_CLOTH'];

fs.writeFileSync(wardrobePath, JSON.stringify(wardrobe, null, 2) + '\n', 'utf8');
console.log(`Updated Sylvia_bust.vrm: ${labels ? Object.keys(labels).length : 0} clothing items`);
