import test from 'node:test';
import assert from 'node:assert/strict';
import {chapter} from '../src/level.js';
import {DT} from '../src/physics.js';
import {openReplay,courseKey} from '../src/replay.js';
import {recordRoute,replayMaps} from './replay-routes.mjs';

function checkPose(actual,expected){
  for(const axis of ['x','y','z']){
    assert.ok(Math.abs(actual[axis]-expected[axis])<=.001,axis+' at '+expected.time);
  }
  const yaw=actual.yaw-expected.yaw;
  assert.ok(Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw)))<=.0002,'yaw at '+expected.time);
  assert.ok(Math.abs(actual.pitch-expected.pitch)<=.0002,'pitch at '+expected.time);
  assert.ok(Math.abs(actual.time-expected.time)<1e-7);
  assert.equal(actual.cp,expected.cp);
}

for(const id of replayMaps){
  test(id+' first-person replay reproduces a complete input-only run',t=>{
    const samples=[];
    const {runner,ticks,mountTicks,bytes}=recordRoute(id,(p,ticks)=>{
      const {x,y,z,yaw,pitch,time,cp,mount,installed,held}=p;
      const sample={ticks,x,y,z,yaw,pitch,time,cp};
      if(id==='summer')Object.assign(sample,{slot:mount?.slot,installed:[...installed],held:[...held]});
      samples.push(sample);
    });
    assert.ok(bytes instanceof Uint8Array&&bytes.length>0);
    const key=courseKey(),track=openReplay(bytes,key,runner.time);
    assert.ok(Math.abs(track.duration-ticks*DT)<1e-7);
    assert.throws(()=>openReplay(bytes,key+'-old',runner.time));
    assert.throws(()=>openReplay(bytes,key,runner.time+1));
    assert.ok(bytes.length<track.duration*600,'reference route exceeds 600 B/s');
    const cues=[];
    track.events(0,track.duration,name=>cues.push(name));
    assert.ok(cues.includes('finish'));
    const end=track.at(track.duration);
    assert.equal(end.complete,true);
    checkPose(end,runner);
    if(id==='summer'){
      assert.equal(mountTicks,4*Math.ceil(chapter.fitting.duration/DT));
      assert.ok(Math.abs(track.duration-runner.time-mountTicks*DT)<1e-7);
      assert.deepEqual(end.installed,runner.installed);
      assert.deepEqual(end.held,[]);
    }
    // Read backwards to exercise seeking across gates, pickups and installations.
    for(const sample of samples.reverse()){
      const pose=track.at(sample.ticks*DT);
      checkPose(pose,sample);
      if(id==='summer'){
        assert.equal(pose.mount?.slot,sample.slot);
        assert.deepEqual(pose.installed,sample.installed);
        assert.deepEqual(pose.held,sample.held);
      }
    }
    assert.ok(!track.at(0).complete);
    t.diagnostic(id+' '+track.duration.toFixed(2)+' s, '+bytes.byteLength+' bytes, '+
      (bytes.byteLength/track.duration).toFixed(1)+' B/s');
  });
}
