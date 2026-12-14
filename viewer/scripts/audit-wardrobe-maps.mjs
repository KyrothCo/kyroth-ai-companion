import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");
const root = path.resolve(import.meta.dirname, "../..");
const wardrobe = JSON.parse(fs.readFileSync(path.join(root, "wardrobe.json"), "utf8"));
const out = path.join(root, "viewer/out/wardrobe-map-audit");
const tileW = 540, tileH = 320, thumb = 250;
fs.mkdirSync(out, { recursive: true });

for (const [model, config] of Object.entries(wardrobe.models)) {
  const name = path.basename(model, path.extname(model));
  const pairs = Object.entries(config.textureVariants ?? {});
  const cols = 2, rows = Math.ceil(pairs.length / cols);
  const canvas = sharp({ create: { width: cols * 810, height: rows * tileH, channels: 4, background: "#17191e" } });
  const layers = [];
  for (let i = 0; i < pairs.length; i++) {
    const [material, variants] = pairs[i];
    const texture = variants[0];
    const uvPath = path.join(root, "viewer/out/uv-inspect", name, `${material}.png`);
    const mapPath = path.join(root, "textures", texture.map);
    if (!fs.existsSync(uvPath) || !fs.existsSync(mapPath)) {
      console.warn(`Missing ${model} ${material}: ${uvPath} or ${mapPath}`);
      continue;
    }
    const x = (i % cols) * 810, y = Math.floor(i / cols) * tileH;
    const title = Buffer.from(`<svg width="810" height="48"><rect width="100%" height="100%" fill="#252932"/><text x="12" y="21" fill="white" font-size="15" font-family="Arial">${material.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</text><text x="12" y="40" fill="#b8c0cc" font-size="12" font-family="Arial">${path.basename(texture.map)}</text></svg>`);
    const uv = await sharp(uvPath).resize(thumb, thumb, { fit: "contain", background: "#17191e" }).png().toBuffer();
    const map = await sharp(mapPath).resize(thumb, thumb, { fit: "fill", background: "#17191e" }).png().toBuffer();
    const layerManifest = JSON.parse(fs.readFileSync(path.join(root, "textures/vrm-layers", name, "layers.json"), "utf8"));
    const original = layerManifest.materials.find((entry) => entry.name.replace(/\s*\(Instance\)\s*$/i, "") === material)?.channels.find((channel) => channel.role === "map");
    const originalPath = original && path.join(root, "textures/vrm-layers", name, original.file);
    if (originalPath && fs.existsSync(originalPath)) {
      const orig = await sharp(originalPath).resize(thumb, thumb, { fit: "fill", background: "#17191e" }).png().toBuffer();
      layers.push({ input: orig, left: x + 280, top: y + 54 });
      layers.push({ input: Buffer.from(`<svg width="250" height="18"><text x="4" y="14" fill="#abb3c1" font-size="12" font-family="Arial">Original VRM map</text></svg>`), left: x + 280, top: y + 300 });
    }
    layers.push({ input: title, left: x, top: y });
    layers.push({ input: uv, left: x + 10, top: y + 54 });
    layers.push({ input: map, left: x + 550, top: y + 54 });
    const labels = Buffer.from(`<svg width="250" height="18"><text x="4" y="14" fill="#abb3c1" font-size="12" font-family="Arial">UV layout</text></svg>`);
    const mapLabel = Buffer.from(`<svg width="250" height="18"><text x="4" y="14" fill="#abb3c1" font-size="12" font-family="Arial">Generated map</text></svg>`);
    layers.push({ input: labels, left: x + 10, top: y + 300 });
    layers.push({ input: mapLabel, left: x + 550, top: y + 300 });
  }
  await canvas.composite(layers).jpeg({ quality: 85 }).toFile(path.join(out, `${name}.jpg`));
}
