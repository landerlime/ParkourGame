import test from 'node:test';
import assert from 'node:assert/strict';
import {TouchHaptics} from '../src/touch-haptics.js';
import {Runner,tune} from '../src/physics.js';

function setup(){
  let now=0;
  const calls=[];
  const h=new TouchHaptics({vibrate(pattern){calls.push(pattern);return true}},()=>now);
  return {h,calls,advance(ms){now+=ms}};
}

test('jumps, wall contacts and kicks feel distinct and landings follow the camera impact bands',async()=>{
  const {h,calls,advance}=setup();
  for(const name of ['step','slide','jet','save','bump'])h.event(name);
  await Promise.resolve();
  assert.deepEqual(calls,[]);
  for(const name of ['jump','wall','kick']){
    h.event(name);
    await Promise.resolve();
    advance(100);
  }
  for(const speed of [3,8,15,21]){
    h.event('land',speed);
    await Promise.resolve();
    advance(100);
  }
  assert.deepEqual(calls,[6,11,17,5,9,15,22]);
});

test('only a current perfect jump reward replaces the landing with a double tap',async()=>{
  const {h,calls,advance}=setup();
  const p=new Runner((name,n)=>h.event(name,n,p));
  Object.assign(p,{ground:true,chainReady:true,landed:tune.chainWindow,pressGrade:1,
    contactSpeed:tune.ground,vz:tune.ground});
  h.event('land',10,p);
  p.jump();
  await Promise.resolve();
  assert.deepEqual(calls,[[8,24,11]]);
  for(const patch of [{at:p.time-1},{action:'slide'},{grade:.7}]){
    advance(100);
    h.event('jump',0,{time:p.time,bonus:{...p.bonus,...patch}});
    await Promise.resolve();
  }
  assert.deepEqual(calls.slice(1),[6,6,6]);
});

test('a buffered kick wins the frame, then repeated contacts respect wall-clock cooldown',async()=>{
  const {h,calls,advance}=setup();
  h.event('wall');
  h.event('kick');
  await Promise.resolve();
  advance(60);
  h.event('wall');
  await Promise.resolve();
  assert.deepEqual(calls,[17]);
  advance(20);
  h.event('wall');
  await Promise.resolve();
  h.event('kick');
  await Promise.resolve();
  assert.deepEqual(calls,[17,11,17]);
});

test('pausing or respawning cancels pending and active feedback, allowing immediate restart',async()=>{
  const {h,calls}=setup();
  h.event('wall');
  h.stop();
  await Promise.resolve();
  assert.deepEqual(calls,[]);
  h.event('kick');
  await Promise.resolve();
  h.stop();h.stop();
  h.event('jump');
  await Promise.resolve();
  h.event('respawn');
  assert.deepEqual(calls,[17,0,6,0]);
});

test('missing and blocked vibration APIs do not interrupt gameplay',async()=>{
  for(const device of [{},{vibrate(){throw Error('blocked')}},{vibrate(){return false}}]){
    const h=new TouchHaptics(device);
    h.event('jump');
    await Promise.resolve();
    h.stop();
    assert.equal(h.until,0);
  }
});
