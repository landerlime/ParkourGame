import test from 'node:test';
import assert from 'node:assert/strict';
import {TouchLook} from '../src/touch-look.js';
import {wallTurnStep} from '../src/motion.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} vs ${b}`);
function camera(settings={},button=false){
  const look=new TouchLook(),p={yaw:0,pitch:0,wall:null};
  look.begin(0,button);
  let time=0;
  const drag=(x,y,dt=10)=>look.move(x,y,time+=dt,844,p,settings);
  return {look,p,drag};
}

test('a quick quarter-screen swipe turns about 90°, with the same result at different sample rates',()=>{
  function turn(samples,duration){
    const {drag,p}=camera();
    for(let i=0;i<samples;i++)drag(211/samples,0,duration/samples);
    return p.yaw;
  }
  const fast=turn(12,120);
  assert.ok(fast>Math.PI/2&&fast<1.75);
  for(const count of [4,8,16,24])close(turn(count,120),fast);
  assert.ok(turn(60,1200)<3.55/4);
});

test('touch axes have independent sensitivity, inversion, pitch limits and an optional linear response',()=>{
  const {drag,p}=camera({touchSensX:1.5,touchSensY:.5,invert:true,touchAccel:false,sens:3});
  drag(60,60,5);drag(60,60,50);
  close(p.yaw,120*1.5*3.55/844);
  close(p.pitch,120*.5*3.55/844);
  drag(0,1000);close(p.pitch,1.527);
  drag(0,-2000);close(p.pitch,-1.527);
  const defaults=camera();
  defaults.drag(30,30);
  close(defaults.p.pitch,-.75*defaults.p.yaw);
});

test('a stalled event, duplicate timestamp or fresh touch cannot inherit flick acceleration',()=>{
  const {look,drag,p}=camera();
  drag(55,0);
  const first=p.yaw;
  drag(55,0,120);
  drag(55,0,0);
  close(p.yaw-first,110*3.55/844);
  drag(55,0);
  const before=p.yaw;
  look.begin(140);
  drag(1,0);
  close(p.yaw-before,.8*3.55/844);
});

test('an action tap ignores thumb roll, then starts aiming without snapping',()=>{
  const {drag,p}=camera({touchAccel:false},true);
  drag(3,4);drag(-3,-4);
  assert.deepEqual([p.yaw,p.pitch],[0,0]);
  for(let i=0;i<6;i++)drag(1,0);
  close(p.yaw,3.55/844);
  drag(-1,0);close(p.yaw,0);
});

test('wall contact absorbs thumb tremor but a deliberate flick still overrides assistance between ticks',()=>{
  const {drag,p}=camera({touchSensX:2});
  drag(20,0);
  const wall=p.wall={tx:0,tz:1,side:1};
  const tick=()=>p.yaw+=wallTurnStep(wall,p.yaw,p.pitch,true,1/120);
  tick();
  const initial=p.yaw;
  for(let i=0;i<8;i++){
    drag(3,4);tick();drag(-3,-4);tick();
    assert.equal(wall.manual,false);
    close(p.pitch,0);
  }
  assert.ok(p.yaw<initial);
  drag(32,0);drag(-32,0);
  assert.equal(wall.manual,true);
  const free=p.yaw;
  tick();close(p.yaw,free);
  drag(1,0);
  assert.ok(p.yaw>free);
});

test('wall filtering never swallows a slow deliberate turn or persists after detaching',()=>{
  const {drag,p}=camera();
  p.wall={alignYaw:0,alignPitch:0,manual:false};
  for(let i=0;i<14;i++)drag(1,0);
  assert.equal(p.wall.manual,true);
  p.wall={alignYaw:p.yaw,alignPitch:0,manual:false};
  drag(0,-4);
  close(p.pitch,0);
  p.wall=null;
  drag(0,-1);
  close(p.pitch,.8*.75*3.55/844);
});
