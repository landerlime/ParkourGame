import {sightline} from './sightline.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {chapter,floorAt,selectLevel,solids} from '../src/level.js';
import {Runner,DT} from '../src/physics.js';
import {bakeLight,lightAt} from '../src/lighting.js';
import {Pilot} from '../src/pilot.js';
import {summerLine} from './summer-line.mjs';
import {fitting} from '../src/maps/summer.js';
import {carryToy,focusPeg} from '../src/maps/summer-carry.js';
import {testBody} from './character.mjs';
import {Mesh,PerspectiveCamera,Scene,Vector3} from 'three';

test('蝉鸣实际输入逐处取下风车头，带回起点逐杆装齐才结束',()=>{
  selectLevel('summer');
  const check=sightline(),pickups=[],installs=[],contacts=new Set();
  const p=new Runner((event,n)=>{
    if(event==='pinwheel')pickups.push(n);
    if(event==='install')installs.push(n);
  });
  const bot=new Pilot(summerLine.flat());
  let carried=false;
  for(let i=0;i<95/DT&&!p.complete;i++){
    p.tick(p.mount?{}:bot.drive(p));check(p);
    if(p.support)contacts.add(p.support.id);
    if(p.held.length===4){carried=true;assert.ok(!p.complete)}
    assert.equal(p.respawning,0);
    if(!p.vault&&!p.scramble)assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
  }
  assert.ok(carried&&p.complete);
  assert.deepEqual(pickups,[0,2,3,1]);
  assert.deepEqual(installs,[0,1,2,3]);
  assert.deepEqual(p.installed,pickups);
  assert.ok(p.pinwheels===15&&!p.held.length&&p.cp===4&&!p.falls);
  assert.equal(p.splits.length,6);
  assert.ok(p.splits.slice(1).every((s,i)=>s>p.splits[i]));
  for(const id of ['climbing-step','cellar-floor','sheds-corner','roof-cap'])assert.ok(contacts.has(id),id);
  assert.ok(p.travelled>600&&p.peak>13);
});

function reach(p,{x,y,z}){
  // Check the proximity trigger separately from the input-only run.
  Object.assign(p,{x,y,z});
  p.progress(x,z);
  for(let i=0;i<1/DT&&p.mount;i++)p.tick({});
  assert.equal(p.mount,null);
}

test('触杆后伸手，扣合时才交出风车头，最后一次收手后才结算',()=>{
  selectLevel('summer');
  const events=[];
  const p=new Runner((e,n)=>events.push([e,n]));
  for(const w of chapter.pinwheels)reach(p,w);
  p.time=21;p.started=true;
  for(let i=0;i<4;i++){
    const {x,z}=chapter.poles[i+1];
    Object.assign(p,{x,y:0,z});
    p.progress(x,z);
    assert.deepEqual(events.at(-1),['mount',i]);
    assert.equal(p.held[0],i);
    assert.equal(p.installed[i],-1);
    for(let n=0;n<1/DT&&p.mount;n++){
      p.tick({forward:1,jump:true});
      assert.equal(p.time,21);
      assert.equal(p.z,z);
      if(!p.mount)break;
      const clicked=p.mount.age>=fitting.click;
      assert.equal(p.cp,i+Number(clicked));
      assert.equal(p.installed[i],clicked?i:-1);
      assert.equal(p.complete,false);
    }
    assert.equal(p.mount,null);
    assert.equal(p.complete,i===3);
  }
  assert.deepEqual(events.map(([key])=>key),[...Array(4).fill('pinwheel'),...Array(4).fill(['mount','install']).flat(),'finish']);
  p.newRun();
  reach(p,chapter.pinwheels[2]);
  const {x,z}=chapter.poles[2];
  Object.assign(p,{x,y:0,z});p.progress(x,z);
  assert.ok(p.mount);p.newRun();
  for(let i=0;i<1/DT;i++)p.tick({});
  assert.ok(!p.mount&&!p.held.length&&!p.cp&&!p.complete);
});

test('横竖屏手持模型与下一枚风车一致，扣合时纸叶和轴心在屏幕上对齐',()=>{
  selectLevel('summer');
  const world=new Scene(),body=testBody();
  for(const i of chapter.pinwheels.keys()){
    const wheel=new Mesh();
    wheel.name='Windmill '+i;world.add(wheel);
  }
  const toy=carryToy(world,body,{grain:{value:null}});
  const hand=body.scene.getObjectByName('Carried pinwheel');
  for(const aspect of [16/9,390/844]){
    const p=new Runner(),cam=new PerspectiveCamera(72,aspect,.03,512);
    reach(p,chapter.pinwheels[3]);reach(p,chapter.pinwheels[1]);
    p.time=2;
    const pose=toy.pose(p,cam,1,.75);
    assert.ok(hand.visible&&hand.position.x>0&&hand.position.y<0);
    assert.equal(hand.children[0].geometry,world.getObjectByName('Windmill 3').geometry);
    const pole=chapter.poles[4];
    Object.assign(p,{x:pole.x,y:0,z:pole.z+.82});
    p.progress(p.x,p.z);
    for(let i=0;i<41;i++)p.tick({});
    const distance=focusPeg(cam,p,.75);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const press=toy.pose(p,cam,2,.75,distance);
    assert.ok(press.wrist.y>pose.wrist.y&&hand.visible);
    body.prepare(cam,p,DT,{limbs:true,motion:.75},0,press);
    const wrist=new Vector3().setFromMatrixPosition(body.rig.matrices.RightHand);
    assert.ok(body.sides[1].arm.visible&&wrist.distanceTo(press.wrist)<.001);
    const hub=hand.position.clone().project(body.camera);
    const peg=new Vector3(pole.x,pole.y,-pole.z-fitting.offset).project(cam);
    assert.ok(Math.hypot(hub.x-peg.x,hub.y-peg.y)<.01);
    for(let i=0;i<14;i++)p.tick({});
    const released=toy.pose(p,cam,2.12,.75,distance);
    assert.ok(!hand.visible&&released.grip<press.grip);
    while(p.mount)p.tick({});
    toy.pose(p,cam,3,.75);
    assert.ok(hand.visible);
    assert.equal(hand.children[0].geometry,world.getObjectByName('Windmill 1').geometry);
  }
  toy.dispose();
  assert.equal(hand.parent,null);
});

test('不同高度隔层不能拾取，地面通路和院门不触发任务',()=>{
  selectLevel('summer');
  const p=new Runner();
  assert.equal(chapter.pinwheels.length,4);
  assert.equal(chapter.poles.length,5);
  for(const [x,y,z] of [[0,0,0],[0,0,-84],[13,0,-152],[128,4,-140],[115,7,0],[0,0,-24.7],[70,0,-26],[71,-1.12,-110],[128,10.3,-152]]){
    reach(p,{x,y,z});
    assert.ok(!p.pinwheels&&!p.cp&&!p.complete);
  }
  for(const w of chapter.pinwheels){
    const o=floorAt(w.x,w.y,w.z);
    assert.ok(o&&Math.abs(o.top-w.y)<.01,w.name);
    assert.ok(p.hasClearance(w.x,w.z,w.y,p.h));
  }
  assert.equal(floorAt(71,0,-110).id,'cellar-roof');
  assert.equal(floorAt(71,-7.2,-110).id,'cellar-floor');
  assert.ok(solids.some(o=>o.id==='cellar-entry'));
});

test('车库和球室处于天光采样范围内，同一位置楼板下比露天暗',()=>{
  selectLevel('summer');
  const volume=bakeLight();
  const sky=(x,y,z)=>lightAt(volume.image.data,x,y,z)[0];
  for(const [x,z,inside,outside] of [[71,-110,-5.6,.5],[128,-152,5.6,12]]){
    assert.ok(sky(x,inside,z)<.5);
    assert.ok(sky(x,outside,z)>.8);
  }
  assert.ok(sky(70,-3.8,-119)>sky(71,-3.8,-110));
  volume.dispose();
});

test('回到检查点保留已安装和手持的风车',()=>{
  selectLevel('summer');
  const p=new Runner();
  p.tick({forward:1});
  reach(p,chapter.pinwheels[2]);
  reach(p,{...chapter.poles[1],y:0});
  reach(p,chapter.pinwheels[0]);
  const splits=p.splits.slice();
  p.returnToCheckpoint();
  for(let i=0;i<60&&p.respawning;i++)p.tick({});
  assert.deepEqual([p.x,p.y,p.z,p.cp,p.falls],[0,0,0,1,0]);
  assert.deepEqual(p.installed,[2,-1,-1,-1]);
  assert.deepEqual(p.held,[0]);
  assert.deepEqual(p.splits,splits);
});

test('可以任意顺序取回和分批安装，样杆及已装好的杆不会重复消耗，重开清零',()=>{
  selectLevel('summer');
  const events=[];
  const p=new Runner(name=>events.push(name));
  const pickup=i=>reach(p,chapter.pinwheels[i]);
  const install=i=>reach(p,{...chapter.poles[i],y:0});
  install(1);
  pickup(3);pickup(3);install(0);
  assert.deepEqual(p.held,[3]);
  install(4);
  assert.deepEqual(p.installed,[-1,-1,-1,3]);
  pickup(1);install(4);pickup(0);pickup(2);
  assert.deepEqual(p.held,[1,0,2]);
  assert.ok(!p.complete);
  install(3);install(1);
  assert.ok(!p.complete&&p.cp===3);
  install(2);install(2);
  assert.deepEqual(p.installed,[0,2,1,3]);
  assert.ok(p.complete);
  for(const [key,n] of [['pinwheel',4],['install',4],['finish',1]])
    assert.equal(events.filter(e=>e===key).length,n);
  p.newRun();
  assert.ok(!p.pinwheels&&!p.complete&&!p.cp&&!p.held.length);
  assert.deepEqual(p.installed,[-1,-1,-1,-1]);
});

test('站在相邻两杆之间只安装最近的一支，靠近下一根才继续安装',()=>{
  selectLevel('summer');
  const p=new Runner();
  reach(p,chapter.pinwheels[0]);
  reach(p,chapter.pinwheels[1]);
  for(let i=0;i<10;i++)reach(p,{x:-2.46,y:0,z:-5.37});
  assert.deepEqual(p.installed,[-1,-1,-1,0]);
  assert.deepEqual(p.held,[1]);
  reach(p,{x:-2.14,y:0,z:-5.37});
  assert.deepEqual(p.installed,[-1,-1,1,0]);
});

test('从车棚缺口落到路面，或从屋顶落到草地，都能原地继续',()=>{
  selectLevel('summer');
  for(const [x,y,z,landing] of [[54,2.64,-152,0],[70,16.505,-35,-1.27],[71,0,-119,-7.2]]){
    const p=new Runner();
    reach(p,chapter.pinwheels[0]);
    Object.assign(p,{x,y,z,ground:false,started:true,support:null,fallPeak:y});
    for(let i=0;i<3/DT&&!p.ground;i++)p.tick({});
    assert.ok(p.ground&&!p.respawning&&!p.falls);
    assert.ok(Math.abs(p.y-landing)<.001,[x,p.y,z].join(','));
    assert.deepEqual(p.held,[0]);
  }
});
