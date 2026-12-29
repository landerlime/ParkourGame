import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {selectLevel} from '../src/level.js';
import {Runner} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';
import {applyPose,capturePose,POSE_WIDTH} from '../src/replay-body.js';
import {testBody} from './character.mjs';
import {strandLine} from './strand-line.mjs';
import {lines} from './years-lines.mjs';

function prepare(body,p){
  const cam=new PerspectiveCamera(72,1.6,.024,4.6);
  cam.position.set(p.x,p.y+p.eye,-p.z);
  cam.rotation.set(p.pitch,-p.yaw,p.roll,'YXZ');
  body.prepare(cam,p,1/30,{motion:.75,limbs:true},0);
}

test('replayed hands and feet follow the original steps, grips and vaults at 30 Hz',()=>{
  const seen=new Set();
  for(const [id,path] of [['strand',strandLine],['shift',lines.shift]]){
    selectLevel(id);
    const runner=new Runner(),pilot=new Pilot(path),live=testBody(),replay=testBody();
    for(let i=1;i<=120*100&&!runner.complete;i++){
      runner.tick(pilot.drive(runner));
      if(i%4)continue;
      const words=capturePose(runner);
      assert.equal(words.length,POSE_WIDTH);
      assert.ok(words.every(v=>v===(v|0)));
      const p={...runner,speed:runner.speed};
      applyPose(p,k=>words[k]);
      if(p.wall)seen.add(runner.wall.body.cut?'oblique':'wall');
      if(p.scramble)seen.add('climb');
      if(p.slideJump)seen.add('slideJump');
      if(p.vault)seen.add(p.vault.short?'vault':'mantle');
      prepare(live,runner);
      prepare(replay,p);
      assert.equal(replay.attached.visible,live.attached.visible);
      for(const name of ['LeftHand','RightHand','LeftFoot','RightFoot']){
        const ref=live.rig.matrices[name].elements;
        const pose=replay.rig.matrices[name].elements;
        assert.ok(pose.every((v,j)=>Math.abs(v-ref[j])<.012),id+' '+i+' '+name);
      }
    }
    assert.ok(runner.complete);
  }
  assert.deepEqual(seen,new Set(['wall','oblique','climb','mantle','vault','slideJump']));
});

test('unknown or extreme pose values cannot choose scene objects or leave stale contacts',()=>{
  selectLevel('strand');
  const p=Object.assign(new Runner(),{x:-1500,y:200,z:1500,pitch:-1});
  const body=testBody();
  for(const value of [-2147483648,2147483647]){
    for(const action of [-1,1,2,-2,3,-4,5,6,7,value,0]){
      applyPose(p,k=>k===0?action:value);
      assert.equal(p.support.top,p.y);
      prepare(body,p);
      for(const key of body.rig.names)assert.ok(body.rig.matrices[key].elements.every(Number.isFinite));
    }
    assert.ok(!p.wall&&!p.vault&&!p.scramble&&!p.slideJump);
  }
});
