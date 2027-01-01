import test from 'node:test';
import assert from 'node:assert/strict';
import {GamepadInput,bindPad,padSettings} from '../src/gamepad.js';
import {Controls} from '../src/input.js';
import {TouchMovement} from '../src/touch-movement.js';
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

test('shoulder defaults, trigger and platform labels',()=>{
  const {pad,read,press}=fixture();
  read();
  assert.deepEqual(['jump','slide','focus','pause'].map(k=>pad.key(k)),['RB','LB','LT','Menu']);
  press(6,.29);read();assert.equal(pad.focus,false);
  press(6,.3);read();assert.equal(pad.focus,true);
  press(6,0);read();assert.equal(pad.focus,false);
  const ps=fixture(null,'DualSense Wireless Controller');
  ps.read();
  assert.deepEqual(['jump','slide','checkpoint','restart','focus'].map(k=>ps.pad.key(k)),['R1','L1','□','△','L2']);
  const raw=fixture();
  raw.device.mapping='';raw.device.axes=[];raw.read();
  assert.equal(raw.pad.key('jump'),'键 5');
  assert.equal(raw.pad.stick.forward,0);
});

test('mapping swaps, round trips and validates partial or corrupted settings',()=>{
  const s=padSettings();
  assert.equal(bindPad(s.bindings,'jump',4),'slide');
  assert.equal(s.bindings.slide,5);
  assert.equal(bindPad(s.bindings,'focus',7),'');
  assert.equal(bindPad(s.bindings,'slide',16),null);
  assert.equal(bindPad(s.bindings,'unknown',2),null);
  s.moveDead=9;s.sensY=220;s.swap=true;
  assert.deepEqual(padSettings(JSON.parse(JSON.stringify(s))),s);
  assert.deepEqual(padSettings({moveDead:-20,lookDead:NaN,sensY:312,trigger:0,autoSprint:'false',
    bindings:{jump:1,slide:1,pause:999}}),padSettings());
  assert.equal(padSettings().bindings.jump,5);
});

test('independent radial dead zones rescale remaining travel and cap diagonals',()=>{
  const {pad,device,read}=fixture({moveDead:25,lookDead:10});
  device.axes=[.12,.16,.05,.05];read();
  assert.equal(Math.hypot(pad.stick.strafe,pad.stick.forward,pad.yaw,pad.pitch),0);
  device.axes=[.36,-.48,.2,0];read();
  assert.ok(Math.abs(pad.move.y+.4)<1e-8&&Math.abs(pad.move.x-.3)<1e-8);
  assert.ok(pad.yaw>0);
  device.axes=[1,-1,-1,0];read();
  assert.ok(Math.abs(Math.hypot(pad.stick.forward,pad.stick.strafe)-1)<1e-8);
  assert.ok(Math.abs(pad.yaw+Math.PI)<1e-8);
  device.axes=[0,-.97,0,0];read();assert.equal(pad.stick.forward,1);
});

test('swapping sticks preserves separate sensitivities and vertical inversion',()=>{
  const {pad,device,read}=fixture({sensX:150,sensY:50,invert:true,swap:true});
  device.axes=[1,0,0,-1];read();
  assert.equal(pad.stick.forward,1);
  assert.ok(Math.abs(pad.yaw-Math.PI*1.5)<1e-8);
  device.axes=[0,-1,1,0];read();
  assert.equal(pad.stick.strafe,1);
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
  press(5);device.axes=[0,-1,1,0];read(6000);
  assert.ok(pad.jump&&pad.stick.forward&&pad.yaw);
  device.connected=false;
  assert.equal(pad.poll(6020,host),false);
  assert.deepEqual([pad.jump,pad.stick.forward,pad.yaw,pad.index],[false,0,0,-1]);
  assert.equal(pad.poll(6240,host),false);
  device.connected=true;press(5,0);read(6400);
  assert.equal(pad.jump,false);
});

test('starting, pausing and remapping cannot leak held buttons or stick navigation',()=>{
  const {pad,host,device,press,read}=fixture();
  press(5);device.axes=[0,-1,0,0];pad.poll(0,host);
  pad.clear();read(1);assert.equal(pad.jump,false);
  assert.equal(pad.navigation(2),undefined);
  device.axes[1]=0;press(5,0);read(30);pad.navigation(30);
  device.axes[1]=-1;press(5);read(50);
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

test('old settings adopt free shoulders and preserve remapped actions and stick settings',()=>{
  const old={autoSprint:false,moveDead:22,bindings:{jump:0,slide:1,sprint:10,focus:6,checkpoint:2,restart:3,pause:9,mute:8}};
  const migrated=padSettings(old);
  assert.deepEqual(migrated,{...padSettings(),moveDead:22});
  assert.equal(bindPad(migrated.bindings,'sprint',10),null);
  assert.equal(bindPad(migrated.bindings,'jump',10),'');
  const custom=padSettings({...old,bindings:{...old.bindings,focus:5,restart:10,sprint:3}});
  assert.deepEqual(custom.bindings,{jump:0,slide:4,focus:5,checkpoint:2,restart:10,pause:9,mute:8});
  const current=padSettings();
  bindPad(current.bindings,'jump',0);bindPad(current.bindings,'slide',1);
  assert.deepEqual(padSettings(JSON.parse(JSON.stringify(current))),current);
});

test('pushing forward runs without clicking, left shoulder slides and right shoulder jumps',t=>{
  const {p,tick,device,press,c}=runner(t,{autoSprint:false});
  device.axes[1]=-.4;tick(30);
  assert.ok(p.speed>0&&p.speed<tune.ground);
  device.axes[1]=-1;tick(40);
  assert.ok(Math.abs(p.speed-tune.ground)<1e-6);
  press(10);tick();press(10,0);tick();
  assert.ok(Math.abs(p.speed-tune.ground)<1e-6);
  press(4);tick(3);assert.ok(p.slide);
  press(5);tick();assert.ok(!p.ground&&p.vy>0);
  device.axes[1]=0;press(5,0);press(4,0);tick(150);
  device.axes[1]=-1;tick(35);
  assert.ok(Math.abs(p.speed-tune.ground)<1e-6);
  c.keys.add('KeyQ');assert.equal(c.read().walk,true);
});

test('same stick response and smart wall steering as mobile after radial calibration, no forward lock',t=>{
  const {c,p,device,poll}=runner(t);
  c.page.settings.autoRun=true;
  const touch=new TouchMovement();
  touch.begin(0,0,1);
  for(const [x,y] of [[0,-.3],[.12,-.75],[.5,-.65],[1,0],[0,.65],[0,0]]){
    const k=.8+.15/(Math.hypot(x,y)||1);
    device.axes=[x*k,y*k,0,0];poll(10);
    touch.move(x,y);
    const input=c.read();
    assert.ok(Math.abs(input.forward-touch.step(DT,p,false,false,false,true))<1e-6);
    assert.ok(Math.abs(input.strafe-touch.strafe)<1e-6);
    assert.equal(input.wallRun,touch.wallRun);
    assert.equal(input.walk,false);
  }
  device.axes[1]=-1;poll(20);
  for(let n=0;n<80;n++)assert.equal(c.read().forward,1);
  device.axes[1]=0;poll(30);
  assert.equal(c.read().forward,0);
  device.axes[1]=-.16;poll(40);
  assert.ok(c.read().forward>0);
  device.axes[1]=-.14;poll(50);
  assert.equal(c.read().forward,0);
});

test('camera integration and time-based turn are independent of display refresh',t=>{
  const {p,c,device,poll}=runner(t);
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
  press(5);poll(0);press(5,0);poll(5);
  const first=c.read();assert.ok(first.jump&&!first.hold);
  assert.equal(c.read().jump,false);
  c.keys.add('Space');press(5);poll(15);
  assert.equal(c.read().jump,false);
  c.keys.clear();assert.equal(c.read().hold,true);
  device.connected=false;poll(20);
  assert.equal(page.modal,'pause');assert.equal(c.read().hold,false);
});
