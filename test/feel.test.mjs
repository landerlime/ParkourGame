import {afterAir,wallPace} from './pace.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,tune,DT} from '../src/physics.js';
import {wallVelocity} from '../src/motion.js';

const run={forward:1};
const make=state=>Object.assign(new Runner(),state);
const near=(a,b,eps=.001)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);

test('running reaches 950 cm/s on every fresh start and restart',()=>{
  const p=new Runner();
  for(let runNumber=0;runNumber<2;runNumber++){
    for(const speed of [375,750,950]){
      for(let i=0;i<6;i++)p.tick(run);
      near(p.speed*100,speed);
    }
    p.newRun();
    near(p.speed,0);
    near(p.time,0);
  }
});

test('wall plant pulls up even on a descending catch, peaks, then sinks at a bounded speed',()=>{
  for(const vy of [-34,-15,-11.5,2]){
    const p=make({x:-12.02,y:25,z:80,ground:false,coyote:0,vz:tune.ground,vy});
    const samples=new Map([[.05,200],[.3,200],[.8,128.07],[1.1,-19.86],[1.5,-400],[1.8,-400]]);
    for(let i=1;i<=216;i++){
      p.tick(run);
      assert.ok(p.wall);
      near(p.speed,wallPace(13,(i-1)*DT));
      if(samples.has(i/120))near(p.vy*100,samples.get(i/120),.01);
    }
  }
});

test('a side run follows the expected height curve and the eye crosses one apex',()=>{
  // Physics step and displacement in centimetres from the first contact.
  const samples=new Map([[6,9.97],[36,60.04],[72,116.97],[96,147.66],[120,165.03],
    [132,165.68],[144,159.48],[162,135.29],[180,84.9],[204,5.83]]);
  const p=make({x:-12.02,y:25,z:80,ground:false,coyote:0,vz:tune.ground,vy:-8,running:1});
  let high=0,prev=p.y,peaks=0,rising=true;
  for(let i=1;i<=204;i++){
    p.tick(run);
    const y=p.y+p.cameraLift;
    if(rising&&y<prev)peaks++;
    rising=y>=prev;
    high=Math.max(high,p.y-25);
    if(samples.has(i))near((p.y-25)*100,samples.get(i),2.5);
    prev=y;
  }
  near(high,1.669,.001);
  assert.equal(peaks,1);
});

test('20 Hz wall samples match after allowing for first-frame sampling phase',()=>{
  // All samples use the same 13 ms offset from initial contact.
  for(const [t,observed] of [[.05,200.13],[.3,200.09],[.8,126.70],[1.1,-22.51],[1.5,-399.88]]){
    near(100*wallVelocity(t+.013,2,4,1.5),observed,3);
  }
});

test('a flat slide keeps its plateau until takeoff, then only overspeed decays during the fixed jump',()=>{
  for(const sliding of [false,true]){
    const p=make({z:-8,x:1.5,vz:tune.ground});
    if(sliding){
      for(let i=0;i<36;i++){
        p.tick({...run,crouch:true,slide:i===0});
        near(p.speed,11.7);
      }
    }
    let height=0,ticks=0;
    do{
      p.tick({...run,jump:ticks===0,crouch:sliding&&!ticks});
      height=Math.max(height,p.y);
      near(p.speed,sliding?afterAir(11.7,Math.min(ticks,88)):tune.ground);
    }while(++ticks<110&&!p.ground);
    near(height,1.8,.0001);
    near(ticks*DT,.75);
  }
});

test('crouch releases a wall and holding it until touchdown slides through the arch',()=>{
  for(const held of [true,false]){
    const events=[],p=new Runner(e=>events.push(e));
    while(p.z<13)p.tick(run);
    p.tick({...run,jump:true});
    while(p.z<28&&p.wall)p.tick(run);
    assert.ok(p.wall);
    p.tick({...run,crouch:true,slide:true});
    assert.ok(!p.wall&&!p.ground);
    for(let i=0;i<90&&!p.ground;i++)p.tick({...run,crouch:held});
    assert.ok(p.ground);
    p.tick({...run,crouch:held});
    assert.equal(p.low,held);
    assert.equal(p.slide>0,held);
    assert.equal(events.includes('slide'),held);
    if(!held)p.tick({...run,crouch:true,slide:true});
    assert.equal(p.action,'slide');
    for(let i=0;i<125&&p.z<=44;i++){
      p.tick({...run,crouch:true});
      if(p.z>38.9&&p.z<43.1)assert.ok(p.low);
    }
    assert.equal(events.filter(e=>e==='slide').length,1);
    assert.ok(p.z>44&&!events.includes('bump'));
    p.tick(run);
    assert.ok(!p.low);
  }
});

test('chain jump adds to the landing spring instead of teleporting the view upward',()=>{
  const p=make();
  p.tick({jump:true});
  for(let n=0;n<120&&!p.ground;n++)p.tick({});
  const impact=p.impact;
  assert.ok(impact<0&&impact>-.065);
  let minimum=impact;
  for(let n=0;n<36;n++){
    const prev=p.impact;
    p.tick({jump:n===0});
    assert.ok(Math.abs(p.impact-prev)<.04);
    minimum=Math.min(minimum,p.impact);
  }
  assert.ok(minimum<-.09&&minimum>-.13&&Math.abs(p.impact)<.005);
});

test('a last-step slide keeps the camera clear of the beam even at speed',()=>{
  for(const speed of [tune.ground,tune.wallBase,24]){
    const p=make({x:0,z:38.68,y:-.45,floor:-.45,vz:speed});
    for(let i=0;i<24;i++){
      p.tick({...run,crouch:true,slide:i===0});
      if(p.z>38.9&&p.z<43.1)assert.ok(p.y+p.eye+p.impact<.65);
    }
    assert.ok(p.z>41);
  }
});
