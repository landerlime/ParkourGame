import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {testBody} from './character.mjs';
import {Runner,DT,tune as T} from '../src/physics.js';
import {floorAt,heightAt} from '../src/level.js';

function rig(x,y,z,yaw=0){
  const p=Object.assign(new Runner(),{x,y,z,floor:y,yaw,pitch:-.16,
    vx:T.ground*Math.sin(yaw),vz:T.ground*Math.cos(yaw)});
  const body=testBody();
  const cam=new PerspectiveCamera(72,1.6,.054,1850);
  function step(input){
    p.tick({forward:1,crouch:true,...input});
    cam.position.set(p.x,p.y+p.eye+p.impact*.75,-p.z);
    cam.rotation.set(p.pitch,-p.yaw,p.roll*.75,'YXZ');
    body.prepare(cam,p,DT,{limbs:true,motion:.75},0);
  }
  function eachFoot(check){
    const pt=new Vector3();
    // Test actual deformed FBX vertices, including the heel and all toes.
    for(const {s} of body.sides){
      const vertices=body.lower.geometry.attributes.position;
      let gap=Infinity;
      for(let i=0;i<vertices.count;i++){
        if(vertices.getX(i)*s<=0||vertices.getY(i)>.135)continue;
        body.lower.getVertexPosition(i,pt).applyQuaternion(cam.quaternion).add(cam.position);
        const floor=floorAt(pt.x,p.y+.3,-pt.z);
        gap=Math.min(gap,pt.y-heightAt(floor,pt.x,-pt.z));
        check?.(pt);
      }
      assert.ok(gap>=0&&gap<.035,`${p.support.id} heel gap ${gap}`);
    }
  }
  return {p,body,step,eachFoot};
}

test('sliding heels follow both ramp axes across the crest and the flat exit',()=>{
  for(const start of [[47,5,-19,-Math.PI/2],[-14,7.75,190]]){
    const {p,step,eachFoot}=rig(...start);
    let descent=false,exit=false;
    for(let i=0;i<420&&!exit;i++){
      step({slide:i===0});
      assert.ok(p.slide&&p.ground);
      if(p.support.slope)descent=true;
      else if(descent)exit=true;
      eachFoot();
    }
    assert.ok(exit);
  }
});

test('a slide folds the legs in front of a concrete sill before the capsule stops',()=>{
  const {p,step,eachFoot}=rig(1,-.45,34,Math.PI/2);
  for(let i=0;i<36;i++){
    step({slide:i===0});
    if(i>=20)eachFoot(pt=>assert.ok(pt.x<4.4));
  }
  assert.ok(p.speed<1e-6);
});

test('a slide jump tucks the legs briefly while ordinary release stands immediately',()=>{
  for(const jump of [false,true]){
    const {p,body,step}=rig(0,0,-8);
    for(let i=0;i<35;i++)step({slide:i===0});
    step({jump,crouch:jump});
    assert.ok(!p.low&&!p.slide);
    assert.equal(p.slideJump,jump);
    for(let i=1;i<=48;i++){
      step({crouch:false});
      if(!jump&&i===12)assert.ok(body.slider<.025);
      if(jump&&i===24)assert.ok(body.slider>.9);
      if(jump&&i===36)assert.ok(body.slider>.3&&body.slider<.6);
    }
    assert.ok(body.slider<.05);
  }
});
