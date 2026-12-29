// node scripts/ch15.mjs (project dependencies + python3 with Pillow/WebP).
// Convert the artist's packed Driver GLB, without loading a GLTF parser
// or an extra running clip in the game. See ch36.py for the stream layout.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {BufferAttribute,BufferGeometry,Matrix4,Vector3} from 'three';

const asset=name=>new URL('../assets/'+name,import.meta.url);
const glb=readFileSync(new URL('../assets-source/Ch15/Ch15-Driver.glb',import.meta.url));
assert.equal(glb.toString('ascii',0,4),'glTF');
assert.equal(glb.readUInt32LE(4),2);
const end=20+glb.readUInt32LE(12);
const doc=JSON.parse(glb.toString('utf8',20,end));
const data=glb.subarray(end+8);
function block(i){
  const {buffer,byteOffset=0,byteLength}=doc.bufferViews[i];
  assert.equal(buffer,0);
  return data.subarray(byteOffset,byteOffset+byteLength);
}

// This export uses KHR_mesh_quantization. In particular, each signed
// normal occupies four bytes even though only three are components.
function stream(i,type,components,width){
  const a=doc.accessors[i],view=doc.bufferViews[a.bufferView];
  const Type=({5120:Int8Array,5121:Uint8Array,5123:Uint16Array,5126:Float32Array})[type];
  assert.equal(a.componentType,type);
  assert.equal(a.type,components);
  assert.equal(a.byteOffset??0,0);
  assert.equal(view.byteStride??width*Type.BYTES_PER_ELEMENT,width*Type.BYTES_PER_ELEMENT);
  const bytes=block(a.bufferView);
  assert.equal(bytes.length,a.count*width*Type.BYTES_PER_ELEMENT);
  return new Type(bytes.buffer,bytes.byteOffset,a.count*width);
}

const [mesh]=doc.meshes,[skin]=doc.skins,[primitive]=mesh.primitives;
const attr=primitive.attributes;
const positions=stream(attr.POSITION,5126,'VEC3',3);
const normals=stream(attr.NORMAL,5120,'VEC3',4);
const uv=stream(attr.TEXCOORD_0,5123,'VEC2',2);
const bones=stream(attr.JOINTS_0,5121,'VEC4',4);
const weights=stream(attr.WEIGHTS_0,5121,'VEC4',4);
const index=stream(primitive.indices,5123,'SCALAR',1);
const vertices=positions.length/3;
assert(vertices<65536&&index.every(i=>i<vertices));

// running.bin uses Ch36's key order, but each body needs its own bind
// points. Inverse bind matrices map mesh metres to bone-local centimetres.
// Turn the whole T-pose from +Z to -Z, preserving handedness and winding.
const reference=readFileSync(asset('ch36.bin'));
const names=Object.keys(JSON.parse(reference.toString('utf8',8,8+reference.readUInt32LE(4))).joints);
const bind=stream(skin.inverseBindMatrices,5126,'MAT4',16);
const source=skin.joints.map(n=>doc.nodes[n].name.split(':').at(-1));
const lookup=source.map(name=>names.indexOf(name));
const joints={};
for(const name of names){
  const i=source.indexOf(name);
  assert(i>=0,name);
  const {elements:m}=new Matrix4().fromArray(bind,16*i).invert();
  joints[name]=[-m[12],m[13],-m[14]].map(v=>+v.toFixed(6));
}
assert(joints.LeftArm[0]<0&&joints.RightArm[0]>0&&joints.LeftToeBase[2]<joints.LeftFoot[2]);
const coords=new Int16Array(positions.length),normal=new Int8Array(positions.length);
for(let i=0;i<vertices;i++){
  let sum=0;
  for(let k=0;k<4;k++){
    const j=i*4+k;
    sum+=weights[j];
    // The thirteen unweighted Mixamo endpoints have no running track.
    assert(!weights[j]||lookup[bones[j]]>=0);
    bones[j]=weights[j]?lookup[bones[j]]:0;
  }
  assert.equal(sum,255);
  for(let k=0;k<3;k++){
    const j=i*3+k,sign=k===1?1:-1;
    positions[j]*=sign;
    assert(Math.abs(positions[j])<2);
    coords[j]=Math.round(positions[j]*16384);
    normal[j]=normals[4*i+k]*sign;
  }
  // TextureLoader flips images on upload, unlike glTF's top-left UVs.
  uv[i*2+1]=65535-uv[i*2+1];
}

// Supply the same tangent stream as Ch36. Flat colour swatches may
// collapse a UV triangle, in which case any orthogonal tangent works.
const geometry=new BufferGeometry();
geometry.setIndex(new BufferAttribute(index,1));
geometry.setAttribute('position',new BufferAttribute(positions,3));
geometry.setAttribute('normal',new BufferAttribute(Float32Array.from(normal),3));
geometry.normalizeNormals();
geometry.setAttribute('uv',new BufferAttribute(uv,2,true));
geometry.computeTangents();
const tangent=new Int8Array(vertices*4),t=new Vector3(),n=new Vector3();
for(let i=0;i<vertices;i++){
  t.fromBufferAttribute(geometry.attributes.tangent,i);
  if(t.lengthSq()<.01){
    n.fromBufferAttribute(geometry.attributes.normal,i);
    t.set(0,Math.abs(n.z)>.9?1:0,Math.abs(n.z)>.9?0:1).cross(n).normalize();
  }
  tangent.set([t.x,t.y,t.z,geometry.attributes.tangent.getW(i)].map(v=>Math.round(v*127)),i*4);
}

// Decompose the nested artist ranges so each index is stored once.
// Wall view is the prefix before upper (helmet and back thrusters).
const {left,right,lower,wall,full}=mesh.extras.drawRanges;
assert.deepEqual([left[0],right[0],lower[0]],[0,left[1],left[1]+right[1]]);
assert.deepEqual(full,[0,index.length]);
assert.equal(wall[0],0);
const ranges={left:left[1],right:right[1],lower:lower[1],
  torso:wall[1]-lower[0]-lower[1],upper:full[1]-wall[1]};
assert(Object.values(ranges).every(n=>n>0&&n%3===0));
const metadata=Buffer.from(JSON.stringify({vertices,joints,ranges}));
const header=Buffer.alloc(8+Math.ceil(metadata.length/4)*4,32);
header.write('CH15');
header.writeUInt32LE(header.length-8,4);
metadata.copy(header,8);
const binary=Buffer.concat([header,coords,uv,normal,tangent,bones,weights,Buffer.alloc(vertices%2),index]
  .map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)));

const material=doc.materials[primitive.material];
function webp(texture,lossless){
  const image=doc.images[doc.textures[texture.index].source];
  return execFileSync('python3',['-c',`
from PIL import Image
import io, sys
im = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB")
im.save(sys.stdout.buffer, "WEBP", method=6, quality=94, lossless=${lossless?'True':'False'})
`],{input:block(image.bufferView)});
}
const color=webp(material.pbrMetallicRoughness.baseColorTexture,false);
const lights=webp(material.emissiveTexture,true);
writeFileSync(asset('ch15.bin'),binary);
writeFileSync(asset('ch15-diffuse.webp'),color);
writeFileSync(asset('ch15-emissive.webp'),lights);
console.log({vertices,joints:names.length,ranges,bytes:binary.length+color.length+lights.length});
