import {afterAir,afterPerfectHop} from './pace.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,tune} from '../src/physics.js';
import {Controls} from '../src/input.js';
import {checkWallLook,turnRoll} from '../src/motion.js';
import {solids,heightAt,chapter,selectLevel} from '../src/level.js';

const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
const runner=(state={})=>Object.assign(new Runner(),{x:-1.5,z:-9},state);
// Exercise the browser's actual key mapping, without a DOM or a renderer.
function keyboard(p,...codes){
  return Object.assign(Object.create(Controls.prototype),{
    keys:new Set(codes.map(k=>'Key'+k)),forward:0,strafe:0,
    pointers:{jump:new Set(),slide:new Set()},page:{player:p,settings:{wallAlign:true}},
  });
}
function hold(p,frames,input){
  for(let i=0;i<frames;i++)p.tick(input);
}
const forward={forward:1};
const angle=p=>Math.atan2(p.vx,p.vz)*180/Math.PI;

test('only the wall-side key is halved after a kick and recovers at exactly 200 ms',()=>{
  for(const side of [-1,1])for(const incoming of [tune.ground,17.2,22]){
    for(const key of ['A','D'])for(const held of [false,true])for(const keepW of [false,true]){
      const p=runner({x:side>0?-12.02:11.92,y:22,z:77,vz:incoming,ground:false,coyote:0});
      const c=keyboard(p,'W');
      p.tick(c.read());
      assert.equal(p.wall?.side,side);
      if(held)c.keys.add('Key'+key);
      c.jump=true;
      p.tick(c.read());
      assert.ok(!p.wall&&p.lostWall.kicked&&p.vx*side<0);
      if(!keepW)c.keys.delete('KeyW');
      c.keys.add('Key'+key);
      // Compare steering before any separate ground-jump overspeed decay.
      const air=runner({ground:false,vx:p.vx,vz:p.vz,airLimit:p.airLimit});
      const scale=keepW?Math.SQRT1_2:1;
      const dir=key==='A'?-1:1;
      for(let i=1;i<=30;i++){
        const lateral=dir*scale*(dir===side&&i<24?.5:1);
        air.steer(lateral,keepW?scale:0);
        p.tick(c.read());
        if(i===24)near(p.jumpAge,.2);
        near(p.aimX,lateral);
        near(p.aimZ,keepW?scale:0);
        near(p.vx,air.vx);
        near(p.vz,air.vz);
      }
    }
  }
});

test('a turn switches the wall-side key without reducing forward or outward input',()=>{
  const p=runner({x:-12.02,y:22,z:77,vz:tune.ground,ground:false,coyote:0});
  p.tick(forward);
  p.tick({...forward,jump:true});
  p.tick({strafe:.6});near(p.aimX,.3);
  p.yaw=Math.PI;
  p.tick({strafe:.6});near(p.aimX,-.6);
  p.tick({strafe:-.6});near(p.aimX,.3);
  p.yaw=Math.PI/2;
  p.tick(forward);near(p.aimX,1);
  p.tick({strafe:1});near(p.aimZ,-1);
  p.newRun();
  p.tick({jump:true});
  p.tick({strafe:1});near(p.aimX,1);
});

test('chapter arrows move focus with selection and Enter starts the chosen map',()=>{
  const c=keyboard(),actions=[];
  c.page={inMenu:()=>true,cycle:d=>actions.push(d),start:()=>actions.push('start'),playable:()=>false};
  const menu={querySelector:()=>({focus:()=>actions.push('focus')})};
  function key(code,selected=true,repeat=false){
    let handled=false;
    const target={closest:s=>s==='#mapList'?menu:s==='button,input,select'||selected};
    c.down({target,code,repeat,preventDefault:()=>{handled=true}});
    return handled;
  }
  assert.ok(key('ArrowRight')&&key('ArrowRight',true,true));
  assert.ok(key('Enter'));
  assert.ok(!key('Space',false)); // An unselected button keeps its native action.
  assert.deepEqual(actions,[1,'focus','start']);
});

test('G restarts once during a run, pause or result. R ignores results and settings',()=>{
  const c=keyboard(),p=new Runner();
  let starts=0;
  c.page={inMenu:()=>false,playable:()=>!c.page.modal,start(){starts++;p.newRun()}};
  const key=(code,repeat=false)=>c.down({code,repeat,preventDefault(){}});
  for(const modal of ['','pause','result']){
    hold(p,60,forward);
    assert.ok(p.time>0&&p.z>0);
    c.page.modal=modal;
    if(modal==='result')key('KeyR');
    key('KeyG');
    assert.equal(p.time,0);
    assert.equal(p.z,0);
    assert.equal(p.started,false);
    key('KeyG',true);
  }
  c.page.modal='options';
  key('KeyR');
  key('KeyG');
  c.page.modal='';
  for(const code of ['KeyT','KeyH'])key(code);
  assert.equal(starts,3);
  assert.equal(c.keys.size,0);
});

test('WASD, diagonals, opposite keys and analogue input all use one circular speed limit',()=>{
  for(const [keys,dir] of [['W',0],['D',90],['S',180],['A',-90],
    ['WD',45],['SD',135],['SA',-135],['WA',-45]]){
    const p=runner(),c=keyboard(p,...keys);
    for(let i=1;i<=20;i++){
      p.tick(c.read());
      near(p.speed,Math.min(i*tune.acceleration*DT,tune.ground));
      near(Math.abs(angle(p)-dir)%360,0);
      assert.ok(p.ground&&p.hasClearance(p.x,p.z,p.y,p.h));
    }
  }
  const p=runner(),c=keyboard(p,'W','S','D','A');
  hold(p,10,c.read());
  near(p.speed,0);assert.ok(!p.started);
  c.forward=.3;c.strafe=-.4;
  hold(p,16,c.read());
  near(p.vx,-.4*tune.ground);near(p.vz,.3*tune.ground);
  c.keys.add('ArrowUp');c.keys.delete('KeyS');
  hold(p,32,c.read());near(p.speed,tune.ground);
});

test('S brakes forward momentum at 80% and still accelerates backwards at full strength',()=>{
  for(const [a,b,k,sign] of [['W','S','vz',1],['D','A','vx',1],['S','W','vz',-1]]){
    const p=runner(),c=keyboard(p,a);
    hold(p,16,c.read());
    c.keys.delete('Key'+a);c.keys.add('Key'+b);
    const braking=b==='S';
    let reverse=0,full=0;
    for(let i=1;i<=30;i++){
      const before=p[k]*sign;
      p.tick(c.read());
      const after=p[k]*sign;
      if(after>0)near(after,before-(2*tune.turnFriction*before+tune.acceleration)*DT*(braking?.8:1));
      if(before<=0)near(after,Math.max(-tune.ground,before-tune.acceleration*DT));
      assert.ok(after<=before+1e-8);
      if(after<0&&!reverse)reverse=i;
      if(after<=-tune.ground+1e-6&&!full)full=i;
    }
    assert.equal(reverse,braking?10:8);
    assert.equal(full,braking?26:23);
  }
});

test('backward braking follows the view and preserves strafing on the ground, in air and sliding',()=>{
  for(const mode of ['ground','air','slide'])for(const yaw of [0,1.1,-Math.PI/2])for(const side of [-1,0,1]){
    const air=mode==='air',slide=mode==='slide';
    const speed=tune.ground,sin=Math.sin(yaw),cos=Math.cos(yaw);
    const p=runner({yaw,vx:speed*sin,vz:speed*cos,ground:!air,y:air?4:0,slide:slide?.8:0});
    p.tick({forward:-1,strafe:side,crouch:slide});
    const lateral=side*(slide?tune.slideStrafe:1),norm=Math.hypot(1,lateral);
    const drag=air?0:speed*tune.turnFriction*DT;
    const impulse=(drag+tune.acceleration*DT*(air?tune.airControl:1))/norm;
    near(p.vx*sin+p.vz*cos,speed-.8*(drag+impulse));
    near(p.vx*cos-p.vz*sin,lateral*impulse);
  }
});

test('release brakes progressively on land and preserves the airborne velocity vector',()=>{
  const p=runner({vz:tune.ground});
  for(let i=0;i<32;i++){
    const v=p.speed;
    p.tick({});
    near(p.speed,Math.max(0,v-(v*tune.turnFriction+tune.stopDecel)*DT));
  }
  near(p.speed,0);
  const air=runner({vz:tune.ground});
  air.tick({forward:1,jump:true});
  air.yaw=Math.PI;
  hold(air,30,{});
  near(air.vx,0);near(air.vz,tune.ground);
  hold(air,14,{strafe:-1});
  assert.ok(air.vx>0&&air.vz>0);
  near(air.speed,tune.ground);
});

test('a standing jump accepts all eight keyboard directions after takeoff with the same speed and range',()=>{
  for(const [keys,x,z] of [['W',0,1],['A',-1,0],['S',0,-1],['D',1,0],
    ['WA',-1,1],['WD',1,1],['SA',-1,-1],['SD',1,-1]]){
    const p=runner(),startX=p.x,startZ=p.z;
    const c=keyboard(p);
    c.jump=true;p.tick(c.read());
    near(p.speed,0);
    for(const key of keys)c.keys.add('Key'+key);
    let peak=0;
    for(let i=1;i<=100&&!p.ground;i++){
      p.tick(c.read());
      peak=Math.max(peak,p.y);
      if(i<=40)near(p.speed,6*i*DT);
      assert.ok(p.speed<=2+1e-8);
    }
    assert.ok(p.ground);
    near(peak,tune.jumpHeight,.001);
    const distance=Math.hypot(p.x-startX,p.z-startZ);
    assert.ok(distance>.95&&distance<=1.001);
    near((p.x-startX)/distance,x/Math.hypot(x,z));
    near((p.z-startZ)/distance,z/Math.hypot(x,z));
    near(p.boost,0);
  }
});

test('the higher adjustment speed leaves the takeoff threshold at 180 cm/s',()=>{
  for(const vz of [1.79,1.80,1.90]){
    const p=runner({vz});
    p.jump();
    hold(p,10,forward);
    near(p.speed,vz<1.8?2:vz);
  }
});

test('late steering, short taps and reversals allow precise corrections without drifting',()=>{
  const p=runner(),start=p.z;
  p.tick({jump:true});
  hold(p,24,{});
  near(p.speed,0);near(p.z,start);
  hold(p,24,forward);
  near(p.vz,1.2);
  p.tick({});
  near(p.vz,1.2-9*DT);
  hold(p,15,{});
  near(p.speed,0);near(p.z-start,.20);
  assert.ok(!p.ground);
  hold(p,10,{forward:-1});
  near(p.vz,-.5);
  assert.ok(p.z<start+.20);
  const q=runner();
  q.tick({jump:true});
  hold(q,12,forward);
  hold(q,20,{forward:-1});
  assert.ok(q.vz<0);
});

test('a slow jump has one metre of travel even on a long fall, reset on landing',()=>{
  const p=runner({vz:1,y:5});
  p.tick({jump:true});
  assert.ok(p.speed>0&&p.speed<1);
  hold(p,90,forward);
  assert.ok(!p.ground);
  near(p.travelled,1);near(p.speed,0);
  hold(p,20,{strafe:1});
  near(p.travelled,1);near(p.speed,0);
  hold(p,30,{});
  assert.ok(p.ground);
  p.tick({jump:true});
  p.tick({strafe:1});
  near(p.vx,6*DT);
  const lateRelease=runner({y:5});
  lateRelease.tick({jump:true});
  hold(lateRelease,74,forward);
  hold(lateRelease,30,{});
  assert.ok(lateRelease.travelled<=1+1e-8);
  near(lateRelease.speed,0);
});

test('jumping from a narrow rail permits a sideways correction along its top',()=>{
  const rail=solids.find(o=>o.id==='bench');
  const p=runner({x:rail.x0-tune.radius,z:34,y:rail.base,floor:rail.base,yaw:Math.PI/2});
  p.tick({jump:true,forward:1});
  hold(p,60,{});
  assert.equal(p.support,rail);
  near(p.speed,0);
  const {x,z}=p;
  p.tick({jump:true});
  for(let i=0;i<110&&!p.ground;i++)p.tick({strafe:1});
  assert.ok(p.ground&&p.support===rail);
  near(p.x,x);near(p.y,rail.top);
  near(z-p.z,1,.02);
});

test('simultaneous directional jumps, running starts and walking off a ledge retain normal air control',()=>{
  const p=runner();
  p.tick({jump:true,forward:1});
  near(p.speed,tune.walk);
  hold(p,12,{});
  near(p.speed,tune.walk);
  const running=runner({vz:3});
  running.tick({jump:true});
  const entry=running.speed;
  hold(running,24,{});
  near(running.speed,entry);
  const falling=runner({ground:false,coyote:0,y:3});
  hold(falling,20,forward);
  near(falling.speed,0);
});

test('turning W and tapping D produce identical input, with lower authority in flight',()=>{
  const right=runner({vz:tune.ground}),aim=runner({vz:tune.ground,yaw:Math.PI/2});
  const air=runner({vz:tune.ground});
  air.tick({forward:1,jump:true});
  for(let i=0;i<24;i++){
    right.tick({strafe:1});aim.tick(forward);air.tick({strafe:1});
    near(aim.vx,right.vx);near(aim.vz,right.vz);near(aim.yaw,Math.PI/2);
    if(!i)near(Math.tan(angle(air)*Math.PI/180),tune.acceleration*.35*DT/tune.ground);
    assert.ok(angle(right)>angle(air)&&angle(air)>0);
    assert.ok(air.speed<=tune.ground+1e-6);
  }
  near(angle(right),85.5,.5);near(angle(air),29.5,1);
  near(turnRoll(2.9,1),7.5*Math.PI/180);
});

test('sliding requires forward input and reduces only the side axis to 30 percent',()=>{
  for(const dir of [1,-1]){
    const p=runner({vz:tune.ground});
    p.tick({forward:1,strafe:dir,crouch:true,slide:true});
    assert.ok(p.slide>0);
    near(p.aimX/p.aimZ,dir*.3);
    near(p.speed,tune.ground+tune.slideBoost);
    p.tick({strafe:dir,crouch:true});
    near(p.aimX,dir*.3);near(p.aimZ,0);
    p.tick({strafe:dir});
    near(p.aimX,dir);assert.ok(!p.slide&&!p.low);
  }
  for(const [forward,strafe] of [[-1,0],[0,1],[0,0]]){
    const p=runner({vz:tune.ground});
    p.tick({forward,strafe,crouch:true,slide:true});
    assert.equal(p.slide,0);
  }
});

test('a clipped airborne vector cannot recover its lost speed or stored boost',()=>{
  const p=runner({x:-.7,z:13,y:1,ground:false,coyote:0,
    vx:-tune.ground,vz:3,airLimit:tune.ground,boost:2});
  hold(p,5,{focus:true});
  const original=Math.hypot(tune.ground,3),along=3*afterAir(original,2)/original;
  near(p.vx,0);near(p.vz,along);near(p.boost,0);
  hold(p,10,{forward:1,focus:true});
  near(p.speed,along);assert.ok(!p.ground);
});

test('950 · a buffered jump below running speed cannot farm a boost, overspeed carries 20 percent',()=>{
  for(const [speed,gain] of [[4,0],[9.5,.85],[15,1.1],[22,2]]){
    const p=runner({ground:false,coyote:0,y:.01,vy:-6,vz:speed,jumped:true,airTime:.5});
    p.tick({forward:1,jump:true});
    assert.ok(p.ground);
    p.tick(forward);
    assert.ok(!p.ground&&p.vy>0);
    near(p.boost,gain);
    if(gain)near(p.speed,speed+gain);
    hold(p,20,forward);
    near(p.boost,gain*Math.exp(-.16*20*DT));
    if(gain)near(p.speed,afterPerfectHop(speed+gain,20));
  }
});

test('950 · early input still jumps, but only the final 100 ms earn a graded bonus',()=>{
  for(const [ticks,grade] of [[18,0],[12,0],[8,.3443],[5,.7252],[4,1],[0,1]]){
    const p=runner({ground:false,coyote:0,vz:tune.ground,vy:-5,
      y:5*DT*(ticks+.5)+.5*tune.gravity*DT*DT*ticks*(ticks+1),jumped:true,airTime:.5});
    p.tick({forward:1,jump:true});
    hold(p,ticks,forward);
    assert.ok(p.ground&&p.buffer>0);
    p.tick(forward);
    assert.ok(!p.ground&&p.vy>0);
    near(p.boost,.85*grade,.0001);
    near(p.speed,tune.ground+p.boost);
  }
});

test('jumping uphill under a low beam cannot squeeze the runner into the ramp',()=>{
  const ramp=solids.find(b=>b.id==='great-chute');
  const x=-15,z=208.75,y=heightAt(ramp,x,z-tune.radius);
  const p=runner({x,y,z,vz:-tune.ground,yaw:Math.PI,support:ramp,floor:y,fallPeak:y});
  for(let i=0;i<132;i++){
    p.tick({forward:1,jump:i===0,crouch:i>=10,slide:i===10});
    assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
    assert.ok(p.hasClearance(p.x,p.z,p.y+p.eye+p.raise+p.cameraLift,.016));
    if(i<10)assert.ok(p.z>208.73);
  }
  assert.ok(p.ground&&p.z<206.5&&p.y>y);
});

test('crossing the side of a ramp at a shallow angle has no false airborne frame',()=>{
  const p=runner({x:-14.125,z:65.69,y:-3.8,floor:-3.8,fallPeak:-3.8,
    vx:tune.ground,vz:.72,yaw:Math.PI/2-.07});
  for(let i=0;i<3;i++){
    p.tick(forward);
    assert.equal(p.support.id,'court-west');
    assert.ok(p.ground&&p.hasClearance(p.x,p.z,p.y,p.h));
    near(p.airTime,0);near(p.vy,0);
  }
});

test('jumping on slide release lifts the view above the lip before a mantle advances',()=>{
  const p=runner({x:18.31,z:362.96,y:5.8,floor:5.8,fallPeak:5.8,
    yaw:-Math.PI/2,low:true,eye:.65,slide:.49});
  for(let i=0;i<52;i++){
    p.tick({forward:1,jump:!i});
    if(!i)assert.equal(p.action,'mantle');
    const eye=p.y+p.eye+p.raise+p.cameraLift-p.lean*.145;
    if(eye<7.3)near(p.x,18.31);
    assert.ok(p.hasClearance(p.x,p.z,eye,.016));
  }
  assert.ok(p.ground&&!p.low&&p.x<18);
  near(p.y,7.3);
});

test('the opening arcade gives the same run with alignment on or off until the player aims a kick',t=>{
  const previous=chapter.id;
  t.after(()=>selectLevel(previous));
  selectLevel('strand');
  for(const side of [-1,1]){
    const samples=[];
    for(const enabled of [false,true]){
      const p=new Runner(),c=keyboard(p,'W'),turn=side>0?'ArrowRight':'ArrowLeft';
      c.page.settings={wallAlign:enabled,sens:1,invert:false};
      const advance=n=>{for(let i=0;i<n;i++)p.tick(c.read())};
      c.keys.add(turn);
      advance(14);
      c.keys.delete(turn);
      advance(94);
      c.look(-side*60,0,false);
      const initial=p.yaw;
      assert.ok(Math.abs(initial)<8*Math.PI/180);
      c.jump=true;
      advance(24);
      assert.equal(p.wall?.side,side);
      near(p.yaw,enabled?initial*.237:initial,.003);
      advance(27);
      near(p.yaw,enabled?0:initial);
      samples.push([p.x,p.y,p.z,p.speed]);
      c.look(-side*320,0,false);
      const aimed=p.yaw;
      advance(10);
      near(p.yaw,aimed);
      c.jump=true;
      advance(1);
      assert.ok(!p.wall&&p.vy>0);
      near(Math.atan2(p.vx,p.vz),aimed);
    }
    assert.deepEqual(samples[0],samples[1]);
  }
});

function wallControls(side){
  const yaw=side*Math.PI/6;
  const p=runner({x:side>0?-12.02:11.92,y:22,z:77,yaw,lastYaw:0,pitch:0,
    ground:false,coyote:0,vz:tune.ground});
  const c=keyboard(p,'W');
  c.page.settings={wallAlign:true,sens:1,invert:false};
  const step=(n=1)=>{for(let i=0;i<n;i++)p.tick(c.read())};
  step();
  assert.equal(p.wall?.side,side);
  assert.ok(p.yaw*side<Math.PI/6,'correction must start on the contact step');
  return {p,c,step};
}

test('small mouse jitter stays inside the wall dead zone, regardless of input sampling rate',()=>{
  for(const side of [-1,1])for(const period of [1,2,4,8]){
    const {p,c,step}=wallControls(side);
    for(let t=0;t<48;t++){
      if(t%period===0)c.look(t%(2*period)?-2:2,0,false);
      step();
      if(t===22)assert.ok(Math.abs(p.yaw)<.15);
    }
    assert.ok(Math.abs(p.yaw)<.008);
    assert.ok(!p.wall.manual);
  }
});

test('wall alignment yields only beyond 0.62 degrees of combined yaw and pitch',()=>{
  for(const [x,y] of [[1,0],[0,-1],[-.6,.8]]){
    const wall={alignYaw:Math.PI,alignPitch:.2,manual:false};
    for(const degrees of [.619,.62,.621]){
      const angle=degrees*Math.PI/180;
      checkWallLook(wall,wall.alignYaw+x*angle,wall.alignPitch+y*angle);
      assert.equal(wall.manual,degrees>.62);
    }
  }
});

test('a slow cumulative mouse turn gets lasting control and the next wall starts fresh',()=>{
  for(const side of [-1,1]){
    const {p,c,step}=wallControls(side);
    for(let i=0;i<5;i++){c.look(side,0,false);step()}
    assert.ok(!p.wall.manual);
    c.look(side,0,false);
    const held=p.yaw;
    step(58);
    near(p.yaw,held);
    assert.ok(p.wall.manual);
    c.look(-held/.00214,0,false);
    c.jump=true;step();
    assert.ok(!p.wall);
    step(6);
    c.look(side*Math.PI/4/.00214,0,false);
    c.keys.add(side>0?'KeyD':'KeyA');
    const incoming=p.yaw;
    for(let i=0;i<120&&!p.wall;i++)step();
    assert.equal(p.wall?.side,side);
    assert.ok(!p.wall.manual&&Math.abs(p.yaw)<Math.abs(incoming));
    step(53);near(p.yaw,0);
  }
});

test('a flick that returns between simulation ticks is still deliberate aim',()=>{
  for(const side of [-1,1]){
    const {p,c,step}=wallControls(side);
    const yaw=p.yaw;
    c.look(6,6,false);
    c.look(-6,-6,false);
    step(66);
    near(p.yaw,yaw);
    near(p.pitch,0);
    assert.ok(p.wall.manual);
  }
});
