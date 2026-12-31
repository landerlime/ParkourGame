import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,tune} from '../src/physics.js';
import {chapter,selectLevel,floorAt} from '../src/level.js';
import {TagRound,tagConfig,tagCooldown} from '../src/tag-round.js';

selectLevel('tag');
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b);
const frames=(r,n,inputs=[])=>{for(let i=0;i<n;i++)r.step(inputs)};
const run={forward:1},skill={skill:true};
function setup(first=0,pounce=false,hide=false){
  const players=chapter.spawns.map(s=>{
    const p=new Runner();
    p.safe={...s,body:floorAt(s.x,s.y,s.z)};
    p.spawn();
    return p;
  });
  const draws=[(first+.5)/8,pounce?.7:.2],events=[];
  const r=new TagRound(players,{random:()=>draws.shift(),emit:(...e)=>events.push(e)});
  if(!hide){r.remaining=DT;r.step([])}
  return {r,p:players,a:r.actors,events};
}
function place(p,x,z,extra={}){
  Object.assign(p,{x,z,y:0,yaw:0,pitch:0,vz:0,vx:0,vy:0,ground:true},extra);
}

test('everyone hides for 8 s before a random first ghost receives one ability',()=>{
  const {r,a,events}=setup(7,true,true);
  frames(r,tagConfig.hide/DT-1);
  assert.equal(r.phase,'hide');
  assert.equal(r.humans,8);
  assert.equal(r.ghosts,0);
  assert.ok(a.every(v=>!v.ghost&&!v.skill));
  r.step([]);
  assert.equal(r.phase,'hunt');
  assert.deepEqual(events,[['first',7]]);
  assert.equal(r.first,7);
  near(r.time,8);
  near(r.remaining,tagConfig.hunt);
  assert.equal(a[7].skill,'pounce');
  assert.equal(r.humans,7);
  assert.equal(r.ghosts,1);
  r.remaining=DT;
  r.step([]);
  assert.equal(r.winner,'human');
  const time=r.time;
  r.step([run]);
  assert.equal(r.time,time);
  assert.deepEqual(events.at(-1),['over','human']);
});

test('ghosts run at 970 cm/s and scale movement from that pace, while humans stay at 950',()=>{
  const {r,p}=setup();
  const scale=970/950;
  r.infect(2,0);
  assert.equal(p[2].motion,p[0].motion);
  for(const key of ['walk','acceleration','airAdjustSpeed','chainBoost','wallBase','wallBoost','climbBase','climbReach'])
    near(p[0].motion[key],tune[key]*scale);
  place(p[0],27,-10);
  place(p[1],30,-10);
  frames(r,35,[run,run]);
  near(p[0].speed*100,970);
  near(p[1].speed,9.5);
  const slide={forward:1,crouch:true,slide:true};
  r.step([slide,slide]);
  near(p[0].speed,11.7*scale);
  near(p[1].speed,11.7);
  r.step([{jump:true},{jump:true}]);
  const peaks=[0,0];
  for(let t=0;t<100;t++){
    for(let i=0;i<2;i++)peaks[i]=Math.max(peaks[i],p[i].y);
    r.step([]);
  }
  near(peaks[0],1.8*scale,.0005);
  near(peaks[1],1.8,.0005);
  assert.equal(p[1].motion,tune);
  p[0].newRun();
  assert.equal(p[0].motion,tune);
});

test('shock is a sphere, drops a wall runner and locks horizontal movement for exactly 24 ticks',()=>{
  const {r,p,a}=setup(7);
  place(p[7],-15,-6);
  place(p[0],-21.5,-6,{y:1.6,ground:false,vz:9.5});
  p[0].tick(run);
  assert.ok(p[0].wall);
  place(p[1],-15,-12,{vz:9.5});
  place(p[2],-15,2); // exactly on the boundary
  place(p[3],-15,0,{y:6,ground:false}); // outside in 3D
  place(p[4],-15,-10);
  r.infect(4,7);
  const {x,z,y}=p[0];
  const moving=[run,run,run,run,run];
  r.step([...moving,{},{},skill]);
  for(const i of [0,1,2])near(a[i].stun,.2);
  for(const i of [3,4,7])near(a[i].stun,0);
  assert.equal(p[0].wall,null);
  assert.ok(p[0].vy<0);
  near(p[1].speed,0);
  near(a[7].cooldown,tagCooldown.shock);
  frames(r,23,moving);
  near(p[0].x,x);
  near(p[0].z,z);
  assert.ok(p[0].y<y);
  near(p[1].z,-12);
  r.step([...moving,{},{},skill]);
  assert.equal(a[1].stun,0);
  assert.ok(p[1].speed>0);
  assert.ok(a[7].cooldown<tagCooldown.shock);
});

test('pounce aims with pitch and yaw, +90% at running speed tapering to zero at double pace',()=>{
  const base=9.7;
  for(const [speed,boost] of [[0,.9],[1,.9],[1.5,.45],[2,0]]){
    const {r,p,a}=setup(0,true);
    place(p[0],29,-10,{vz:base*speed,yaw:Math.PI/2,pitch:.3});
    r.step([skill]);
    const launch=Math.max(1,speed)*base*(1+boost);
    near(p[0].vx,launch*Math.cos(.3));
    near(p[0].vz,0);
    near(p[0].vy,launch*Math.sin(.3)-tune.gravity*DT);
    near(a[0].cooldown,tagCooldown.pounce);
    assert.ok(a[0].lunging>0);
  }
});

test('pounce stops at the first person, without hitting the runner beyond or crossing a wall',()=>{
  const {r,p,a,events}=setup(0,true);
  place(p[0],29,-8);
  place(p[1],29,1);
  place(p[2],29,-2);
  r.step([skill]);
  frames(r,55);
  assert.equal(a[0].lunging,0);
  assert.ok(p[0].z< -2);
  near(p[0].speed,0);
  assert.equal(r.ghosts,2);
  assert.equal(a[0].catches,1);
  assert.equal(a[2].skill,null);
  assert.equal(a[1].ghost,false);
  assert.deepEqual(events.at(-1),['infect',2,0]);
  r.step([skill]);
  assert.equal(a[0].lunging,0);
  frames(r,Math.round(tagCooldown.pounce/DT)-57);
  place(p[0],29,-12,{yaw:Math.PI});
  r.step([skill]);
  frames(r,25);
  near(p[0].z,-14+tune.radius);
  assert.equal(a[0].lunging,0);
  near(p[0].speed,0);
});

test('a sloping deck does not block infection on the lower half of the ramp',()=>{
  const {r,p,a}=setup();
  place(p[0],17,94,{y:1.04});
  place(p[1],17.7,94,{y:1.04});
  r.step([]);
  assert.equal(a[1].ghost,true);
});

test('hands cannot reach through the corner of a pier or tag a runner on top',()=>{
  const {r,p,a}=setup();
  place(p[0],-9.91,-2.08);
  place(p[1],-9.28,-2.71);
  place(p[2],-9.91,-2.08,{y:2.2,ground:false});
  r.step([]);
  assert.equal(r.ghosts,1);
  place(p[1],-9.91,-2.71);
  r.step([]);
  assert.equal(a[1].ghost,true);
  assert.equal(r.ghosts,2);
});

function lastHuman(){
  const state=setup();
  const {r,p,a}=state;
  for(let i=1;i<=6;i++)r.infect(i,0);
  assert.equal(r.humans,1);
  assert.equal(a[7].skill,'super');
  place(p[7],29,-10);
  place(p[0],29,-7);
  return state;
}
test('super slide needs speed, matches ordinary slide motion, kills on contact and has cooldown',()=>{
  const {r,p,a,events}=lastHuman();
  r.step({7:skill});
  near(a[7].cooldown,0);
  const control=new Runner();
  for(const q of [p[7],control])place(q,29,-10,{vz:tune.ground});
  for(let i=0;i<35;i++){
    control.tick({forward:1,crouch:true,slide:!i});
    r.step({7:i?{}:skill});
    near(p[7].speed,control.speed);
    near(p[7].z,control.z);
  }
  assert.ok(a[0].dead&&a[7].superSlide);
  assert.equal(a[7].kills,1);
  assert.equal(r.ghosts,6);
  assert.deepEqual(events.at(-1),['kill',0,7]);
  near(a[7].cooldown,tagCooldown.super-34*DT);
  r.step({7:{jump:true}});
  assert.equal(a[7].superSlide,false);
  frames(r,115,{7:run});
  assert.ok(p[7].ground);
  r.step({7:skill});
  assert.equal(a[7].superSlide,false);
  assert.equal(p[7].slide,0);
});

test('ordinary slide is still vulnerable, and killing all ghosts ends a round for humans',()=>{
  {
    const {r,p,a}=lastHuman();
    p[7].vz=tune.ground;
    frames(r,35,{7:{forward:1,crouch:true}});
    assert.ok(!a[0].dead&&a[7].ghost);
    assert.equal(a[7].skill,null);
    assert.equal(r.winner,'ghost');
  }
  {
    const {r,p,a}=lastHuman();
    p[7].vz=tune.ground;
    for(let i=0;i<7;i++)place(p[i],29,-9+i*1.25);
    r.step({7:skill});
    frames(r,103);
    assert.equal(r.winner,'human');
    assert.equal(a[7].kills,7);
    assert.equal(r.ghosts,0);
  }
});
