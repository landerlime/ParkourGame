import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferAttribute,BufferGeometry,Matrix4,PerspectiveCamera,Sphere,Vector3} from 'three';
import {FixtureCulling} from '../src/fixture-culling.js';
import {bakeScene} from '../src/bake.js';
import {sceneInput} from '../src/level.js';
import {packTiles,tileGeometry} from '../src/nearby.js';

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
  // The first triangle stays in place. Only the next two are uploaded.
  assert.deepEqual(geometry.index.updateRanges,[{start:3,count:6}]);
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

test('switching off the mirror trims only the changed suffix, even across skipped draws',()=>{
  const geo=new BufferGeometry().setIndex([0,1,2,3,4,5,6,7,8]);
  const ranges=[0,20,0].map((x,i)=>({start:3*i,count:3,center:[x,0,-5],radius:.1}));
  const cull=new FixtureCulling(geo,ranges);
  const main=camera(0),mirror=projection(camera(20));
  cull.update(main,mirror);
  cull.update(main);
  assert.equal(geo.drawRange.count,6);
  assert.deepEqual([...geo.index.array.slice(0,6)],[0,1,2,6,7,8]);
  assert.deepEqual(geo.index.updateRanges,[{start:3,count:3}]);
  geo.index.clearUpdateRanges();
  cull.update(camera(20));
  assert.deepEqual(geo.index.updateRanges,[{start:0,count:3}]);
  cull.update(main,mirror);
  assert.deepEqual(geo.index.updateRanges,[{start:0,count:9}]);
  assert.deepEqual([...geo.index.array],[0,1,2,3,4,5,6,7,8]);
});

test('separate regions refresh when re-entering the frustum from another direction',()=>{
  const cull=new FixtureCulling(new BufferGeometry().setIndex([0,1,2]),[
    {start:0,count:3,center:[0,0,-5],radius:.5}
  ]);
  const geo=new BufferGeometry().setIndex([0,1,2,3,4,5]);
  geo.boundingSphere=new Sphere(new Vector3(25,0,-5),6);
  cull.add(geo,[20,30].map((x,i)=>({start:3*i,count:3,center:[x,0,-5],radius:.5})));
  cull.update(camera(20));
  assert.equal(geo.drawRange.count,3);
  assert.deepEqual([...geo.index.array.slice(0,3)],[0,1,2]);
  const version=geo.index.version;
  cull.update(camera(0));
  assert.equal(geo.index.version,version);
  cull.update(camera(30));
  assert.equal(geo.drawRange.count,3);
  assert.deepEqual([...geo.index.array.slice(0,3)],[3,4,5]);
});

function checkBounds(raw,map){
  const array=key=>raw.attributes.find(([name])=>name===key)[1];
  const pos=array('position'),tone=array('tone'),uv=array('uv');
  let offset=0;
  for(const {start,count,center:[x,y,z],radius} of raw.fixtureRanges){
    assert.equal(start,offset);
    assert.ok(count>0&&count%3===0);
    for(const id of raw.index.subarray(start,start+count)){
      const i=id*3;
      const k=tone[id*4+3];
      let motion=0;
      if(map==='nap'&&k===31||map==='summer'&&k===45)motion=2*Math.hypot(uv[id*2],uv[id*2+1]);
      else if(map==='nap'&&(k===30||k===34))motion=.34;
      else if((map==='nap'||map==='mall')&&k===33)motion=.073*Math.abs(uv[id*2]);
      else if(map==='summer'&&(k===75||k===76))motion=1.23*(k===75?.044:.077*Math.abs(1-uv[id*2+1]));
      assert.ok(Math.hypot(pos[i]-x,pos[i+1]-y,pos[i+2]-z)+motion<=radius+1e-6);
    }
    offset+=count;
  }
  assert.equal(offset,raw.index.length);
}

function checkRanges(raw){
  checkBounds(raw,'strand');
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

for(const id of ['nap','summer','mall']){
  test(id+' keeps ordered fixture spans and animation bounds after transfer and quality changes',async()=>{
    for(const near of [false,true]){
      const {scene,buffers}=await bakeScene({...sceneInput(id),near},()=>{},true);
      const {meshes}=structuredClone(scene,{transfer:buffers}).layouts[0];
      const fixtures=meshes.find(m=>m.name==='Fixtures');
      assert.ok(meshes.every(m=>m===fixtures||!m.fixtureRanges));
      if(id==='nap'){
        assert.ok(fixtures.regions.filter(r=>r.fixtureRanges).length>1);
        for(const region of fixtures.regions){
          if(region.fixtureRanges)checkBounds({...tileGeometry(fixtures,region),fixtureRanges:region.fixtureRanges},id);
        }
      }else{
        checkBounds(fixtures,id);
        if(!near)packTiles(fixtures);
        assert.equal(fixtures.fixtureRanges,fixtures.tiles);
        checkBounds(fixtures,id);
      }
    }
  });
}
