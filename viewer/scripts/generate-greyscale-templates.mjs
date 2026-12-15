#!/usr/bin/env node
/**
 * Generates greyscale UV templates for all VRM clothing materials
 * across all 9 Sylvia VRM models, preserving exact UV island alpha masks.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const ROOT = path.resolve(import.meta.dirname, "../..");
const MASK_ROOT = path.join(ROOT, "viewer/out/uv-mask");
const OUT_ROOT = path.join(ROOT, "textures/templates");

function makeGreyscaleSvg(w, h) {
  const step = Math.max(32, Math.round(w / 16));
  const grid = [];
  for (let x = step; x < w; x += step) {
    grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#686868" stroke-width="1"/>`);
  }
  for (let y = step; y < h; y += step) {
    grid.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#686868" stroke-width="1"/>`);
  }
  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <rect width="${w}" height="${h}" fill="#808080"/>
      ${grid.join("\n")}
    </svg>
  `);
}

let count = 0;
for (const modelDir of fs.readdirSync(MASK_ROOT)) {
  const modelPath = path.join(MASK_ROOT, modelDir);
  if (!fs.statSync(modelPath).isDirectory()) continue;

  for (const file of fs.readdirSync(modelPath)) {
    if (!file.endsWith(".mask.png")) continue;
    const matName = file.replace(/\.mask\.png$/, "");
    if (matName.includes("_SKIN")) continue; // clothing materials only

    const maskPath = path.join(modelPath, file);
    const maskImg = sharp(maskPath).ensureAlpha();
    const { width: w, height: h } = await maskImg.metadata();
    const alphaBuf = await maskImg.clone().extractChannel(3).toBuffer();

    const greySvg = makeGreyscaleSvg(w, h);
    const rgbBuf = await sharp(greySvg).removeAlpha().toBuffer();

    const outPath = path.join(OUT_ROOT, modelDir, `${matName}_greyscale.png`);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    await sharp(rgbBuf).joinChannel(alphaBuf).png().toFile(outPath);
    count++;
    console.log(`TEMPLATE ${modelDir}/${matName}_greyscale.png (${w}x${h})`);
  }
}

console.log(`Generated ${count} greyscale clothing templates under textures/templates/.`);
