import test from 'node:test';
import assert from 'node:assert/strict';
import {initialMap,maps} from '../src/maps/catalog.js';
import {chapter,decor,floorAt,selectLevel,solids} from '../src/level.js';
import {DT,Runner,tune} from '../src/physics.js';
import {scenery} from '../src/maps/scenery.js';
import {runs} from '../src/maps/runs.js';
import {Pilot} from '../src/pilot.js';
import {TagRound} from '../src/tag-round.js';

test('追逃复用初代池核《退潮以后》的整张地图、海门和场景摆设',()=>{
  selectLevel('pool');
  const original={solids,decor,gate:chapter.gate,marks:chapter.marks,hero:chapter.hero};
  selectLevel('tag');
  assert.deepEqual({solids,decor,gate:chapter.gate,marks:chapter.marks,hero:chapter.hero},original);
  assert.deepEqual(chapter.gate,[-10.8,4.8,358,3.6,8]);
  assert.ok(decor.some(o=>o.type==='portal'&&o.z>358));
  assert.equal(initialMap('tag'),chapter);
  assert.ok(!maps.includes(chapter));
});

test('八人从浅池出发，起点互不重叠且脚下都有支撑',()=>{
  selectLevel('tag');
  assert.equal(chapter.spawns.length,8);
  for(const [i,s] of chapter.spawns.entries()){
    const p=new Runner();
    p.safe={...s,body:floorAt(s.x,s.y,s.z)};
    p.spawn();
    assert.ok(['start','sill'].includes(p.support.id));
    assert.equal(p.support.top,p.y);
    assert.ok(p.hasClearance(p.x,p.z,p.y,tune.height));
    for(const other of chapter.spawns.slice(0,i))assert.ok(Math.hypot(other.x-p.x,other.z-p.z)>2*tune.radius);
  }
});

test('从浅池经分水墙、蓄水堂和溢洪道跑穿海门后继续追逃，落海就近复位',()=>{
  selectLevel('tag');
  const events=[],p=new Runner(e=>events.push(e)),pilot=new Pilot(runs.pool);
  const ghost=new Runner();
  const r=new TagRound([p,ghost],{random:()=>.75});
  for(let i=0;i<45/DT&&p.z<361;i++)r.step([pilot.drive(p)]);
  assert.ok(p.z>360.6&&p.support.id==='last-dock'&&!p.complete&&!p.falls);
  assert.ok(events.includes('wall')&&events.includes('slide')&&!events.includes('finish'));
  assert.equal(r.phase,'hunt');
  for(let i=0;i<3/DT&&!events.includes('respawn');i++)r.step([{forward:1}]);
  assert.equal(p.falls,1);
  assert.ok(events.includes('respawn')&&p.ground&&p.z>348&&p.z<365);
  assert.equal(p.support.id,'last-dock');
  assert.equal(r.phase,'hunt');
  assert.equal(r.humans,1);
});

test('追逃可烘焙原图十片水面、梯子和日光门',()=>{
  selectLevel('tag');
  const meshes=new Map();
  const {water}=scenery((batch,name)=>meshes.set(name,batch),()=>{});
  assert.equal(water.idx.length,10*6);
  for(const b of [meshes.get('Architecture'),meshes.get('Fixtures'),water]){
    assert.ok(b.idx.length>0);
    for(const values of [b.p,b.n,b.c,b.uv])assert.ok(values.every(Number.isFinite));
  }
});
