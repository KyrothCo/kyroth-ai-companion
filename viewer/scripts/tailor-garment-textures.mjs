#!/usr/bin/env node
/**
 * Procedural garment tailoring pass using Sharp.
 * Adds waistbands, hems, lace/stitched trim, vertical seams, and fold shading
 * to UV-composed textures while strictly preserving the original alpha mask.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const ROOT = path.resolve(import.meta.dirname, "../..");

function makeSkirtOverlaySvg(w, h, { laceHem = false, buckle = true } = {}) {
  const wbH = Math.round(h * 0.08);
  const hemY = Math.round(h * 0.90);
  const hemH = h - hemY;
  const pleats = [];
  for (let i = 1; i < 16; i++) {
    const x = Math.round((w / 16) * i);
    pleats.push(
      `<line x1="${x}" y1="${wbH}" x2="${x}" y2="${hemY}" stroke="rgba(0,0,0,0.28)" stroke-width="${Math.max(2, Math.round(w * 0.004))}"/>`,
      `<line x1="${x + 3}" y1="${wbH}" x2="${x + 3}" y2="${hemY}" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>`
    );
  }
  const buckleSvg = buckle
    ? `<rect x="${Math.round(w * 0.47)}" y="${Math.round(wbH * 0.22)}" width="${Math.round(w * 0.06)}" height="${Math.round(wbH * 0.56)}" rx="3" fill="none" stroke="#b8bcc4" stroke-width="3"/>`
    : "";
  const laceSvg = laceHem
    ? `<rect x="0" y="${hemY}" width="${w}" height="${hemH}" fill="rgba(10,10,14,0.55)"/>
       <line x1="0" y1="${hemY}" x2="${w}" y2="${hemY}" stroke="rgba(255,255,255,0.18)" stroke-width="2" stroke-dasharray="6,4"/>`
    : `<line x1="0" y1="${hemY}" x2="${w}" y2="${hemY}" stroke="rgba(220,220,230,0.22)" stroke-width="2" stroke-dasharray="8,5"/>`;

  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <rect x="0" y="0" width="${w}" height="${wbH}" fill="rgba(12,12,16,0.62)"/>
      <line x1="0" y1="${wbH - 4}" x2="${w}" y2="${wbH - 4}" stroke="rgba(210,210,220,0.25)" stroke-width="2" stroke-dasharray="6,4"/>
      ${buckleSvg}
      ${pleats.join("\n")}
      ${laceSvg}
    </svg>
  `);
}

function makeTopOverlaySvg(w, h, { corsetSeams = true } = {}) {
  const seams = [];
  if (corsetSeams) {
    for (const frac of [0.22, 0.36, 0.5, 0.64, 0.78]) {
      const x = Math.round(w * frac);
      seams.push(
        `<line x1="${x}" y1="${Math.round(h * 0.12)}" x2="${x}" y2="${Math.round(h * 0.92)}" stroke="rgba(0,0,0,0.32)" stroke-width="${Math.max(2, Math.round(w * 0.003))}"/>`,
        `<line x1="${x + 2}" y1="${Math.round(h * 0.12)}" x2="${x + 2}" y2="${Math.round(h * 0.92)}" stroke="rgba(255,255,255,0.08)" stroke-width="1" stroke-dasharray="5,4"/>`
      );
    }
  }
  const hemY = Math.round(h * 0.93);
  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      ${seams.join("\n")}
      <line x1="0" y1="${hemY}" x2="${w}" y2="${hemY}" stroke="rgba(220,220,230,0.22)" stroke-width="2" stroke-dasharray="7,4"/>
    </svg>
  `);
}

function makeBootsOverlaySvg(w, h) {
  const eyelets = [];
  for (let i = 0; i < 7; i++) {
    const y = Math.round(h * (0.28 + i * 0.055));
    eyelets.push(
      `<circle cx="${Math.round(w * 0.44)}" cy="${y}" r="4" fill="#c0c4cc" stroke="#111" stroke-width="1.5"/>`,
      `<circle cx="${Math.round(w * 0.56)}" cy="${y}" r="4" fill="#c0c4cc" stroke="#111" stroke-width="1.5"/>`,
      `<line x1="${Math.round(w * 0.44)}" y1="${y}" x2="${Math.round(w * 0.56)}" y2="${y}" stroke="#1a1a1f" stroke-width="2.5"/>`
    );
  }
  const soleY = Math.round(h * 0.88);
  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <rect x="0" y="${soleY}" width="${w}" height="${h - soleY}" fill="rgba(8,8,10,0.75)"/>
      <line x1="0" y1="${soleY}" x2="${w}" y2="${soleY}" stroke="rgba(210,210,220,0.25)" stroke-width="2" stroke-dasharray="6,4"/>
      ${eyelets.join("\n")}
    </svg>
  `);
}

async function tailorTexture(relPath, kind, opts = {}) {
  const fullPath = path.join(ROOT, relPath);
  if (!fs.existsSync(fullPath)) {
    console.warn(`SKIP missing: ${relPath}`);
    return;
  }
  const src = sharp(fullPath).ensureAlpha();
  const meta = await src.metadata();
  const { width: w, height: h } = meta;

  let overlay;
  if (kind === "skirt") overlay = makeSkirtOverlaySvg(w, h, opts);
  else if (kind === "top") overlay = makeTopOverlaySvg(w, h, opts);
  else if (kind === "boots") overlay = makeBootsOverlaySvg(w, h);
  else throw new Error(`Unknown kind: ${kind}`);

  // Extract original alpha channel so we never paint outside UV islands
  const alphaBuf = await src.clone().extractChannel(3).toBuffer();
  const rgbComposited = await src
    .clone()
    .composite([{ input: overlay, blend: "over" }])
    .removeAlpha()
    .toBuffer();

  const outBuf = await sharp(rgbComposited)
    .joinChannel(alphaBuf)
    .png()
    .toBuffer();

  fs.writeFileSync(fullPath, outBuf);
  console.log(`TAILORED ${relPath} (${w}x${h}, ${kind})`);
}

const TARGETS = [
  ["textures/wardrobe/Sylvia/gothic_black_velvet_top.png", "top", { corsetSeams: true }],
  ["textures/wardrobe/Sylvia/gothic_burgundy_satin_top.png", "top", { corsetSeams: true }],
  ["textures/wardrobe/Sylvia/gothic_black_lace_top.png", "top", { corsetSeams: true }],
  ["textures/wardrobe/Sylvia/gothic_black_leather_skirt.png", "skirt", { laceHem: true, buckle: true }],
  ["textures/wardrobe/Sylvia/gothic_black_velvet_skirt.png", "skirt", { laceHem: true, buckle: true }],
  ["textures/wardrobe/Sylvia/gothic_burgundy_satin_skirt.png", "skirt", { laceHem: false, buckle: true }],
  ["textures/wardrobe/Sylvia/gothic_black_lace_skirt.png", "skirt", { laceHem: true, buckle: false }],
  ["textures/wardrobe/Sylvia/gothic_black_leather_boots_uv.png", "boots", {}],
  ["textures/wardrobe/Sylvia_bodysuit_skirt/lingerie_black_lace_bodysuit.png", "top", { corsetSeams: true }],
  ["textures/wardrobe/Sylvia_bodysuit_skirt/gothic_black_velvet_skirt_01.png", "skirt", { laceHem: true, buckle: true }],
  ["textures/wardrobe/Sylvia_bodysuit_skirt/gothic_burgundy_satin_skirt_02.png", "skirt", { laceHem: false, buckle: false }],
  ["textures/wardrobe/Sylvia_dress_jacket/evening_burgundy_satin_bodice.png", "top", { corsetSeams: true }],
  ["textures/wardrobe/Sylvia_dress_jacket/gothic_black_leather_jacket.png", "top", { corsetSeams: true }],
  ["textures/wardrobe/Sylvia_dress_jacket/evening_burgundy_satin_skirt_01.png", "skirt", { laceHem: false, buckle: true }],
  ["textures/wardrobe/Sylvia_dress_jacket/evening_black_lace_skirt_02.png", "skirt", { laceHem: true, buckle: false }],
];

for (const [rel, kind, opts] of TARGETS) {
  await tailorTexture(rel, kind, opts);
}
