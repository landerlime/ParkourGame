import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,tune as T,DT} from '../src/physics.js';
import {paths,travel} from './routes.mjs';
import {FINISH,stations,solids} from '../src/level.js';
import {Recording} from '../src/ghost.js';
import {testBody} from './character.mjs';
import {afterAir,afterPerfectHop} from './pace.mjs';

function run(p,frames,input={}){
  for(let n=0;n<frames;n++)p.tick(input);
  return p;
}
const near=(a,b,eps=.0005)=>assert.ok(Math.abs(a-b)<eps,`${a} ≠ ${b}`);
function apex(hold){
  const player=new Runner();
  let y=0;
  for(let i=0;i<135;i++){
    player.tick({jump:i===0,hold:i*DT<hold});
    y=Math.max(y,player.y);
  }
  return y;
}

test('tap and hold produce the same fixed jump height immediately',()=>{
  const p=new Runner();
  p.tick({jump:true});
  assert.ok(p.vy>0&&!p.ground);
  for(const hold of [0,DT,.08,.24,3])near(apex(hold),T.jumpHeight);
});

test('a held key does not jump repeatedly, a fresh press before landing is buffered',()=>{
  const events=[],p=new Runner(e=>events.push(e));
  p.tick({jump:true,hold:true});run(p,154,{hold:true});
  assert.equal(events.filter(e=>e==='jump').length,1);
  assert.ok(p.ground);
  p.tick({jump:true,hold:true});run(p,85,{hold:true});
  assert.equal(p.ground,false);
  p.tick({jump:true});run(p,12,{hold:true});
  assert.equal(events.filter(e=>e==='jump').length,3);
  assert.ok(p.vy>0&&!p.ground);
});

test('a few frames beyond a ledge allow a jump, walking off never grants a second jump',()=>{
  for(const [delay,allowed] of [[5,true],[17,false]]){
    const p=new Runner();
    for(let i=0;i<450&&p.ground;i++)p.tick({forward:-1});
    assert.ok(!p.ground&&p.z< -30);
    run(p,delay,{forward:-1});
    p.tick({jump:true,hold:true});
    assert.equal(p.vy>0,allowed);
    const v=p.vy;
    p.tick({jump:true,hold:true});
    assert.ok(p.vy<v);
  }
});

test('ground speed reaches 950 cm/s and turning immediately redirects input, then velocity',()=>{
  const events=[],p=new Runner(e=>events.push(e));
  run(p,240);near(p.time,0);
  p.tick({forward:1,strafe:1});near(p.speed,T.acceleration*DT);
  p.newRun();
  run(p,85,{forward:1});
  near(p.speed,9.5);
  p.yaw=Math.PI/2;p.tick({forward:1});
  near(p.aimX,1);near(p.aimZ,0);
  near(p.vx,(T.acceleration+T.turnFriction*T.ground)*DT);
  near(p.vz,T.ground*(1-T.turnFriction*DT));
  run(p,30,{forward:1});
  near(p.speed,9.5);assert.ok(p.vx>9.48&&p.vz>0&&p.vz<.4);
  run(p,96);near(p.speed,0);
  p.newRun();
  run(p,116,{strafe:-1});
  assert.ok(events.includes('bump'));near(p.speed,0);
});

test('ground running sheds the gap from wall speed to 950 cm/s in half a second',()=>{
  const p=Object.assign(new Runner(),{x:1.4,z:-22,vz:T.wallBase});
  run(p,30,{forward:1});near(p.speed,10.7);
  run(p,30,{forward:1});near(p.speed,9.5);
  run(p,180,{forward:1});near(p.speed,9.5);near(p.peak,T.wallBase-T.overspeedDrag*DT);
});

test('airborne turns change the direction of travel without creating speed',()=>{
  for(const vz of [0,2,8,12.6]){
    const p=Object.assign(new Runner(),{x:.5,z:-7,vz});
    p.tick({jump:true,forward:1});
    const takeoff=p.speed;
    let last=0;
    for(let i=0;i<130&&!p.ground;i++){
      p.yaw=i<10?Math.PI/2:0;
      p.tick({forward:1});
      near(p.speed,afterAir(takeoff,p.ground?i:i+1));
      const angle=Math.atan2(p.vx,p.vz);
      if(i===0)near(angle,Math.atan2(T.acceleration*T.airControl*DT,takeoff));
      assert.ok(angle>0&&angle<Math.PI/2);
      assert.ok(i<10?angle>last:angle<last);
      last=angle;
    }
    assert.ok(p.ground);
  }
});

function jumpToFloor(p){
  p.tick({forward:1,jump:true});
  assert.ok(!p.ground);
  for(let i=0;i<150&&!p.ground;i++)p.tick({forward:1});
  assert.ok(p.ground);
}

test('the shallow decay lasts through the landing window, then switches to the steep slope',()=>{
  const p=Object.assign(new Runner(),{z:-22,x:1.4,vz:T.ground});
  jumpToFloor(p);
  jumpToFloor(p);
  const earned=afterPerfectHop(10.35,88)-T.ground;
  near(p.speed,T.ground+earned);
  const contact=p.speed;
  run(p,12,{forward:1});
  near(p.speed,afterPerfectHop(contact,12));
  const last=p.speed;
  p.tick({forward:1});
  assert.equal(p.landed,0);
  near(p.speed,T.ground+(last-T.ground)*Math.exp(-DT));
  assert.ok(last-p.speed>(contact-last)/2);
  run(p,107,{forward:1});
  near(p.speed,T.ground+(last-T.ground)*Math.exp(-108*DT));
});

test('timed presses reward each landing once, but holding jump or waiting misses the window',()=>{
  const p=Object.assign(new Runner(),{z:-10,x:1.4,vz:T.ground});
  jumpToFloor(p);near(p.speed,T.ground);
  run(p,5,{forward:1});
  jumpToFloor(p);near(p.speed,afterPerfectHop(10.35,88));
  assert.equal(p.bonus?.kind,'chain');
  const contact=p.speed;
  run(p,2,{forward:1});
  p.tick({forward:1,jump:true});near(p.speed,contact+T.chainBoost);
  const q=Object.assign(new Runner(),{z:-8,vz:T.ground});
  jumpToFloor(q);
  run(q,16,{forward:1,hold:true});
  assert.ok(q.ground);
  q.tick({forward:1,jump:true});near(q.speed,T.ground);
});

test('fall height never interrupts running or the next jump',()=>{
  for(const y of [2,6.4,6.5,6.6,12,26]){
    const p=Object.assign(new Runner(),{y,fallPeak:y,z:-9,x:1.2,ground:false,coyote:0,vz:T.ground});
    for(let i=0;i<200&&!p.ground;i++)p.tick({forward:1});
    assert.ok(p.ground);
    near(p.speed,T.ground);
    const z=p.z;
    p.tick({forward:1,jump:true});
    assert.ok(!p.ground&&p.vy>0&&p.z>z);
    near(p.speed,T.ground);
  }
});

test('side approach, wall transfer, front kick and refusal of assisted grabs',()=>{
  const p=new Runner();
  run(p,176,{forward:1});
  p.tick({jump:true,forward:1,hold:true});run(p,18,{forward:1});
  assert.equal(p.wall?.side,-1);
  p.yaw=.6;
  p.tick({jump:true,forward:1,hold:true});
  assert.ok(p.vx>6&&p.vz>9&&p.vy>7&&p.lostWall.kicked&&!p.carry);
  const q=new Runner();
  run(q,234,{forward:1,focus:true});
  assert.ok(!q.wall&&!q.ground);
  const a=new Runner();
  run(a,33,{strafe:-1});
  a.tick({jump:true,hold:true,strafe:-1});
  run(a,43,{strafe:-1,hold:true});
  assert.ok(a.scramble);
  a.tick({jump:true,hold:true,strafe:-1});
  assert.ok(!a.scramble&&a.vx>7&&a.vy>7);
});

function faceTower(){
  return Object.assign(new Runner(),{x:-.8,z:13,yaw:-Math.PI/2});
}

test('holding W and kicking at the climb crest cannot gain height on the open tower face',()=>{
  const p=faceTower();
  p.tick({jump:true});
  const face=p.scramble.o;
  // Start above the terrace so a landing cannot reset the next climb.
  p.y+=10;p.fallPeak+=10;
  for(let n=0;n<6;n++){
    const start=p.y;
    run(p,Math.floor(T.climbTime/DT),{forward:1});
    p.tick({forward:1,jump:true});
    near(p.vx,9);
    for(let i=0;i<200&&!p.scramble&&!p.ground;i++)p.tick({forward:1});
    assert.equal(p.scramble?.o,face);
    assert.ok(p.y<=start);
  }
});

test('a stationary climb starts at 400 cm/s, crests and releases when W was never held',()=>{
  for(const hold of [false,true]){
    const p=faceTower();
    p.tick({jump:true,hold});
    assert.ok(p.scramble&&!p.ground);
    near(p.vy*100,400);
    let frames=0;
    while(p.action==='climb'&&frames++<Math.ceil(T.climbTime/DT)+1){
      const speed=p.vy,y=p.y;
      p.tick({hold});
      assert.ok(p.vy>=0&&p.vy<=speed);
      const avg=(p.y-y)/DT;
      assert.ok(avg>=p.vy-1e-8&&avg<=speed+1e-8);
      if(frames===36)near(p.vy,4);
      if(frames===96)near(p.vy,3.093,.001);
    }
    near(frames*DT,T.climbTime,DT);
    near(p.y,3.806);
    near(p.vy,0);
    assert.equal(p.action,'slip');
    const phase=p.climbPhase;
    frames=0;
    while(p.action==='slip'&&frames++<120){
      const speed=p.vy,height=p.y;
      p.tick({hold});
      assert.ok(p.y<height&&p.vy<=speed&&p.vy>=-4);
      if(p.scramble)near(p.climbPhase,phase);
    }
    near(frames*DT,T.slipTime,DT);
    near(p.y,2.37,.01);
    assert.equal(p.action,'air');
    const releaseSpeed=p.vy;
    p.tick({jump:true,forward:1,hold});
    assert.ok(!p.scramble);
    near(p.vy,releaseSpeed-T.gravity*DT);
    run(p,75,{forward:1,hold});
    assert.ok(p.ground&&!p.scramble);
    near(p.y,0);
  }
});

test('only a frontal press climbs immediately, without sideways drift on the way down',()=>{
  for(const [x,z,normal] of [[-.8,13,-Math.PI/2],[-2.2,10.6,0]]){
    for(const angle of [-.56,-.55,.24,.55,.56])for(const forward of [0,1]){
      const yaw=normal+angle;
      const p=Object.assign(new Runner(),{x,z,yaw,vx:9.4*Math.sin(yaw),vz:9.4*Math.cos(yaw)});
      p.tick({jump:true});
      // 0.55 and 0.56 radians straddle the same facing threshold used in air.
      if(Math.abs(angle)===.56){
        assert.equal(p.action,'air');
        assert.ok(p.vy>9);
        continue;
      }
      assert.ok(p.scramble);
      const startX=p.x,startZ=p.z;
      for(let i=0;i<3/DT&&!p.ground;i++){
        p.tick({forward});
        near(p.x,startX);near(p.z,startZ);
        assert.ok(!p.wall);
        if(p.action!=='climb')near(p.speed,0);
      }
      assert.ok(p.ground&&!p.dropWall);
    }
  }
});

test('slip allows a kick, an early release and deliberate steering after losing contact',()=>{
  const slide=()=>{
    const p=faceTower();
    p.tick({jump:true});
    run(p,Math.ceil((T.climbTime+T.slipTime*.5)/DT));
    assert.equal(p.action,'slip');
    return p;
  };
  const k=slide();
  k.tick({jump:true});
  assert.ok(k.vx>7&&k.vy>7&&!k.scramble&&!k.dropWall);
  const fall=slide(),vy=fall.vy;
  fall.tick({forward:-1});
  assert.ok(!fall.scramble);
  near(fall.vy,vy);
  fall.tick({forward:-1});
  assert.ok(fall.vx>0);
  const side=slide();
  run(side,Math.ceil(T.slipTime*.5/DT)+1);
  assert.equal(side.action,'air');
  side.tick({strafe:1});
  assert.ok(side.vz>0);
});

test('hitting the covered arcade stops the climb early and slides from the actual contact height',()=>{
  const p=Object.assign(new Runner(),{x:-16.65,y:2.9,floor:2.9,z:30.5,yaw:-Math.PI/2});
  p.tick({jump:true});
  for(let i=0;i<2/DT&&p.action==='climb';i++)p.tick({});
  assert.equal(p.action,'slip');
  near(p.y+T.height,5.8);
  run(p,100);
  assert.ok(p.ground);
  near(p.y,2.9);
});

test('front grab respects view and override, permits a kick, and catches a reachable lip',()=>{
  const away=faceTower(),free=faceTower(),kick=faceTower();
  away.yaw=0;
  away.tick({jump:true});free.tick({jump:true,focus:true});
  assert.ok(!away.scramble&&!free.scramble);
  kick.tick({jump:true});run(kick,60);kick.tick({jump:true});
  assert.ok(kick.vx>7&&kick.vy>7&&!kick.scramble);
  const ledge=Object.assign(new Runner(),{x:-2,z:136.69,y:2.7,floor:2.7});
  ledge.tick({jump:true});
  assert.ok(ledge.scramble);
  run(ledge,Math.ceil(3.2/DT));
  assert.ok(ledge.ground&&ledge.z>137);
  near(ledge.y,6.36);
});

test('hands alternate through the climb even with camera motion disabled',()=>{
  const p=faceTower();
  const body=testBody();
  const {LeftHand,RightHand}=body.rig.matrices;
  const leads=[];
  for(let i=0;i<T.climbTime/DT;i+=1){
    p.tick({jump:i===0});
    for(const side of body.sides){
      body.hands(side,p,DT,0,{aspect:16/9});
    }
    const diff=LeftHand.elements[13]-RightHand.elements[13];
    if(Math.abs(diff)>.16&&leads.at(-1)!==Math.sign(diff))leads.push(Math.sign(diff));
  }
  assert.ok(leads.length>=4);
});

function faceRail(x,emit){
  return Object.assign(new Runner(emit),{x,y:-.45,floor:-.45,z:34,yaw:Math.PI/2,vx:T.ground});
}

test('running or holding an old jump cannot vault a rail, a fresh press from rest can',()=>{
  for(const hold of [false,true]){
    const events=[],p=faceRail(1,e=>events.push(e));
    run(p,95,{forward:1,hold});
    assert.ok(p.ground&&!p.vault&&!events.includes('vault'));
    near(p.x,4.4-T.radius);near(p.y,-.45);near(p.speed,0);
    p.tick({jump:true});
    assert.equal(p.action,'vault');
    run(p,70);
    checkRailTop(p);near(p.speed,0);
    assert.equal(events.filter(e=>e==='vault').length,1);
  }
});

test('a single tap at the rail or a little before contact vaults once',()=>{
  for(const x of [3.94,3.2]){
    const events=[],p=faceRail(x,e=>events.push(e));
    p.tick({forward:1,jump:true});
    run(p,16,{forward:1});
    assert.equal(p.action,'vault');
    run(p,80,{forward:1});
    assert.equal(events.filter(e=>e==='vault').length,1);
    assert.ok(!events.includes('bump')&&p.ground&&p.x>5.1+T.radius&&p.speed>9);
  }
});

function approachRail(speed,lead){
  const p=faceRail(4.4-T.radius);
  p.vx=speed;
  p.x-=lead*p.speed;
  for(let i=0;i<60&&!p.vault;i++)p.tick({forward:1,jump:i===0});
  assert.ok(p.vault?.short);
  return p;
}

function checkRailTop(p){
  assert.ok(p.ground&&!p.vault&&p.x>4.4&&p.x<5.1);
  assert.equal(p.support.id,'bench');
  near(p.y,.49);near(p.floor,p.y);near(p.vy,0);
}

test('letting go during a vault or just after planting stops on top until forward resumes',()=>{
  for(const lead of [0,.03,.06,.105])for(const release of ['early','late','planted']){
    const p=approachRail(18,lead);
    const {dur}=p.vault;
    for(let n=0;n<80&&p.vault;n++){
      const hold=release==='planted'||release==='late'&&p.vault.time+DT<dur;
      p.tick({forward:hold?1:0});
    }
    checkRailTop(p);
    const x=p.x;
    run(p,120);
    checkRailTop(p);near(p.x,x);near(p.speed,0);
    assert.equal(p.action,'stand');
    p.tick({forward:1});
    assert.ok(p.x>x&&p.speed>0);
    run(p,60,{forward:1});
    assert.ok(p.x>5.1+T.radius&&p.ground);
  }
});

test('a low wall supports a stationary jump from its top in either direction',()=>{
  for(const sign of [-1,1]){
    const p=Object.assign(faceRail(sign>0?4.4-T.radius:5.1+T.radius),{yaw:sign*Math.PI/2,vx:0});
    p.tick({jump:true,forward:1});
    run(p,60);
    checkRailTop(p);
    p.tick({jump:true});
    assert.ok(p.vy>0&&!p.ground&&!p.vault);
    near(p.speed,0);
  }
});

test('forward and jump plant on a thin wall just above the graded vault range',()=>{
  const rail=solids.find(o=>o.id==='bench'),top=rail.top;
  try{
    rail.top=rail.base+1.25;
    const p=faceRail(rail.x0-T.radius);
    p.tick({forward:1,jump:true});
    assert.equal(p.action,'mantle');
    run(p,90);
    assert.ok(p.ground&&p.support===rail&&p.x>rail.x0&&p.x<rail.x1);
    near(p.y,rail.top);near(p.speed,0);
  }finally{rail.top=top}
});

test('the same rail grades the height of the feet, including on descent',()=>{
  for(const [gap,label] of [[.299,'perfect'],[.301,'normal'],[.609,'normal'],[.611,'miss']]){
    const p=Object.assign(faceRail(4.08),{y:.49-gap,vy:-2,ground:false,coyote:0});
    p.tick({jump:true,forward:1});
    assert.equal(p.vault?.grade,label);
    assert.equal(p.lastVault.grade,label);
  }
});

test('a perfect vault keeps entry overspeed through the pull onto the rail',()=>{
  for(const speed of [7,T.ground,13,18]){
    const p=approachRail(speed,.105);
    const {m,grade}=p.vault,entry=p.x,start=p.speed;
    assert.equal(grade,'perfect');
    while(p.vault){
      const before=p.x;
      p.tick({forward:1});
      assert.ok(p.x>before);
    }
    near(p.x,entry+m);
    near(p.speed,Math.max(start,T.ground));
    checkRailTop(p);
    checkVaultExit(p,Math.max(start,T.ground));
  }
});

function checkVaultExit(p,speed){
  for(let i=0;i<80&&p.vault;i++){
    p.tick({forward:1});
    near(p.speed,speed);
  }
  checkRailTop(p);
  // Running off the top uses normal ground drag, then flight decay.
  for(let i=0;i<40&&p.ground;i++){
    p.tick({forward:1});
    speed=speed<T.ground?Math.min(T.ground,speed+T.acceleration*DT):Math.max(T.ground,speed-T.overspeedDrag*DT);
    near(p.speed,speed);
  }
  assert.ok(!p.ground&&p.x>=5.1+T.radius-.0001);
  run(p,12,{forward:1});near(p.speed,afterAir(speed,12));
}

test('ordinary vault stalls briefly and keeps speed onto the rail',()=>{
  for(const speed of [T.ground,12.6,16]){
    const p=approachRail(speed,.06);
    const entry=p.x,before=p.speed;
    assert.equal(p.vault.grade,'normal');
    run(p,8,{forward:1});near(p.x,entry);
    run(p,3,{forward:1});assert.ok(p.x>entry);
    checkVaultExit(p,before);
  }
});

test('a low catch still costs 105 cm/s once, including at high speeds',()=>{
  for(const speed of [T.ground,12.6,16,20]){
    const p=approachRail(speed,.03);
    const at=p.x;
    assert.equal(p.vault.grade,'miss');
    const launch=speed-(speed>T.ground?T.overspeedDrag*DT:0);
    const expected=afterAir(launch,p.jumpAge/DT-1)-T.vaultLoss;
    near(p.speed,expected);
    run(p,15,{forward:1});near(p.x,at);
    checkVaultExit(p,expected);
  }
});

test('releasing crouch cancels a slide on the next tick',()=>{
  const p=Object.assign(new Runner(),{vz:T.ground});
  p.tick({forward:1,slide:true,crouch:true});
  run(p,18,{forward:1,crouch:true});
  assert.ok(p.low&&p.slide>0);
  p.tick({forward:1});
  assert.ok(!p.slide&&!p.low);near(p.h,T.height);
});

test('slide can coast under a low opening and cannot stand up inside it',()=>{
  const p=new Runner();
  Object.assign(p,{x:0,z:37.8,y:-.45,ground:true,vz:9.5,started:true});
  p.tick({forward:1,slide:true,crouch:true});
  assert.ok(p.slide>0&&p.speed>10&&p.low);
  run(p,30,{forward:1,crouch:true});
  assert.ok(p.z>39&&p.z<43);
  p.tick({forward:1,jump:true,hold:true});
  assert.ok(p.low&&p.ground);
  run(p,100,{forward:1});
  assert.ok(p.z>43&&!p.low);
});

test('respawn uses a recent safe floor, has no speed bonus, restart resets timer',()=>{
  const p=new Runner();
  run(p,195,{forward:1});
  const at=p.safe,t=p.time;
  assert.ok(at.z>11);
  p.recover();run(p,48);
  assert.equal(p.falls,1);assert.ok(p.time>t);
  near(p.z,at.z);near(p.x,at.x);near(p.y,at.y);
  near(p.speed,0);
  p.newRun();
  assert.equal(p.time,0);assert.equal(p.falls,0);assert.equal(p.z,0);
});

test('finish is a single three-dimensional gate with no required intermediate triggers',()=>{
  const p=new Runner();
  Object.assign(p,{z:FINISH+.02,x:19,y:30,ground:false});
  p.tick({});assert.equal(p.complete,false);
  p.newRun();
  Object.assign(p,{z:FINISH+.02,x:0,y:2.7,started:true});
  p.tick({});assert.equal(p.complete,true);
  const t=p.time;run(p,13,{forward:1});
  assert.equal(t,p.time);
});

test('swept landing catches a rising surface at the point of tangency',()=>{
  const lift=solids.find(b=>b.id==='lift');
  const p=new Runner();
  Object.assign(p,{x:20.54,y:.349,z:170.035,vx:9.18,vz:8.59,vy:-.22,ground:false});
  run(p,17,{forward:1});
  assert.ok(p.ground&&p.y>.36);
  assert.equal(p.support,lift);
  assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
});

for(const name of Object.keys(paths)){
  test('continuous route with real player input — '+name,()=>{
    let minX=0,maxY=-Infinity,maxV=0,slideJump=false;
    const tape=new Recording();
    const {p,events,landings}=travel(name,false,p=>{
      slideJump ||= p.slideJump;
      minX=Math.min(minX,p.x);maxY=Math.max(maxY,p.y);maxV=Math.max(maxV,p.speed);
      assert.ok(Number.isFinite(p.x+p.z+p.y+p.speed));
      assert.ok(p.hasClearance(p.x,p.z,p.y+p.eye+p.raise+p.impact,.016),'camera inside concrete');
      for(const gain of [0,.75,1]){
        const y=p.y+p.eye+p.raise+gain*(p.cameraLift-.145*p.lean);
        assert.ok(p.hasClearance(p.x,p.z,y,.016),'camera at '+p.time+' during '+p.action+', gain '+gain);
      }
      if(!p.vault&&!p.scramble)assert.ok(p.hasClearance(p.x,p.z,p.y,p.h),'body inside concrete');
      tape.tick(p);
    });
    assert.equal(p.complete,true);
    assert.equal(p.falls,0);assert.ok(!events.includes('bump'));
    assert.equal(events.filter(e=>e==='finish').length,1);
    assert.ok(Math.abs(p.x)<4.2&&p.z>=FINISH-.12&&p.time<70);
    assert.equal(p.splits.length,stations.length);
    assert.ok(p.travelled>=FINISH&&maxV>=T.ground);
    near(p.peak,maxV);
    const result=tape.toResult(p);
    assert.ok(Math.abs(result.samples.length-p.time*24)<2);
    if(name==='example'){
      assert.ok(slideJump);
      for(const action of ['wall','kick','vault','climb','slide','mantle'])assert.ok(events.includes(action),action);
      assert.ok(events.filter(e=>e==='kick').length>=2);
    }
    if(name==='outer')assert.ok(minX< -150&&p.travelled>700);
    if(name==='upper')assert.ok(maxY>=18.25&&landings.includes('flying-arch'));
    if(name==='west')assert.ok(!events.includes('wall'));
    if(name==='east')assert.ok(landings.includes('lift'));
    if(name==='low')assert.ok(landings.includes('library'));
  });
}
