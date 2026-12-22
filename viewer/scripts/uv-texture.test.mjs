import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { sampleCut } from "./lib/uv-surface.mjs";
import { cutEdge, seoulCut, collectionCut } from "./lib/garment-cuts.mjs";
import { suiting } from "./lib/textiles.mjs";

test("Noir cropped hoodie has a higher hem than Soft and Gothic", () => {
  const input = { width: 8, height: 8, source: Buffer.alloc(256), map: Buffer.alloc(256,255),
    model: "Sylvia_hoodie", material: "N00_005_01_Tops_01_CLOTH", collection: "Noir",
    pos: [0,1.25,0, 0.1,1.25,0, 0,1.26,0.1], indices: [0,1,2],
    uv: [0.4,0.12, 0.6,0.12, 0.5,0.14] };
  assert.equal(sampleCut(input).extra, 7);
  assert.equal(sampleCut({...input,collection:"Soft"}).extra, 0);
  assert.equal(sampleCut({...input,collection:"Gothic"}).extra, 0);
  assert.equal(sampleCut({...input,collection:"Seoul"}).extra, 0);
});

test("Pleated lining keeps a continuous UV hem across panels in both collections", () => {
  const model = "Sylvia_casual_skirt";
  const cut = seoulCut(model, "N00_001_03_Bottoms_01_CLOTH_02");
  for (const x of [-0.16, 0, 0.16]) {
    for (const v of [0.93, 0.94]) {
      const atelier = cutEdge(model, "001_03_Bottoms_01_CLOTH_02", 0.958, x, 0.9, 0.1, 0, v*1024-0.5, 1024, 1024);
      assert.equal(atelier, cut(x, 0.9, 0.1, 0, v));
      assert.equal(atelier > 0, v < 0.936);
    }
  }
});

test("Suiting transfers weave to the fabric color and relief", () => {
  const sample = d => suiting([128,128,128], 50, 90, 0.3, 0.1, 0.12, true, false, { d, h:d/2 });
  assert.ok(sample(1.1).col[0] > sample(0.9).col[0]);
  assert.ok(sample(1.1).h > sample(0.9).h);
});

test("a transparent hidden original does not excuse an empty or resized garment", async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sylvia-uv-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const png = async (file, size, alpha) => {
    const target = path.join(root, file);
    await sharp({ create: { width: size, height: size, channels: 4,
      background: { r: 80, g: 60, b: 50, alpha } } }).png().toFile(target);
    return target;
  };
  const mask = await png("mask.png", 32, 1);
  const baseline = await png("source.png", 32, 0);
  const check = file => {
    const run = spawnSync(process.execPath, [path.join(import.meta.dirname, "uv-texture.mjs"),
      "check", "--mask", mask, "--baseline", baseline, "--texture", file, "--json-only"], { encoding: "utf8" });
    assert.equal(run.status, 1, run.stderr);
    return JSON.parse(run.stdout).problems.join(" ");
  };
  assert.match(check(baseline), /no visible garment/);
  assert.match(check(await png("small.png", 16, 0)), /size 16x16/);
});

test("UVs use the top-left image origin and detect vertically swapped alpha", () => {
  const map = Buffer.alloc(8 * 8 * 4);
  map.fill(255, 0, map.length / 2);
  const input = { width: 8, height: 8, source: map, map,
    uv: [0.1, 0.1, 0.9, 0.1, 0.5, 0.4], indices: [0, 1, 2] };
  assert.equal(sampleCut(input).visible, 7);
  const flipped = Buffer.from(map).reverse();
  assert.equal(sampleCut({ ...input, map: flipped }).emptyFaces, 1);
});

test("the scallop cut is evaluated in mesh space even when the original alpha is blank", () => {
  const input = { width: 8, height: 8, source: Buffer.alloc(256), map: Buffer.alloc(256, 255),
    model: "Sylvia", material: "N00_001_03_Bottoms_01_CLOTH", atelier: true,
    uv: [0.1, 0.1, 0.9, 0.1, 0.5, 0.4], indices: [0, 1, 2] };
  const atHeight = y => sampleCut({ ...input, pos: [-0.1, y, 0.1, 0.1, y, 0.1, 0, y, 0.2] });
  assert.equal(atHeight(1.1).extra, 0);
  assert.equal(atHeight(0.9).extra, 7);
});

test("Seoul follows the angled neckline on the hidden knit mesh", () => {
  const input = { width: 8, height: 8, source: Buffer.alloc(256), map: Buffer.alloc(256, 255),
    model: "Sylvia", material: "N00_003_01_Tops_01_CLOTH", collection: "Seoul",
    uv: [0.1, 0.1, 0.9, 0.1, 0.5, 0.4], indices: [0, 1, 2] };
  const shoulder = u => sampleCut({ ...input, pos: [0, 1.55, 0, 0, 1.56, 0, 0, 1.55, 0.04],
    uv: [u, 0.08, u+0.005, 0.08, u, 0.09] });
  assert.equal(shoulder(0.35).extra, 0);
  assert.equal(shoulder(0.65).extra, 7);
});

test("Casual shoulder triangles outside the original neckline must stay transparent", () => {
  const input = { width: 8, height: 8, source: Buffer.alloc(256), map: Buffer.alloc(256, 255),
    model: "Sylvia_casual", material: "N00_003_01_Tops_01_CLOTH", collection: "Seoul",
    pos: [0,1.5,0, 0.1,1.5,0, 0,1.51,0.1], indices: [0, 1, 2],
    uv: [0.4, 0.12, 0.6, 0.12, 0.5, 0.14] };
  assert.equal(sampleCut(input).extra, 7);
  assert.equal(sampleCut({ ...input, source: input.map }).extra, 0);
});

test("Tops 003 joins the torso panels below both armholes",()=>{
  for(const model of ["Sylvia","Sylvia_casual","Sylvia_casual_short","Sylvia_casual_skirt"]){
    for(const mode of ["Noir","Gothic","Soft"]){
      const cut=collectionCut(mode,model,"N00_003_01_Tops_01_CLOTH");
      for(const sign of [-1,1]){
        for(const front of [true,false]){
          const u=.5+sign*(front?1:-1)*.27;
          const v=(front?0:.5)+.385;
          assert.ok(cut(sign*.117,1.38,.03,u,v)>0,model+" "+mode);
        }
      }
    }
  }
});

test("casual armholes exclude the sleeve tip when the arm lowers",()=>{
  for(const model of ["Sylvia_casual","Sylvia_casual_short","Sylvia_casual_skirt"]){
    for(const mode of ["Noir","Gothic","Soft"]){
      const cut=collectionCut(mode,model,"N00_003_01_Tops_01_CLOTH");
      for(const sign of [-1,1]){
        assert.ok(cut(sign*.138,1.438,.045,.5+sign*.245,.309)>0);
        assert.ok(cut(sign*.157,1.454,.04,.5+sign*.252,.305)<0);
        assert.ok(cut(sign*.12,1.396,.079,.5+sign*.185,.358)>0);
      }
    }
  }
});

test("Soft Boatneck has a clear front inset and solid back",()=>{
  const cut=collectionCut("Soft","Sylvia_casual","N00_003_01_Tops_01_CLOTH");
  for(const v of [.23,.30,.35,.39]){
    assert.ok(cut(0,1.4,.13,.5,v)<0);
    assert.ok(cut(0,1.4,-.1,.5,v+.5)>0);
    assert.ok(cut(.09,1.4,.11,.62,v)>0);
  }
});
