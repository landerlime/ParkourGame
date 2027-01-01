import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferAttribute,BufferGeometry,Matrix4,PerspectiveCamera} from 'three';
import {FixtureCulling} from '../src/fixture-culling.js';
import {bakeScene} from '../src/bake.js';
import {sceneInput} from '../src/level.js';
import {packTiles} from '../src/nearby.js';

function camera(x,y=0,z=0){
  const cam=new PerspectiveCamera(60,1,.054,1850);
  cam.position.set(x,y,z);
  cam.updateMatrixWorld();
  return cam;
}
const projection=cam=>new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);

test('one fixture draw keeps the union of both frusta in original order, including after a turn',()=>{
  const geometry=new BufferGeometry().setIndex([0,1,2,3,4,5,6,7,8,9,10,11]);
  const baked=geometry.index.array;
  const ranges=[20,40,0,3].map((x,i)=>({start:i*3,count:3,center:[x,0,-5],radius:.5}));
  const culling=new FixtureCulling(geometry,ranges);
  const active=()=>Array.from(geometry.index.array.subarray(0,geometry.drawRange.count));
  // The sun is rendered before any camera-dependent filtering.
  assert.deepEqual(active(),Array.from(baked));
  const main=camera(0),mirror=projection(camera(20));
  culling.update(main,mirror);
  assert.deepEqual(active(),[0,1,2,6,7,8,9,10,11]);
  assert.deepEqual(geometry.index.updateRanges,[{start:0,count:9}]);
  const version=geometry.index.version;
  culling.update(camera(.1),mirror);
  assert.equal(geometry.index.version,version);
  culling.update(camera(60),projection(camera(60)));
  assert.deepEqual(active(),[]);
  culling.update(camera(40),projection(camera(40)));
  assert.deepEqual(active(),[3,4,5]);
  assert.deepEqual(geometry.index.updateRanges,[{start:0,count:3}]);
  culling.update(main,mirror);
  assert.deepEqual(active(),[0,1,2,6,7,8,9,10,11]);
  assert.deepEqual(Array.from(baked),Array.from({length:12},(_,i)=>i));
  geometry.dispose();
});

function checkRanges(raw){
  const pos=raw.attributes.find(([name])=>name==='position')[1];
  let offset=0;
  for(const {start,count,center:[x,y,z],radius} of raw.fixtureRanges){
    assert.equal(start,offset);
    assert.ok(count>0&&count%3===0);
    for(const id of raw.index.subarray(start,start+count)){
      const i=id*3;
      assert.ok(Math.hypot(pos[i]-x,pos[i+1]-y,pos[i+2]-z)<=radius);
    }
    offset+=count;
  }
  assert.equal(offset,raw.index.length);
  const geometry=new BufferGeometry().setIndex(new BufferAttribute(raw.index,1));
  const culling=new FixtureCulling(geometry,raw.fixtureRanges);
  culling.update(camera(0,1.61),projection(camera(0,-6.31)));
  assert.ok(geometry.drawRange.count>0&&geometry.drawRange.count<raw.index.length);
  geometry.dispose();
}

test('Strand fixture bounds survive worker transfer, low preset startup and later repacking',async()=>{
  for(const near of [false,true]){
    const {scene,buffers}=await bakeScene({...sceneInput('strand'),near},()=>{},true);
    const {meshes}=structuredClone(scene,{transfer:buffers}).layouts[0];
    const fixtures=meshes.find(m=>m.name==='Fixtures');
    assert.deepEqual(meshes.filter(m=>m.fixtureRanges).map(m=>m.name),['Fixtures']);
    checkRanges(fixtures);
    if(!near)packTiles(fixtures);
    assert.equal(fixtures.fixtureRanges,fixtures.tiles);
    checkRanges(fixtures);
  }
});
