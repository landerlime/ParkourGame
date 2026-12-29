import test from 'node:test';
import assert from 'node:assert/strict';
import {replayBridge} from '../src/replay-bridge.js';
import {recordRoute} from './replay-routes.mjs';
import {selectLevel} from '../src/level.js';
import {courseKey,ReplayRecorder,openReplay} from '../src/replay.js';
import {DT,Runner} from '../src/physics.js';

test('leaderboard rank checks only see metadata and stale approvals cannot export a different run',()=>{
  const {runner,bytes}=recordRoute('station');
  const page={best:{time:runner.time}};
  const api=replayBridge(page);
  assert.equal(api.metadata(),null);
  assert.equal(api.exportBest(),null);
  page.best.replay=Buffer.from(bytes).toString('base64');
  const meta=api.metadata();
  assert.deepEqual(meta,{mapId:'station',course:courseKey(),scoreTicks:Math.round(runner.time/DT)});
  assert.deepEqual(api.exportBest(meta),{...meta,bytes});
  assert.ok(bytes.length<api.maxBytes);
  page.loading=true;
  assert.equal(api.exportBest(meta),null);
  page.loading=false;
  page.best.time-=DT;
  assert.equal(api.exportBest(meta),null);
  assert.throws(()=>api.exportBest()); // mismatched time and bytes on disk
  const other=recordRoute('shift');
  page.best={time:other.runner.time,replay:Buffer.from(other.bytes).toString('base64')};
  assert.equal(api.exportBest(meta),null);
  assert.deepEqual(api.exportBest().bytes,other.bytes);
});

test('only matched top-three packets reach the viewer and no guest can replace a personal best',()=>{
  const {runner,bytes}=recordRoute('station');
  const best=Object.freeze({time:28}),seen=[];
  const page={best,inMenu:()=>true,watch:(track,rank)=>seen.push([track.scoreTicks,rank])};
  const api=replayBridge(page),scoreTicks=Math.round(runner.time/DT);
  const packet={mapId:'station',course:courseKey(),scoreTicks,rank:1,bytes};
  for(const patch of [{rank:0},{rank:4},{rank:1.5},{mapId:'shift'},{course:'wrong'},
      {scoreTicks:scoreTicks+1},{scoreTicks:1.5},{bytes:bytes.slice(1)}]){
    assert.throws(()=>api.play({...packet,...patch}));
  }
  assert.equal(seen.length,0);
  for(const rank of [1,2,3])api.play({...packet,bytes:bytes.buffer,rank});
  assert.deepEqual(seen,[[scoreTicks,1],[scoreTicks,2],[scoreTicks,3]]);
  assert.equal(page.best,best);
  page.inMenu=()=>false;
  assert.throws(()=>api.play(packet));
});

test('interpolation turns across the yaw seam, preserves FOV and cuts at a respawn',()=>{
  selectLevel('strand');
  const p=new Runner(),rec=new ReplayRecorder();
  p.started=true;
  for(let i=1;i<=12;i++){
    p.time=i*DT;
    p.yaw=i<=4?Math.PI-.01:-Math.PI+.01;
    p.respawning=i>4&&i<=8?.02:0;
    p.x=i<=8?20:0;
    p.complete=i===12;
    rec.tick(p,{motion:.4,fov:85});
  }
  const track=openReplay(rec.finish(p),courseKey(),p.time);
  const midway=track.at(6*DT);
  assert.ok(Math.abs(midway.yaw-Math.PI)<.0001);
  assert.equal(midway.fov,85);
  assert.equal(midway.motion,.4);
  assert.equal(track.at(11*DT).x,20);
  assert.equal(track.at(12*DT).x,0);
});
