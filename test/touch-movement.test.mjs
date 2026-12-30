import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Runner,tune} from '../src/physics.js';
import {TouchMovement} from '../src/touch-movement.js';

function stick(mode='fixed'){
  const s=new TouchMovement();
  s.begin(100,200,40,mode);
  return s;
}
function lock(){
  const s=stick();
  s.move(100,164);
  for(let i=0;i<54;i++)s.step(DT,{},true);
  assert.equal(s.locked,true);
  assert.equal(s.progress,1);
  s.end();
  return s;
}

test('light touch, straight runs and air corrections retain distinct stick travel',()=>{
  const s=stick();
  s.move(103,198);
  assert.equal(s.forward,0);assert.equal(s.strafe,0);
  s.move(104,180);
  assert.ok(s.forward>0&&s.forward<1);
  for(const x of [94,100,106]){
    s.move(x,172);
    assert.equal(s.forward,1);
    assert.equal(s.strafe,0);
  }
  s.move(80,200);
  assert.equal(s.strafe,-.5);
  assert.equal(s.forward,0);
  s.move(130,170);
  assert.equal(s.forward,s.strafe);
  assert.ok(Math.abs(Math.hypot(s.forward,s.strafe)-1)<1e-8);
});

test('base follows only beyond the overshoot margin and the thumb can immediately reverse',()=>{
  const s=stick('floating');
  s.move(100,150);
  assert.deepEqual([s.ox,s.oy,s.dx,s.dy],[100,200,0,-40]);
  s.move(100,50);
  assert.deepEqual([s.ox,s.oy,s.dx,s.dy],[100,102,0,-40]);
  s.move(100,114);
  assert.ok(s.forward<0);
});

test('a fixed stick keeps its centre even after a long swipe and returns to neutral there',()=>{
  const s=new TouchMovement();
  s.begin(100,200,40);
  s.move(100,20);
  assert.deepEqual([s.ox,s.oy,s.dx,s.dy,s.forward],[100,200,0,-40,1]);
  s.move(100,200);
  assert.equal(s.forward,0);
  s.move(190,200);
  assert.equal(s.strafe,1);
  assert.equal(s.dx,40);
  assert.equal(s.ox,100);
});

test('direction keys open only the held row and tolerate small movement on the boundary',()=>{
  const s=stick('dpad');
  const at=(x,y)=>{s.move(x,y);return [s.forward,s.strafe]};
  assert.deepEqual(at(60,160),[0,0]);
  assert.deepEqual(at(100,160),[1,0]);
  assert.deepEqual(at(121,160),[1,1]);
  assert.deepEqual(at(119,160),[1,1]);
  assert.deepEqual(at(115,160),[1,0]);
  assert.deepEqual(at(20,165),[1,-1]);
  assert.deepEqual(at(60,200),[0,-1]);
  assert.deepEqual(at(100,200),[0,0]);
  assert.deepEqual(at(100,240),[-1,0]);
  assert.deepEqual(at(60,240),[-1,-1]);
  assert.deepEqual(at(140,240),[-1,1]);
  s.end();
  assert.equal(s.step(DT,{},false),0);
  assert.equal(s.strafe,0);
});

test('only straight forward locks the direction pad, and back or a centre tap cancels',()=>{
  for(const tap of [false,true]){
    const s=stick('dpad');
    const hold=()=>{for(let i=0;i<60;i++)s.step(DT,{},true)};
    s.move(100,160);s.move(60,160);hold();
    assert.equal(s.progress,0);
    s.move(100,160);hold();s.end();
    assert.equal(s.step(DT,{},true),1);
    assert.ok(s.locked);
    s.begin(100,200,40,'dpad');
    s.move(140,160);
    assert.equal(s.strafe,1);
    s.end();
    s.begin(100,200,40,'dpad');
    s.move(100,tap?200:240);
    s.end();
    assert.equal(s.step(DT,{},true),0);
    assert.ok(!s.locked);
  }
});

test('auto-run requires an uninterrupted deliberate push and is opt in',()=>{
  const s=stick();
  for(const [x,y,on] of [[100,160,false],[100,165,true],[116,160,true]]){
    s.move(x,y);
    for(let i=0;i<100;i++)s.step(DT,{},on);
    assert.equal(s.progress,0);
  }
  s.move(100,164);
  for(let i=0;i<53;i++)s.step(DT,{},true);
  assert.ok(s.progress>0&&!s.locked);
  s.end();
  assert.equal(s.step(DT,{},true),0);
  assert.equal(s.progress,0);
});

test('auto-run supports released, steering and sliding thumbs and deliberate cancellation',()=>{
  const s=lock();
  assert.equal(s.step(DT,{},true),1);
  s.begin(100,200,40);s.move(120,200);
  assert.equal(s.step(DT,{},true,true),1);
  assert.equal(s.strafe,.5);
  s.end();
  assert.ok(s.locked);
  s.begin(100,200,40);s.move(100,211);
  assert.ok(s.step(DT,{},true)<0&&!s.locked);
  const tap=lock();
  tap.begin(96,188,40);tap.end();
  assert.equal(tap.step(DT,{wall:{}},true),0);
  for(const cancel of [s=>s.clear(),s=>s.step(DT,{},false),
    s=>s.step(DT,{},true,false,true),s=>s.step(DT,{respawning:.2},true)]){
    const stick=lock();
    cancel(stick);
    assert.equal(stick.step(DT,{},true),0);
    assert.equal(stick.locked,false);
  }
});

test('auto-run keeps a diagonal but does not hide an outward wall release',()=>{
  const s=lock(),p={wall:{side:1}};
  s.begin(100,200,40);
  for(const [x,y,run] of [[70,170,true],[60,200,false]]){
    s.move(x,y);
    assert.equal(s.step(DT,p,true,false,false,true),1);
    assert.equal(s.wallRun,run);
  }
});

test('a momentary release bridges ten physics ticks on a wall, never in free air',()=>{
  const s=stick(),p=Object.assign(new Runner(),{x:-12.02,y:22,z:77,vz:tune.ground,ground:false,coyote:0});
  const step=()=>p.tick({forward:s.step(DT,p,false)});
  s.move(100,170);step();
  assert.ok(p.wall);
  s.end();
  for(let i=0;i<10;i++){step();assert.ok(p.wall)}
  step();assert.equal(p.wall,null);
  s.begin(100,200,40);s.move(100,170);s.step(DT,{},false);
  s.end();
  assert.equal(s.step(DT,{},false),0);
  assert.equal(s.step(DT,{wall:{}},false),0);
});

test('back, crouch and restart immediately clear wall assistance',()=>{
  const wall={wall:{}};
  for(const interrupt of [s=>s.step(DT,wall,false,true),s=>s.step(DT,wall,false,false,true),s=>s.clear()]){
    const s=stick();
    s.move(100,160);s.step(DT,wall,false);
    s.end();
    assert.equal(s.step(DT,wall,false),1);
    interrupt(s);
    assert.equal(s.step(DT,wall,false),0);
  }
});
