import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,tune,DT,kickAngleFloor} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';
import {SpeedMeter} from '../src/speed-meter.js';
import {chapter,selectLevel,solids,floorAt,heightAt} from '../src/level.js';
import {raceLine} from '../src/maps/race-line.js';
import {boards,jets,marbles} from '../src/maps/race.js';
import {raceSplits,bearing} from '../src/maps/catalog.js';
import {faceGap} from '../src/facets.js';
import {landingLine,practiceLine} from './race-lines.mjs';
import {unsupported} from './support.mjs';

const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
const forward={forward:1};
function drive(p,plan,done=()=>p.complete){
  const bot=new Pilot(plan);
  for(let i=0;i<90/DT&&!done();i++){
    p.tick(bot.drive(p));
    assert.equal(p.falls,0,'fall at cue '+bot.i);
    if(!p.vault&&!p.scramble)assert.ok(p.hasClearance(p.x,p.z,p.y,p.h),'body at cue '+bot.i);
    for(const gain of [0,.75,1]){
      const eye=p.y+p.eye+p.raise+gain*(p.cameraLift-.145*p.lean);
      assert.ok(p.hasClearance(p.x,p.z,eye,.016),'camera at cue '+bot.i);
    }
  }
  assert.ok(done(),'failed to reach the objective at cue '+bot.i);
}

test('two complete laps with different takeoffs, no collisions and ordered splits',()=>{
  selectLevel('race');
  assert.equal(new Pilot().plan,raceLine);
  assert.deepEqual(unsupported(solids,o=>o.base< -12),[]);
  const times=[];
  for(const plan of [raceLine,landingLine]){
    const events=[];
    const p=new Runner((name,n)=>events.push([name,n]));
    drive(p,plan);
    assert.equal(p.cp,5);
    assert.ok(p.splits.every((v,i,a)=>!i||v>a[i-1]));
    assert.equal(p.splits.length,6);
    assert.equal(p.splits.at(-1),p.time);
    assert.ok(p.travelled>650&&p.travelled<710);
    const names=events.map(e=>e[0]);
    assert.deepEqual(events.filter(e=>e[0]==='split').map(e=>e[1]),[1,2,3,4]);
    assert.equal(names.filter(n=>n==='finish').length,1);
    assert.ok(!names.includes('bump'));
    assert.ok(names.filter(n=>n==='wall').length>=16);
    assert.ok(names.filter(n=>n==='kick').length>=16);
    assert.ok(names.includes('slide'));
    if(plan===landingLine)assert.ok(names.includes('climb'));
    else assert.ok(!names.includes('climb'));
    times.push(p.time);
  }
  assert.ok(times[0]<50&&times[0]+8<times[1]);
});

test('start is not an exit before all four arches, including after a fall',()=>{
  selectLevel('race');
  const p=new Runner();
  for(const [x,z] of [[0,0],[0,-1],[0,.06],[-152,34],[-162,173],[-9,174],[0,0]]){
    Object.assign(p,{x,z});p.progress(0,0);
    assert.equal(p.cp,0);assert.ok(!p.complete);
  }
  for(const [i,[x,z]] of raceSplits.entries()){
    Object.assign(p,{x,z});p.progress(0,0);p.progress(0,0);
    assert.equal(p.cp,i+1);assert.ok(!p.complete);
    const q=bearing(chapter,p);
    assert.ok(Number.isFinite(q[0]+q[1]));
    p.y=-3.56;p.ground=false;p.tick({});
    assert.equal(p.falls,i+1);
    for(let j=0;j<48;j++)p.tick({});
    assert.ok(p.ground&&p.hasClearance(p.x,p.z,p.y,p.h));
    near(p.speed,0);assert.equal(p.cp,i+1);
  }
  p.newRun();assert.equal(p.cp,0);assert.equal(p.falls,0);
});

test('all four checkpoint decks are runnable from a dead stop',()=>{
  selectLevel('race');
  for(const [i,[x,z]] of raceSplits.entries()){
    const p=new Runner();
    p.cp=i;Object.assign(p,{x,z});p.progress(x,z);
    p.spawn();
    assert.equal(p.speed,0);assert.equal(p.cp,i+1);
    drive(p,[[p.x,p.z],...landingLine.slice([7,21,39,57][i])]);
  }
});

test('the south bend carries the lift clock and launches relative to its diagonal face',()=>{
  selectLevel('race');
  let plants=0;
  const p=new Runner(name=>{if(name==='wall')plants++}),bot=new Pilot();
  let facetFrames=0;
  for(let j=0;j<46/DT;j++){
    const before=p.wall,age=p.wallTime,prior=plants;
    const key=bot.drive(p);
    if(p.wall?.body.cut&&key.jump){
      const w=p.wall,n=Math.sin(p.yaw)*w.ix+Math.cos(p.yaw)*w.iz;
      p.tick(key);
      assert.ok(Math.abs(n)<Math.sin(tune.groundWallAngle*Math.PI/180));
      near(p.vx*w.ix+p.vz*w.iz,-Math.sin(kickAngleFloor(w.entry)*Math.PI/180)*w.entry);
      near(p.speed,w.entry);
      assert.ok(!p.wall&&facetFrames>5);return;
    }
    p.tick(key);
    if(p.wall?.body.cut){
      facetFrames++;
      assert.equal(p.wall,before);
      assert.equal(p.wall.body.id,'south-turn');
      near(p.wallTime,age+DT);assert.equal(plants,prior);
      assert.ok(faceGap(p.wall.body.cut,p.x,p.z)>=tune.radius-.00001);
    }
  }
  assert.fail('no oblique wall kick');
});

test('either direction on both oblique faces supports fast falls and W re-grips without a second flash',()=>{
  selectLevel('race');
  for(const body of solids.filter(b=>b.cut))for(const side of [-1,1]){
    const {ix,iz}=body.cut,yaw=Math.atan2(-iz*side,ix*side);
    const meter=new SpeedMeter();
    const p=Object.assign(new Runner(event=>meter.event(event,p)),{
      x:body.x-.32*ix,z:body.z-.32*iz,y:6,yaw,lastYaw:yaw,coyote:0,ground:false,
      vx:-iz*tune.wallBase*side,vz:ix*tune.wallBase*side,vy:-33,fallPeak:39
    });
    const resume=6+Math.round(tune.wallRegrip/DT);
    for(let i=0;i<=resume;i++){
      const released=i>=6&&i<resume;
      p.tick(i>=6&&i<=12?{}:forward);
      assert.equal(p.action,released?'air':'wall');
      if(!released)assert.equal(p.wall.body,body);
      assert.equal(meter.count,1);
      near(p.speed,tune.wallBase+tune.wallBoost);
    }
    near(p.wallTime,tune.wallPlant+(resume+1)*DT);
  }
});

test('reversing on a diagonal wall flips the tangent and lean while keeping the same contact',()=>{
  selectLevel('race');
  for(const body of solids.filter(b=>b.cut))for(const side of [-1,1]){
    const {ix,iz}=body.cut,tx=-iz*side,tz=ix*side;
    const yaw=Math.atan2(tx,tz);
    const p=Object.assign(new Runner(),{
      x:body.x-.32*ix,z:body.z-.32*iz,y:6,yaw,lastYaw:yaw,coyote:0,ground:false,
      vx:tx*tune.ground,vz:tz*tune.ground
    });
    p.tick(forward);
    const {wall,bonus}=p;
    assert.equal(wall.body,body);
    for(const degrees of [70,110,180,250,290,360,290,250,180,110,70,0]){
      const speed=p.speed;
      p.yaw=yaw+degrees*Math.PI/180;
      p.tick(forward);
      assert.equal(p.wall,wall);
      assert.equal(p.bonus,bonus);
      near(p.speed,speed);
      near(p.vx*ix+p.vz*iz,0);
      if(degrees%180===0){
        const sign=degrees===180?-1:1;
        near(p.vx*tx+p.vz*tz,sign*p.speed);
        assert.equal(p.wall.side,side*sign);
      }
    }
    p.yaw=Math.atan2(ix,iz);
    p.tick(forward);
    assert.equal(p.scramble?.o,body);
    assert.equal(p.scramble.run,wall);
    assert.equal(p.bonus,bonus);
  }
});

test('both mitres support a stationary climb, turn, and wall-aligned view',()=>{
  selectLevel('race');
  for(const body of solids.filter(b=>b.cut)){
    const {ix,iz}=body.cut;
    // Start 3 m back so the faster plant has room for the full camera turn.
    const x=body.x-ix*.39+3*iz,z=body.z-iz*.39-3*ix,yaw=Math.atan2(ix,iz);
    const ground=floorAt(x,6,z);
    const y=ground.top< -2?6:ground.top;
    const p=Object.assign(new Runner(),{x,y,z,yaw,lastYaw:yaw,floor:y,fallPeak:y});
    p.tick({jump:true});
    assert.equal(p.scramble?.o,body);
    for(let i=0;i<18;i++)p.tick(forward);
    assert.ok(p.y>y+.5);
    const tangent=Math.atan2(-iz,ix);
    p.yaw=tangent+.28;
    for(let i=0;i<62;i++)p.tick(forward);
    assert.equal(p.wall?.body,body);
    near(p.yaw,tangent);
  }
});

test('an unassisted collision on a mitre removes only the inward component after a kick',()=>{
  selectLevel('race');
  for(const body of solids.filter(b=>b.cut)){
    const {ix,iz,face}=body.cut;
    for(const dir of [-1,1])for(const degrees of [5,20,30,31,55,105]){
      const a=degrees*Math.PI/180,speed=15,tx=-iz*dir,tz=ix*dir;
      const gap=tune.radius-.02;
      const p=Object.assign(new Runner(),{
        x:body.x-ix*gap,z:body.z-iz*gap,y:6,ground:false,
        vx:speed*(tx*Math.cos(a)+ix*Math.sin(a)),vz:speed*(tz*Math.cos(a)+iz*Math.sin(a)),
        lostWall:{body,kicked:true,axis:'cut',sign:1,ix,iz,tx,tz,face}
      });
      p.bevelStep(body.x-ix*.32,body.z-iz*.32);
      near(faceGap(body.cut,p.x,p.z),tune.radius);
      near(p.vx*ix+p.vz*iz,0);
      near(p.vx*tx+p.vz*tz,speed*Math.cos(a));
      assert.equal(p.boost,0);
      assert.ok(!p.wall&&!p.scramble);
    }
  }
});

test('the front rebound on a mitre retains just the sideways component of the approach',()=>{
  selectLevel('race');
  for(const body of solids.filter(b=>b.cut)){
    const {ix,iz}=body.cut;
    for(const sideways of [-4,0,4]){
      const p=Object.assign(new Runner(),{vx:ix*10-iz*sideways,vz:iz*10+ix*sideways});
      p.pushOff(ix,iz);
      near(p.vx*ix+p.vz*iz,-9);
      near(p.vz*ix-p.vx*iz,sideways*.74);
    }
  }
});

test('safe positions on the top of a mitre stay inside the supported triangle',()=>{
  selectLevel('race');
  for(const body of solids.filter(b=>b.cut)){
    const p=Object.assign(new Runner(),{y:body.top});
    const {ix,iz}=body.cut;
    p.x=body.x;p.z=body.z;
    for(let i=0;i<16;i++)p.remember(body);
    assert.notEqual(p.safe.body,body);
    p.x+=ix;p.z+=iz;
    p.remember(body);
    assert.equal(p.safe.body,body);
    p.spawn();
    assert.ok(faceGap(body.cut,p.x,p.z)<=-tune.radius);
    assert.equal(floorAt(p.x,p.y,p.z),body);
  }
});

test('all court inserts are on walkable surfaces and pay only on entry',()=>{
  selectLevel('race');
  assert.deepEqual([boards.length,jets.length,marbles.length],[13,18,3]);
  for(const [x,z,y,lift] of [...boards,...jets]){
    const support=floorAt(x,y,z),p=Object.assign(new Runner(),{x,y,z,floor:y,fallPeak:y,support,vz:tune.ground});
    near(heightAt(support,x,z),y);
    assert.ok(p.hasClearance(x,z,y,tune.height+(lift||0)));
    p.tick(forward);
    if(lift){
      assert.ok(!p.ground&&p.vy>20);
      near((p.vy-tune.gravity*DT*.5)**2/(2*tune.gravity),lift);
      assert.equal(p.coyote,0);
    }else{
      assert.ok(p.ground&&p.speed>tune.ground);
      const saved=p.boost;
      for(let j=0;j<5;j++)p.tick(forward);
      near(p.boost,saved);
    }
  }
});

test('all three practice items can be reached without a warp or crossing the course splits',()=>{
  selectLevel('race');
  const events=[];
  const p=new Runner((name,n)=>{if(name==='marble')events.push(n)});
  drive(p,practiceLine,()=>p.marbles===7);
  assert.deepEqual(events,[1,2,3]);
  assert.equal(p.cp,0);assert.ok(!p.complete);
  p.spawn();assert.equal(p.marbles,7);
  p.newRun();assert.equal(p.marbles,0);
});
