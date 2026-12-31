import {afterPerfectHop} from './pace.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,tune as T} from '../src/physics.js';
import {selectLevel,solids,floorAt} from '../src/level.js';

selectLevel('strand');
const forward={forward:1},jump={...forward,jump:true};
const rad=a=>a*Math.PI/180;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
const frames=Math.round(T.groundWallDelay/DT);

// Two real walls either side of the first arch. Positive angles look in.
function approach(side,angle,gap=.33,speed=T.ground){
  const yaw=side*rad(angle),x=(side>0?3.2:-3.1)-side*gap;
  const events=[],p=Object.assign(new Runner(name=>events.push(name)),{
    x,z:7,yaw,lastYaw:yaw,vx:speed*Math.sin(yaw),vz:speed*Math.cos(yaw)
  });
  assert.ok(p.hasClearance(x,7,0,p.h));
  return {p,events};
}

test('the opening jump needs both a shallow view angle and a wall in reach, on either side',()=>{
  for(const side of [-1,1])for(const gap of [.32,.74,T.wallReach,T.wallReach+.01]){
    for(const angle of [-55,-25,-8.01,-8,-7.99,0,7.99,8,8.01,20,25,35,45,55,65,90]){
      const {p,events}=approach(side,angle,gap);
      p.pitch=side*1.25;
      p.tick(jump);
      const plant=Math.abs(angle)<=8&&gap<=T.wallReach;
      assert.equal(p.action,plant?'wall':'air',[side,gap,angle].join('/'));
      assert.equal(events.includes('wall'),plant);
      if(plant)assert.equal(p.wall.side,side);
      else{
        near(p.vy,Math.sqrt(2*T.gravity*T.jumpHeight)-T.gravity*DT/2);
        near(p.yaw,side*rad(angle));
        assert.equal(p.bonus,null);
      }
    }
  }
});

test('an oblique jump keeps its natural arc for 200 ms then accepts the ordinary air catch',()=>{
  for(const side of [-1,1])for(const angle of [8.01,10,15,16,20,25,35,45,50,55,58]){
    const {p,events}=approach(side,angle);
    for(let i=0;i<frames;i++){
      p.tick(i?forward:jump);
      assert.equal(p.action,'air');
      const t=(i+1)*DT;
      near(p.y,Math.sqrt(2*T.gravity*T.jumpHeight)*t-T.gravity*t*t/2);
    }
    assert.ok(!events.includes('wall')&&!events.includes('climb'));
    p.tick(forward);
    assert.equal(p.wall?.side,side);
    near(p.jumpAge,.2);
    assert.equal(events.filter(k=>k==='wall').length,1);
  }
});

test('even facing a high wall, W + Space jumps first while Space alone can climb from rest',()=>{
  for(const side of [-1,1])for(const angle of [60,75,90]){
    const {p,events}=approach(side,angle,.32,0);
    for(let i=0;i<frames;i++){
      p.tick(i?forward:jump);
      assert.equal(p.action,'air');
      const t=(i+1)*DT;
      near(p.y,Math.sqrt(2*T.gravity*T.jumpHeight)*t-T.gravity*t*t/2);
    }
    assert.ok(!events.includes('wall')&&!events.includes('climb'));
    p.tick(forward);
    assert.ok(p.scramble?.automatic);
    const {p:q}=approach(side,angle,.32,0);
    q.tick({jump:true});
    assert.equal(q.action,'climb');
  }
});

test('standing climbs respect the ordinary angle even when the transfer angle differs',()=>{
  for(const side of [-1,1])for(const degrees of [0,18.5,40,45,55]){
    for(const offset of [degrees,degrees+.1]){
      const {p}=approach(side,90-offset,.32,0);
      p.setClimbAngles({climbAngle:degrees});
      p.tick({jump:true});
      assert.equal(p.action,offset<=degrees?'climb':'air');
    }
  }
});

test('looking away clears the wall, aiming along it in mid-jump can still plant immediately',()=>{
  for(const side of [-1,1]){
    const {p,events}=approach(side,-38);
    let high=0;
    for(let i=0;i<100&&!p.falls;i++){
      p.tick(i?forward:jump);
      high=Math.max(high,p.y);
      if(p.ground)break;
    }
    assert.ok(!events.includes('wall')&&!events.includes('climb'));
    assert.ok(Math.abs(high-T.jumpHeight)<.001);
    const {p:q}=approach(side,40,.6);
    q.tick(jump);
    assert.equal(q.action,'air');
    q.yaw=side*rad(8);
    q.tick(forward);
    assert.equal(q.wall?.side,side);
  }
});

test('strafe cannot turn a steep sightline into a wall run and a fresh chain hop keeps the angle gate',()=>{
  for(const side of [-1,1]){
    const {p}=approach(side,45);
    p.landed=.08;p.chainReady=true;p.contactSpeed=T.ground;
    p.tick({...jump,strafe:side});
    assert.equal(p.bonus?.kind,'chain');
    for(let i=1;i<frames;i++){
      p.tick({...forward,strafe:side});
      assert.equal(p.action,'air');
    }
    p.tick(forward);
    assert.equal(p.wall?.side,side);
  }
});

test('long perfect chains keep gaining even on the last valid frame, a one-step miss loses pace',()=>{
  for(const wait of [0,11]){
    const p=Object.assign(new Runner(),{vz:T.ground});
    let previous=0;
    for(let i=0;i<=45;i++){
      // Tile the same flat terrace. Only the position wraps, so contact
      // times, speed and bonuses all come from the continuous run.
      p.z=-11;
      for(let j=0;i&&j<wait;j++)p.tick(forward);
      p.tick(jump);
      const launch=p.speed;
      if(i){
        assert.equal(p.bonus.at,p.time);
        assert.equal(p.bonus.grade,1);
        assert.ok(launch>previous);
      }
      for(let n=1;n<=88;n++){
        p.tick(forward);
        assert.ok(!p.ground&&!p.wall);
        near(p.speed,afterPerfectHop(launch,n));
      }
      p.tick(forward);
      assert.ok(p.ground&&p.chainReady);
      if(i===25)assert.ok(launch>23);
      if(i===28)assert.ok(p.speed>22.7&&p.speed<23);
      if(i>=29)assert.ok(p.speed>23);
      previous=launch;
    }
    const last=p.speed,lastAward=p.bonus;
    p.z=-11;
    for(let i=0;i<12;i++)p.tick(forward);
    p.tick(jump);
    assert.ok(!p.ground&&p.bonus===lastAward);
    const missed=p.speed;
    for(let i=0;i<88;i++)p.tick(forward);
    near(p.speed,T.ground+(missed-T.ground)*Math.exp(-88*DT));
    assert.ok(last-p.speed>8);
  }
});

test('two flat hops decay, a real side run renews carry until the first footfall',()=>{
  const p=Object.assign(new Runner(),{x:2.87,z:-12,vz:T.ground});
  p.tick(jump);
  for(let i=0;i<100&&!p.ground;i++)p.tick(forward);
  for(let hop=1;hop<=2;hop++){
    assert.ok(p.ground&&p.chainReady);
    const launch=p.speed+T.chainBoost;
    p.tick(jump);
    near(p.speed,launch);
    for(let n=1;n<=100;n++){
      const previous=p.speed,stored=p.boost;
      p.tick(forward);
      if(p.wall){
        assert.equal(hop,2);
        near(p.speed,T.wallBase+stored+T.wallBoost);
        break;
      }
      if(p.ground){near(p.speed,previous);break}
      near(p.speed,afterPerfectHop(launch,n));
      assert.ok(p.speed<previous&&p.boost<stored);
    }
  }
  assert.ok(p.wall);
  const plant=p.speed;
  p.tick(forward);
  near(p.speed,plant);
  const exit=p.speed,earned=p.boost;
  // Let go of W and fall past the same-wall regrip deadline.
  let free=0;
  while(!p.ground&&free<120){
    p.tick({});
    near(p.speed,exit);near(p.boost,earned);
    free++;
  }
  assert.ok(p.ground&&free*DT>T.wallRegrip);
  p.tick(forward);
  assert.ok(p.speed<exit&&p.boost<earned&&p.landed>0);
});

test('a buffered perfect jump spends wall carry even if W never comes up',()=>{
  const p=Object.assign(new Runner(),{x:2.87,y:.7,z:7.8,yaw:Math.PI,lastYaw:Math.PI,
    ground:false,coyote:0,vz:-17,boost:4.6});
  p.tick(forward);
  p.tick(jump);
  for(let i=0;i<120&&!p.ground;i++){
    p.tick(p.vy<0&&p.y+p.vy*DT-T.gravity*DT*DT<=0?jump:forward);
    near(p.speed,18);
  }
  assert.ok(p.ground&&p.buffer>0);
  p.tick(forward);
  near(p.speed,19.7);
  p.tick(forward);
  near(p.speed,afterPerfectHop(19.7,1));
});

test('a perfect landing hop carries the whole wall kick and pays once, even after releasing W',()=>{
  // Run back along the opening arcade and kick out onto the start terrace.
  for(const wait of [0,4,8,11])for(const keys of [forward,{}, {strafe:1}]){
    const rewards=[];
    const p=Object.assign(new Runner(name=>{
      if(name==='jump'&&p.bonus?.at===p.time)rewards.push(p.bonus);
    }),{x:2.87,y:.7,z:7.8,yaw:Math.PI,lastYaw:Math.PI,
      ground:false,coyote:0,vz:-17,boost:4.6});
    p.tick(forward);
    assert.ok(p.wall);
    near(p.speed,18);
    p.tick(jump);
    for(let i=0;i<120&&!p.ground;i++)p.tick(forward);
    assert.ok(p.ground&&p.chainReady);
    near(p.speed,18);
    for(let i=0;i<wait;i++)p.tick(keys);
    p.tick({...keys,jump:true});
    assert.ok(!p.ground&&p.vy>0&&!p.wall);
    near(p.speed,19.7);
    near(p.boost,7.3);
    for(let i=0;i<8;i++)p.tick({hold:true});
    near(p.speed,afterPerfectHop(19.7,8));
    near(p.boost,7.3*Math.exp(-.16*8*DT));
    assert.equal(rewards.length,1);
    assert.equal(rewards[0].kind,'chain');
    near(rewards[0].amount,1.7);
  }
});

test('landing momentum cannot restore speed lost to a real collision before a hop',()=>{
  for(const vz of [0,12]){
    const p=Object.assign(new Runner(),{x:2.74,y:.01,z:7,vx:Math.sqrt(18**2-vz**2),
      vz,vy:-6,ground:false,coyote:0,jumped:true,airTime:.5,boost:5.6});
    p.tick({});
    near(p.contactSpeed,18);
    p.tick({});
    near(p.vx,0);
    const remaining=p.speed;
    assert.ok(remaining<12);
    p.tick({jump:true});
    near(p.speed,remaining+(vz?T.chainBoost:0));
    near(p.boost,Math.max(0,p.speed-T.ground));
    assert.equal(!!p.bonus,!!vz);
  }
});

test('a held re-grip after the launch cooldown can cross a seam and turn into a climb',()=>{
  for(const side of [-1,1]){
    const {p,events}=approach(side,5);
    p.tick(jump);
    for(let i=0;i<16;i++)p.tick(forward);
    p.tick({});
    p.yaw=side*rad(40);
    for(let i=1;i<24;i++){p.tick(forward);assert.equal(p.action,'air')}
    p.tick(forward);
    assert.equal(p.wall?.side,side);
    assert.equal(events.filter(k=>k==='wall').length,1);
    p.yaw=side*Math.PI/2;p.tick(forward);
    assert.ok(p.scramble?.fromRun&&!p.wall);
    // Gain enough height to stay airborne during a second release.
    for(let i=0;i<16;i++)p.tick(forward);
    p.tick({});
    for(let i=0;i<24;i++)p.tick(forward);
    assert.ok(p.scramble);
    p.yaw=side*rad(40);p.tick(forward);
    assert.ok(p.wall&&p.wallTime>.5);
    assert.equal(events.filter(k=>k==='wall').length,1);
  }
});

test('on a diagonal concrete face the launch angle follows its tangent, not a world axis',()=>{
  const b=solids.find(o=>o.id==='turn-cut');
  const {ix,iz}=b.cut;
  for(const side of [-1,1])for(const angle of [-8.01,-8,0,8,8.01,20,25,40]){
    const yaw=Math.atan2(-iz*side,ix*side)+side*rad(angle);
    const x=b.x-ix*.37,z=b.z-iz*.37,support=floorAt(x,6,z);
    const p=Object.assign(new Runner(),{support,x,z,y:support.top,floor:support.top,yaw,lastYaw:yaw});
    p.tick(jump);
    if(Math.abs(angle)<=8)assert.equal(p.wall?.body,b);
    else assert.equal(p.action,'air');
  }
});
