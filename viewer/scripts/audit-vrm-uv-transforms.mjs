import fs from "node:fs";
import path from "node:path";
import { parseGlb } from "./lib/glb-parse.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const wardrobe = JSON.parse(fs.readFileSync(path.join(root, "wardrobe.json"), "utf8"));
for (const [model, config] of Object.entries(wardrobe.models)) {
  const glb = fs.readFileSync(path.join(root, "model", model));
  const { json } = parseGlb(glb);
  for (const material of Object.keys(config.textureVariants ?? {})) {
    const source = json.materials.find((item) => item.name.replace(/\s*\(Instance\)\s*$/i, "") === material);
    const info = source?.pbrMetallicRoughness?.baseColorTexture;
    const index = json.materials.indexOf(source);
    const meshes = json.meshes.flatMap((mesh) => mesh.primitives
      .filter((primitive) => primitive.material === index)
      .map((primitive) => `${mesh.name ?? "mesh"} [${primitive.attributes.TEXCOORD_0}]`));
    console.log(`${model} | ${material} | primitives ${meshes.length} (${meshes.join("; ")}) | texCoord ${info?.extensions?.KHR_texture_transform?.texCoord ?? info?.texCoord ?? 0} | ${JSON.stringify(info?.extensions?.KHR_texture_transform ?? { offset: [0, 0], scale: [1, 1], rotation: 0 })}`);
  }
}
