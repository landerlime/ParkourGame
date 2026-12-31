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

function desktop(t,{coarse=false}={}){
  t.mock.timers.enable({apis:['setTimeout']});
  const elements={};
  const doc=Object.assign(new EventTarget(),{
    pointerLockElement:null,
    getElementById:id=>elements[id]??=Object.assign(new EventTarget(),{
      classList:{remove(){},toggle(){}},style:{setProperty(){}},focus(){},setPointerCapture(){}
    })
  });
  Object.assign(globalThis,{document:doc,window:new EventTarget(),matchMedia:()=>({matches:coarse})});
  t.after(()=>{for(const k of ['window','document','matchMedia'])delete globalThis[k]});
  const player={yaw:0,pitch:0},hints=[];
  const page={player,settings:{sens:1},running:true,playable(){return this.running},
    setTouch(){},mouseLockHint(show){hints.push(show)},pause(){this.running=false}};
  const controls=new Controls(page),canvas=controls.canvas;
  const press=(target=canvas,button=0)=>target.dispatchEvent(Object.assign(new Event('pointerdown'),{
    pointerType:'mouse',pointerId:1,button,clientX:100,clientY:50
  }));
  function lockChanged(el){
    doc.pointerLockElement=el;
    doc.dispatchEvent(new Event('pointerlockchange'));
  }
  return {page,doc,player,controls,canvas,hints,press,lockChanged};
}

test('a denied start can drag and a fresh left click can still lock without changing sensitivity',async t=>{
  const {page,doc,player,controls,canvas,hints,press,lockChanged}=desktop(t);
  let requests=0;
  canvas.requestPointerLock=async()=>{if(++requests<3)throw new Error('denied')};
  controls.lock();
  await Promise.resolve();
  doc.dispatchEvent(new Event('pointerlockerror'));
  assert.deepEqual(hints,[true]);
  press(canvas,2);
  assert.equal(requests,1);
  press();
  await Promise.resolve();
  controls.move({pointerType:'mouse',pointerId:1,clientX:140,clientY:55});
  near(player.yaw,40*.00214);
  controls.up({pointerId:1,type:'pointerup'});
  press();
  assert.equal(requests,3);
  lockChanged(canvas);
  controls.move(motion(23));
  near(player.yaw,63*.00214);
  assert.equal(controls.aimId,null);
  t.mock.timers.tick(5000);
  assert.deepEqual(hints,[true,false]);
  lockChanged(null);
  assert.equal(page.running,false);
});

test('a real mouse on a coarse desktop can start the run and silent failures never trigger automatic retries',t=>{
  const {page,doc,controls,canvas,hints,press}=desktop(t,{coarse:true});
  let requests=0;
  canvas.requestPointerLock=()=>{requests++};
  assert.equal(controls.touch,true);
  controls.lock();
  assert.equal(requests,0);
  page.running=false;
  press(doc);
  page.running=true;
  controls.lock();
  t.mock.timers.tick(8000);
  assert.equal(requests,1);
  assert.deepEqual(hints,[true]);
  press();
  assert.equal(requests,2);
  controls.unlock();
  t.mock.timers.tick(5000);
  assert.deepEqual(hints,[true]);
});

test('unsupported pointer lock and capture still permit left-drag inside the game',t=>{
  const {controls,player,canvas,hints,press}=desktop(t);
  canvas.setPointerCapture=()=>{throw new Error('capture unavailable')};
  controls.lock();
  press();
  controls.move({pointerType:'mouse',pointerId:1,clientX:155,clientY:50});
  controls.up({pointerId:1,type:'pointerup'});
  controls.move({pointerType:'mouse',pointerId:1,clientX:195,clientY:50});
  near(player.yaw,55*.00214);
  assert.deepEqual(hints,[true]);
});

test('a late lock after pause is released, never trapping the pointer on the menu',t=>{
  const {page,doc,controls,canvas,hints,lockChanged}=desktop(t);
  let exits=0;
  canvas.requestPointerLock=()=>{};
  doc.exitPointerLock=()=>{exits++};
  controls.lock();
  page.pause();
  controls.unlock();
  lockChanged(canvas);
  t.mock.timers.tick(5000);
  assert.equal(exits,1);
  assert.deepEqual(hints,[]);
});
