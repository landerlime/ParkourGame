import test from 'node:test';
import assert from 'node:assert/strict';
import {Controls} from '../src/input.js';
import {viewport} from '../src/viewport.js';
import {placePads} from '../src/touch-layout.js';
import {selectLevel} from '../src/level.js';
import {Runner,tune} from '../src/physics.js';

function phone(t,rotated=false){
  selectLevel('race');
  const elements={};
  for(const id of ['world','touch','jump','leftJump','slide','stick','knob','runLock']){
    const classes=new Set();
    elements[id]=Object.assign(new EventTarget(),{
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},
      style:{setProperty(k,v){this[k]=v}},focus(){},setPointerCapture(){},
      clientWidth:100,offsetLeft:12,offsetTop:5
    });
  }
  const screen=(x,y)=>rotated?{clientX:390-y,clientY:x}:{clientX:x,clientY:y};
  elements.jump.getBoundingClientRect=()=>{
    const {clientX,clientY}=screen(746,288);
    return {left:clientX-47,top:clientY-47,width:94,height:94};
  };
  const document=Object.assign(new EventTarget(),{getElementById:id=>elements[id]});
  viewport.sideways=rotated;
  Object.assign(globalThis,{window:new EventTarget(),matchMedia:()=>({matches:true}),document,
    innerWidth:rotated?390:844,innerHeight:rotated?844:390});
  t.after(()=>{
    viewport.sideways=false;
    for(const k of ['window','document','innerWidth','innerHeight','matchMedia'])delete globalThis[k];
  });
  const events=[];
  const player=Object.assign(new Runner(name=>events.push(name)),{x:0,z:-10,vz:tune.ground,yaw:0,pitch:0});
  const controls=new Controls({player,settings:{autoRun:true,touchAccel:false},playable:()=>true});
  const send=(type,id,x,y,el=document)=>el.dispatchEvent(Object.assign(new Event(type),{pointerType:'touch',pointerId:id,...screen(x,y)}));
  const press=(pad,id,x,y)=>send('pointerdown',id,x,y,elements[pad]);
  const move=(id,x,y)=>send('pointermove',id,x,y);
  const release=(id,x,y)=>send('pointerup',id,x,y);
  const push=()=>{press('world',1,110,300);move(1,110,254)};
  return {elements,controls,player,events,press,move,release,send,push};
}

for(const rotated of [false,true])test('one thumb can slide, sweep to jump, then look without turning during the sweep '+(rotated?'(rotated)':'(native)'),t=>{
  const {player,controls,events,press,move,release,push,elements}=phone(t,rotated);
  push();
  assert.equal(elements.stick.style.left,'98px');
  assert.equal(elements.stick.style.top,'295px');
  press('slide',2,650,335);
  player.tick(controls.read());
  assert.ok(player.slide);
  move(2,681,320);move(2,746,288);
  assert.equal(player.yaw,0);assert.equal(player.pitch,0);
  assert.equal(elements.jump.classList.contains('down'),true);
  assert.equal(elements.slide.classList.contains('down'),false);
  player.tick(controls.read());
  assert.equal(player.slideJump,true);
  assert.equal(player.ground,false);
  move(2,776,290);
  assert.ok(player.yaw>0);
  release(2,776,290);
  const next=controls.read();
  assert.equal(next.forward,1);
  assert.ok(!next.hold&&!next.jump&&!next.crouch);
  assert.deepEqual(events.filter(e=>e==='jump'||e==='slide'),['slide','jump']);
});

test('even a fast sweep across both buttons between physics ticks produces one slide and one jump',t=>{
  const {player,controls,events,press,release,push}=phone(t);
  push();press('slide',2,650,335);release(2,820,251);
  for(let i=0;i<3;i++)player.tick(controls.read());
  assert.deepEqual(events.filter(e=>e==='jump'||e==='slide'),['slide','jump']);
  assert.ok(player.slideJump);
  assert.equal(player.yaw,0);
});

test('left jump and slide sweeps never take control away from a third finger aiming',t=>{
  const {player,controls,press,move,release,push}=phone(t);
  push();press('world',2,470,135);move(2,480,135);
  press('leftJump',3,92,140);move(3,120,154);
  const a=controls.read();
  assert.ok(a.jump&&a.forward===1&&a.hold);
  press('jump',4,746,288);release(3,120,154);
  const b=controls.read();
  assert.ok(!b.jump&&b.hold);
  release(4,746,288);
  press('slide',3,650,335);move(3,680,321);move(3,746,288);
  assert.equal(controls.aimId,2);
  move(2,490,135);
  assert.ok(Math.abs(player.yaw-20*3.55/844)<1e-9);
  assert.equal(player.pitch,0);
  assert.ok(controls.read().slide);
  assert.ok(controls.read().jump);
});

test('cancel, reset and pinwheel fitting do not leave actions or auto-run locked',t=>{
  const {controls,player,elements,push,release,press,send}=phone(t);
  for(const reason of ['cancel','clear','mount']){
    push();
    for(let n=0;n<60;n++)controls.read();
    assert.equal(elements.runLock.hidden,false);
    if(reason==='cancel')send('pointercancel',1,110,254);
    else{
      release(1,110,254);
      assert.equal(controls.read().forward,1);
      press('slide',2,650,335);
      if(reason==='clear')controls.clear();
      else{player.mount={};controls.read();player.mount=null;release(2,650,335)}
    }
    assert.equal(elements.runLock.hidden,true);
    const input=controls.read();
    assert.ok(!input.crouch&&!input.jump&&!input.forward);
  }
});

test('pad layout adapts to phone safe areas, saved positions, and invalid preferences',()=>{
  const saved={jump:{x:.6,y:.47,size:120,opacity:65},slide:{x:.6,y:.47},stick:{size:0,x:Infinity,y:-1}};
  for(const [w,h] of [[320,374],[374,320],[390,844],[738,390],[844,390],[1024,768]]){
    for(const prefs of [null,saved]){
      const pads=placePads(w,h,prefs,true);
      for(const p of Object.values(pads)){
        const r=p.size/2;
        assert.ok(p.x>=r&&p.x<=w-r&&p.y>=r&&p.y<=h-r);
        for(const q of Object.values(pads))if(q!==p)assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=(q.size+p.size)/2);
      }
      if(prefs)assert.equal(pads.jump.opacity,65);
    }
    assert.equal(placePads(w,h,saved,false).leftJump,undefined);
  }
});
