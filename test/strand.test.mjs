import test from 'node:test';
import assert from 'node:assert/strict';
import {selectLevel,solids,decor,floorAt,heightAt,chapter,spawnFloor} from '../src/level.js';
import {Batch} from '../src/geometry.js';
import {furnish} from '../src/maps/scenery.js';
import {LightAtlas} from '../src/maps/lightmap.js';
import {Runner,DT,tune} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';
import data from '../src/maps/strand.json' with {type:'json'};
import {strandStarts} from '../src/maps/strand.js';
import {causticMap,cordPath} from '../src/maps/strand-cord.js';
import {strandLine} from './strand-line.mjs';

test('the moving caustic follows all three pools to the red pool without float geometry',()=>{
  selectLevel('strand');
  assert.ok(!decor.some(p=>p.type==='float-line'));
  const tex=causticMap(),{data:bytes,width,height}=tex.image;
  assert.ok(bytes.byteLength<400*1024);
  assert.equal(tex.generateMipmaps,false);
  // Sample the same pixel centres and rotated north arm as strandLight.
  function sample(x,z,north=z>=158){
    const u=(north?z-88:x+(x< -137?176:52))*2-.5;
    const v=(north?12-x:z+80)*2-.5;
    const result=[0,0,0];
    for(let i=Math.floor(u);i<=Math.floor(u)+1;i++)for(let j=Math.floor(v);j<=Math.floor(v)+1;j++){
      assert.ok(i>=0&&i<width&&j>=0&&j<height);
      const k=(j*width+i)*4,w=(1-Math.abs(i-u))*(1-Math.abs(j-v));
      result[0]+=w*(bytes[k]/42.5-3);
      result[1]+=w*(256*bytes[k+1]+bytes[k+2])/64;
      result[2]+=w*bytes[k+3]/255;
    }
    return result;
  }
  const path=cordPath();
  assert.deepEqual(path.at(-1),[data.goal[0],data.goal[2]]);
  let previous=Infinity;
  for(const [x,z] of path){
    const [offset,remaining,coverage]=sample(x,z);
    assert.ok(coverage>.7&&Math.abs(offset)<.21,`missing light at ${x}, ${z}`);
    assert.ok(remaining<previous,`flow reversed at ${x}, ${z}`);
    previous=remaining;
  }
  assert.ok(previous<.25&&sample(...path[0])[1]>550);
  for(const x of [-161,0]){
    const a=sample(x,158,true),b=sample(x,158,false);
    assert.deepEqual(a,b);
    assert.equal(a[2],1);
  }
  tex.dispose();
});

test('the Unity scene is selectable independently of the intact circuit',()=>{
  selectLevel('strand');
  const start=spawnFloor;
  assert.equal(start.id,'start');
  assert.equal(floorAt(0,0,0),start);
  const pool=decor.find(p=>p.type==='finish-pool');
  assert.deepEqual([pool.x,pool.y,pool.z],data.goal.slice(0,3));
  assert.deepEqual(pool.args,[3,3]);
  const base=floorAt(pool.x,pool.y,pool.z);
  assert.equal(base.id,'finish-pier');
  assert.equal(base.top,data.goal[4]);
  assert.equal(solids.filter(b=>b.id==='finish-rim').length,4);
  assert.ok(!decor.some(p=>['vault','marble','springboard','jet','finish-orb'].includes(p.type)));
  selectLevel('race');
  assert.ok(decor.some(p=>p.type==='vault'));
  assert.ok(!decor.some(p=>p.type==='finish-pool'));
  selectLevel('strand');
  assert.equal(spawnFloor,start);
  assert.equal(decor.find(p=>p.type==='finish-pool'),pool);
});

test('the first island rises one metre across its full width and supports a running jump',()=>{
  selectLevel('strand');
  const base=floorAt(-.86,0,29),rise=floorAt(-.86,1,31),lip=floorAt(-.86,1,33);
  for(const b of [rise,lip])assert.deepEqual([b.x0,b.x1],[base.x0,base.x1]);
  assert.equal(lip.top-base.top,1);
  assert.equal(heightAt(rise,rise.x,rise.z0),base.top);
  assert.equal(heightAt(rise,rise.x,rise.z1),lip.top);
  assert.equal(decor.find(o=>o.type==='drain'&&o.z===33.01).y,lip.top);
  const p=new Runner(),bot=new Pilot(strandLine);
  for(let i=0;i<6/DT&&p.z<32.7;i++)p.tick(bot.drive(p));
  assert.ok(p.ground&&p.support===lip);
  for(let i=0;i<2/DT&&p.z<41;i++)p.tick(bot.drive(p));
  assert.ok(p.ground&&p.z>=41&&p.falls===0);
});

test('the raised crosswalk has a flat approach and one vertical full-width takeoff',()=>{
  selectLevel('strand');
  const start=floorAt(.7,1,136.65),lip=floorAt(.7,1,138.55);
  assert.deepEqual([start.z0,start.z1,start.base,start.top],[136.29,139.29,-5.722,-.09]);
  assert.deepEqual([lip.z0,lip.z1,lip.base,lip.top],[137.89,start.z1,start.top,.91]);
  assert.deepEqual([lip.x0,lip.x1],[start.x0,start.x1]);
  assert.ok(!start.slope&&!lip.slope);
  for(const [x,vz] of [[start.x0+.35,0],[.7,tune.ground],[start.x1-.35,25]]){
    const p=Object.assign(new Runner(),{x,z:136.65,y:start.top,vz,
      support:start,floor:start.top,fallPeak:start.top});
    for(let i=0;i<35;i++)p.tick({forward:1});
    assert.equal(p.y,start.top);
    assert.equal(p.z,lip.z0-tune.radius);
    land(p,{x,z:lip.z,height:lip.top});
    assert.equal(p.support,lip);
    p.tick({forward:1,jump:true});
    assert.ok(!p.ground&&p.vy>0);
  }
});

test('the outer bend has a square projection and the long pillar face follows the opposite wall',()=>{
  selectLevel('strand');
  const block=solids.find(b=>b.id==='bend-corner');
  assert.equal(block.x1,solids.find(b=>b.id==='bend-outer').x0);
  assert.equal(block.z1,solids.find(b=>b.id==='bend-back').z0);
  for(const [x,z,yaw] of [[block.x0,block.z,Math.PI/2],[block.x,block.z0,0]]){
    const p=new Runner();
    assert.ok(!p.hasClearance(x,z,-.4,tune.height));
    land(p,{x:x-Math.sin(yaw)*2,z:z-Math.cos(yaw)*2,height:-.4});
    p.yaw=p.lastYaw=yaw;
    for(let i=0;i<48;i++)p.tick({forward:1});
    assert.ok(Math.abs(Math.hypot(p.x-x,p.z-z)-tune.radius)<1e-5);
  }
  const {ix,iz}=solids.find(b=>b.id==='turn-cut').cut;
  const pillar=solids.find(b=>b.id==='corner'&&b.faces);
  const [a,b,c]=pillar.cut.points;
  assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1])-3.22)<1e-5);
  const dx=c[0]-b[0],dz=c[1]-b[1];
  assert.ok(Math.abs(Math.hypot(dx,dz)-4.466)<1e-5);
  assert.ok(Math.abs(dx*ix+dz*iz)<1e-5);
});

test('the inside line at the north bend clears the pillar at full running speed',()=>{
  selectLevel('strand');
  const yaw=Math.atan2(-12.55,17.9);
  const p=new Runner();
  land(p,{x:-8.66,z:164.72,height:-.4});
  p.yaw=p.lastYaw=yaw;
  for(let i=0;i<1/DT;i++){
    p.tick({forward:1});
    assert.ok(p.ground&&p.hasClearance(p.x,p.z,p.y,tune.height));
  }
  assert.ok(p.x< -13.5&&p.z>171.8&&p.speed>=tune.ground-.001);
});

test('the lower north beam matches the roof and leaves standing room over the ramp',()=>{
  selectLevel('strand');
  const beam=solids.find(b=>b.id==='north-plinth-beam');
  const roof=solids.find(b=>b.id==='roof');
  const ramp=solids.find(b=>b.id==='north-plinth');
  assert.deepEqual([beam.z0,beam.z1,beam.width],[roof.z0,roof.z1,roof.width]);
  assert.ok(Math.abs((beam.top-beam.base)-(roof.top-roof.base))<1e-6);
  const p=new Runner();
  for(const z of [beam.z0+.4,beam.z,beam.z1-.4]){
    assert.ok(p.hasClearance(ramp.x1,z,ramp.top,tune.height));
    assert.ok(!p.hasClearance(beam.x,z,beam.base-.1,tune.height));
    land(p,{x:beam.x,z,height:beam.top});
    assert.equal(p.support,beam);
  }
});

test('the west ledge catches a landing slide and the runner stands up past the low opening',()=>{
  selectLevel('strand');
  const gate=solids.find(b=>b.id==='sky-bay'&&b.base===5.74);
  assert.ok(Math.abs(floorAt(gate.x,4.59,gate.z).z1-gate.z1-4.323)<.001);
  // Approaching along -Z, the runner's right is -X.
  const [right,left]=solids.filter(b=>b.id==='sky-bay'&&b.z===gate.z&&b.top===gate.base).sort((a,b)=>a.x-b.x);
  const center=(right.x1+left.x0)/2;
  assert.ok(Math.abs(left.x0-right.x1-2.4)<.001);
  assert.ok(Math.abs(center-(-151.906))<.001);
  const exit=gate.z0-tune.radius-.25;
  for(const dx of [-.8,0,.8])for(const speed of [tune.ground,14,23]){
    const x=center+dx,z=35.96,y=4.59;
    const ledge=floorAt(x,y,z);
    assert.equal(ledge?.id,'west-float');
    const p=Object.assign(new Runner(),{x,z,y:y+.06,ground:false,coyote:0,
      jumped:true,airTime:.55,airLimit:tune.ground,fallPeak:y+1.8,
      yaw:Math.PI,lastYaw:Math.PI,vy:-8,vz:-speed});
    assert.ok(!p.hasClearance(x,gate.z,y,tune.height));
    let slid=false;
    for(let i=0;i<70&&p.z>exit;i++){
      p.tick({forward:1,slide:i===0,crouch:p.z>=gate.z});
      if(p.z<gate.z1&&p.z>gate.z0&&p.low&&p.slide>0)slid=true;
      assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
    }
    assert.ok(slid&&p.z<=exit&&!p.low&&p.ground);
    assert.equal(p.falls,0);
  }
});

test('the west pool pillar blocks a straight jump and rewards a wall kick on either side',()=>{
  selectLevel('strand');
  const pillar=solids.find(b=>b.divider&&b.z>120&&b.z<125);
  assert.ok(pillar&&pillar.base<chapter.waterline);
  const inner=solids.find(b=>b.id==='west-inner'&&b.z0<=pillar.z&&pillar.z<=b.z1);
  assert.equal(pillar.top,inner.top);
  assert.equal(pillar.width,1);
  // Jump from the lip of the west step towards the front or past either edge.
  const x=-159.59,y=2.2,z=132.2;
  for(const side of [0,-1,1]){
    const yaw=Math.atan2(pillar.x+side*.96-x,pillar.z1-z);
    const events=[],p=Object.assign(new Runner(e=>events.push(e)),{
      x,y,z,yaw,lastYaw:yaw,floor:y,fallPeak:y,support:floorAt(x,y,z),
      vx:tune.ground*Math.sin(yaw),vz:tune.ground*Math.cos(yaw)
    });
    for(let i=0;i<140&&!p.wall&&!p.scramble;i++)p.tick({forward:1,jump:i===5});
    if(!side){
      assert.equal(p.scramble?.o,pillar);
      assert.ok(p.z>=pillar.z1+tune.radius);
      assert.equal(p.speed,0);
      continue;
    }
    assert.equal(p.wall?.body,pillar);
    assert.equal(p.speed,tune.wallBase+tune.wallBoost);
    for(let i=0;i<7;i++)p.tick({forward:1,jump:i===6});
    assert.deepEqual(events,['jump','wall','kick']);
    assert.ok(p.vx*side>0&&p.vy>0);
  }
});

test('the outer flume beam blocks mid-height travel but leaves both high and low lines open',()=>{
  selectLevel('strand');
  const beam=solids.find(b=>b.id==='west-flume-beam');
  assert.equal(floorAt(beam.x,beam.top,beam.z),beam);
  for(const y of [chapter.waterline+.23,.1,beam.top+.25]){
    const p=Object.assign(new Runner(),{x:beam.x,y,z:beam.z1+.65,yaw:Math.PI,lastYaw:Math.PI,
      ground:false,coyote:0,vz:-14,vy:2,fallPeak:y});
    for(let i=0;i<22;i++)p.tick({forward:1});
    assert.equal(p.falls,0);
    if(y===.1)assert.ok(Math.abs(p.z-beam.z1-tune.radius)<1e-6);
    else assert.ok(p.z<beam.z0-tune.radius);
  }
});

test('all four faces of the angled bend pillar and each rotated pier support wall runs in either direction',()=>{
  selectLevel('strand');
  const piers=solids.filter(b=>b.faces);
  assert.equal(piers.length,4);
  for(const b of piers){
    assert.equal(floorAt(b.x,b.top,b.z),b);
    assert.notEqual(floorAt(b.x0+.02,b.top,b.z0+.02),b);
    for(const face of b.faces)for(const direction of [-1,1]){
      const {ix,iz,points:[a,c]}=face.cut;
      const distance=tune.radius+tune.wallPlant;
      const x=(a[0]+c[0])/2-distance*ix,z=(a[1]+c[1])/2-distance*iz;
      const vx=-iz*12*direction,vz=ix*12*direction,yaw=Math.atan2(vx,vz);
      const p=Object.assign(new Runner(),{x,z,y:1,yaw,lastYaw:yaw,coyote:0,ground:false,vx,vz,vy:-1,fallPeak:1});
      for(let i=0;i<8;i++)p.tick({forward:1});
      assert.equal(p.wall?.body,face);
      assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
    }
  }
});

test('a complete input-only run from the start to the red water with no resets or splits',()=>{
  selectLevel('strand');
  const events=[],p=new Runner(e=>events.push(e)),bot=new Pilot(strandLine);
  let usedPier=false;
  for(let i=0;i<70/DT&&!p.complete;i++){
    const previousY=p.y,firstEvent=events.length;
    p.tick(bot.drive(p));
    // On two low catches the feet dip into the water before climbing out.
    const dipped=previousY>chapter.waterline&&p.y<=chapter.waterline;
    const sounds=events.slice(firstEvent).filter(e=>e==='splash'||e==='finish');
    assert.deepEqual(sounds,p.complete?['splash','finish']:dipped?['splash']:[]);
    if(p.wall?.body.cut&&p.z<0)usedPier=true;
    assert.equal(p.falls,0,'fall at cue '+bot.i);
    if(!p.vault&&!p.scramble)assert.ok(p.hasClearance(p.x,p.z,p.y,p.h),'overlap at cue '+bot.i);
  }
  assert.ok(p.complete&&usedPier);
  assert.equal(events.filter(e=>e==='finish').length,1);
  assert.deepEqual(p.splits,[0,p.time]);
  assert.ok(p.travelled>590&&p.travelled<620);
  p.newRun();
  assert.equal(p.complete,false);
  assert.deepEqual([p.x,p.y,p.z,p.time,p.cp],[0,0,0,0,0]);
});

test('the rim, an overflight and a point below the pool are outside the finish',()=>{
  selectLevel('strand');
  const [x,y,z,half,bottom]=chapter.gate;
  const events=[],p=new Runner(e=>events.push(e));
  for(const [dx,dy,dz] of [[0,1,0],[half+.12,.1,0],[0,.1,-half-.12],[0,bottom-y-.2,0],[0,0,half+.1]]){
    Object.assign(p,{x:x+dx,y:y+dy,z:z+dz});
    p.progress(p.x,p.z);
    assert.equal(p.complete,false);
  }
  assert.ok(!events.includes('splash'));
});

test('walking off the coping into the red water finishes without a qualifying jump',()=>{
  selectLevel('strand');
  const [x,y,z,half]=chapter.gate;
  const events=[],p=new Runner(e=>events.push(e));
  Object.assign(p,{x:x+half+.1,y:y+.12,z,yaw:-Math.PI/2,lastYaw:-Math.PI/2,
    vy:-3,ground:false,coyote:0});
  p.tick({});
  assert.equal(p.support.id,'finish-rim');
  assert.ok(!p.complete);
  for(let i=0;i<120&&!p.complete;i++)p.tick({forward:1,walk:true});
  assert.ok(p.complete&&p.speed<=tune.walk+.001);
  assert.equal(p.falls,0);
  assert.deepEqual(events.slice(-2),['splash','finish']);
});

test('the last gap can be cleared via the coping or directly into the water',()=>{
  selectLevel('strand');
  const [gx,,gz]=chapter.gate;
  const pier=solids.find(b=>b.id==='last-launch');
  const [a,b]=pier.cut.points,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  const yaw=Math.atan2(gx-x,gz-z);
  for(const speed of [9.5,14,16]){
    const p=new Runner();
    Object.assign(p,{x,z,y:pier.top+.02,vy:-3,ground:false,coyote:0});
    p.tick({});
    assert.equal(p.support,pier);
    Object.assign(p,{yaw,lastYaw:yaw,vx:speed*Math.sin(yaw),vz:speed*Math.cos(yaw)});
    let rim=false;
    for(let i=0;i<240&&!p.complete&&!p.falls;i++){
      p.tick({forward:1,jump:i===0});
      if(p.ground&&p.support.id==='finish-rim')rim=true;
    }
    assert.equal(rim,speed===14);
    assert.equal(p.complete,speed!==9.5);
  }
});

test('a drop past the end of the basin can still land on the short pier',()=>{
  selectLevel('strand');
  const pier=floorAt(-155.32,3.314,-64.63);
  assert.equal(floorAt(-152.314,3.314,-64.278),null); // former eastern tip
  // Cross the 12 m drop threshold before reaching the new eastern tip.
  const [east,z]=pier.cut.points.find(([x])=>x===pier.x1);
  const p=Object.assign(new Runner(),{x:east+2.864,z,y:7.08,floor:19.068,
    ground:false,fallPeak:19.068,vy:-24,vx:-20,yaw:-Math.PI/2,lastYaw:-Math.PI/2,airTime:.99,coyote:0});
  for(let i=0;i<30&&!p.ground;i++)p.tick({forward:1});
  assert.equal(p.falls,0);
  assert.ok(p.ground);
  assert.equal(p.support,pier);
  assert.equal(p.y,3.314);
});

function land(p,s){
  Object.assign(p,{x:s.x,z:s.z,y:s.height+.02,ground:false,vy:-3,coyote:0});
  p.tick({});
  assert.ok(p.ground);
  assert.equal(p.support,floorAt(s.x,s.height,s.z));
}

function retry(p){
  if(!p.respawning)p.recover();
  for(let i=0;i<60&&p.respawning;i++)p.tick({});
  assert.equal(p.respawning,0);
}

test('manual return keeps the last unlocked platform, elapsed time and drop count',()=>{
  selectLevel('strand');
  const events=[],p=new Runner(e=>events.push(e));
  p.yaw=1;
  p.returnToCheckpoint();
  assert.deepEqual([p.started,p.time,p.yaw,p.respawning],[false,0,0,0]);
  p.tick({forward:1});
  const {intake}=strandStarts;
  land(p,intake);
  const left=p.lockedCheckpoints.size,time=p.time;
  Object.assign(p,{z:127,y:20,vx:9,vy:-3,boost:4,ground:false});
  p.returnToCheckpoint();
  assert.ok(p.respawning>0);
  p.tick({jump:true});
  const remaining=p.respawning;
  p.returnToCheckpoint();
  assert.equal(p.respawning,remaining);
  retry(p);
  assert.deepEqual([p.x,p.y,p.z,p.yaw],[intake.x,intake.height,intake.z,intake.yaw]);
  assert.deepEqual([p.speed,p.vy,p.boost,p.falls,p.lockedCheckpoints.size],[0,0,0,0,left]);
  assert.ok(p.started&&p.time>time&&p.ground);
  assert.ok(!events.includes('fall'));
  p.newRun();
  assert.deepEqual([p.z,p.time,p.lockedCheckpoints.size],[0,0,left+1]);
});

test('landing before the final ramp leaves the previous checkpoint active after a missed transfer',()=>{
  selectLevel('strand');
  const splashes=[],{x,z,yaw}=strandStarts.lowGate;
  const p=new Runner((e,speed)=>{if(e==='splash')splashes.push(speed)});
  land(p,strandStarts.lowGate);
  land(p,{x:-150.6,z:9.6,height:4.51});
  assert.ok(!decor.some(d=>d.type==='poolside'&&d.args[0]==='ramp'));
  for(const [missX,missZ] of [[-150,-37],[-149,-64],[-160,-69],[-172,-82]]){
    const time=p.time,falls=p.falls;
    splashes.length=0;
    Object.assign(p,{x:missX,z:missZ,y:6,floor:19.068,ground:false,vy:-8,yaw:missX});
    for(let i=0;i<120&&!p.respawning;i++){
      const previousY=p.y;
      p.tick({});
      assert.equal(splashes.length,p.y<=chapter.waterline?1:0);
      assert.ok(previousY>=chapter.waterline-1.15);
    }
    assert.ok(p.y<chapter.waterline-1.15);
    assert.equal(p.falls,falls+1);
    for(let i=0;i<60&&p.respawning;i++)p.tick({});
    assert.equal(splashes.length,1);
    assert.ok(splashes[0]>0);
    assert.deepEqual([p.x,p.z,p.yaw,p.speed,p.cp],[x,z,yaw,0,0]);
    assert.ok(p.time>time&&!p.complete);
  }
  p.newRun();
  assert.deepEqual([p.x,p.y,p.z,p.falls,p.time],[0,0,0,0,0]);
});

test('only a newly landed checkpoint replaces the save, even when backtracking or changing branches',()=>{
  selectLevel('strand');
  const events=[],p=new Runner(e=>events.push(e));
  const {start,intake,bend,upperPool}=strandStarts;
  const expectSpawn=s=>{
    retry(p);
    assert.deepEqual([p.x,p.y,p.z,p.yaw,p.speed],[s.x,s.height,s.z,s.yaw,0]);
  };
  // A miss in the final sector cannot grant a skipped checkpoint.
  Object.assign(p,{x:-149,z:-64,y:chapter.waterline-2,ground:false});
  p.tick({});
  assert.ok(p.respawning);
  expectSpawn(start);
  land(p,intake);
  land(p,{x:-.86,z:28.6,height:-.05}); // Another slab with the same 'takeoff' id.
  for(let i=0;i<30;i++)p.tick({});
  Object.assign(p,{x:bend.x,y:bend.height+2,z:bend.z,ground:false});
  p.tick({});
  assert.ok(!p.ground);
  expectSpawn(intake);
  land(p,upperPool);
  expectSpawn(upperPool);
  land(p,bend);
  land(p,upperPool);
  land(p,intake);
  land(p,start);
  expectSpawn(bend);
  expectSpawn(bend);
  assert.equal(events.filter(e=>e==='save').length,3);
  assert.deepEqual(p.splits,[0]);
  p.newRun();
  land(p,{x:-150.6,z:9.6,height:4.51});
  expectSpawn(start);
  land(p,intake);
  expectSpawn(intake);
});

test('all checkpoint platforms unlock clear, stable starts with space to accelerate',()=>{
  selectLevel('strand');
  assert.deepEqual(Object.keys(strandStarts).sort(),['bend','intake','lowBridge','lowGate','start','upperPool']);
  for(const [id,s] of Object.entries(strandStarts)){
    const p=new Runner();
    land(p,s);
    Object.assign(p,{x:0,z:0,yaw:1.5});
    retry(p);
    assert.deepEqual([p.x,p.z,p.yaw],[s.x,s.z,s.yaw],id);
    const y=p.y,body=p.support;
    assert.ok(y>chapter.waterline&&p.hasClearance(p.x,p.z,y,tune.height),id);
    for(let i=0;i<120;i++)p.tick({});
    assert.ok(p.ground&&p.y===y&&p.support===body&&p.falls===1,id);
    for(let i=0;i<32;i++)p.tick({forward:1});
    assert.ok(p.ground&&p.speed>=tune.ground-.001,id);
    assert.deepEqual([p.safe.x,p.safe.z,p.safe.yaw],[s.x,s.z,s.yaw],id);
  }
});

test('each restart has one visible pool fixture grounded beside the run-up',()=>{
  selectLevel('strand');
  const props=decor.filter(p=>p.type==='poolside');
  assert.deepEqual(props.map(p=>p.args[0]).sort(),Object.keys(strandStarts).sort());
  for(const prop of props){
    const [id]=prop.args,{x,z,height,yaw}=strandStarts[id];
    const floor=floorAt(x,height,z),c=Math.cos(yaw),s=Math.sin(yaw);
    const b=new Batch(),atlas=new LightAtlas();
    furnish(b,null,atlas,null,null,[prop]);
    assert.ok(atlas.contacts.has(floor),id);
    let bottom=Infinity;
    for(let i=0;i<b.p.length;i+=3){
      const X=b.p[i],Y=b.p[i+1],Z=-b.p[i+2];
      const forward=(X-x)*s+(Z-z)*c,lateral=(X-x)*c-(Z-z)*s;
      assert.ok(Math.abs(lateral)>1.1&&Math.abs(lateral)<forward*1.45,id);
      assert.equal(floorAt(X,height,Z),floor,id);
      bottom=Math.min(bottom,Y-heightAt(floor,X,Z));
    }
    assert.ok(Math.abs(bottom)<.01,id);
  }
});

test('the main route can be resumed from rest at each section, including the final pier chain',()=>{
  selectLevel('strand');
  // Indices into the full input line. A retry at the low gate uses the
  // tunnel instead of its roof. Allow a metre to reach full speed.
  const plans={start:1,intake:9,bend:24,lowBridge:42,
    lowGate:[[-151.906,34,'s',.48],[-151.906,28],[-153.84,22,'j'],
      [-153.95,17,'k'],[-149,8],...strandLine.slice(70)]};
  // The upper route from lowBridge passes over the low gate.
  const next={start:'intake',intake:'bend',bend:'lowBridge'};
  for(const [id,plan] of Object.entries(plans)){
    const p=new Runner();
    land(p,strandStarts[id]);
    retry(p);
    const initial=p.safe;
    const path=Array.isArray(plan)?plan:strandLine.slice(plan);
    const bot=new Pilot([[p.x,p.z],...path]);
    for(let i=0;i<30/DT&&!p.complete;i++){
      p.tick(bot.drive(p));
      assert.equal(p.falls,1,id);
      if(p.safe!==initial)break;
    }
    if(!next[id])assert.ok(p.complete,id);
    else{
      assert.ok(p.ground,id);
      const target=strandStarts[next[id]];
      assert.deepEqual([p.safe.x,p.safe.z],[target.x,target.z],id);
    }
  }
});
