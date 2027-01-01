import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {maps} from '../src/maps/catalog.js';
import {Fireworks,watchNewYear} from '../src/fireworks.js';

function calendar(t,now){
  t.mock.timers.enable({apis:['Date','setTimeout'],now:+now});
  globalThis.window=new EventTarget();
  globalThis.document=new EventTarget();
  const changes=[];
  const stop=watchNewYear(active=>changes.push(active));
  t.after(()=>{
    stop();
    delete globalThis.window;
    delete globalThis.document;
  });
  return {changes,stop};
}

test('New Year starts and ends at local midnight while the game stays open',t=>{
  const {changes}=calendar(t,new Date(2026,11,31,23,59,59,950));
  t.mock.timers.tick(49);
  assert.deepEqual(changes,[]);
  t.mock.timers.tick(1);
  assert.deepEqual(changes,[true]);
  window.dispatchEvent(new Event('pageshow'));
  t.mock.timers.tick(new Date(2027,0,2)-Date.now()-1);
  assert.deepEqual(changes,[true]);
  t.mock.timers.tick(1);
  assert.deepEqual(changes,[true,false]);
});

test('Lunar New Year starts at local midnight and ends at the start of day two',t=>{
  const {changes}=calendar(t,new Date(2027,1,5,23,59,59,999));
  assert.deepEqual(changes,[]);
  t.mock.timers.tick(1);
  assert.deepEqual(changes,[true]);
  document.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(new Date(2027,1,7)-Date.now()-1);
  assert.deepEqual(changes,[true]);
  t.mock.timers.tick(1);
  assert.deepEqual(changes,[true,false]);
});

test('resuming tracks the lunar date each year, including January and February starts',t=>{
  const {changes}=calendar(t,new Date(2028,0,26,12));
  assert.deepEqual(changes,[true]);
  const resume=date=>{
    t.mock.timers.setTime(+date);
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pageshow'));
  };
  resume(new Date(2028,1,6));
  resume(new Date(2030,1,2,23,59));
  assert.deepEqual(changes,[true,false]);
  resume(new Date(2030,1,3,7));
  resume(new Date(2030,1,4));
  assert.deepEqual(changes,[true,false,true,false]);
});

test('opening on January 1 and resuming across years never doubles the effect',t=>{
  const {changes,stop}=calendar(t,new Date(2028,0,1,23,59));
  assert.deepEqual(changes,[true]);
  t.mock.timers.setTime(+new Date(2028,1,1));
  document.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(changes,[true,false]);
  t.mock.timers.setTime(+new Date(2029,0,1,0,1));
  window.dispatchEvent(new Event('pageshow'));
  document.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(changes,[true,false,true]);
  stop();
  t.mock.timers.tick(new Date(2029,0,2)-Date.now());
  window.dispatchEvent(new Event('pageshow'));
  document.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(changes,[true,false,true]);
});

test('every chapter shares one batch, including the separate finale preview',()=>{
  const scene=new THREE.Scene(),backdrop=new THREE.Object3D();
  const time={value:0},height={value:1080};
  const fx=new Fireworks({time,height}),{mesh}=fx,{geometry,material}=mesh;
  scene.add(mesh);
  assert.ok(geometry.isInstancedBufferGeometry);
  assert.equal(material.uniforms.time,time);
  assert.equal(material.uniforms.height,height);
  assert.equal(material.depthWrite,false);
  assert.equal(material.forceSinglePass,true);
  assert.equal(mesh.layers.test(new THREE.Camera().layers),false);
  for(const map of maps){
    fx.place(map.id,map.finale?backdrop:undefined);
    assert.equal(mesh.geometry,geometry);
    const sites=geometry.attributes.burst;
    assert.ok(geometry.instanceCount>=2&&geometry.instanceCount<=sites.count,map.id);
    for(let i=0;i<geometry.instanceCount;i++)assert.ok(sites.getW(i)>0,map.id);
  }
  assert.equal(backdrop.children.length,1);
  assert.equal(backdrop.children[0].geometry,geometry);
  assert.equal(backdrop.children[0].material,material);
  fx.place('strand');
  assert.equal(backdrop.children.length,0);
  const counts=[-1,0,1,2].map(q=>{
    fx.quality(q);
    return geometry.drawRange.count;
  });
  assert.ok(counts[0]>0&&counts[0]<counts[1]&&counts[1]<counts[2]);
  assert.equal(counts[3],geometry.index.count);
  fx.place('monument',backdrop);
  let released=0;
  for(const resource of [material,geometry])resource.addEventListener('dispose',()=>released++);
  fx.dispose();
  assert.equal(released,2);
  assert.equal(scene.children.length+backdrop.children.length,0);
});
