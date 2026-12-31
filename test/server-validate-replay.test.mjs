import assert from 'node:assert/strict';
import test from 'node:test';
import {crc32,deflateRawSync} from 'node:zlib';
import {isValidScore,validateReplay} from '../server/validate-replay.mjs';
import {chapter,selectLevel,floorAt} from '../src/level.js';
import {DT,Runner} from '../src/physics.js';
import {courseKey,ReplayRecorder,openReplay} from '../src/replay.js';
import {MAX_BYTES,MAX_TICKS} from '../src/replay-codec.js';
import {recordRoute,replayMaps} from './replay-routes.mjs';

function run(mapId){
  const {runner,bytes}=recordRoute(mapId);
  const score={mapId,course:courseKey(),scoreTicks:Math.round(runner.time/DT)};
  return {bytes:Buffer.from(bytes),score};
}

test('only current published courses and bounded integer scores can request uploads',()=>{
  const {score}=run('station');
  assert.ok(isValidScore({...score,scoreTicks:MAX_TICKS}));
  for(const invalid of [null,[],{},42,undefined,...['city','constructor','__proto__',['station']].map(
      mapId=>({...score,mapId})),{...score,course:'best-station-old'},
      ...[0,-1,1.2,'1',NaN,Infinity,MAX_TICKS+1].map(scoreTicks=>({...score,scoreTicks}))]){
    assert.equal(isValidScore(invalid),false);
  }
  assert.equal(isValidScore({...run('summer').score,scoreTicks:MAX_TICKS}),false);
});

test('real SRP uploads for all eight maps validate without switching the active course',()=>{
  const runs=replayMaps.map(run);
  selectLevel('city');
  for(const {bytes,score} of runs){
    const offset=Buffer.concat([Buffer.alloc(5),bytes]).subarray(5);
    assert.ok(isValidScore(score));
    validateReplay(offset,score);
    assert.equal(chapter.id,'city');
  }
});

test('the last sample can reach the school gate or cinema from any checkpoint, including in the air',()=>{
  function shortcut(mapId,cp,patch={},extra=false){
    selectLevel(mapId);
    const rec=new ReplayRecorder(),p=new Runner();
    const [x,y,z]=chapter.gate;
    p.started=true;
    function sample(){
      for(let i=0;i<4;i++){p.time+=DT;rec.tick(p)}
    }
    for(let i=0;i<=cp;i++){p.cp=i;sample()}
    Object.assign(p,{x,y,z,cp:chapter.stages.length},patch);
    if(extra)sample();
    p.complete=true;p.time+=DT;rec.event('finish');rec.tick(p);
    const score={mapId,course:courseKey(),scoreTicks:Math.round(p.time/DT)};
    validateReplay(rec.finish(p),score);
  }
  for(const [id,count,y] of [['nap',10,29.6],['mall',8,15.6]]){
    for(let cp=0;cp<count;cp++){
      shortcut(id,cp);
      shortcut(id,cp,{ground:false,y});
    }
    assert.throws(()=>shortcut(id,6,{},true));
  }
  assert.throws(()=>shortcut('nap',6,{x:84}));
  assert.throws(()=>shortcut('nap',6,{y:33.28}));
  assert.throws(()=>shortcut('mall',6,{x:23}));
  assert.throws(()=>shortcut('mall',6,{y:13}));
  assert.throws(()=>shortcut('mall',6,{y:20.9}));
  assert.throws(()=>shortcut('station',0));
});

test('replays preserve a skipped stage and reject missing split events or backwards progress',()=>{
  function shortcut(id,missing=false,backwards=false){
    selectLevel(id);
    const rec=new ReplayRecorder(),p=new Runner((name,n)=>{
      if(!missing||name!=='split')rec.event(name,n);
    });
    const sample=()=>{
      for(let n=0;n<4;n++){p.time+=DT;rec.tick(p)}
    };
    p.started=true;
    sample();
    const landing=chapter.stages.length-1;
    const {x,y,z}=chapter.stages[landing];
    Object.assign(p,{x,y,z,support:floorAt(x,y,z)});
    p.progress(x,z);
    assert.equal(p.cp,landing);
    sample();
    if(backwards){p.cp--;sample();p.cp=landing;sample()}
    const [gx,gy,gz]=chapter.gate;
    Object.assign(p,{x:gx,y:gy,z:gz,support:floorAt(gx,gy,gz)});
    p.time+=DT;
    p.progress(gx,gz);
    assert.ok(p.complete);
    rec.tick(p);
    const bytes=rec.finish(p);
    validateReplay(bytes,{mapId:id,course:courseKey(),scoreTicks:Math.round(p.time/DT)});
    const replay=openReplay(bytes,courseKey(),p.time);
    assert.equal(replay.at(8*DT).cp,landing);
    assert.ok(replay.at(replay.duration).complete);
  }
  for(const id of ['nap','mall','station','shift','dusk','monument'])shortcut(id);
  assert.throws(()=>shortcut('nap',true),/回放数据/);
  assert.throws(()=>shortcut('mall',false,true),/回放数据/);
});

test('mismatched approvals, damaged data and oversize uploads are rejected',()=>{
  const {bytes,score}=run('station');
  assert.throws(()=>validateReplay(bytes,{...score,scoreTicks:score.scoreTicks+1}));
  assert.throws(()=>validateReplay(bytes,{...score,course:'old'}));
  assert.throws(()=>validateReplay(bytes,{...score,mapId:'shift',course:courseKey({id:'shift'})}));
  for(const data of [null,bytes.toString('base64'),bytes.subarray(0,-1),Buffer.alloc(MAX_BYTES+1)]){
    assert.throws(()=>validateReplay(data,score));
  }
  bytes[bytes.length-1]^=1;
  assert.throws(()=>validateReplay(bytes,score));
});

test('the declared recording length and the entire compressed stream are checked',()=>{
  const {bytes,score}=run('summer');
  const start=22+score.course.length;
  function seal(packet){
    packet.writeUInt32LE(packet.length,18);
    packet.writeUInt32LE(crc32(packet.subarray(0,-4)),packet.length-4);
    return packet;
  }
  const wrongDuration=Buffer.from(bytes);
  wrongDuration.writeUInt32LE(score.scoreTicks,6);
  assert.throws(()=>validateReplay(seal(wrongDuration),score));
  const trailing=Buffer.concat([bytes.subarray(0,-4),Buffer.alloc(5)]);
  assert.throws(()=>validateReplay(seal(trailing),score),/Trailing data/);
  const tooMuch=deflateRawSync(Buffer.alloc(bytes.readUInt32LE(14)+1));
  const oversized=Buffer.concat([bytes.subarray(0,start),tooMuch,Buffer.alloc(4)]);
  assert.throws(()=>validateReplay(seal(oversized),score),{code:'ERR_BUFFER_TOO_LARGE'});
});

test('the finish marker and completed course progress must both be present',()=>{
  selectLevel('strand');
  for(const cp of [0,1]){
    const rec=new ReplayRecorder(),runner=new Runner();
    Object.assign(runner,{started:true,complete:true,cp,time:DT});
    if(cp===0)rec.event('finish');
    rec.tick(runner);
    const bytes=rec.finish(runner);
    assert.throws(()=>validateReplay(bytes,{mapId:'strand',course:courseKey(),scoreTicks:1}));
  }
});
