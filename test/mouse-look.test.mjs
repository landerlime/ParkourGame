import test from 'node:test';
import assert from 'node:assert/strict';
import {Controls} from '../src/input.js';

const motion=(movementX,movementY=0)=>({pointerType:'mouse',movementX,movementY});
const batch=(dx,dy,samples)=>({...motion(dx,dy),getCoalescedEvents:()=>samples});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' vs '+b);

function mouse(t){
  const canvas={},player={yaw:0,pitch:0},settings={sens:1,wallAlign:false};
  const page={player,settings,playable:()=>true};
  const controls=Object.assign(Object.create(Controls.prototype),{canvas,page});
  globalThis.document={pointerLockElement:canvas};
  t.after(()=>{delete globalThis.document});
  return {player,settings,move:e=>controls.move(e)};
}

test('a coalesced wall-run flick and a slower return preserve the original heading',t=>{
  const {player,move}=mouse(t);
  const start=player.yaw=7*Math.PI/180;
  player.wall={};
  for(const side of [-1,1]){
    move(batch(800*side,0,Array.from({length:10},()=>motion(80*side))));
    near(player.yaw,start+800*side*.00214);
    move(motion(-400*side));
    move(motion(-400*side));
    near(player.yaw,start);
  }
});

test('a verified vertical batch at the threshold keeps both axes and applies settings once',t=>{
  const {player,settings,move}=mouse(t);
  Object.assign(settings,{sens:.5,invert:true,wallAlign:true});
  player.wall={alignYaw:0,alignPitch:0,manual:false};
  move(batch(120,-700,[motion(50,-400),motion(70,-300)]));
  near(player.yaw,120*.00214*.5);
  near(player.pitch,-700*.00214*.5);
  assert.equal(player.wall.manual,true);
});

test('unverified jumps and batches containing a spike still drop both axes',t=>{
  const {player,move}=mouse(t);
  for(const event of [
    motion(700,1),motion(10,-800),batch(800,0,[]),batch(800,0,[motion(800)]),
    batch(800,0,[motion(700),motion(100)]),
    batch(800,0,[motion(400,-700),motion(400,350),motion(0,350)]),
    batch(800,0,[motion(400),motion(399)]),
    batch(800,0,[motion(400),motion(400,1)]),
    {...batch(800,0,[motion(400),motion(400)]),pointerType:'touch'}
  ]){
    move(event);
    assert.deepEqual(player,{yaw:0,pitch:0});
  }
});

test('ordinary locked motion does not request or double-count coalesced samples',t=>{
  const {player,move}=mouse(t);
  move({...motion(-699,2),getCoalescedEvents(){assert.fail('unexpected sample read')}});
  near(player.yaw,-699*.00214);
  near(player.pitch,-2*.00214);
});
