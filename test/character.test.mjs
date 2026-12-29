import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene,Vector3} from 'three';
import {model,testBody} from './character.mjs';
import {Character,gaitPhase} from '../src/character.js';
import {Ghost} from '../src/ghost.js';
import {Runner,DT,tune} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';
import {floorAt,heightAt} from '../src/level.js';

const tau=2*Math.PI;
const indices=g=>new Set(g.index.array.subarray(g.drawRange.start,g.drawRange.start+g.drawRange.count));
const {full,lower,left,right}=model.parts;
const position=full.attributes.position;
const footIndices=[-1,1].map(s=>Array.from({length:position.count},(_,i)=>i)
  .filter(i=>position.getY(i)<.135&&position.getX(i)*s>0));
const point=new Vector3();
const cam=new PerspectiveCamera(88,16/9,.054,1850);
function pose(body,p,dt){
  cam.position.set(p.x,p.y+p.eye+p.raise+p.cameraLift*.75,-p.z);
  cam.rotation.set(p.pitch,-p.yaw,(p.roll+p.kick-p.bank+p.landingRoll)*.75,'YXZ');
  return body.prepare(cam,p,dt,{limbs:true,motion:.75},0);
}
function clearances(body,p){
  return footIndices.map(indices=>{
    let gap=Infinity;
    for(const i of indices){
      body.lower.getVertexPosition(i,point).applyQuaternion(cam.quaternion).add(cam.position);
      gap=Math.min(gap,point.y-heightAt(p.support,point.x,-point.z));
    }
    return gap;
  });
}

test('Ch36 shares a weighted vertex stream, omitting the head only in first person',()=>{
  assert.equal(full.drawRange.count/3,28880);
  assert.equal(Object.keys(model.rest).length,52);
  const head=Object.keys(model.rest).indexOf('Head');
  const {skinIndex,skinWeight}=full.attributes;
  const visible=new Set();
  for(const part of [left,right,lower]){
    assert.equal(part.index,full.index);
    assert.equal(part.attributes.position,position);
    for(const i of indices(part))visible.add(i);
  }
  let headCount=0;
  for(let i=0;i<position.count;i++){
    let sum=0;
    for(let j=0;j<4;j++){
      const idx=skinIndex.getComponent(i,j),w=skinWeight.getComponent(i,j);
      assert.ok(idx<model.run.size);
      sum+=w;
      if(idx===head&&w>0){assert.ok(!visible.has(i));headCount++}
    }
    assert.ok(Math.abs(sum-1)<1e-6);
  }
  assert.ok(headCount>500);
});

test('Running.fbx retains the source pose, finger rotations, timing and a smooth loop',()=>{
  assert.equal(model.run.frames,31);
  assert.ok(Math.abs(model.run.duration-31/60)<1e-6);
  const rig=new Character(model);
  // The clip starts four samples after right foot contact. Compare to
  // world-space landmarks in the original Blender animation, in metres.
  const start=tau*4/31;
  rig.sample(start);
  const {Head,Hips,RightHand,RightFoot}=rig.tracks;
  assert.ok(Hips.position.distanceTo(new Vector3(-.001,.895,-.006))<.002);
  assert.ok(RightHand.position.clone().sub(Head.position).distanceTo(new Vector3(.22,-.295,-.295))<.002);
  assert.ok(RightFoot.position.clone().sub(Hips.position).distanceTo(new Vector3(.044,-.754,.247))<.002);
  const poses=rig.names.map(k=>[rig.tracks[k].position.clone(),rig.tracks[k].rotation.clone()]);
  rig.sample(start+tau-.00001);
  for(const [i,key] of rig.names.entries()){
    assert.ok(rig.tracks[key].position.distanceTo(poses[i][0])<.0001,key);
    assert.ok(rig.tracks[key].rotation.angleTo(poses[i][1])<.0001,key);
  }
  assert.ok(rig.tracks.RightHandIndex2.rotation.angleTo(RightHand.rotation)>.12);
});

test('running alternates each planted foot on level ground and both ramp axes',()=>{
  const body=testBody();
  for(const [x,z,limit,yaw] of [[1,0,0,0],[32,-19,4,-Math.PI/2],[-14,202,6,0],
                                [-14,202,6,Math.PI],[-14,202,6,Math.PI/2]]){
    const support=floorAt(x,limit+.05,z),y=heightAt(support,x,z);
    const p=Object.assign(new Runner(),{x,y,z,support,floor:y,pitch:-1.527,yaw,
      vx:tune.ground*Math.sin(yaw),vz:tune.ground*Math.cos(yaw)});
    for(let i=0;i<62;i++){
      p.foot=Math.floor(i/31);p.stride=i/31-p.foot;
      pose(body,p,.22);
      const gap=clearances(body,p);
      assert.ok(Math.min(...gap)>=0,`${support.id} frame ${i} at ${yaw}: ${gap}`);
      if(i%31===0){
        assert.ok(gap[1-p.foot]<.026);
        assert.ok(gap[p.foot]>.42);
      }
    }
  }
});

test('in-game step events remain aligned to the running clip after a jump',()=>{
  let step=false,landed=false,after=0;
  const body=testBody(),p=new Runner(e=>{if(e==='step')step=true;if(e==='land')landed=true});
  Object.assign(p,{x:1.3,z:-8,pitch:-1.3});
  for(let i=0;i<222;i++){
    p.tick({forward:1,jump:i===55});
    pose(body,p,DT);
    if(step){
      step=false;
      const phase=gaitPhase(p)/Math.PI;
      assert.ok(phase-p.foot<.05);
      assert.ok(clearances(body,p)[1-p.foot%2]<.03);
      if(landed)after++;
    }
  }
  assert.ok(landed&&after>=2);
});

test('no open edge enters the view at full downward pitch on the demonstration route',()=>{
  const p=new Runner(),pilot=new Pilot(),body=testBody();
  const upper=new Set(full.index.array.subarray(lower.drawRange.start+lower.drawRange.count));
  const meshes=[body.lower,...body.sides.map(s=>s.arm)];
  const edges=meshes.map(mesh=>[...indices(mesh.geometry)].filter(i=>upper.has(i)));
  assert.ok(edges.every(e=>e.length>0));
  for(let i=0;i<5400&&!p.complete;i++){
    p.tick(pilot.drive(p));
    if(i%2)continue;
    const pitch=p.pitch;
    p.pitch=-1.55;
    cam.fov=p.slide?100:88;
    cam.updateProjectionMatrix();
    pose(body,p,2*DT);
    for(const [index,mesh] of meshes.entries()){
      if(!mesh.visible)continue;
      for(const v of edges[index]){
        mesh.getVertexPosition(v,point);
        if(point.z>-.024)continue;
        point.applyMatrix4(cam.projectionMatrix);
        assert.ok(Math.max(Math.abs(point.x),Math.abs(point.y))>1,`${mesh.name} at ${p.time}`);
      }
    }
    p.pitch=pitch;
  }
  assert.ok(p.complete);
});

test('the slide folds the left shin sideways and keeps the route in view',()=>{
  const p=Object.assign(new Runner(),{x:0,y:0,z:-8,pitch:0,vz:tune.ground});
  const body=testBody(),ghost=new Ghost(new Scene(),model);
  const draw=indices(lower),v=new Vector3();
  for(let i=0;i<51;i++){
    p.tick({forward:1,crouch:true,slide:i===0});
    pose(body,p,DT);
    if(i%5)continue;
    // Test the deformed mesh. The top 65% of a level 100-degree frame
    // must stay clear, even during the transition into the slide.
    for(const j of draw){
      body.lower.getVertexPosition(j,v);
      if(v.z>=-.024)continue;
      assert.ok(v.y/-v.z<-.3*Math.tan(50*Math.PI/180));
      if(position.getX(j)<0)assert.ok(v.y/-v.z< -Math.tan(40*Math.PI/180));
    }
  }
  assert.ok(p.slide>0);
  ghost.stance(1,1);
  for(const rig of [body.rig,ghost.rig]){
    const joint=key=>new Vector3().setFromMatrixPosition(rig.matrices[key]);
    const knee=joint('LeftLeg'),heel=joint('LeftFoot'),lead=joint('RightFoot');
    assert.ok(heel.x-knee.x>.33&&Math.abs(knee.z-heel.z)<.1);
    assert.ok(Math.abs(knee.y-heel.y)<.13&&heel.z-lead.z>.46);
  }
});

test('the full-body ghost uses an independent skeleton and never alters the live pose',()=>{
  const ghost=new Ghost(new Scene(),model),body=testBody();
  assert.equal(ghost.pivot.geometry,full);
  assert.notEqual(ghost.pivot.skeleton,body.lower.skeleton);
  const before=body.rig.matrices.RightHand.clone();
  const p=new Runner(),sample=[0,0,350,30,130,0,0,0];
  const run={samples:[sample,[0,0,391,30,192,0,0,0]]};
  ghost.render(run,p,true);
  assert.ok(ghost.pivot.visible&&ghost.rig.matrices.RightHand.elements[13]<1.4);
  assert.ok(before.equals(body.rig.matrices.RightHand));
  ghost.render(run,p,false);
  assert.ok(!ghost.pivot.visible);
});
