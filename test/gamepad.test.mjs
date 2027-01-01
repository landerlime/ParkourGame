import test from 'node:test';
import assert from 'node:assert/strict';
import {GamepadInput,bindPad,padSettings} from '../src/gamepad.js';
import {Controls} from '../src/input.js';
import {Runner,DT,tune} from '../src/physics.js';
import {selectLevel} from '../src/level.js';

function fixture(options,id='Xbox Wireless Controller'){
  const pad=new GamepadInput(options);
  const device={index:1,id,mapping:'standard',axes:[0,0,0,0],
    buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  const host={getGamepads:()=>[null,device]};
  const press=(i,value=1)=>{device.buttons[i]={pressed:value>=.5,value}};
  const read=(now=0)=>{
    assert.ok(pad.poll(now,host));
    return pad.run(now);
  };
  return {pad,device,host,press,read};
}

test('default face buttons, trigger, sprint and platform labels',()=>{
  const {pad,read,press}=fixture();
  read();
  assert.deepEqual(['jump','slide','sprint','focus','pause'].map(k=>pad.key(k)),['A','B','L3','LT','Menu']);
  press(6,.29);read();assert.equal(pad.focus,false);
  press(6,.3);read();assert.equal(pad.focus,true);
  press(6,0);read();assert.equal(pad.focus,false);
  const ps=fixture(null,'DualSense Wireless Controller');
  ps.read();
  assert.deepEqual(['jump','slide','checkpoint','restart','focus'].map(k=>ps.pad.key(k)),['×','○','□','△','L2']);
  const raw=fixture();
  raw.device.mapping='';raw.device.axes=[];raw.read();
  assert.equal(raw.pad.key('jump'),'键 0');
  assert.equal(raw.pad.forward,0);
});

test('mapping swaps, round trips and validates partial or corrupted settings',()=>{
  const s=padSettings();
  assert.equal(bindPad(s.bindings,'jump',1),'slide');
  assert.equal(s.bindings.slide,0);
  assert.equal(bindPad(s.bindings,'focus',7),'');
  assert.equal(bindPad(s.bindings,'sprint',16),null);
  assert.equal(bindPad(s.bindings,'unknown',2),null);
  s.moveDead=9;s.sensY=220;s.swap=true;
  assert.deepEqual(padSettings(JSON.parse(JSON.stringify(s))),s);
  assert.deepEqual(padSettings({moveDead:-20,lookDead:NaN,sensY:312,trigger:0,autoSprint:'false',
    bindings:{jump:1,slide:1,pause:999}}),padSettings());
  assert.equal(padSettings().bindings.jump,0);
});

test('independent radial dead zones rescale remaining travel and cap diagonals',()=>{
  const {pad,device,read}=fixture({moveDead:25,lookDead:10});
  device.axes=[.12,.16,.05,.05];read();
  assert.equal(Math.hypot(pad.strafe,pad.forward,pad.yaw,pad.pitch),0);
  device.axes=[.36,-.48,.2,0];read();
  assert.ok(Math.abs(pad.forward-.4)<1e-8&&Math.abs(pad.strafe-.3)<1e-8);
  assert.ok(pad.yaw>0);
  device.axes=[1,-1,-1,0];read();
  assert.ok(Math.abs(Math.hypot(pad.forward,pad.strafe)-1)<1e-8);
  assert.ok(Math.abs(pad.yaw+Math.PI)<1e-8);
  device.axes=[0,-.97,0,0];read();assert.equal(pad.forward,1);
});

test('swapping sticks preserves separate sensitivities and vertical inversion',()=>{
  const {pad,device,read}=fixture({sensX:150,sensY:50,invert:true,swap:true});
  device.axes=[1,0,0,-1];read();
  assert.equal(pad.forward,1);
  assert.ok(Math.abs(pad.yaw-Math.PI*1.5)<1e-8);
  device.axes=[0,-1,1,0];read();
  assert.equal(pad.strafe,1);
  assert.ok(Math.abs(pad.pitch+Math.PI*.5)<1e-8);
});

test('a quick restart tap is harmless and a sustained hold resets once per press',()=>{
  const {read,press}=fixture();
  press(3);assert.equal(read(50),undefined);
  press(3,0);read(720);
  press(3);assert.equal(read(900),undefined);
  assert.equal(read(1699),undefined);
  assert.equal(read(1700),'start');
  assert.equal(read(2600),undefined);
  for(const [btn,action] of [[9,'pause'],[2,'returnToCheckpoint'],[8,'mute']]){
    press(btn);assert.equal(read(2700),action);assert.equal(read(2750),undefined);
    press(btn,0);read(2800);
  }
});

test('controllers survive missing API, access denial, sparse lists and disconnect without stale input',()=>{
  const {pad,host,device,press,read}=fixture();
  assert.equal(pad.poll(0,{}),false);
  assert.equal(pad.status,'missing');
  assert.equal(pad.poll(3000,{getGamepads(){throw new Error()}}),false);
  assert.equal(pad.status,'blocked');
  press(0);device.axes=[0,-1,1,0];read(6000);
  assert.ok(pad.jump&&pad.forward&&pad.yaw);
  device.connected=false;
  assert.equal(pad.poll(6020,host),false);
  assert.deepEqual([pad.jump,pad.forward,pad.yaw,pad.index],[false,0,0,-1]);
  assert.equal(pad.poll(6240,host),false);
  device.connected=true;press(0,0);read(6400);
  assert.equal(pad.jump,false);
});

test('starting, pausing and remapping cannot leak held buttons or stick navigation',()=>{
  const {pad,host,device,press,read}=fixture();
  press(0);device.axes=[0,-1,0,0];pad.poll(0,host);
  pad.clear();read(1);assert.equal(pad.jump,false);
  assert.equal(pad.navigation(2),undefined);
  device.axes[1]=0;press(0,0);read(30);pad.navigation(30);
  device.axes[1]=-1;press(0);read(50);
  assert.ok(pad.jump);
  assert.equal(pad.navigation(50,false),undefined);
  assert.equal(pad.navigation(51),'up');
  assert.equal(pad.navigation(52),undefined);
  assert.equal(pad.navigation(480),'up');
  press(15);read(500);assert.equal(pad.navigation(500,false),'right');
});

function runner(t,options){
  selectLevel('strand');
  const f=fixture(options),p=new Runner();
  const page={player:p,settings:{wallAlign:true},inMenu:()=>false,playable:()=>true,modal:'',
    pause(){this.modal='pause'},setTouch(){}};
  const c=Object.assign(Object.create(Controls.prototype),{page,pad:f.pad,usingPad:true,keys:new Set(),
    pointers:{jump:new Set(),slide:new Set()},jump:false,slide:false,strafe:0,forward:0});
  globalThis.document={hidden:false};
  t.after(()=>delete globalThis.document);
  const poll=now=>c.pollPad(now,f.host);
  let now=0;
  function tick(n=1){
    while(n-->0){
      poll(now+=1000*DT);
      p.tick(c.read());
    }
  }
  return {...f,page,p,c,tick,poll};
}

test('left click sprints until centered and real running, sliding and slide jumping use existing physics',t=>{
  const {p,tick,device,press}=runner(t);
  device.axes[1]=-1;tick(40);
  assert.ok(Math.abs(p.speed-tune.walk)<1e-6);
  press(10);tick();press(10,0);tick(31);
  assert.ok(Math.abs(p.speed-tune.ground)<1e-6);
  press(1);tick(3);assert.ok(p.slide);
  press(0);tick();assert.ok(!p.ground&&p.vy>0);
  device.axes[1]=0;press(0,0);press(1,0);tick(150);
  device.axes[1]=-1;tick(35);
  assert.ok(p.speed<=tune.walk+.001);
});

test('full auto sprint, camera integration and time-based turn are independent of display refresh',t=>{
  const {p,c,device,poll}=runner(t,{autoSprint:true});
  device.axes=[0,-1,1,0];poll(0);
  const start=p.yaw;
  for(let i=0;i<60;i++)assert.equal(c.read().walk,false);
  assert.ok(Math.abs(p.yaw-start-Math.PI/2)<1e-6);
  device.axes=[0,0,0,1];poll(500);
  for(let i=0;i<100;i++)c.read();
  assert.equal(p.pitch,-1.527);
});

test('a pulse between steps survives, shares one edge with keyboard, and disconnect pauses',t=>{
  const {c,device,page,press,poll}=runner(t);
  press(0);poll(0);press(0,0);poll(5);
  const first=c.read();assert.ok(first.jump&&!first.hold);
  assert.equal(c.read().jump,false);
  c.keys.add('Space');press(0);poll(15);
  assert.equal(c.read().jump,false);
  c.keys.clear();assert.equal(c.read().hold,true);
  device.connected=false;poll(20);
  assert.equal(page.modal,'pause');assert.equal(c.read().hold,false);
});
