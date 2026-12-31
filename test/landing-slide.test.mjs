import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,tune} from '../src/physics.js';
import {Controls} from '../src/input.js';
import {defaultBindings} from '../src/key-bindings.js';
import {selectLevel} from '../src/level.js';
import {SpeedMeter} from '../src/speed-meter.js';

selectLevel('strand');
const run={forward:1},jump={...run,jump:true},slide={...run,crouch:true,slide:true};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

function keysOnDeck(bindings){
  const events=[];
  const p=Object.assign(new Runner(e=>events.push(e)),{x:0,z:-10,vz:tune.ground});
  const c=Object.assign(Object.create(Controls.prototype),{
    keys:new Set(),forward:0,strafe:0,pointers:{jump:new Set(),slide:new Set()},
    page:{bindings,player:p,settings:{wallAlign:true},playable:()=>true,inMenu:()=>false}
  });
  const down=code=>c.down({code,preventDefault(){}});
  down('KeyW');
  return {p,events,down,up:code=>c.keys.delete(code),step:()=>p.tick(c.read())};
}

test('W with left Shift or a rebound crouch key slides on the first grounded frame even after a full jump hold',()=>{
  for(const key of ['ShiftLeft','ControlLeft','ControlRight','KeyC'])for(const pressAt of [1,45,86]){
    const {p,events,down,up,step}=keysOnDeck(key==='ShiftLeft'?undefined:{...defaultBindings,slide:key});
    down('Space');step();up('Space');
    assert.ok(!p.ground);
    for(let i=1;i<=100&&!p.ground;i++){
      if(i===pressAt)down(key);
      step();
    }
    assert.ok(p.ground&&p.low);
    assert.equal(p.action,'slide');
    near(p.speed,pressAt===86?10.35:9.5);
    assert.equal(events.filter(e=>e==='slide').length,1);
    up(key);step();
    assert.ok(!p.low&&!p.slide);
  }
});

test('a quick left Shift tap registers and a second press during cooldown slides without another push',()=>{
  const {p,events,down,up,step}=keysOnDeck();
  down('ShiftLeft');up('ShiftLeft');step();
  assert.equal(p.action,'slide');
  near(p.speed,tune.ground+tune.slideBoost);
  step();
  assert.ok(!p.slide&&!p.low&&p.cool>0);
  const {speed,cool}=p;
  down('ShiftLeft');step();
  assert.equal(p.action,'slide');
  near(p.speed,speed);
  near(p.cool,cool-DT);
  for(let i=0;i<150;i++)step();
  assert.equal(events.filter(e=>e==='slide').length,2);
});

// Leave the right-hand arcade at 1800 cm/s and land on the start terrace.
function fromWall(){
  const meter=new SpeedMeter(),events=[];
  const p=Object.assign(new Runner(name=>{
    meter.event(name,p);
    if(name==='slide'||name==='jump')events.push(name);
  }),{x:2.87,y:.7,z:7.8,yaw:Math.PI,lastYaw:Math.PI,
    ground:false,coyote:0,vz:-17,boost:4.6});
  p.tick(run);
  assert.ok(p.wall);
  near(p.speed,18);
  p.tick(jump);
  assert.ok(p.lostWall.kicked);
  return {p,meter,events};
}
function land(p){
  let steps=0;
  while(!p.ground&&steps<120){p.tick(run);steps++}
  assert.ok(p.ground&&p.chainReady);
  return steps;
}

test('a wall landing pays identical speed, stored bonus and one meter pulse for a slide or hop',()=>{
  for(const wait of [0,4,8,11]){
    const a=fromWall(),b=fromWall();
    for(const r of [a,b]){
      land(r.p);
      for(let i=0;i<wait;i++)r.p.tick(wait===8?{}:run);
      r.p.tick(r===a?slide:jump);
      assert.equal(r.meter.count,2); // wall, then one landing reward
      assert.equal(r.p.bonus.kind,'chain');
      assert.equal(r.p.bonus.action,r===a?'slide':'jump');
      near(r.p.bonus.amount,1.7);
      near(r.p.speed,19.7);
      near(r.p.boost,7.3);
      assert.ok(!r.p.chainReady&&!r.p.landed);
    }
    assert.ok(a.p.ground&&a.p.slide&&a.p.low&&!a.p.vy);
    assert.ok(!b.p.ground&&b.p.vy>0);
    for(let i=0;i<8;i++)a.p.tick({...run,crouch:true});
    near(a.p.speed,19.7);
    a.p.tick(jump);
    assert.ok(!a.p.ground&&!a.p.slide&&!a.p.low);
    assert.equal(a.meter.count,2);
    near(a.p.boost,7.3*Math.exp(-.8*DT));
    assert.deepEqual(a.events,['slide','jump']);
  }
});

test('a held slide always starts on contact and shares the hop reward window on short drops',()=>{
  const count=land(fromWall().p);
  for(let early=0;early<=20;early++){
    const {p,meter,events}=fromWall();
    const hop=fromWall();
    for(let i=1;i<=count;i++){
      const pressed=i===count-early;
      p.tick({...run,slide:pressed,crouch:i>=count-early});
      hop.p.tick(pressed?jump:run);
    }
    hop.p.tick(run);
    assert.ok(p.ground&&p.low);
    const perfect=early*DT<tune.rewardBuffer;
    assert.equal(perfect,hop.meter.count===2,'jump window at '+early);
    assert.equal(p.action,'slide');
    near(p.speed,perfect?19.7:18);
    assert.equal(meter.count,hop.meter.count);
    assert.deepEqual(events,['slide']);
    for(let j=0;j<6;j++)p.tick({...run,crouch:true});
    assert.equal(meter.count,hop.meter.count);
    p.tick(run);
    assert.ok(!p.low&&!p.slide);
  }
});

test('holding slide before a flat landing queues one full bonus and release cancels it',()=>{
  for(const cancel of [false,true]){
    const events=[];
    const p=Object.assign(new Runner(e=>events.push(e)),{x:0,z:-10,vz:tune.ground});
    p.tick(jump);
    for(let n=0;n<100&&(p.vy>0||p.y>.8);n++)p.tick(run);
    assert.ok(!p.ground&&p.vy<0);
    p.tick(slide);
    for(let n=0;n<20&&!p.ground;n++)p.tick({...run,crouch:!cancel});
    assert.ok(p.ground);
    near(p.speed,cancel?9.5:10.35);
    assert.equal(p.action,cancel?'run':'slide');
    assert.equal(events.filter(e=>e==='slide').length,cancel?0:1);
    assert.equal(p.queuedSlide,0);
  }
});

test('late, slow and cancelled inputs cannot score, simultaneous buttons cannot stack',()=>{
  for(const mode of ['late','slow','cancel','both','cooldown']){
    const {p,meter,events}=fromWall();
    if(mode==='cancel'){
      const n=land(fromWall().p);
      for(let i=1;i<=n;i++)p.tick(i===n-2?slide:run);
      assert.ok(p.ground&&!p.low&&!p.slide);
      assert.deepEqual(events,[]);
    }else{
      if(mode==='slow'){p.vx=0;p.vz=-7;p.limitAfterContact()}
      land(p);
      if(mode==='late')for(let i=0;i<12;i++)p.tick(run);
      if(mode==='cooldown')p.cool=.3;
      p.tick({...slide,jump:mode==='both'});
      assert.deepEqual(events,mode==='slow'?[]:[mode==='both'?'jump':'slide']);
      if(mode==='slow')assert.equal(p.action,'crouch');
    }
    const awarded=mode==='both'||mode==='cooldown';
    assert.equal(meter.count,awarded?2:1,mode);
    if(awarded)near(p.speed,19.7);
  }
});
