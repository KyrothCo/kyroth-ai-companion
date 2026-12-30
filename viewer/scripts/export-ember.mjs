import {emberBob} from '../src/emberBob.ts';
import {Mesh,MeshBasicMaterial,DoubleSide} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import fs from 'node:fs';
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){ this.result=await blob.arrayBuffer();this.onloadend(); }
};
const geometry=emberBob();
geometry.deleteAttribute('skinIndex');
geometry.deleteAttribute('skinWeight');
const mesh=new Mesh(geometry,geometry.userData.sections.map(name=>new MeshBasicMaterial({name,vertexColors:true,side:DoubleSide})));
mesh.name='Sylvia Ember Bob';
const glb=await new GLTFExporter().parseAsync(mesh,{binary:true});
fs.writeFileSync('out/Sylvia_Ember_Bob.glb',Buffer.from(glb));
