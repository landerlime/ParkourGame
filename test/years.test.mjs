import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,tune} from '../src/physics.js';
import {chapter,selectLevel,floorAt,solids} from '../src/level.js';
import {score} from '../src/music.js';
import {Pilot} from '../src/pilot.js';
import {lines} from './years-lines.mjs';
import {strandLine} from './strand-line.mjs';
import {pit} from '../src/maps/monument.js';

for(const [id,line] of Object.entries(lines)){
  test(id+' finishes on foot with movement inputs and every intermediate landing',()=>{
    selectLevel(id);
    const bot=new Pilot(line),events=[];
    const p=new Runner(e=>events.push(e));
    for(let i=0;i<42/DT&&!p.complete;i++){
      p.tick(bot.drive(p));
      if(!p.vault&&!p.scramble)assert.ok(p.hasClearance(p.x,p.z,p.y,p.h),id+' at '+bot.i);
    }
    assert.ok(p.complete);
    assert.equal(p.falls,0);
    assert.equal(p.cp,chapter.stages.length);
    assert.equal(events.filter(e=>e==='split').length,p.cp-1);
    assert.equal(events.filter(e=>e==='finish').length,1);
    assert.ok(p.splits.every((v,i)=>!i||v>p.splits[i-1]));
    assert.equal(chapter.hints.length,p.cp);
    if(id==='monument')assert.equal(p.support.id,'grave-floor');
    if(id==='shift')assert.equal(p.support.id,'car');
    p.newRun();
    assert.equal(p.cp,0);
    assert.ok(!p.complete);
  });
  test(id+' restarts from each safe landing with a level run-up',()=>{
    selectLevel(id);
    for(const [i,stage] of chapter.stages.entries()){
      const {x,y,z,yaw}=stage;
      const body=floorAt(x,y,z);
      assert.ok(body&&body.top===y&&!body.slope,stage.name);
      const p=new Runner();
      if(i){
        Object.assign(p,{cp:i-1,x,y,z,support:body});
        p.progress(x,z);
        assert.equal(p.cp,i);
        p.y=-20;p.ground=false;
        p.tick({});
        for(let j=0;j<60&&p.respawning;j++)p.tick({});
        assert.equal(p.falls,1);
      }
      assert.deepEqual([p.x,p.y,p.z,p.yaw,p.support],[x,y,z,yaw,body]);
      assert.ok(p.hasClearance(x,z,y,tune.height));
      for(let j=0;j<16;j++)p.tick({forward:1});
      assert.ok(p.ground&&p.speed>=tune.ground-.001,stage.name);
    }
  });
}

test('the office bridge has open spans, solid glass sides and a finish inside the lift',()=>{
  selectLevel('shift');
  assert.equal(chapter.theme,'夜班');
  const windows=solids.filter(o=>o.skin==='officeGlass');
  for(const x of [19,33,48]){
    assert.equal(floorAt(x,0,73),null);
    for(const z of [70,76])assert.ok(windows.some(o=>o.x0<x&&x<o.x1&&o.z0<=z&&z<=o.z1&&o.base===0&&o.top>=tune.height));
  }
  const [x,y,z,r]=chapter.gate,car=floorAt(x,y,z);
  assert.equal(car.id,'car');
  assert.ok(x-r>car.x0&&x+r<car.x1&&z-r>car.z0&&z+r<car.z1);
  const p=new Runner();
  Object.assign(p,{x:car.x0-.12,y,z,ground:true,cp:chapter.stages.length-1,support:floorAt(car.x0-.12,y,z)});
  p.progress(p.x,p.z);
  assert.ok(!p.complete);
  Object.assign(p,{ground:false,x,support:null});
  p.progress(x,z);
  assert.ok(!p.complete);
  Object.assign(p,{ground:true,support:car});
  p.progress(x,z);
  assert.ok(p.complete);
});

test('only the bottom of the empty plot ends the last chapter',()=>{
  selectLevel('monument');
  assert.ok(chapter.finale&&!score.monument);
  const {z,rim,bottom}=pit;
  const floor=floorAt(0,rim,z);
  assert.equal(floor.id,'grave-floor');
  assert.equal(floor.top,bottom);
  const p=new Runner();
  Object.assign(p,{cp:chapter.stages.length-1,z});
  for(const [x,y,ground] of [[0,rim+2,false],[0,bottom+.02,false],[1.41,rim,true],[0,rim,true]]){
    Object.assign(p,{x,y,ground,support:floorAt(x,rim,z)});
    p.progress(x,z);
    assert.ok(!p.complete);
  }
  for(const o of solids.filter(o=>o.id==='bank'))assert.ok(o.loose);
  Object.assign(p,{x:0,y:bottom,ground:true,support:floor});
  p.progress(0,z);
  assert.ok(p.complete);
});

test('the first cry slot cues once during the final airborne approach and resets on retry',()=>{
  selectLevel('strand');
  const cues=[],bot=new Pilot(strandLine);
  const p=new Runner(e=>{if(e==='lastLeap')cues.push({time:p.time,ground:p.ground,y:p.y})});
  for(let i=0;i<75/DT&&!p.complete;i++)p.tick(bot.drive(p));
  assert.ok(p.complete);
  assert.equal(cues.length,1);
  const [x,y,z]=chapter.gate;
  assert.ok(!cues[0].ground&&cues[0].y>y&&p.time-cues[0].time>.14);
  p.newRun();
  function approach(vx){
    Object.assign(p,{ground:false,x:x+6,y:y+3,z,vx});
    p.progress(p.x,z);
  }
  approach(10);
  assert.equal(cues.length,1);
  approach(-10);
  approach(-10);
  assert.equal(cues.length,2);
  p.recover();
  for(let j=0;j<60&&p.respawning;j++)p.tick({});
  approach(-10);
  assert.equal(cues.length,3);
});
