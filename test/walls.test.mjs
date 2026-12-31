import {wallPace} from './pace.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,kickAngleFloor,tune as T,climbAngleDefaults,minClimbAngle,maxClimbAngle} from '../src/physics.js';
import {wallCrest} from '../src/motion.js';
import {floorAt,selectLevel} from '../src/level.js';

const forward={forward:1};
const jump={forward:1,jump:true};

function runner(state){
  const contacts=[];
  const p=new Runner(event=>{if(event==='wall')contacts.push(p.wall.body.id)});
  Object.assign(p,state);
  return {p,contacts};
}

function advance(p,seconds){
  for(let i=0;i<Math.round(seconds/DT);i++)p.tick(forward);
}

const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,`${a} ≠ ${b}`);

test('turning either way with W transfers a stationary front climb to a wall run',()=>{
  for(const direction of [1,-1]){
    // The nose of the starting terrace faces the long side of windward.
    const {p,contacts}=runner({x:-.89,y:0,z:15,yaw:-Math.PI/2});
    p.tick({jump:true});
    advance(p,.15);
    assert.equal(p.action,'climb');
    assert.ok(p.y>0);
    p.yaw=direction===1?0:-Math.PI;
    advance(p,.2);
    assert.equal(p.action,'wall');
    assert.ok(!p.scramble&&!p.vault);
    assert.ok(direction*p.vz>0&&direction*(p.z-15)>0);
    assert.deepEqual(contacts,['windward']);
  }
});

test('long wall run coasts through base speed and two flush joints without another reward',()=>{
  // The west faces of bell, bell-top and bell-north meet at z=97 and 106.
  const {p,contacts}=runner({x:-12.02,y:25,z:80,vz:T.ground,ground:false,coyote:0});
  let speed=Infinity,elapsed=0;
  while(p.z<112&&elapsed<4){
    p.tick(forward);
    elapsed+=DT;
    assert.ok(p.wall,`lost the wall at z=${p.z}`);
    assert.ok(p.wall.entry<=speed&&p.wall.entry>T.ground);
    speed=p.wall.entry;
    near(p.speed,speed);
    if(elapsed<=1.85)assert.ok(speed>T.wallBase);
    if(elapsed>=1.9)assert.ok(speed<T.wallBase);
  }
  assert.ok(p.z>=112&&elapsed>2);
  assert.ok(p.y<25&&p.vy<0);
  assert.deepEqual(contacts,['bell']);
});

test('holding forward across a gap plants on the next same-side wall at first contact',()=>{
  selectLevel('nap');
  try{
    // The 1.4 m gap is short enough to reach the next wall during kick grace.
    for(const x of [2.99,4.73])for(const vz of [19,34]){
      const {p,contacts}=runner({x,y:4,z:26,vz,ground:false,coyote:0});
      p.tick(forward);
      assert.equal(p.wall?.body.id,'screen-lane-1');
      const side=p.wall.side;
      for(let i=0;i<30&&p.wall;i++)p.tick(forward);
      assert.equal(p.action,'air');
      assert.equal(p.wallLock,0);
      for(let i=0;i<20&&p.z<29.2;i++){
        p.tick(forward);
        assert.equal(p.action,'air');
      }
      assert.ok(p.wallGrace>0);
      p.tick(forward);
      assert.equal(p.wall?.side,side);
      assert.deepEqual(contacts,['screen-lane-1','screen-lane-2']);
      assert.equal(p.wallGrace,0);
      near(p.speed,vz+2*T.wallBoost);
      p.tick(jump);
      assert.equal(p.lostWall?.body.id,'screen-lane-2');
      assert.ok(p.lostWall.kicked);
    }
  }finally{selectLevel('city')}
});

test('a late wall jump matches an on-wall kick for 120 ms and expires on the next tick',()=>{
  assert.equal(T.wallJumpGrace,.12);
  const lastTick=Math.floor(.12/DT);
  for(const side of [-1,1])for(const yaw of [Math.PI,0]){
    const start={z:77,yaw:Math.PI,vz:-19};
    const {p:normal}=besideBell(side,start);
    normal.tick(forward);
    normal.yaw=yaw;
    normal.tick(jump);
    assert.ok(normal.lostWall.kicked);
    for(const ticks of [1,6,12,lastTick,lastTick+1]){
      const {p,contacts}=besideBell(side,start);
      p.tick(forward);
      for(let i=0;i<15&&p.wall;i++)p.tick(forward);
      assert.equal(p.action,'air');
      advance(p,(ticks-1)*DT);
      p.yaw=yaw;
      p.tick(jump);
      assert.deepEqual(contacts,['bell']);
      if(ticks>lastTick){
        assert.ok(!p.lostWall.kicked&&p.jumpAge>0);
        continue;
      }
      assert.ok(p.lostWall.kicked);
      near(p.vx,normal.vx);near(p.vy,normal.vy);near(p.vz,normal.vz);
      near(p.kick,normal.kick);
      p.tick(jump);
      assert.ok(p.jumpAge>0);
    }
  }
});

test('direct wall runs hold the full reward for 350 ms, then decay at the original rate',()=>{
  for(const [incoming,boost,peak] of [[0,0,13],[9.5,0,13],[12,0,13],[14.4,0,15.4],[11.8,2,15],[19,2,20]]){
    const {p,contacts}=besideBell(1,{vz:incoming,boost});
    p.tick(forward);
    near(p.speed,peak);
    near(p.bonus.amount,T.wallBoost);
    const bonus=p.bonus;
    for(let i=1;i<=210;i++){
      const speed=p.speed;
      p.tick(forward);
      assert.ok(p.wall&&p.speed>T.ground);
      if(i<=42)near(p.speed,peak);
      else assert.ok(p.speed<speed);
      assert.ok(Math.abs(p.speed-wallPace(peak,i*DT))<1e-8);
      assert.equal(p.bonus,bonus);
    }
    assert.deepEqual(contacts,['bell']);
  }
});

const kickAngle=T.minKickAngle*Math.PI/180;
test('parallel wall kicks ease from 18.25° to 21° with the current horizontal speed',()=>{
  for(const side of [-1,1]){
    for(const [speed,degrees] of [[13,18.25],[15.5,18.6796875],[18,19.625],[20.5,20.5703125],[23,21],[31,21]]){
      const {p}=besideBell(side,{vz:speed-T.wallBoost});
      p.tick(forward);
      near(p.speed,speed);
      p.tick(jump);
      near(Math.atan2(-side*p.vx,p.vz)*180/Math.PI,degrees);
      near(p.speed,speed);
    }
    const {p}=besideBell(side,{vz:22});
    advance(p,.8);
    const speed=p.speed;
    assert.ok(speed<23&&speed>18.2);
    p.tick(jump);
    near(Math.atan2(-side*p.vx,p.vz)*180/Math.PI,kickAngleFloor(speed));
  }
});

test('wall kicks clear every face by at least the minimum angle and mirror steeper aim',()=>{
  // The last column gives the yaw sign that turns the runner into the wall.
  for(const [x,z,yaw,side] of [
    [-.88,13,0,-1],[-12.02,80,0,1],[-8,75.68,Math.PI/2,-1],[-8,115.32,Math.PI/2,1],
  ])for(const angle of [0,.025,.33,kickAngle,.78,1.1]){
    const {p,contacts}=runner({x,z,y:25,yaw,vx:T.ground*Math.sin(yaw),
      vz:T.ground*Math.cos(yaw),ground:false,coyote:0});
    advance(p,.15);
    assert.equal(p.wall?.side,side);
    const {axis,sign}=p.wall,origin=p[axis],speed=p.speed;
    p.yaw=yaw+side*angle;
    p.tick(jump);
    assert.ok(!p.wall&&p.vy>0);
    const exit=Math.max(angle,kickAngle);
    near(p.vx,speed*Math.sin(yaw-side*exit));
    near(p.vz,speed*Math.cos(yaw-side*exit));
    near(p.yaw,yaw+side*angle);
    near(p.speed,speed);
    advance(p,.1);
    assert.ok((origin-p[axis])*sign>0&&!p.wall&&!p.scramble&&!p.vault);
    assert.ok(p.speed<=speed+1e-6);
    assert.equal(contacts.length,1);
  }
});

test('direct and reflected transfers between the organ pipes earn one boost per attachment',()=>{
  const start=T.wallBase+.15;
  const {p,contacts}=runner({x:-3.2,y:7.6,z:152.3,vz:start,ground:false,coyote:0});
  p.tick(forward);
  assert.equal(p.wall?.body.id,'left-pipe');
  near(p.speed,start+T.wallBoost);
  for(const [aim,departure,next] of [[.61,.61,'right-pipe'],[-.54,-.54,'left-pipe'],[-.6,.6,'right-pipe']]){
    p.yaw=0;
    advance(p,.15);
    const speed=p.speed;
    p.yaw=aim;
    p.tick(jump);
    assert.ok(!p.wall&&p.vy>0);
    near(Math.atan2(p.vx,p.vz),departure);
    p.yaw=departure;
    for(let i=0;i<Math.ceil(.7/DT)&&!p.wall;i++){
      p.tick(forward);
      assert.ok(!p.ground);
    }
    assert.equal(p.wall?.body.id,next);
    near(p.speed,speed+T.wallBoost);
  }
  assert.deepEqual(contacts,['left-pipe','right-pipe','left-pipe','right-pipe']);
});

test('ten fast transfers clear the vertical facade joints and exceed the old speed cap',()=>{
  const {p,contacts}=runner({x:-3.2,y:7.6,z:152.3,vz:T.ground,ground:false,coyote:0});
  p.tick(forward);
  for(let i=0;i<10;i++){
    assert.ok(p.wall);
    assert.equal(p.wall.side,i%2===0?-1:1);
    near(p.speed,T.wallBase+(i+1)*T.wallBoost);
    if(i===9)break;
    p.yaw=-p.wall.side*.83;
    p.tick(jump);
    for(let n=0;!p.wall&&n<80;n++)p.tick(forward);
  }
  assert.equal(contacts.length,10);
  assert.ok(p.speed>20);
});

// Two real gaps in the city. Approach from both directions, then let the
// controller handle the whole kick, descent and first contact with the wall.
function crossGap(side,wide,launch,look=launch,input=forward,angles){
  const [x,z,face,target]=wide
    ?side>0?[-16.68,11.2,-3.45,'windward']:[-3.77,11.2,-17,'entrance']
    :side>0?[-20.68,84,-11.7,'bell']:[-12.02,84,-21,'stone-sail'];
  const {p,contacts}=runner({x,z,y:wide?26:22,vz:wide?15:T.ground,ground:false,coyote:0});
  if(angles)p.setClimbAngles(angles);
  advance(p,.1);
  assert.equal(p.wall?.side,-side);
  const speed=p.speed;
  p.yaw=side*launch*Math.PI/180;
  p.tick(jump);
  let falling=0;
  for(let step=0;step<150&&!p.wall&&!p.scramble&&!p.vault&&!p.ground;step++){
    const close=(face-p.x)*side<=2;
    if(close)p.yaw=side*look*Math.PI/180;
    falling=p.vy;
    p.tick(close?input:forward);
    assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
  }
  return {p,contacts,target,speed,falling};
}

test('oblique wall kicks cross 9.3 m and 13.55 m without a climb or a speed loss',()=>{
  for(const side of [-1,1])for(const wide of [false,true]){
    for(const angle of [45,50,55,60,65,67,68]){
      const {p,contacts,target,speed,falling}=crossGap(side,wide,angle);
      assert.equal(p.wall?.body.id,target,`${side} wide=${wide} angle=${angle} action=${p.action}`);
      assert.equal(p.wall.side,side);
      assert.ok(falling<0&&p.vy>0&&p.jumpAge>.55);
      near(p.speed,speed+T.wallBoost);
      advance(p,.22);
      assert.equal(p.wall?.body.id,target);
      assert.equal(contacts.length,2);
    }
  }
});

test('wall transfers climb up to 21.7 degrees either side of the receiving normal',()=>{
  for(const side of [-1,1])for(const sign of [-1,1]){
    for(const offset of [15,21.69,21.7,21.71,25]){
      const {p,target}=crossGap(side,true,90,90+sign*offset);
      if(offset<=21.7){
        assert.equal(p.scramble?.o.id,target,`expected climb at ${sign*offset}°`);
        assert.ok(p.vy>0&&!p.wall);
      }else{
        assert.equal(p.wall?.body.id,target,`expected wall run at ${sign*offset}°`);
        assert.equal(Math.sign(p.vz),-sign);
      }
    }
  }
});

test('custom transfer cone is symmetric and independent of the ordinary climb setting',()=>{
  for(const side of [-1,1])for(const sign of [-1,1])for(const degrees of [5,12.3,30,40,41,45,50,55]){
    for(const offset of [degrees,degrees+.1]){
      const {p,target}=crossGap(side,true,90,90+sign*offset,forward,
        {transferClimbAngle:degrees,climbAngle:degrees<20?40:5});
      if(offset<=degrees){
        assert.equal(p.scramble?.o.id,target);
        advance(p,.1);
        assert.equal(p.scramble?.o.id,target);
      }else assert.equal(p.wall?.body.id,target);
    }
  }
});

test('late aim along the destination wall works even during a fast descent',()=>{
  for(const side of [-1,1]){
    for(const [angle,look,strafe=0] of [[45,0],[85,20],[90,0],[90,65,side],[85,115,-side]]){
      const {p,target,speed,falling}=crossGap(side,true,angle,look,{forward:1,strafe});
      if(angle===45)assert.ok(falling< -12.4);
      assert.equal(p.wall?.body.id,target);
      assert.equal(Math.sign(p.vz),look>90?-1:1);
      near(p.speed,speed+T.wallBoost);
    }
  }
});

test('a normal jump off the 49 m roof can side-plant across the void on W alone',()=>{
  for(const angle of [50,55,65,75,85]){
    const yaw=-angle*Math.PI/180,x=-3.08,y=49,z=13;
    const support=floorAt(x,y,z);
    assert.equal(support.id,'windward');
    const {p,contacts}=runner({x,y,z,support,yaw,lastYaw:yaw,floor:y,fallPeak:y,
      vx:T.ground*Math.sin(yaw),vz:T.ground*Math.cos(yaw)});
    let vy,drop;
    for(let i=0;i<230&&!p.wall;i++){
      if(p.x< -15.2)p.yaw=0;
      vy=p.vy;drop=p.fallPeak-p.y;
      p.tick(i?forward:jump);
      assert.ok(!p.ground&&!p.scramble&&!p.respawning);
      assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
    }
    assert.ok(drop>12&&vy< -25);
    assert.deepEqual(contacts,['entrance']);
    assert.ok(p.wall&&p.vy>0&&p.vz>0);
  }
});

test('the front probe cannot steal a valid oblique descent before the side probe is in range',()=>{
  for(const side of [-1,1])for(const angle of [45,50,55,58,59,70]){
    const yaw=side*angle*Math.PI/180;
    const {p}=besideBell(side,{x:side===1?-12.5:12.4,yaw,vx:side*10,vy:-8,vz:4});
    for(let i=0;i<12&&!p.wall&&!p.scramble;i++)p.tick(forward);
    assert.equal(!!p.wall,angle<=58);
    assert.equal(!!p.scramble,angle>=59);
  }
});

test('the 11 m cross-street transfer also works on Z faces in both directions',()=>{
  for(const dir of [1,-1]){
    const {p,contacts}=runner({x:dir>0?-11.3:-4.1,y:23,z:dir>0?65.32:75.68,
      yaw:Math.PI/2*dir,vx:dir*T.ground,ground:false,coyote:0});
    advance(p,.1);
    const speed=p.speed;
    p.yaw=dir>0?Math.PI/6:Math.PI/6-Math.PI;
    p.tick(jump);
    for(let n=0;n<125&&!p.wall;n++)p.tick(forward);
    assert.deepEqual(contacts,dir>0?['bookend','bell']:['bell','bookend']);
    assert.equal(p.wall?.axis,'z');
    near(p.vx*dir,speed+T.wallBoost);
  }
});

test('a steep transfer keeps running until a new inward turn enters the run-to-climb cone',()=>{
  for(const side of [-1,1]){
    const {p,target}=crossGap(side,true,68);
    for(let i=0;i<46;i++)p.tick({forward:1,align:false});
    assert.equal(p.wall?.body.id,target);
    p.yaw=0;p.tick(forward);
    p.yaw=side*1.15;p.tick(forward);
    assert.equal(p.wall?.body.id,target);
    p.yaw=side*Math.PI/2;p.tick(forward);
    assert.equal(p.scramble?.o.id,target);
    assert.ok(!p.wall&&p.vy>0);
  }
});

test('straight transfers climb, deep oblique transfers side run and opt-outs still win',()=>{
  for(const side of [-1,1]){
    const {p,target}=crossGap(side,true,90);
    assert.equal(p.scramble?.o.id,target);
    // Declining a side run must not restore the wider ordinary climb angle.
    const {p:away}=crossGap(side,true,90,65,{forward:1,strafe:-side});
    assert.ok(!away.wall&&!away.scramble);
    for(const input of [{},{forward:1,crouch:true},{forward:1,focus:true},{forward:1,strafe:-side}]){
      const {p}=crossGap(side,true,45,0,input);
      assert.ok(!p.wall&&!p.scramble);
    }
    const {p:q,falling,target:dest}=crossGap(side,true,40);
    assert.ok(falling< -18);
    assert.equal(q.wall?.body.id,dest);
    assert.ok(!q.scramble&&q.vy>0);
  }
});

test('a parallel kick leaves the side trace even with W held',()=>{
  const {p,contacts}=runner({x:-.87,y:2,z:13,ground:false,coyote:0,vz:T.ground});
  advance(p,.22);
  near(p.speed,T.wallBase+T.wallBoost);
  const speed=p.speed,plane=p.wall.face;
  p.tick(jump);
  near(p.vx,speed*Math.sin(kickAngle));
  near(p.vz,speed*Math.cos(kickAngle));
  advance(p,.4);
  assert.ok(p.x-plane>T.sideTrace);
  near(p.speed,speed);
  assert.equal(contacts.length,1);
  assert.ok(!p.wall);
});

test('aiming out beyond the parallel cone without inward strafe keeps the exact exit angle',()=>{
  for(const side of [-1,1])for(const degrees of [T.groundWallAngle,9,15,45]){
    const {p}=besideBell(side);
    p.tick(forward);
    p.yaw=-side*degrees*Math.PI/180;
    p.tick(jump);
    near(Math.atan2(p.vx,p.vz),degrees===T.groundWallAngle?-side*kickAngle:p.yaw);
  }
});

test('W follows the view immediately after a reflected kick, with airborne inertia',()=>{
  const {p}=runner({x:-.88,y:2,z:13,vz:T.ground,ground:false,coyote:0});
  advance(p,.15);
  const speed=p.speed;
  const shallow=kickAngle*.75;
  p.yaw=-shallow;
  p.tick(jump);
  near(Math.atan2(p.vx,p.vz),kickAngle);
  advance(p,.12);
  near(p.yaw,-shallow);
  assert.ok(Math.atan2(p.vx,p.vz)<kickAngle);
  near(Math.atan2(p.aimX,p.aimZ),-shallow);
  for(const yaw of [.55,-.1]){
    const start=Math.atan2(p.vx,p.vz);
    p.yaw=yaw;p.tick(forward);
    near(p.yaw,yaw);
    const end=Math.atan2(p.vx,p.vz);
    assert.ok((end-start)*(yaw-end)>0);
    near(Math.atan2(p.aimX,p.aimZ),yaw);
    near(p.speed,speed);
  }
});

function besideBell(side=1,state={}){
  const r=runner({x:side>0?-12.02:11.92,y:22,z:76.5,vz:T.ground,ground:false,coyote:0,...state});
  const {p}=r;
  assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
  return r;
}

// Start turning 50 ms after takeoff, then sweep 45 degrees in 14 ticks.
function pullBack(p,side,step){
  p.yaw=side*Math.PI/4*Math.min(1,Math.max(0,(step-6)/14));
  p.tick({forward:1,strafe:side,align:false});
}

test('three steered returns to the same plane each earn full speed on either side',()=>{
  for(const side of [-1,1]){
    const {p,contacts}=besideBell(side,{y:19});
    advance(p,.1);
    assert.equal(p.wall.side,side);
    const plane=p.wall.face;
    let previous=0;
    for(let n=1;n<=3;n++){
      const speed=p.speed;
      p.yaw=0;
      p.tick(jump);
      // With a wider launch, steering back can briefly oppose the kick.
      const air=Object.assign(new Runner(),{ground:false,vx:p.vx,vz:p.vz,airLimit:p.airLimit});
      for(let step=1;step<=130&&!p.wall;step++){
        pullBack(p,side,step);
        air.steer(p.aimX,p.aimZ);
        assert.ok(!p.ground&&!p.scramble);
        if(p.wall)assert.ok((plane-p.x)*side<=T.radius+speed*DT);
        else near(p.speed,air.speed);
      }
      assert.equal(p.wall?.side,side);
      assert.equal(p.wall.face,plane);
      assert.ok(p.jumpAge>previous);
      previous=p.jumpAge;
      assert.equal(contacts.length,n+1);
      near(p.speed,speed+T.wallBoost);
      near(p.wallTime,DT+T.wallPlant);
      assert.ok(p.vy>0);
      p.yaw=0;
      advance(p,.05);
    }
  }
});

test('holding the wall-side key returns on contact, with a wider and longer arc at speed',()=>{
  for(const side of [-1,1])for(const fast of [false,true]){
    const {p,contacts}=besideBell(side,{vz:fast?22:T.ground});
    p.tick(forward);
    const plane=p.wall.face,speed=p.speed;
    const keys={forward:1,strafe:side};
    p.tick({...keys,jump:true});
    let maxGap=0;
    for(let i=1;i<=120&&!p.wall;i++){
      const gap=(plane-p.x)*side;
      maxGap=Math.max(maxGap,gap);
      p.tick(keys);
      assert.ok(!p.ground&&!p.scramble);
      if(p.wall)assert.ok(gap<=T.radius+speed*DT);
      else near(p.speed,speed);
    }
    assert.equal(p.wall?.side,side);
    assert.equal(p.wall.face,plane);
    assert.deepEqual(contacts,['bell',fast?'bell-top':'bell']);
    near(p.speed,speed+T.wallBoost);
    if(fast){
      assert.ok(maxGap>2.38&&maxGap<2.48);
      assert.ok(p.jumpAge>.95&&p.jumpAge<1.05);
    }else{
      assert.ok(maxGap>.93&&maxGap<1.03);
      assert.ok(p.jumpAge>.53&&p.jumpAge<.63);
    }
  }
});

test('after a fast parallel kick, aiming across the gap chains into the opposite wall',()=>{
  for(const side of [-1,1]){
    const {p,contacts}=runner({x:side>0?-12.02:-20.68,y:22,z:84,vz:22,ground:false,coyote:0});
    p.tick(forward);
    assert.equal(p.wall.side,side);
    const speed=p.speed;
    p.tick(jump);
    for(let i=0;i<132&&!p.wall;i++){
      p.yaw=-side*Math.PI/6*Math.min(1,i/12);
      p.tick(forward);
      assert.ok(!p.ground&&!p.scramble);
    }
    assert.equal(p.wall?.side,-side);
    assert.equal(contacts.length,2);
    near(p.speed,speed+T.wallBoost);
  }
});

test('forward intent and view choose the wall even when airborne momentum points elsewhere',()=>{
  for(const side of [-1,1]){
    for(const input of [{},{forward:-1},{strafe:side},{forward:1,strafe:-side},
      {forward:1,crouch:true},{forward:1,focus:true}]){
      const {p}=besideBell(side);
      p.tick(input);
      assert.ok(!p.wall&&!p.scramble);
    }
    for(const input of [forward,{forward:1,strafe:side},{forward:.25}]){
      const {p}=besideBell(side,{vz:2,vy:-1});
      p.tick(input);
      assert.equal(p.wall?.side,side);
      assert.ok(!p.scramble&&p.vz>0);
    }
    for(const vz of [-7,0,7]){
      const {p}=besideBell(side,{vz,vy:-25});
      p.tick(forward);
      assert.equal(p.wall?.side,side);
      assert.ok(p.vz>0);
    }
    const {p:away}=besideBell(side,{yaw:-side*Math.PI/2});
    away.tick(forward);
    assert.ok(!away.wall&&!away.scramble);
    const {p:far}=besideBell(side,{x:side===1?-12.5:12.4});
    far.tick(forward);
    assert.ok(!far.wall);
  }
});

test('turns outside the climb sector preserve the contact, direction and rewards',()=>{
  for(const side of [-1,1])for(const align of [true,false]){
    const {p,contacts}=besideBell(side,{z:93});
    p.tick(forward);
    const {wall,bonus}=p;
    let dir=1;
    const entry=p.speed;
    for(let deg=3;deg<=720;deg+=3){
      // Reverse through the outward normal and back, keeping clear of the wall-facing sector.
      p.yaw=-side*(180-Math.abs(180-deg%360))*Math.PI/180;
      p.pitch=Math.sin(p.yaw)*1.4;
      p.tick({forward:1,align,strafe:deg%2?0:side});
      const along=Math.cos(p.yaw);
      if(Math.abs(along)>.04)dir=Math.sign(along);
      assert.equal(p.action,'wall');
      assert.equal(p.wall,wall);
      assert.equal(p.wall.side,side*dir);
      near(p.vz,p.speed*dir);
      near(p.speed,wallPace(entry,p.time-wall.at));
      assert.equal(p.bonus,bonus);
      near(p.wallTime,T.wallPlant+DT*(1+deg/3));
    }
    assert.deepEqual(contacts,['bell']);
    near(p.vy,-T.wallSink);
  }
});

test('small movements at the outward normal do not flicker, a decisive turn reverses',()=>{
  const {p,contacts}=besideBell(1,{z:93});
  p.tick(forward);
  for(const [deg,sign] of [[89,1],[91,1],[90,1],[93,-1],[89,-1],[87,1],[180,-1]]){
    p.yaw=-deg*Math.PI/180;
    p.tick(forward);
    assert.equal(p.wall?.side,sign);
    assert.equal(Math.sign(p.vz),sign);
  }
  const speed=p.speed;
  p.tick(jump);
  near(p.vz,-speed*Math.cos(kickAngle));
  near(p.vx,-speed*Math.sin(kickAngle));
  assert.ok(!p.wall);
  assert.equal(contacts.length,1);
});

test('crouching and focusing still deliberately cancel wall adhesion',()=>{
  for(const release of [{forward:1,crouch:true},{forward:1,focus:true}]){
    const {p,contacts}=besideBell();
    advance(p,.2);
    p.tick(release);
    assert.ok(!p.wall);
    near(p.wallLock,.8);
    advance(p,.38);
    assert.ok(!p.wall&&!p.scramble);
    assert.deepEqual(contacts,['bell']);
    p.newRun();
    assert.ok(!p.wallLock&&!p.blockedSide&&!p.lostWall);
  }
});

test('releasing W starts a 200 ms cooldown and held W resumes as soon as it expires',()=>{
  const wait=Math.round(T.wallRegrip/DT);
  assert.equal(wait,24);
  for(const side of [-1,1])for(const pause of [1,6,23,24,43,60])for(const y of [22,35.55]){
    const {p,contacts}=besideBell(side,{y,vz:T.wallBase});
    advance(p,.2);
    const before=p.wallTime,v=p.vy,reward=p.bonus,speed=p.speed;
    const off=Math.max(pause,wait);
    for(let i=0;i<off;i++){
      p.tick(i<pause?{}:forward);
      assert.equal(p.action,'air');
      near(p.vy,v-(i+1)*DT*T.gravity);
    }
    p.tick(forward);
    assert.equal(p.wall?.side,side);
    near(p.wallTime,before+(off+1)*DT);
    near(p.speed,wallPace(speed,p.time-reward.at));
    assert.deepEqual(contacts,['bell']);
    assert.equal(p.bonus,reward);
    p.tick(jump);
    assert.ok(!p.wall&&p.vy>0);
    near(p.wallLock,0);
  }
});

test('tapping W cannot shorten the cooldown or reset the arc across a flush seam',()=>{
  for(const side of [-1,1]){
    const {p,contacts}=besideBell(side,{z:94.5,vz:T.wallBase});
    p.tick(forward);
    const speed=p.speed,bonus=p.bonus;
    for(let round=0;round<5;round++){
      p.tick({});
      for(let i=1;i<24;i++){
        p.tick(i%2?forward:{});
        assert.ok(!p.wall&&!p.scramble);
      }
      p.tick(forward);
      assert.ok(p.wall?.resume);
      near(p.speed,wallPace(speed,p.time-bonus.at));
      assert.equal(p.bonus,bonus);
      if(!round)assert.equal(p.wall.body.id,'bell-top');
    }
    advance(p,.5);
    assert.ok(p.wall);
    near(p.vy,-T.wallSink);
    assert.deepEqual(contacts,['bell']);
  }
});

test('the same plane stays locked when looking backward, but the kick grace is independent',()=>{
  for(const side of [-1,1]){
    const {p,contacts}=besideBell(side,{z:90});
    advance(p,.1);
    p.tick({});p.yaw=Math.PI;
    for(let i=1;i<24;i++){p.tick(forward);assert.equal(p.action,'air')}
    p.tick(forward);
    assert.equal(p.wall?.side,-side);
    assert.ok(p.vz<0);
    p.tick({});p.tick(jump);
    assert.ok(p.lostWall.kicked&&!p.wall&&p.vy>0);
    near(p.wallLock,0);
    assert.equal(contacts.length,1);
  }
});

test('a forward air catch works on descent without a takeoff, a jump press or a speed threshold',()=>{
  for(const side of [-1,1]){
    const state={x:side>0?-12.35:12.25,yaw:side*Math.PI/2,vy:-8,vz:0};
    const {p}=besideBell(side,state);
    p.tick(forward);
    assert.ok(p.scramble&&p.vy>0&&!p.wall);
    const x=p.x;
    advance(p,.1);
    near((p.x-x)*side,.1);
    assert.ok(p.y>22&&p.speed===0);
    for(const input of [{},{strafe:1},{forward:-1},{forward:1,crouch:true},{forward:1,focus:true}]){
      const {p:q}=besideBell(side,state);
      q.tick(input);
      assert.ok(!q.wall&&!q.scramble&&!q.vault);
    }
    const {p:q}=besideBell(side,{...state,ground:true,y:side>0?.5:16.2,vy:0});
    q.tick(forward);
    assert.ok(!q.wall&&!q.scramble&&!q.vault);
  }
});

test('inward turns use a separate inclusive angle on each side of the normal, independent of pitch',()=>{
  for(const side of [-1,1])for(const turn of [-1,1])for(const angle of [5,9.8,18.5,40,50,55]){
    const {p,contacts}=besideBell(side);
    p.setClimbAngles({climbAngle:2,transferClimbAngle:3,runToClimbAngle:angle});
    advance(p,.15);
    const {wall,wallTime,bonus,y}=p;
    p.yaw=side*Math.PI/2+turn*(angle+.1)*Math.PI/180;
    p.pitch=turn*1.4;
    p.tick(forward);
    assert.equal(p.wall,wall);
    p.yaw=side*Math.PI/2+turn*angle*Math.PI/180;
    p.tick(forward);
    assert.equal(p.scramble?.run,wall);
    assert.equal(p.action,'climb');
    near(p.wallTime,wallTime+2*DT);
    near(p.speed,0);
    advance(p,.1);
    assert.equal(p.action,'climb');
    assert.ok(p.y>y);
    p.yaw=0;
    p.tick(forward);
    assert.equal(p.wall?.side,side);
    assert.equal(p.bonus,bonus);
    assert.deepEqual(contacts,['bell']);
  }
});

test('wide turn settings require an inward look after a side plant, and respect jump and cancellation',()=>{
  const yaw=55*Math.PI/180;
  for(const input of [forward,jump,{forward:1,focus:true},{forward:1,crouch:true},{wallRun:true}]){
    const {p}=besideBell(1,{yaw,lastYaw:yaw});
    p.setClimbAngles({runToClimbAngle:55});
    for(let i=0;i<15;i++)p.tick({forward:1,align:false});
    assert.ok(p.wall);
    p.yaw=Math.PI/2;
    p.tick(input);
    assert.equal(!!p.scramble,input===forward);
    if(input===jump)assert.ok(p.lostWall.kicked);
    if(input.wallRun)assert.ok(p.wall);
  }
});

test('direct wall turns spend the existing ascent curve, including at high speed and after the crest',()=>{
  for(const side of [-1,1])for(const vz of [T.ground,18]){
    for(const [seconds,rise] of [[.1,3.358],[.3,2.558],[.6,1.390],[.8,.710],[1,.208],[1.25,0]]){
      const {p,contacts}=besideBell(side,{vz});
      advance(p,seconds);
      const {y,wallTime,bonus}=p;
      p.yaw=side*Math.PI/2;
      p.tick(forward);
      near(p.wallTime,wallTime+DT);
      assert.equal(p.action,rise?'climb':'slip');
      for(let i=0;i<155&&p.action==='climb';i++)p.tick(forward);
      assert.equal(p.action,'slip');
      near(Math.max(0,p.y-y),rise);
      assert.equal(p.bonus,bonus);
      assert.deepEqual(contacts,['bell']);
    }
  }
});

test('turning away during the final reach keeps the run clock, or staying in the climb tops out',()=>{
  for(const turn of [false,true]){
    const {p,contacts}=besideBell(1,{y:33.1});
    advance(p,.1);
    const {bonus}=p;
    p.yaw=Math.PI/2;
    for(let i=0;i<80&&!p.vault;i++)p.tick(forward);
    assert.ok(p.vault?.fromRun&&p.vault.dy<=T.gripHeight);
    if(turn){
      const {wallTime}=p;
      advance(p,3*DT);
      p.yaw=0;
      p.tick(forward);
      assert.ok(p.wall);
      near(p.wallTime,wallTime+4*DT);
      assert.equal(p.bonus,bonus);
    }else{
      advance(p,.5);
      assert.ok(p.ground);
      near(p.y,37);
    }
    assert.deepEqual(contacts,['bell']);
  }
});

test('turning at a low sill leaves the ledge available for a wall kick',()=>{
  const {p}=besideBell(1,{y:35.5});
  p.tick(forward);
  p.yaw=Math.PI/2;
  p.tick(forward);
  assert.ok(p.wall&&!p.scramble&&!p.vault);
  p.tick(jump);
  assert.ok(p.lostWall.kicked&&p.vy>0);
});

test('a release during a turn-climb cannot recover lift or earn another wall plant',()=>{
  const {p,contacts}=besideBell();
  advance(p,.75);
  p.yaw=Math.PI/2;
  advance(p,.25);
  const {wallTime}=p;
  p.tick({});
  assert.ok(!p.scramble&&!p.wall);
  advance(p,T.wallRegrip);
  assert.ok(p.scramble?.fromRun);
  near(p.wallTime,wallTime+T.wallRegrip);
  advance(p,.05);
  assert.equal(p.action,'slip');
  p.yaw=0;p.tick(forward);
  assert.ok(p.wall&&p.vy<0);
  assert.deepEqual(contacts,['bell']);
});

test('re-gripping face first after releasing W uses the remaining arc, including direct descent',()=>{
  for(const side of [-1,1]){
    for(const [elapsed,vertical,rise] of [[.1,4,2.558],[.6,3.041,.710],[.9,1.069,.059],
        [1,.069,0],[1.1,-1.132,0],[1.3,-4,0],[1.5,-4,0]]){
      const {p}=besideBell(side);
      advance(p,elapsed);
      assert.equal(p.wall?.side,side);
      assert.equal(p.vy<0,elapsed+T.wallPlant>wallCrest(T.wallLift,T.wallSink,T.wallSettle));
      p.tick({});
      p.yaw=side*Math.PI/2;
      for(let i=1;i<24;i++){p.tick(forward);assert.equal(p.action,'air')}
      p.tick(forward);
      const y=p.y;
      near(p.vy,vertical);
      assert.equal(p.action,vertical>0?'climb':'slip');
      if(vertical<0){p.tick(forward);assert.ok(p.y<y)}
      for(let i=0;p.action==='climb'&&i<150;i++)p.tick(forward);
      assert.equal(p.action,'slip');
      near(Math.max(0,p.y-y),rise);
      if(vertical>0)assert.ok(Math.abs(p.wallTime-1.21826)<DT);
    }
  }
});

test('repeated one-step turns cannot pause or recharge the wall arc',()=>{
  const {p,contacts}=besideBell(1,{vz:T.wallBase});
  p.tick(forward);
  for(let i=1;i<=198;i++){
    p.yaw=i%2?Math.PI/2:0;
    p.tick(forward);
    near(p.wallTime,(i+1)*DT+T.wallPlant);
    if(i>=180)near(p.vy,-4);
  }
  assert.equal(contacts.length,1);
});

test('switching run to climb and back preserves the clock and pays only one contact bonus',()=>{
  const {p,contacts}=besideBell(1,{vz:T.wallBase});
  advance(p,.2);
  const speed=p.speed;
  p.tick({});
  p.yaw=Math.PI/2;
  advance(p,T.wallRegrip);
  assert.ok(p.scramble&&!p.wall);
  advance(p,.1);
  const climb=p.vy;
  p.yaw=0;
  p.tick(forward);
  assert.equal(p.wall?.side,1);
  assert.deepEqual(contacts,['bell']);
  assert.ok(p.speed>0&&p.speed<speed);
  assert.ok(p.speed>climb&&p.speed<climb+.4);
  near(p.wallTime,.3+T.wallRegrip+DT+T.wallPlant);
  advance(p,T.climbRunTime-DT);
  near(p.speed,T.wallBase);
  advance(p,1);
  near(p.speed,T.ground+(T.wallBase-T.ground)*Math.exp(-T.wallDecay));
  assert.ok(p.speed<T.wallBase&&p.boost===0);
  assert.deepEqual(contacts,['bell']);
});

test('a re-grip mid-acceleration resumes the ramp and a kick uses only the speed earned so far',()=>{
  for(const side of [-1,1]){
    const {p,contacts}=besideBell(side,{yaw:side*Math.PI/2,z:89});
    advance(p,.2);
    assert.ok(p.scramble);
    p.yaw=0;
    advance(p,.15);
    const speed=p.speed;
    assert.ok(speed>4&&speed<T.wallBase);
    p.tick({});
    advance(p,T.wallRegrip);
    assert.equal(p.wall?.side,side);
    assert.ok(p.speed>speed&&p.speed<speed+.4);
    advance(p,.15-DT);
    near(p.speed,4+(T.wallBase-4)*.75);
    const takeoff=p.speed;
    p.tick(jump);
    assert.ok(!p.wall&&p.vy>0);
    near(p.speed,takeoff);
    assert.deepEqual(contacts,['bell']);
  }
});

test('shortest inward yaw is assisted even at 3 degrees, with no pitch, outward pull or turn roll',()=>{
  for(const side of [-1,1])for(const angle of [-.5,.05,.19,.5,.9]){
    const yaw=2*Math.PI+side*angle;
    const {p}=besideBell(side,{yaw,lastYaw:yaw,pitch:.28});
    const turns=[];
    for(let i=0;i<60;i++){
      const before=p.yaw;
      p.tick(forward);
      turns.push((before-p.yaw)*side);
      if(angle>0&&i===11)assert.ok(Math.abs(p.yaw-2*Math.PI)<angle*.57);
      if(angle>0&&i===23)assert.ok(Math.abs(p.yaw-2*Math.PI)<angle*.28);
    }
    assert.ok(p.wall);
    near(p.yaw-2*Math.PI,angle>0?0:side*angle);
    assert.ok(turns.every(step=>step>=-1e-9));
    if(angle>0){
      assert.ok(turns[0]>0&&turns[0]<.005);
      assert.ok(turns[5]>turns[0]*5&&turns[5]>turns[42]);
      assert.ok(Math.max(...turns)<=300*Math.PI/180*DT+1e-9);
    }
    near(p.bank,0);
    near(p.pitch,.28);
    assert.ok(p.roll*side>.23);
  }
});

test('deliberate aim stays manual across a seam, even after the mouse stops',()=>{
  const {p}=besideBell(1,{yaw:.7,lastYaw:.7,z:94});
  advance(p,.1);
  assert.ok(p.yaw<.4&&p.yaw>.3);
  for(let i=0;i<10;i++){
    const angle=.42+i*.03;
    p.yaw=angle;
    advance(p,3*DT);
    near(p.yaw,angle);
  }
  advance(p,.12);
  near(p.yaw,.69);
  assert.equal(p.wall?.body.id,'bell-top');
  p.yaw=-.3;
  advance(p,.35);
  near(p.yaw,-.3);
  p.tick(jump);
  near(Math.atan2(p.vx,p.vz),-.3);
});

test('opting out mid-correction keeps the exact heading and a new opt-in uses the current yaw',()=>{
  for(const n of [0,8]){
    const {p}=besideBell(1,{yaw:.76,lastYaw:.64});
    advance(p,n*DT);
    const before=p.yaw;
    assert.equal(before<.76,n>0);
    for(let i=0;i<35;i++)p.tick({...forward,align:false});
    near(p.yaw,before);
    p.yaw=.3;
    advance(p,.55);
    near(p.yaw,0);
  }
});

test('a steep wall transfer settles without an initial snap and never turns into an unintended climb',()=>{
  for(const side of [-1,1]){
    const {p,target}=crossGap(side,true,68);
    const initial=p.yaw;
    for(let i=0;i<65;i++){
      const yaw=p.yaw;
      p.tick(forward);
      assert.equal(p.wall?.body.id,target);
      assert.ok(Math.abs(p.yaw-yaw)<=300*Math.PI/180*DT+1e-8);
      if(i===26)assert.ok(Math.abs(p.yaw)<Math.abs(initial)*.57);
    }
    near(p.yaw,0);
  }
});

test('releasing W lets go of an automatic climb, a deliberate stationary space grab still holds',()=>{
  const state={yaw:Math.PI/2,vz:0};
  const {p}=besideBell(1,state);
  p.tick(forward);
  advance(p,.18);
  assert.ok(p.scramble?.automatic);
  p.tick({});
  assert.equal(p.action,'air');
  advance(p,.1);
  assert.ok(!p.wall&&!p.scramble&&p.vy<0);
  const {p:q}=besideBell(1,state);
  q.tick({jump:true});
  q.tick({});
  assert.ok(q.scramble&&!q.scramble.automatic&&q.vy>0);
});

test('tapping forward on a front climb spends the same ascent until touchdown',()=>{
  selectLevel('strand');
  try{
    for(const first of [{jump:true},jump]){
      // Start against the tall wall behind the departure deck.
      const {p}=runner({z:-14.38,yaw:Math.PI,lastYaw:Math.PI});
      p.tick(first);
      advance(p,.75);
      assert.equal(p.scramble?.o.id,'south-wall');
      const elapsed=p.wallTime;
      p.tick({});
      advance(p,T.wallLost);
      assert.equal(p.action,'climb');
      near(p.wallTime,elapsed+T.wallLost);
      advance(p,.6);
      assert.equal(p.action,'slip');
      for(let i=0;i<8&&!p.ground;i++){
        const y=p.y;
        p.tick({});
        advance(p,.35);
        assert.ok(p.y<y);
        if(!p.ground)assert.equal(p.action,'slip');
      }
      assert.ok(p.ground);
      p.tick({jump:true});
      assert.equal(p.action,'climb');
      near(p.vy,T.climbBase);
    }
  }finally{selectLevel('city')}
});

test('releasing a front grip and turning sideways on the same wall cannot refresh lift',()=>{
  for(const side of [-1,1]){
    const {p}=besideBell(side,{yaw:side*Math.PI/2,vz:0});
    advance(p,1.3);
    assert.equal(p.action,'slip');
    p.tick({});
    p.yaw=0;
    advance(p,T.wallLost);
    assert.ok(p.wall&&p.vy<0);
    p.yaw=side*Math.PI/2;
    p.tick(forward);
    assert.equal(p.action,'slip');
  }
});

test('a front re-grip below a flush storey seam keeps the spent climb',()=>{
  const {p}=runner({x:-3.29,y:18,floor:18,z:153,ground:false,coyote:0,yaw:-Math.PI/2});
  advance(p,2.8);
  assert.equal(p.scramble?.o.id,'left-pipe-stair');
  p.tick({});
  advance(p,.4);
  assert.equal(p.scramble?.o.id,'left-pipe');
  assert.equal(p.action,'slip');
  near(p.vy,-T.wallSink);
});

test('held descent follows flush storeys and permits a turn just below the seam',()=>{
  for(const seconds of [3,5]){
    const {p}=runner({x:-3.29,y:18,floor:18,z:153,ground:false,coyote:0,yaw:-Math.PI/2});
    advance(p,seconds);
    assert.equal(p.action,'slip');
    assert.equal(p.scramble.o.id,'left-pipe');
    near(p.x,-3.29);near(p.z,153);near(p.vy,-T.wallSink);
    if(seconds===3)assert.ok(p.y>15&&p.y<15.75);
    p.yaw=0;p.tick(forward);
    assert.equal(p.wall?.body.id,'left-pipe');
    assert.ok(p.vz>0&&!p.falls);
  }
});

test('a real opening ends the grip even while W stays down',()=>{
  const {p}=runner({x:-3.29,y:25,floor:25,z:161,ground:false,coyote:0,yaw:-Math.PI/2});
  advance(p,3);
  assert.equal(p.scramble?.o.id,'left-pipe-upper');
  for(let i=0;i<4/DT&&p.scramble;i++)p.tick(forward);
  assert.equal(p.action,'air');
  assert.ok(p.y>22&&p.y<22.2);
  near(p.vy,-T.wallSink);
  p.tick(forward);
  near(p.vy,-T.wallSink-T.gravity*DT);
});

function fallAtBell(drop,lip=15,side=1){
  const y=37-lip,yaw=side*Math.PI/2;
  return besideBell(side,{yaw,lastYaw:yaw,y,fallPeak:y+drop,
    vx:side*35,vz:0,vy:-Math.sqrt(2*T.gravity*drop)}).p;
}

test('deeper falls progressively shorten a front climb, with no cutoff at 6.5 m',()=>{
  for(const side of [-1,1]){
    let previous=Infinity;
    for(const drop of [0,T.jumpHeight,4.35,6.49,6.5,6.51,9,12,15,T.climbSlipDrop-1]){
      const p=fallAtBell(drop,15,side),y=p.y;
      p.tick(forward);
      assert.equal(p.action,'climb');
      assert.ok(p.scramble.automatic&&!p.wall);
      near(p.speed,0);
      for(let i=0;i<2/DT&&p.action==='climb';i++)p.tick(forward);
      assert.equal(p.action,'slip');
      const rise=p.y-y;
      if(drop<=T.jumpHeight)near(rise,3.806);
      else assert.ok(rise>0&&rise<previous,`drop ${drop}, rise ${rise}`);
      previous=rise;
    }
  }
});

test('a deep fall can pull over a reachable lip, even when one tick would skip it',()=>{
  for(const [drop,lip] of [[12,2.5],[T.climbSlipDrop,T.gripHeight],[30,1.5],[100,1.25]]){
    const p=fallAtBell(drop,lip);
    p.tick(forward);
    assert.ok(p.vault||p.scramble);
    for(let i=0;i<2/DT&&!p.ground;i++)p.tick(forward);
    assert.ok(p.ground&&p.x> -11.7&&!p.falls);
    near(p.y,37);
    near(p.speed,0);
  }
  const p=fallAtBell(12,2.65);
  advance(p,1);
  assert.equal(p.action,'slip');
});

test('the 55 degree boundary keeps the existing handhold window and slip after a deep fall',()=>{
  for(const lip of [1.25,T.gripHeight+.01]){
    const p=fallAtBell(100,lip);
    p.setClimbAngles({climbAngle:55});
    p.yaw=p.lastYaw=35*Math.PI/180;
    p.tick(forward);
    if(lip<T.gripHeight)assert.ok(p.vault);
    else{
      advance(p,.1);
      assert.equal(p.action,'slip');
    }
  }
});

test('a high catch above reach goes straight to a controlled slip, with kick and release intact',()=>{
  for(const drop of [T.climbSlipDrop,30,100]){
    const p=fallAtBell(drop,T.gripHeight+.01),y=p.y;
    p.tick(forward);
    assert.equal(p.action,'slip');
    near(p.y,y);near(p.vy,0);
    p.tick(forward);
    assert.ok(p.y<y&&p.vy<0);
    advance(p,.4);
    near(p.vy,-T.wallSink);
    p.tick(jump);
    assert.ok(!p.scramble&&p.vx<0&&p.vy>0);
  }
  const p=fallAtBell(40);
  p.tick(forward);
  p.tick({});
  assert.equal(p.action,'air');
  advance(p,T.wallLost);
  assert.equal(p.action,'slip');
  for(const input of [{},{forward:1,crouch:true},{forward:1,focus:true}]){
    const q=fallAtBell(40);
    q.tick(input);
    assert.ok(!q.wall&&!q.scramble&&!q.vault&&q.vy<0);
  }
});

test('the canopy blocks a deep pull-over but leaves the pillar available for a slip',()=>{
  const y=5.8-T.gripHeight;
  const {p}=runner({x:-9.3,y,z:31.32,ground:false,coyote:0,yaw:Math.PI,
    fallPeak:y+30,vy:-39,vz:-23});
  assert.ok(p.hasClearance(p.x,p.z,y,T.height));
  assert.ok(!p.hasClearance(p.x,p.z-.99,5.8,T.height));
  p.tick(forward);
  assert.equal(p.scramble?.o.id,'peristyle');
  assert.equal(p.action,'slip');
  near(p.y,y);
  p.tick(forward);
  assert.ok(p.y<y&&!p.vault);
});

test('running off the 68 m roof can catch the 49 m roof edge or slide down its face',()=>{
  for(const vx of [T.ground,11]){
    const x=-17.36,y=68,z=13,yaw=Math.PI/2;
    const {p}=runner({x,y,z,vx,yaw,lastYaw:yaw,support:floorAt(x,y,z),floor:y,fallPeak:y});
    for(let i=0;i<2/DT&&!p.scramble&&!p.vault;i++)p.tick(forward);
    assert.ok(y-p.y>T.climbSlipDrop&&!p.falls);
    if(vx===T.ground){
      assert.equal(p.action,'slip');
      assert.equal(p.scramble.o.id,'windward');
    }else{
      assert.equal(p.vault?.body.id,'windward');
      for(let i=0;i<1/DT&&!p.ground;i++)p.tick(forward);
      assert.ok(p.ground&&!p.falls);
      near(p.y,49);
    }
  }
});

test('W alone can still catch a side at any fall speed with full lift',()=>{
  for(const side of [-1,1])for(const drop of [4.35,6.5,12,30,100]){
    const {p}=besideBell(side,{vy:-Math.sqrt(2*T.gravity*drop),fallPeak:22+drop});
    p.tick(forward);
    assert.ok(p.wall&&!p.scramble);
    near(p.vy,T.wallLift);
  }
});

test('a deliberate turn after kicking off the starting terrace reconnects to windward',()=>{
  const {p,contacts}=runner({});
  advance(p,1.25);
  near(p.speed,T.ground);
  p.tick(jump);
  advance(p,.3);
  assert.equal(p.wall?.body.id,'windward');
  const speed=p.speed;
  near(speed,T.wallBase+T.wallBoost);
  p.tick(jump);
  for(let step=1;step<=100&&!p.wall;step++)pullBack(p,-1,step);
  assert.deepEqual(contacts,['windward','windward']);
  near(p.speed,speed+T.wallBoost);
  assert.equal(p.bonus.kind,'wall');
  near(p.bonus.amount,T.wallBoost);
});

test('side contact honors only the final 100 ms of the jump buffer',()=>{
  for(const [age,kick] of [[.075,true],[.1,true],[.125,false]]){
    const {p,contacts}=besideBell(1,{buffer:T.buffer-age+DT});
    p.tick(forward);
    assert.deepEqual(contacts,['bell']);
    assert.equal(!p.wall,kick);
    assert.equal(p.buffer,0);
    if(kick)assert.ok(p.vy>9);
    else {p.tick(forward);assert.ok(p.wall)}
  }
});

test('when front and side probes both hit, the view normal decides climb vs wall run',()=>{
  for(const side of [1,-1]){
    for(const dot of [.84,.86]){
      const yaw=side*Math.asin(dot);
      const {p}=besideBell(side,{yaw,lastYaw:yaw});
      p.tick(forward);
      assert.equal(!!p.wall,dot<T.faceClimb);
      assert.equal(!!p.scramble,dot>T.faceClimb);
    }
  }
});

test('custom ordinary contact angles leave no gap between climbing and side-running',()=>{
  for(const side of [-1,1])for(const direction of [-1,1])for(const degrees of [5,9.8,25,40,41,45,50,55]){
    for(const offset of [degrees,degrees+.1]){
      const yaw=side*(90+direction*offset)*Math.PI/180;
      const {p}=besideBell(side,{yaw,lastYaw:yaw});
      p.setClimbAngles({climbAngle:degrees,transferClimbAngle:degrees<20?40:5});
      p.tick(forward);
      assert.equal(!!p.scramble,offset<=degrees);
      assert.equal(!!p.wall,offset>degrees);
      if(offset===degrees&&degrees>=50){
        const y=p.y;
        advance(p,.1);
        assert.ok(p.scramble&&p.y>y);
        p.yaw=side*(90+direction*(degrees+.1))*Math.PI/180;
        p.tick(forward);
        assert.ok(p.wall&&!p.scramble);
      }
    }
  }
});

test('climb limits survive restarting and restore the exact original thresholds per player',()=>{
  const p=new Runner(),other=new Runner();
  assert.equal(minClimbAngle,5);
  assert.equal(maxClimbAngle,55);
  p.setClimbAngles({climbAngle:0,transferClimbAngle:4.9,runToClimbAngle:1});
  for(const dot of [p.faceClimb,p.transferClimb,p.runToClimb])near(dot,Math.cos(minClimbAngle*Math.PI/180));
  assert.deepEqual(climbAngleDefaults,{climbAngle:31.8,transferClimbAngle:21.7,runToClimbAngle:18.5});
  p.setClimbAngles({climbAngle:200,transferClimbAngle:-2,runToClimbAngle:7.26});
  p.newRun();
  near(p.faceClimb,Math.cos(maxClimbAngle*Math.PI/180));
  near(p.transferClimb,Math.cos(minClimbAngle*Math.PI/180));
  near(p.runToClimb,Math.cos(7.3*Math.PI/180));
  assert.equal(other.faceClimb,T.faceClimb);
  assert.equal(other.transferClimb,T.transferClimb);
  p.setClimbAngles({climbAngle:NaN,transferClimbAngle:'30'});
  assert.equal(p.faceClimb,T.faceClimb);
  assert.equal(p.transferClimb,T.transferClimb);
  near(p.runToClimb,Math.cos(18.5*Math.PI/180));
  assert.equal(p.runToClimb,other.runToClimb);
});

test('tapping jump cannot replant while leaving the wall, but a physical return pays once',()=>{
  for(const side of [-1,1])for(const speed of [T.ground,T.wallBase,14,16,18,22])for(let angle=-30;angle<=30;angle++){
    const {p,contacts}=besideBell(side,{vz:speed,z:78});
    advance(p,.125);
    const launch=p.speed,plane=p.wall.face;
    p.yaw=side*angle*Math.PI/180;
    const keys={forward:1,strafe:side};
    p.tick({...keys,jump:true});
    const exit=Math.max(Math.abs(angle),kickAngleFloor(launch))*Math.PI/180;
    near(p.vx,-side*launch*Math.sin(exit));
    let returning=false;
    for(let i=1;i<=120;i++){
      const gap=(plane-p.x)*side;
      returning ||= p.vx*side>0;
      p.tick({...keys,jump:i%7===0});
      assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
      if(p.ground||p.scramble||p.vault)break;
      if(contacts.length>1){
        if((p.wall||p.lostWall)?.face===plane){
          assert.ok(returning&&gap<=T.radius+launch*DT);
          assert.equal(contacts.length,2);
          near(p.bonus.amount,T.wallBoost);
        }
        break;
      }
      assert.ok(!p.wall&&p.speed<=launch+1e-6);
    }
    if(angle===0)assert.equal(contacts.length,2);
  }
});

test('declining a wall grab still blocks a steep collision after a kick',()=>{
  const {p}=besideBell();
  advance(p,.2);
  p.tick(jump);
  p.vx=8;p.vz=3;
  p.tick({forward:1,focus:true});
  near(p.vx,0);
  assert.ok(p.vz<4&&!p.wall&&!p.wallLock);
});
