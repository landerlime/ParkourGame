// Convert a costume FBX and its matching texture for the web build.
// Run with Node and sharp installed for the converter only.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {TextureLoader,Texture} from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

const sharp=createRequire(import.meta.url)('sharp');
const [file,chapter='strand']=process.argv.slice(2);
if(!file||!['strand','nap','summer','mall'].includes(chapter))throw Error('Usage: node scripts/strand-cat.mjs model.fbx [strand|nap|summer|mall]');
const bytes=await readFile(file);
let image;
// Resolve the referenced texture without a browser DOM.
TextureLoader.prototype.load=url=>{image=join(dirname(file),url);return new Texture()};
const model=new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
model.updateMatrixWorld();
const mesh=model.getObjectByProperty('isMesh',true);
// The source looks along +X. Bake the import transform and turn to face +Z.
const geo=mergeVertices(mesh.geometry.applyMatrix4(mesh.matrixWorld).rotateY(-Math.PI/2),1e-6);
// Guanyu.fbx uses centimetres. Guanyu.mat supplies the local atlas.
if(chapter==='mall'){
  geo.scale(.01,.01,.01);
  image=join(dirname(file),'GuanyuUV.jpg');
}
const {position:p,uv,normal:n}=geo.attributes;
const out=new Uint16Array(1+6*p.count+geo.index.count);
out[0]=p.count;
for(let i=0;i<p.count;i++){
  // Store unit-box positions, UVs and a soft key light in model space.
  const light=.83+.12*n.getY(i)+.13*n.getZ(i)-.07*n.getX(i);
  const row=[p.getX(i)+.5,p.getY(i),p.getZ(i)+.5,uv.getX(i),uv.getY(i),light/1.1];
  for(const [k,x] of row.entries()){
    if(!(x>=-1e-6&&x<=1.000001))throw Error('Unexpected cat mesh bounds');
    out[1+i*6+k]=Math.round(x*65535);
  }
}
out.set(geo.index.array,1+6*p.count);
const path=new URL('../assets/',import.meta.url);
await writeFile(new URL(chapter+'-cat.bin',path),out);
// The summer Unity material overrides the missing FBM with the winged skin.
if(chapter==='summer')image=join(dirname(file),'GreatOldOne_Wings_BaseColor.jpg');
await sharp(image).webp({quality:86,effort:6}).toFile(fileURLToPath(new URL(chapter+'-cat.webp',path)));
console.log(p.count,'vertices,',geo.index.count/3,'triangles');
