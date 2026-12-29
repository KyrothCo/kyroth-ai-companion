import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';

const asset=name=>readFileSync(new URL('../../textures/portrait/'+name+'.webp',import.meta.url));
const source=name=>readFileSync(new URL('../src/'+name+'.ts',import.meta.url),'utf8');
const palette=block=>Array.from(block.matchAll(/(\w+):["']#/g),match=>match[1]);

test('each selectable hair and eye color has distinct painted maps',async()=>{
  const hair=['Original',...palette(source('appearance').match(/const colors = {([^}]+)}/)[1])];
  const iris=palette(source('faceColors').match(/iris:{([^}]+)}/)[1]);
  assert.equal(hair.length,16);
  assert.equal(iris.length,17);
  for(const [prefix,choices] of [['hair-',hair],['cap-',hair],['iris-',iris]]){
    const seen=[];
    for(const choice of choices){
      const data=asset(prefix+choice);
      assert.ok(!seen.some(file=>file.equals(data)),prefix+choice);
      seen.push(data);
      const info=await sharp(data).metadata();
      assert.equal(info.format,'webp');
      if(prefix!=='hair-')assert.ok(info.hasAlpha,prefix+choice);
    }
  }
});

test('base portrait materials and transparent tattoo art are available',async()=>{
  for(const name of ['Face','FaceBrow','FaceEyeline','FaceEyelash','FaceMouth','EyeWhite','EyeHighlight','EyeIris','GlassesLowLens','GlassesLowFrame']){
    assert.equal((await sharp(asset(name)).metadata()).format,'webp');
  }
  for(const name of ['Ornament','Crescent','Butterfly','Stars','Botanical','Moth','Lotus']){
    const {channels}=await sharp(asset('ink-'+name)).stats();
    assert.equal(channels[3].min,0,name);
    assert.ok(channels[3].max>128,name);
  }
});
