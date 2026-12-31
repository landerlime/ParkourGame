import {wallPace} from './pace.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,tune as T} from '../src/physics.js';
import {selectLevel} from '../src/level.js';
import {wallVelocity} from '../src/motion.js';
import {SpeedMeter} from '../src/speed-meter.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const held={forward:1,align:true};

// Compare every step, including the change of face, to an uninterrupted run.
function run(map,x,y,z,yaw,speed){
  selectLevel(map);
  const meter=new SpeedMeter(),events=[];
  const p=Object.assign(new Runner(e=>{
    if(['wall','bump','climb','land','kick'].includes(e))events.push(e);
    meter.event(e,p);
  }),{
    x,y,z,yaw,lastYaw:yaw,ground:false,coyote:0,vx:speed*Math.sin(yaw),vz:speed*Math.cos(yaw)
  });
  p.tick(held);
  const {wall,bonus}=p,{side,at,entry}=wall;
  function step(){
    p.tick(held);
    assert.equal(p.action,'wall');
    assert.equal(p.wall,wall);
    assert.equal(wall.side,side);
    assert.equal(wall.at,at);
    assert.equal(p.bonus,bonus);
    assert.equal(meter.count,1);
    assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
    near(p.wallTime,T.wallPlant+p.time);
    near(p.vy,wallVelocity(p.wallTime,T.wallLift,T.wallSink,T.wallSettle));
    near(p.speed,wallPace(entry,p.time-at));
    near(p.vx,p.speed*wall.tx);
    near(p.vz,p.speed*wall.tz);
  }
  return {p,step,events};
}

test('left and right inside turns on ascent keep overspeed, manual aim and the new kick normal',()=>{
  for(const [side,stop] of [[-1,44],[1,56.5]])for(const degrees of [60,90,105]){
    const {p,step,events}=run('pool',side*2.37,3,stop-4,0,19);
    for(let i=0;i<24&&p.z<stop-1.25;i++)step();
    const yaw=p.yaw=-side*degrees*Math.PI/180;
    for(let i=0;i<12;i++)step();
    assert.equal(p.wall.body.id,'sluice-stop-'+stop);
    assert.ok(p.vy>0&&p.vx*side<0);
    near(p.yaw,yaw);
    assert.deepEqual(events,['wall']);
    p.yaw=-side*Math.PI/3;
    const before=p.speed;
    p.tick({...held,jump:true});
    assert.ok(!p.wall&&p.vy>0);
    near(p.vz,-before*.5);
  }
});

test('a late right-angle turn continues sinking in both directions around the Strand pavilion',()=>{
  for(const [x,z,yaw,exit,id] of [[6.88,4,Math.PI,-Math.PI/2,'south-wall'],[-10.2,-14.43,Math.PI/2,0,'pool-edge']]){
    const {p,step}=run('strand',x,4,z,yaw,T.ground);
    while(p.time<1.25)step();
    assert.ok(p.vy<0);
    p.yaw=exit;
    for(let i=0;i<40;i++)step();
    assert.equal(p.wall.body.id,id);
    near(p.vy,-T.wallSink);
  }
});

test('one plant can round all four exposed corners of windward without cutting through the column',()=>{
  const {p,step,events}=run('city',-.88,25,31,0,19);
  let turns=0;
  for(let i=0;i<4/DT&&turns<4;i++){
    const {axis,other,tx,tz,ix,iz,body}=p.wall;
    const dir=tx||tz,end=body[other+(dir>0?'1':'0')];
    if((end-p[other])*dir<1)p.yaw=Math.atan2(ix,iz);
    step();
    if(p.wall.axis!==axis)turns++;
  }
  assert.equal(turns,4);
  assert.ok(p.vz>0&&p.vy<0);
  assert.deepEqual(events,['wall']);
});
