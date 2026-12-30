import test from 'node:test';
import assert from 'node:assert/strict';
import {DoubleSide,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {Batch} from '../src/geometry.js';
import {selectLevel,solids,heightAt,chapter,floorAt} from '../src/level.js';
import {Runner,DT,tune} from '../src/physics.js';
import {Controls} from '../src/input.js';
import {plungeOpacity} from '../src/interface.js';
import {surroundings} from '../src/maps/surroundings.js';
import {brokenEscalator} from '../src/maps/escalator.js';

const down=new Vector3(0,-1,0);

function missedJump(cp,x,z){
  const s=chapter.stages[cp],p=new Runner();
  p.cp=cp;
  p.safe={...s,body:floorAt(s.x,s.y,s.z)};
  p.spawn();
  Object.assign(p,{x,z,ground:false,support:null,started:true});
  for(let i=0;i<2/DT&&!p.respawning;i++)p.tick({});
  assert.equal(p.falls,1,s.name);
  return p;
}

test('百货任意进度都能跑进或跳进录像厅终点，跳过的安全台不补存档',()=>{
  selectLevel('mall');
  const [x,y,z]=chapter.gate;
  for(const cp of chapter.stages.keys())for(const ground of [false,true]){
    const events=[],p=new Runner(e=>events.push(e));
    const s=chapter.stages[cp],safe={...s,body:floorAt(s.x,s.y,s.z)};
    const splits=Array.from({length:cp+1},(_,i)=>i);
    Object.assign(p,{cp,safe,splits:splits.slice(),started:true,time:9,x,y:ground?y:y+1.6,z,
      ground,floor:y,support:ground?floorAt(x,y,z):null});
    p.tick({});
    p.tick({});
    assert.ok(p.complete&&p.cp===chapter.stages.length&&!p.falls);
    assert.equal(p.safe,safe);
    assert.deepEqual(p.splits,[...splits,...Array(chapter.stages.length-1-cp).fill(null),p.time]);
    assert.deepEqual(events.filter(e=>e==='split'||e==='finish'),['finish']);
  }
});

test('百货不存档从门外平台跳入录像厅，落地前即可通关',()=>{
  selectLevel('mall');
  const x=20,y=14,z=24.45,support=floorAt(x,y,z);
  assert.equal(support.id,'projector');
  const p=Object.assign(new Runner(),{x,y,z,ground:true,support,floor:y,yaw:Math.PI,vz:-14,started:true});
  for(let t=0;t<1.2/DT&&!p.complete;t++)p.tick({forward:1,jump:t===0});
  assert.ok(p.complete&&!p.ground&&p.y>y&&!p.falls);
  assert.ok(p.splits.slice(1,-1).every(t=>t===null));
});

test('百货在录像厅楼下、屋顶或终点圈外都不会通关',()=>{
  selectLevel('mall');
  for(const [x,y,z] of [[20,13,15],[20,20.9,15],[23,14,15]]){
    const p=Object.assign(new Runner(),{x,y,z,ground:false,support:null});
    p.progress(x,z);
    assert.ok(!p.complete&&p.cp===0);
  }
});

test('百货各段踏空后持续下落约 1.5 秒，再从本段安全台复活',()=>{
  selectLevel('mall');
  const gaps=[[0,-12],[80,-65],[140,-66],[176,-125],[123,-176],[93,-107],[95,0],[51,28]];
  for(const [cp,s] of chapter.stages.entries()){
    const p=missedJump(cp,...gaps[cp]);
    assert.ok(Math.abs(p.time-1.5)<.05&&s.y-p.y>28&&!p.ground,s.name);
    for(let i=0;i<.5/DT&&p.respawning;i++)p.tick({});
    assert.deepEqual([p.cp,p.x,p.y,p.z,p.falls],[cp,s.x,s.y,s.z,1]);
  }
});

test('从十墙飞接掉回下层跑道或卷帘顶时，落地即判失误',()=>{
  selectLevel('mall');
  for(const [x,z,id] of [[92.5,-65,'atrium'],[97,-66,'mall-gate-clocks']]){
    const p=missedJump(5,x,z);
    assert.ok(p.ground&&p.time<1.2);
    assert.equal(p.support?.id,id);
    const y=p.y;
    p.tick({});
    assert.equal(p.y,y);
    assert.equal(plungeOpacity(p),0);
  }
});

test('商场坠落时边下降边变暗，全黑后切回安全台再逐渐亮起',()=>{
  selectLevel('mall');
  const p=new Runner();
  for(let i=0;i<6/DT&&!p.respawning;i++)p.tick({forward:1});
  let shade=plungeOpacity(p);
  assert.ok(p.respawning&&shade>0&&shade<1);
  const y0=p.y;
  let blackAt=null;
  while(p.respawning){
    const {x,y,z,vx,vy,vz}=p;
    p.tick({jump:true,strafe:1});
    if(!p.respawning)break;
    assert.equal(p.vy,vy-tune.gravity*DT);
    assert.deepEqual([p.x,p.y,p.z],[x+vx*DT,y+p.vy*DT,z+vz*DT]);
    const next=plungeOpacity(p);
    assert.ok(next>=shade&&next<=1);
    if(next===1)blackAt??=p.y;
    shade=next;
  }
  assert.ok(blackAt!=null&&y0-blackAt>8);
  assert.deepEqual([p.y,p.falls,shade,plungeOpacity(p)],[0,1,1,1]);
  for(let i=0;i<.35/DT;i++){
    p.tick({});
    const next=plungeOpacity(p);
    assert.ok(next<=shade);
    if(i===18)assert.ok(next>0&&next<1);
    shade=next;
  }
  assert.equal(shade,0);
});

test('商场坠落途中按 F 不会提前复活或中断下落',()=>{
  selectLevel('mall');
  const p=Object.assign(new Runner(),{y:-10,vy:-20,ground:false});
  const input=Object.assign(Object.create(Controls.prototype),{
    keys:new Set(),page:{player:p,playable:()=>true,inMenu:()=>false}
  });
  input.down({code:'KeyF',repeat:false,preventDefault(){}});
  p.tick({});
  assert.ok(p.y< -10);
  assert.equal(p.falls,0);
  assert.equal(p.respawning,0);
});

function inspect(batch,check){
  const mesh=batch.mesh(new MeshBasicMaterial({side:DoubleSide}),'Mall');
  try{
    check((x,y,z)=>new Raycaster(new Vector3(x,y,-z),down).intersectObject(mesh));
  }finally{
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
}

test('商场的井道贯通入口、两座中庭和售票走廊，楼下的回廊和扶梯只作布景',()=>{
  selectLevel('mall');
  const b=new Batch(),before=solids.slice();
  surroundings(b,{},()=>{});
  assert.deepEqual(solids,before);
  inspect(b,ray=>{
    for(const [x,z] of [[0,-12],[80,-65],[140,-66],[176,-125],[93,-107],[51,28]]){
      assert.equal(ray(x,0,z).length,0,'井道被封闭 '+[x,z]);
    }
    const floors=new Set(ray(-9,0,-12).map(h=>Math.round(h.point.y)));
    assert.ok(floors.size>=10&&Math.min(...floors)<-80);
    const steps=ray(-2.65,0,-15).filter(h=>b.c[h.face.a*4+3]===48);
    assert.ok(steps.length>=8&&steps.some(h=>h.point.y< -60));
  });
});

test('停运扶梯的六段踏面与斜坡碰撞体齐平，扶手和梳齿板不越过断口',()=>{
  selectLevel('mall');
  const runs=solids.filter(s=>s.slope&&s.skin==='metal');
  assert.equal(runs.length,6);
  for(const s of runs){
    const b=new Batch(),alongX=s.slope.side;
    brokenEscalator(b,s);
    for(let i=0;i<b.p.length;i+=3){
      const pos=alongX?b.p[i]:-b.p[i+2];
      assert.ok(pos>=(alongX?s.x0:s.z0)-1e-6&&pos<=(alongX?s.x1:s.z1)+1e-6,s.id);
    }
    inspect(b,ray=>{
      for(let i=0;i<=100;i++){
        const t=.0001+i*.009998;
        const x=alongX?s.x0+t*s.width:s.x;
        const z=alongX?s.z:s.z0+t*s.depth;
        const hit=ray(x,s.top+1,z)[0];
        const tolerance=(i===0||i===100) ? .001 : .073;
        assert.ok(hit&&Math.abs(hit.point.y-heightAt(s,x,z))<tolerance,s.id);
      }
    });
  }
});
