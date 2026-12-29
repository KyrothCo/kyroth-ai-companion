import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
const path=file=>new URL('../../textures/'+file,import.meta.url);
const json=file=>JSON.parse(readFileSync(path(file),'utf8'));
const cloth=json('studio-cloth/index.json');
const old=json('albedo4k/index.json');

test('Studio albedos match UV dimensions and have material picker previews',async()=>{
  const meta=file=>sharp(readFileSync(path(file))).metadata();
  for(const [key,file] of Object.entries(cloth)){
    assert.doesNotMatch(key,/Shoes|SKIN|HAIR/);
    const src=await meta('albedo4k/'+old[key]),dst=await meta('studio-cloth/'+file);
    assert.deepEqual([dst.width,dst.height],[src.width,src.height],key);
    if(key.startsWith('wardrobe/')){
      const thumb=await meta('studio-cloth/thumbs/'+file);
      assert.equal(Math.max(thumb.width,thumb.height),256,key);
    }
  }
});

test('Every non-shoe variant resolves to an authored or packed color map',()=>{
  for(const model of Object.values(json('../wardrobe.json').models)){
    for(const [material,variants] of Object.entries(model.textureVariants)){
      if(material.includes('Shoes'))continue;
      for(const {map} of variants){
        if(cloth[map])continue;
        assert.match(map,/^(autumn|wardrobe\/shore)\/|\/(painted|coastal)_/);
        assert.ok(readFileSync(path(map)).length,map);
      }
    }
  }
});
