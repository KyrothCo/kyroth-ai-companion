import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as T from 'three';
import {parseGlb} from './lib/glb-parse.mjs';
import {refine,fitGarment,lineGarment} from '../src/meshFinish.ts';

const models=new URL('../../model/',import.meta.url);
const arrays={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const names={position:'POSITION',normal:'NORMAL',skinIndex:'JOINTS_0',skinWeight:'WEIGHTS_0',uv:'TEXCOORD_0'};

function geometry({json,binChunk},primitive){
  function attribute(index){
    const a=json.accessors[index],view=json.bufferViews[a.bufferView];
    const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
    const ArrayType=arrays[a.componentType];
    assert.ok(!a.sparse && (!view.byteStride||view.byteStride===ArrayType.BYTES_PER_ELEMENT*width));
    const offset=binChunk.byteOffset+(view.byteOffset||0)+(a.byteOffset||0);
    return new T.BufferAttribute(new ArrayType(binChunk.buffer,offset,width*a.count),width,!!a.normalized);
  }
  const g=new T.BufferGeometry();
  for(const [key,semantic] of Object.entries(names))g.setAttribute(key,attribute(primitive.attributes[semantic]));
  g.setIndex(attribute(primitive.indices));
  return g;
}

function verify(source,file,name){
  const g=refine(source,.55,true);
  fitGarment(g,file,name);
  const original=source.attributes.position,base=source.index.array;
  const p=g.attributes.position,ix=g.index.array;
  const ids=new Map(),midpoints=new Map();
  const keys=Array.from({length:original.count},(_,i)=>{
    const key=[original.getX(i),original.getY(i),original.getZ(i)].join(',');
    if(!ids.has(key))ids.set(key,ids.size);
    return ids.get(key);
  });
  const pt=new T.Vector3(),other=new T.Vector3();
  // Each parent face becomes four children. A UV split must still have
  // one geometric midpoint on the edge shared by its two parent faces.
  for(let i=0;i<ix.length;i+=12){
    for(const [l,r,m] of [[0,4,1],[4,8,5],[8,0,2]]){
      const a=keys[ix[i+l]],b=keys[ix[i+r]];
      const key=Math.min(a,b)*ids.size+Math.max(a,b);
      const mid=ix[i+m],prior=midpoints.get(key);
      if(prior!==undefined && mid!==prior){
        assert.ok(pt.fromBufferAttribute(p,mid).distanceTo(other.fromBufferAttribute(p,prior))<1e-6,name+' split seam');
      }
      midpoints.set(key,mid);
    }
  }
  lineGarment(g,name.includes('Shoe')?.0015:.003);
  const q=g.attributes.position,tri=new T.Triangle();
  const parent=new T.Vector3(),before=new T.Vector3(),after=new T.Vector3();
  for(let i=0;i<base.length;i+=3){
    tri.setFromAttributeAndIndices(original,base[i],base[i+1],base[i+2]).getNormal(parent);
    for(let j=i*4;j<i*4+12;j+=3){
      const a=ix[j],b=ix[j+1],c=ix[j+2];
      tri.setFromAttributeAndIndices(p,a,b,c).getNormal(before);
      // Compare corresponding corners before reversing the lining winding.
      for(const d of [0,p.count]){
        tri.setFromAttributeAndIndices(q,a+d,b+d,c+d).getNormal(after);
        assert.ok(before.dot(after)>=0 && parent.dot(after)>=0,name+' reversed face '+j/3);
      }
    }
  }
}

for(const file of readdirSync(models).filter(f=>/^Sylvia.*\.vrm$/.test(f))){
  test(file+' garment seams and face orientation',()=>{
    const glb=parseGlb(readFileSync(new URL(file,models)));
    let count=0;
    for(const mesh of glb.json.meshes)for(const primitive of mesh.primitives){
      const name=glb.json.materials[primitive.material].name;
      if(!name.includes('_CLOTH'))continue;
      verify(geometry(glb,primitive),file,name);
      count++;
    }
    assert.ok(count>0);
  });
}
