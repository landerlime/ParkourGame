import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {model,testBody} from './character.mjs';
import {Runner,DT} from '../src/physics.js';
import {selectLevel,solids} from '../src/level.js';
import {Recording} from '../src/ghost.js';

const forward={forward:1};
const cam=new PerspectiveCamera(88,16/9,.024,5);
function pose(body,p,dt,roll=.17,bob=.04){
  cam.position.set(p.x,p.y+p.eye+bob,-p.z);
  cam.rotation.set(p.pitch,-p.yaw,roll,'YXZ');
  cam.updateMatrixWorld();
  body.prepare(cam,p,dt,{limbs:true,motion:.75},0);
}
function run(x){
  const p=Object.assign(new Runner(),{x,y:22,z:80,ground:false,coyote:0,vz:9.5});
  for(let j=0;j<35;j++)p.tick(forward);
  return p;
}
function climb(ledge=false,steps=40){
  const p=Object.assign(new Runner(),ledge?{x:-2,z:136.69,y:2.7,floor:2.7}:{x:-.89,z:13,yaw:-Math.PI/2});
  p.tick({jump:true});
  for(let j=0;j<steps;j++)p.tick(forward);
  return p;
}

// Compare every joint in world space, including rotations, under exactly
// the same physics state with a different look direction and camera bob.
function independent(p){
  const body=testBody();
  const matrices=()=>body.rig.names.map(k=>body.rig.matrices[k].clone().premultiply(cam.matrixWorld));
  cam.aspect=16/9;
  pose(body,p,.6);
  assert.ok(body.attached.visible);
  const start=matrices();
  const yaw=p.yaw;
  for(const turn of [-1.36,.38,1.41]){
    p.yaw=yaw+turn;p.pitch=-1.54+Math.abs(turn);
    cam.aspect=.56;
    pose(body,p,0,-.31,-.07);
    matrices().forEach((m,i)=>assert.ok(m.elements.every((v,j)=>Math.abs(v-start[i].elements[j])<1e-8),
      p.action+' '+body.rig.names[i]));
  }
}
test('looking around cannot drag the skeleton along the wall or across a ledge',()=>{
  const ledge=climb(true,76);
  assert.equal(ledge.action,'mantle');
  for(const p of [run(-12.02),run(11.92),climb(),ledge])independent(p);
});

const {position}=model.parts.wall.attributes;
const indices=[...new Set(model.parts.wall.index.array)];
const hands=indices.filter(i=>Math.abs(position.getX(i))>.66);
const feet=indices.filter(i=>position.getY(i)<.13);
const pt=new Vector3();
function clearance(body,list,dist,side=0){
  let gap=Infinity;
  for(const i of list){
    if(position.getX(i)*side<0)continue;
    body.attached.getVertexPosition(i,pt).applyMatrix4(cam.matrixWorld);
    gap=Math.min(gap,dist(pt));
  }
  return gap;
}
function planted(gap){assert.ok(gap>=0&&gap<.017,'skin clearance '+gap)}
function checkRun(body,p){
  const {ix,iz,body:b,side,face}=p.wall;
  const dist=v=>b.cut?b.cut.face-ix*v.x+iz*v.z:ix?(face-v.x)*ix:(face+v.z)*iz;
  planted(clearance(body,hands,dist,side));
  assert.ok(clearance(body,feet,dist,side)>=0);
  assert.ok(clearance(body,hands,dist,-side)>.16);
}

test('the active palm follows either wall, then changes hands when the run reverses',()=>{
  for(const x of [11.92,-12.02]){
    const p=run(x),body=testBody();
    const side=p.wall.side;
    pose(body,p,.45);
    checkRun(body,p);
    p.yaw=Math.PI;
    for(let i=0;i<29;i++){
      p.tick(forward);pose(body,p,DT);
    }
    assert.equal(p.wall.side,-side);
    checkRun(body,p);
    p.tick({jump:true,forward:1});pose(body,p,DT);
    assert.ok(!p.wall&&body.attached.visible);
    for(let i=0;i<20;i++){p.tick({});pose(body,p,DT)}
    assert.ok(!body.attached.visible);
  }
});

test('oblique faces use the diagonal surface for both the body and replay heading',()=>{
  selectLevel('strand');
  try{
    const b=solids.find(o=>o.id==='turn-cut');
    const {ix,iz}=b.cut;
    for(const side of [-1,1]){
      const yaw=Math.atan2(-iz*side,ix*side);
      const p=Object.assign(new Runner(),{x:b.x-.32*ix,z:b.z-.32*iz,y:6,yaw,lastYaw:yaw,
        coyote:0,ground:false,vx:-iz*12*side,vz:ix*12*side,vy:-33,fallPeak:39});
      p.tick(forward);
      assert.equal(p.wall.body,b);
      p.yaw+=.48;
      const body=testBody();
      pose(body,p,.6);
      checkRun(body,p);
      const tape=new Recording();
      tape.tick(p);
      assert.equal(tape.samples[0][3],Math.round(yaw*100));
      independent(p);
    }
  }finally{selectLevel('city')}
});

test('the palm contacts the new face after an inside corner, even with the camera turned past it',()=>{
  selectLevel('pool');
  try{
    const body=testBody(),p=Object.assign(new Runner(),{x:2.37,y:3,z:52.5,ground:false,coyote:0,vz:19});
    while(p.z<55.25){p.tick(forward);assert.ok(p.wall);pose(body,p,DT)}
    p.yaw=-105*Math.PI/180;
    for(let i=0;i<15;i++){p.tick(forward);pose(body,p,DT)}
    assert.equal(p.wall.body.id,'sluice-stop-56.5');
    checkRun(body,p);
  }finally{selectLevel('city')}
});

test('climb steps alternate while the planted palm and toes clear the surface',()=>{
  const body=testBody(),p=climb(false,0);
  const dist=v=>v.x-p.scramble.o.x1;
  const lead=new Set();
  for(let j=0;j<96;j++){
    p.tick(forward);pose(body,p,DT);
    const hand=clearance(body,hands,dist);
    assert.ok(hand>=0);
    if(j<19)continue;
    planted(hand);
    planted(clearance(body,feet,dist));
    const world=key=>new Vector3().setFromMatrixPosition(body.rig.matrices[key]).applyMatrix4(cam.matrixWorld);
    const height=world('RightFoot').y-world('LeftFoot').y;
    if(Math.abs(height)>.15)lead.add(Math.sign(height));
  }
  assert.equal(lead.size,2);
});

test('a high pull-over tucks the feet until both soles clear the concrete lip',()=>{
  const body=testBody(),p=climb(true,52);
  let checked=0;
  for(let j=0;j<55;j++){
    p.tick(forward);pose(body,p,DT);
    if(p.action!=='mantle')continue;
    const b=p.vault.body;
    assert.ok(clearance(body,feet,v=>Math.max(v.y-b.top,v.z+b.z0))>=0);
    checked++;
  }
  assert.ok(checked>20);
});
