import {afterAir,wallPace} from './pace.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,tune,DT} from '../src/physics.js';
import {SpeedMeter} from '../src/speed-meter.js';
import {hud} from '../src/interface.js';
import {turnRoll,landingBand,landingMotion,wallVelocity} from '../src/motion.js';

const run={forward:1},jump={...run,jump:true};
const make=(state={},emit)=>Object.assign(new Runner(emit),state);
const steps=(p,n,input=run)=>{for(let i=0;i<n;i++)p.tick(input)};
const close=(a,b,eps=.0001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);

test('the last 34 ms before touchdown and a fresh press just after it earn the full bonus',()=>{
  for(const [frame,expected] of [[69,null],[70,0],[77,0],[78,.0778],[81,.3443],[84,.7252],
      [85,1],[88,1],[89,1],[90,1],[93,1],[101,1],[102,0]]){
    const events=[],p=make({x:1.5,z:-8,vz:tune.ground},e=>events.push(e));
    for(let i=0;i<115;i++)p.tick({...run,jump:i===0||i===frame,hold:i>=frame});
    assert.equal(events.filter(e=>e==='jump').length,expected===null?1:2,'frame '+frame);
    assert.equal(Boolean(p.bonus),!!expected);
    const amount=(expected||0)*tune.chainBoost;
    close(p.bonus?.amount??0,amount);
    const rate=expected===1?.16:1;
    const remaining=expected?amount*Math.exp(-rate*(p.time-p.bonus.at)):0;
    close(p.boost,remaining);
    close(p.speed,tune.ground+remaining);
  }
});

test('the coyote window applies to stepping off a roof once, never a second jump',()=>{
  for(const n of [12,15]){
    const p=make();
    for(let i=0;p.ground&&i<430;i++)p.tick({forward:-1});
    assert.ok(!p.ground&&p.z<-30);
    steps(p,n,{forward:-1});
    p.tick({jump:true});
    assert.equal(p.vy>0,n===12);
    const v=p.vy;
    p.tick({jump:true});
    assert.ok(p.vy<v);
  }
});

test('a tiny lip cannot restart the chain, and transient slide speed fades on a missed landing',()=>{
  const p=make({ground:false,vz:12,vy:-.1,jumped:true,coyote:0,y:.0001});
  p.tick(run);
  assert.ok(p.ground&&!p.chainReady);
  p.tick(jump);
  close(p.boost,0);
  const slide=make({ground:false,vz:12,vy:-7.8,jumped:true,coyote:0,y:.01,airTime:.6});
  slide.tick(run);
  close(slide.speed,12);
  steps(slide,6);
  close(slide.speed,11.74);
  steps(slide,52); // 58 ticks in total to shed 2.5 m/s at 5.2 m/s²
  close(slide.speed,tune.ground);
});

test('earned speed decays immediately on the ground and in ordinary flight, with a delay on a wall',()=>{
  const p=make({x:1.5,z:-15,vz:tune.ground+2,boost:2});
  steps(p,60);
  close(p.speed,tune.ground+2*Math.exp(-.8*.5));
  p.tick(jump);
  const launch=p.speed;
  steps(p,60);
  close(p.speed,afterAir(launch,60));
  const wall=make({x:-12.02,y:25,z:80,ground:false,coyote:0,vz:tune.wallBase});
  wall.tick(run);
  steps(wall,120);
  assert.ok(wall.wall);
  close(wall.speed,wallPace(13,1),.001);
});

test('a continuous wall grants a single bonus, alternating walls grant one per transfer',()=>{
  const contacts=[];
  const p=make({x:-3.2,y:7.6,z:152.3,vz:tune.wallBase,ground:false,coyote:0},
    e=>{if(e==='wall')contacts.push(p.wall.body.id)});
  p.tick(run);
  for(let i=1;i<=10;i++){
    assert.ok(p.wall);
    close(p.speed,tune.wallBase+i*tune.wallBoost);
    assert.equal(contacts.length,i);
    if(i===10)break;
    p.yaw=p.wall.side*.82;
    p.tick(jump);
    // Follow the reflection with W after takeoff.
    p.yaw=-p.yaw;
    for(let k=0;k<80&&!p.wall;k++)p.tick(run);
  }
  p.newRun();
  close(p.boost,0);
  close(p.jetTime,0);
});

function hudNodes(t){
  const nodes={};
  const old=globalThis.document;
  globalThis.document={getElementById:id=>nodes[id]??={}};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
  return nodes;
}

test('crosshair marks the running surface, switches sides on reversal and clears on takeoff',t=>{
  const nodes=hudNodes(t),p=make({x:1.5,z:-15});
  const page={player:p,meter:new SpeedMeter(),settings:{crosshair:true}};
  const check=expected=>{
    hud(page);
    assert.equal(nodes.crosshair.className,expected,p.action);
  };
  check('');
  steps(p,18);check('on-ground');
  for(const landing of ['run','max']){
    p.tick(jump);check('');
    for(let i=0;i<120&&!p.ground;i++)p.tick(run);
    assert.equal(p.action,landing);
    check('on-ground');
  }
  p.tick({...run,crouch:true,slide:true});
  assert.equal(p.action,'slide');
  check('on-ground');
  steps(p,12,{...run,crouch:true});check('on-ground');
  p.tick(jump);check('');
  p.newRun();
  steps(p,150);
  p.tick(jump);check('wall-left');
  steps(p,14);
  p.yaw=Math.PI;
  p.tick(run);check('wall-right');
  p.tick(jump);check('');
});

test('the bottom meter follows the 400 cm/s climb to zero and never counts downward speed',t=>{
  const nodes=hudNodes(t);
  const p=make({x:-.89,z:13,yaw:-Math.PI/2});
  const page={player:p,meter:new SpeedMeter(),settings:{speedometer:true}};
  const read=(expected,action)=>{
    hud(page);
    assert.equal(nodes.crosshair.className,'');
    assert.equal(+nodes.velocity.textContent,expected);
    assert.equal(nodes.speedMeter.hidden,false);
    if(action)assert.equal(p.action,action);
  };
  p.tick({jump:true});read(400,'climb');
  let last=400;
  for(let i=0;i<Math.ceil(tune.climbTime/DT);i++){
    p.tick(run);
    const speed=Math.round(Math.max(0,p.vy)*100);
    read(speed,p.vy>0?'climb':'slip');
    assert.ok(speed<=last);
    last=speed;
  }
  assert.equal(last,0);
  steps(p,42);read(0,'slip');
  assert.ok(p.vy<0);
  p.tick({});
  steps(p,12,{});
  read(0,'air');
  Object.assign(p,{vx:3,vz:4,vy:-12});
  read(500);
  for(const name of ['timings','act','hint','target'])assert.equal(nodes[name],undefined);
  p.vy=-40;
  read(500);
  page.settings.speedometer=false;
  hud(page);
  assert.equal(nodes.speedMeter.hidden,true);
});

test('holding W carries the front arc past the crest, releasing W resumes gravity',()=>{
  const p=make({x:-.89,z:13,yaw:-Math.PI/2});
  p.tick({jump:true});
  steps(p,Math.ceil(tune.climbTime/DT));
  close(p.y,3.806);
  close(p.vy,0);
  assert.equal(p.action,'slip');
  for(let i=0;i<.75/DT;i++){
    const before=p.vy;
    p.tick(run);
    close(p.x,-.89);close(p.z,13);
    assert.ok(p.scramble?.held&&p.action==='slip');
    assert.ok(p.vy<=before&&p.vy>=-tune.wallSink);
    close(p.speed,0);
  }
  close(p.vy,-tune.wallSink);
  assert.ok(p.y>1&&p.y<1.4);
  const release=p.vy;
  p.tick({});
  assert.equal(p.action,'air');
  close(p.vy,release);
  p.tick({});
  close(p.vy,release-tune.gravity*DT);
});

test('a climb turns smoothly into base wall speed without resetting the vertical clock',()=>{
  const p=make({x:-.89,z:13,yaw:-Math.PI/2});
  p.tick({jump:true});
  steps(p,96);
  close(p.vy,3.093,.001);
  const initial=p.vy,frames=Math.round(tune.climbRunTime/DT);
  assert.equal(frames,72);
  p.yaw=0;
  const direct=make({x:-12.02,y:25,z:80,ground:false,coyote:0,vz:tune.ground});
  let last=initial;
  for(let i=1;i<=frames+48;i++){
    const z=p.z;
    direct.tick(run);p.tick(run);
    assert.ok(p.wall&&!p.scramble);
    close(p.wallTime,(96+i)*DT);
    close(p.vy,wallVelocity(p.wallTime,2,4,1.5));
    close(p.speed,p.wall.entry);
    close(p.z-z,p.speed*DT);
    if(i<=frames){
      assert.ok(p.speed>last&&p.speed<=tune.wallBase);
      close(p.speed,tune.wallBase-(tune.wallBase-initial)*(1-i/frames)**2);
    }else{
      assert.ok(p.speed<last);
      close(p.speed,tune.ground+(tune.wallBase-tune.ground)*Math.exp(-tune.wallDecay*(i-frames)*DT));
    }
    close(direct.speed,wallPace(tune.wallBase+tune.wallBoost,(i-1)*DT));
    last=p.speed;
  }
});

test('one can turn or kick out after several seconds of controlled descent',()=>{
  for(const dir of [-1,0,1]){
    const p=make({x:-12.02,y:24,floor:24,z:91,yaw:Math.PI/2,ground:false,coyote:0});
    p.tick(run);
    steps(p,Math.ceil((tune.climbTime+2)/DT));
    close(p.vy,-tune.wallSink);
    if(!dir){
      p.tick(jump);
      assert.ok(!p.scramble&&p.vx< -7&&p.vy>7);
    }else{
      p.yaw=dir>0?0:Math.PI;
      p.tick(run);
      assert.ok(p.wall&&p.vz*dir>0&&!p.scramble);
      close(p.vy,-tune.wallSink);
      assert.ok(p.speed>0&&p.speed<.4);
      steps(p,35);
      close(p.speed,tune.wallBase*.75);
      steps(p,36);
      close(p.speed,tune.wallBase);
      steps(p,48);
      close(p.speed,9.5+2.5*Math.exp(-tune.wallDecay*.4));
      assert.ok(p.wall&&p.vy<0);
    }
  }
});

test('turn bank has a low-speed floor, a soft onset and a hard 7.5 degree ceiling',()=>{
  const degrees=180/Math.PI;
  close(turnRoll(0,1),0);
  close(turnRoll(.41782,1)*degrees,.95808);
  close(turnRoll(2.9,0)*degrees,2.25);
  close(turnRoll(-40,2)*degrees,-7.5);
  let last=0;
  for(let i=0;i<=310;i++){
    const next=turnRoll(i/100,1);
    assert.ok(next>=last-1e-8&&next<=7.5/degrees+.00001);
    last=next;
  }
  for(const fps of [30,40,60,120]){
    const p=make({x:-5,z:-17});
    for(let i=0;i<120;i++){
      if(i%(120/fps)===0)p.yaw+=Math.PI*.5/fps;
      p.tick(run);
    }
    close(p.yaw,Math.PI/2);
    assert.ok(p.ground);
    close(p.speed,tune.ground);
    close(Math.atan2(p.vz,p.vx)*degrees,4.79,.55);
    close(p.bank*degrees,2.9,.15);
  }
});

test('each impact band settles at rest, and crouching absorbs heavy landings',()=>{
  const normal={},crouch={};
  assert.deepEqual([7.999,8,14.999,15,20.999,21].map(landingBand),[0,1,1,2,2,3]);
  for(const band of [0,1,2,3]){
    const duration=[.25,.30,.35,.30][band];
    landingMotion(normal,band,false,0);
    close(normal.landingPitch,0);
    close(normal.landingRoll,0);
    close(normal.landingY,0);
    landingMotion(normal,band,false,.14);
    landingMotion(crouch,band,true,.14);
    assert.ok(normal.landingPitch<0);
    if(band)close(crouch.landingY/normal.landingY,[0,.1875,.25,.3][band]);
    assert.equal(landingMotion(normal,band,false,duration),false);
    close(normal.landingPitch,0);
    close(normal.landingRoll,0);
    close(normal.landingY,0);
  }
});

test('landing into a jump damps the camera without a one-frame snap',()=>{
  const p=make();
  p.tick(jump);
  steps(p,89);
  assert.equal(p.landing?.band,1);
  let peakY=0;
  for(let i=0;i<40;i++){
    const y=p.cameraLift;
    p.tick(i===0?jump:run);
    assert.ok(Math.abs(p.cameraLift-y)<.05);
    peakY=Math.max(peakY,-p.cameraLift);
  }
  assert.ok(peakY>.08&&peakY<.15);
  assert.ok(!p.landing);
  close(p.cameraLift,0,.003);
});

test('the slide needs forward input and speed, holds its plateau and releases immediately',()=>{
  for(const [entry,target] of [[4.1,0],[5,0],[8,0],[9.49,0],[9.5,11.7],[10.5,11.7]]){
    const p=make({x:1.5,z:-20,vz:entry});
    p.tick({...run,crouch:true,slide:true});
    if(!target){assert.ok(p.low&&!p.slide);continue}
    close(p.speed,target);
    steps(p,40,{...run,crouch:true});
    close(p.speed,target);
    assert.ok(p.slideView>.96);
    steps(p,6,{...run,crouch:true});
    assert.ok(p.speed<target);
    p.tick(run);
    assert.ok(!p.low&&!p.slide);
    assert.ok(p.slideView<.95);
  }
  const backwards=make({vz:-tune.ground});
  backwards.tick({forward:-1,crouch:true,slide:true});
  assert.ok(!backwards.slide);
});
