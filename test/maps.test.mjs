import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,tune,DT} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';
import {Recording} from '../src/ghost.js';
import {maps,offlineMaps,bearing,laps} from '../src/maps/catalog.js';
import {selectLevel,chapter,pass,stations,solids,decor,spawnFloor,heightAt,nearby,floorAt} from '../src/level.js';
import {runs} from '../src/maps/runs.js';
import {scenery} from '../src/maps/scenery.js';
import {lightAt,roomProbe} from '../src/lighting.js';
import {travel} from './routes.mjs';
import {unsupported} from './support.mjs';
import {options} from './map-lines.mjs';

test('a diagonal jump against the mail wall never plants feet inside the ramp',()=>{
  selectLevel('backrooms');
  const x=21.2565,z=-85.69;
  const support=nearby(x,z).find(o=>o.id==='post-outside'&&o.x0<x&&o.x1>x);
  const y=heightAt(support,x-tune.radius,z);
  const p=Object.assign(new Runner(),{x,y,z,floor:y,support,vx:-4.164,low:true,yaw:3.8591});
  for(let i=0;i<5;i++){
    p.tick({forward:1,jump:i===0,crouch:true});
    assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
    assert.ok(p.y>y&&!p.scramble);
  }
});

test('a diagonal descent onto the side of the school approach lands on the rising ramp',()=>{
  selectLevel('dream');
  const p=Object.assign(new Runner(),{x:-25.6655,y:3.3438,z:176.2072,
    vx:-4.45,vy:-11.17,vz:6.42,ground:false,coyote:0});
  assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
  p.tick({});
  assert.ok(p.ground&&p.hasClearance(p.x,p.z,p.y,p.h));
  assert.equal(p.support.id,'west-out');
  assert.ok(Math.abs(p.y-heightAt(p.support,p.x,p.z+tune.radius))<1e-6);
});

for(const id of Object.keys(runs)){
  test(id+' has a complete demonstration and distinct alternatives through real collision geometry',()=>{
    selectLevel(id);
    assert.equal(new Pilot().plan,runs[id]);
    const plans=[runs[id],...options[id]],times=[],endings=[];
    for(const plan of plans){
      let last=-Infinity;
      const capture=new Recording();
      const {p,events}=travel(plan,false,(p,step,bot)=>{
        capture.tick(p);
        if(!p.vault&&!p.scramble)assert.ok(p.hasClearance(p.x,p.z,p.y,p.h),'collision at input '+bot.i);
        const eye=p.y+p.eye+p.raise,sway=p.cameraLift-p.lean*.145;
        for(const amount of [0,.75,1])assert.ok(p.hasClearance(p.x,p.z,eye+sway*amount,.016),'camera at '+bot.i);
        assert.ok(p.time>=last);last=p.time;
      });
      assert.ok(p.complete&&p.started&&p.time>10&&p.time<110);
      assert.equal(p.falls,0);
      assert.equal(events.filter(e=>e==='finish').length,1);
      assert.ok(!events.includes('bump'),id+' has an avoidable stop');
      assert.equal(p.cp,stations.length-1);
      assert.equal(p.splits.length,stations.length);
      assert.equal(p.splits.at(-1),p.time);
      assert.ok(p.splits.every((t,i,a)=>!i||t>=a[i-1]));
      assert.ok(Math.abs(p.x-chapter.gate[0])<chapter.gate[3]);
      assert.ok(Math.abs(p.z-p.circuitSign*chapter.gate[2])<1.9);
      assert.ok(p.peak>tune.ground);
      if(plan===plans[0]){
        for(const kind of ['wall','kick','vault','slide','jump'])assert.ok(events.includes(kind),id+' '+kind);
        assert.ok(p.peak>=tune.wallBase);
      }
      if(id==='loop'){
        assert.equal(pass,plan===plans[0]?3:4);
        assert.equal(events.filter(e=>e==='lap').length,laps);
        assert.deepEqual([...new Set(capture.samples.map(s=>s[8]))],[0,100,200,300]);
      }else assert.equal(events.includes('lap'),false);
      endings.push(Math.round(p.travelled));times.push(p.time);
    }
    assert.ok(Math.max(...times)-Math.min(...times)>1);
    assert.ok(new Set(endings).size>1);
    if(id!=='loop')assert.ok(times.at(-1)<Math.min(...times.slice(0,-1)),'a practised line should save time');
  });
  test(id+' the inside shoulder catches an uninterrupted wall run and leaves a way out',()=>{
    selectLevel(id);
    const bot=new Pilot();
    let first=null,climbAt=null,slipAt=null;
    const p=new Runner(e=>{if(e==='wall'&&!first)first=p.wall});
    for(let i=0;i<12/DT;i++){
      if(first){
        p.yaw=Math.atan2(first.tx,first.tz);
        p.tick({forward:1});
        if(p.scramble?.held){
          climbAt??=p.wallTime;
          if(p.action==='slip')slipAt??=p.wallTime;
        }
      }else p.tick(bot.drive(p));
    }
    assert.ok(first);
    const forward=first.other;
    const wall=nearby(p.x,p.z).find(b=>b.stop&&Math.abs(b[forward+'0']-p[forward]-tune.radius)<.01);
    assert.ok(wall,chapter.id);
    assert.ok(p.speed<.01&&!p.complete);
    // The perpendicular stop shares the run's age. Holding W all the
    // way down the obstruction must land on the recovery floor only once.
    assert.ok(climbAt>.9&&climbAt<tune.climbTime);
    assert.ok(slipAt>=tune.climbTime&&slipAt<=tune.climbTime+DT);
    assert.ok(p.ground&&!p.scramble&&p.falls===0);
    // Slide sideways out of the stopped channel and go past the same face.
    const start=p[forward],strafe=first.side<0?1:-1;
    for(let j=0;j<44;j++)p.tick({strafe});
    for(let j=0;j<40;j++)p.tick({forward:1});
    assert.ok(p[forward]>start+2&&p.falls===0);
  });
}
test('a downhill slide clears the pool overhang while eye height eases below one metre',()=>{
  selectLevel('pool');
  const p=Object.assign(new Runner(),{
    x:11.698,z:140.046,y:3.094,eye:1.05,low:true,slide:.8
  });
  assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
  p.updateView();
  for(const gain of [0,.75,1]){
    const y=p.y+p.eye+p.raise+gain*p.cameraLift;
    assert.ok(p.hasClearance(p.x,p.z,y,.016));
  }
});

test('holding W into a square corner cannot alternate wall plants or recharge lift',()=>{
  selectLevel('pool');
  // Approach both faces of the left and right baffles, then look into the
  // joint. Both wall traces hit, but neither tangent leads out of the corner.
  for(const [side,dir,stop] of [[-1,1,44],[1,1,56.5],[-1,-1,45.26],[1,-1,57.76]]){
    for(const angle of [32,45,58]){
      const events=[];
      const p=Object.assign(new Runner(e=>events.push(e)),{
        x:side*2.37,z:stop-dir*3,y:3,vz:dir*12,yaw:dir>0?0:Math.PI,ground:false,coyote:0
      });
      const held={forward:1,align:true};
      for(let i=0;i<10;i++)p.tick(held);
      assert.equal(p.action,'wall');
      const reward=p.bonus;
      p.yaw=Math.atan2(side*Math.sin(angle*Math.PI/180),dir*Math.cos(angle*Math.PI/180));
      for(let i=0;i<30&&p.wall;i++)p.tick(held);
      assert.ok(!p.wall&&!p.ground);
      assert.ok(Math.abs(p.z-stop+dir*tune.radius)<1e-6);
      const x=p.x,z=p.z;
      for(let i=0;i<120&&!p.ground;i++){
        const vy=p.vy;
        p.tick(held);
        if(p.ground)break;
        assert.ok(Math.hypot(p.x-x,p.z-z)<1e-6);
        assert.ok(p.vy<vy&&Math.abs(p.impact)<.05);
        assert.equal(p.bonus,reward);
      }
      assert.ok(p.ground);
      assert.equal(events.filter(e=>e==='wall').length,1);
      assert.equal(events.filter(e=>e==='land').length,1);
    }
  }
});

test('turning out of a blocked corner can immediately run back along the open tangent',()=>{
  selectLevel('pool');
  const p=Object.assign(new Runner(),{x:-2.37,z:41,y:3,vz:12,ground:false,coyote:0});
  for(let i=0;i<30;i++){
    if(i===10)p.yaw=-Math.PI/4;
    p.tick({forward:1});
  }
  assert.equal(p.action,'air');
  p.yaw=Math.PI;
  p.tick({forward:1});
  assert.equal(p.wall?.body.id,'sluice-L');
  assert.ok(p.vz<0);
  p.tick({forward:1,jump:true});
  assert.ok(!p.wall&&p.vz<0&&p.vy>0);
});

test('pool timing matters at both ends of the divider',()=>{
  selectLevel('pool');
  const trial=where=>{
    const plan=runs.pool.map(v=>v.slice());plan[5][1]=where;
    const bot=new Pilot(plan);
    const faces=[];
    let low=Infinity;
    const p=new Runner(e=>{if(e==='wall')faces.push(p.wall.body.id)});
    for(let i=0;i<1100&&p.z<74;i++){
      p.tick(bot.drive(p));if(p.z>=46)low=Math.min(low,p.speed);
    }
    return {faces,low,z:p.z};
  };
  for(const z of [49.25,49.5,50,50.5,51,51.5,52,52.25,52.5,52.75]){
    const r=trial(z);
    assert.ok(r.low>13&&r.z>=74);
    assert.deepEqual(r.faces.slice(0,4),['sluice-L','sluice-R','sluice-L','sluice-R']);
  }
  assert.ok(trial(47).low<10);
  assert.ok(trial(53).low<10);
  assert.ok(trial(53.7).low<10);
});
test('laps preserve momentum, position and view with no exit until the third crossing',()=>{
  selectLevel('loop');
  const p=new Runner(),demo=new Pilot(),layouts=[];
  const state=()=>solids.filter(o=>o.stop||o.divider).map(o=>[o.x,o.z,o.stop]).join('|');
  layouts.push(state());
  assert.ok(!decor.some(d=>d.type==='portal'));
  while(!p.complete&&p.time<96){
    const input=demo.drive(p),{x,z,yaw,speed,lap}=p;
    p.tick(input);
    if(lap===p.lap)continue;
    assert.equal(p.lap,lap+1);layouts.push(state());
    assert.ok(Math.hypot(p.x-x,p.z-z)<.17&&Math.abs(speed-p.speed)<.05&&Math.abs(yaw-p.yaw)<.001);
    assert.equal(decor.some(d=>d.type==='portal'),lap===2);
    assert.equal(p.safe.body,spawnFloor);
  }
  assert.equal(new Set(layouts).size,4);
  assert.ok(p.complete);p.newRun();
  assert.equal(p.lap,0);assert.equal(pass,0);
  assert.deepEqual(p.splits,[0]);assert.equal(p.time,0);
  assert.ok(!decor.some(d=>d.type==='portal'));
});
test('the loop cannot be completed by oscillating at the seam or crossing the centre',()=>{
  selectLevel('loop');
  const p=new Runner();
  for(let i=0;i<18;i++)for(let t=0;t<96;t++)p.tick({forward:t<48?1:-1});
  assert.equal(p.lap,0);assert.ok(Math.abs(p.winding)<.42);
  p.newRun();
  for(let i=0;i<600;i++)p.tick({strafe:1,jump:i===42});
  assert.ok(p.x<7.2&&p.lap===0);
  assert.ok(bearing(chapter,p).every(Number.isFinite));
});
test('recover, restart and changing maps cannot leak the active ring or save inside a new obstacle',()=>{
  selectLevel('loop');
  const p=new Runner(),bot=new Pilot();
  while(p.time<42)p.tick(bot.drive(p));
  assert.equal(p.lap,1);
  const safe=p.safe,t=p.time;
  p.recover();while(p.respawning)p.tick({});
  assert.ok(p.time>t&&p.lap===1&&pass===1&&p.safe.body===safe.body);
  assert.ok(p.hasClearance(p.x,p.z,p.y,p.h)&&solids.includes(p.support));
  assert.ok(Math.abs(p.winding-safe.winding)<.001);
  for(const id of ['city','backrooms','dream','loop','pool','city']){
    selectLevel(id);p.newRun();
    assert.equal(pass,0);assert.equal(chapter.id,id);
    assert.ok(solids.includes(p.support)&&heightAt(p.support,0,0)===0);
    assert.ok(p.hasClearance(0,0,0,tune.height));
  }
});
test('playable and archived chapters have lit, finite geometry and a single reachable origin',()=>{
  for(const {id} of [...maps,...offlineMaps].filter(m=>m.id!=='city')){
    for(let stage=0;stage<(id==='loop'?5:1);stage++){
      selectLevel(id,stage);
      let count=0;
      function inspect(b){
        assert.equal(b.p.length,b.n.length);
        assert.equal(b.uv.length*3,b.p.length*2);
        assert.ok(['p','n','uv','c'].every(k=>b[k].every(Number.isFinite)));
        assert.ok(b.idx.every(i=>i>=0&&i*3<b.p.length));
        count+=b.idx.length/3;
      }
      const {atlas,water,fixtures}=scenery(inspect,()=>{});
      if(id==='backrooms'||id==='loop'){
        const probe=roomProbe(fixtures,id==='loop');
        const raisedHall=id==='loop'&&stage===2;
        const checks=id==='loop'?[[0,1.6,0],[64,raisedHall?4.4:1.6,0]]:[[0,1.6,0],[51,3,-68],[-10,1,-97]];
        for(const xyz of checks){
          const [air,lamp,cold]=lightAt(probe,...xyz);
          assert.ok(air>=0&&air<.2&&lamp>0&&lamp<1,`${id} stage ${stage} at ${xyz}`);
          assert.equal(cold,id==='loop');
        }
        // The third lap adds a landing at y=2.8. The tubes illuminate its
        // upper face, while the passage under it receives only ambient light.
        if(raisedHall){
          const [air,lamp]=lightAt(probe,64,1.6,0);
          assert.equal(lamp,0);
          assert.ok(air>0&&air<lightAt(probe,64,4.4,0)[0]);
        }
      }
      assert.equal(!!water,['pool','strand'].includes(id),id+' water');
      if(water)inspect(water);
      assert.ok(count>500&&count<160000);
      assert.ok(atlas.image.data.some(t=>t>0));atlas.dispose();
    }
  }
});

// A miss should cost speed, not require a restart. Begin on the low floor
// directly below a planned wall transfer, then use movement and steering only.
for(const [id,height,plan] of [
  ['pool',0,[[-2.1,43,-1.21],[1.92,43],[1.92,50.4],[-1.9,54.5],[-1.96,59],[1.7,65],[1.9,76],[1.9,82]]],
  ['dream',6,[[1.9,218,-4.4],[-2.84,218],[-2.92,224.3],[-5,224.3],[-13.6,224.3],[-13.6,230],[-13.6,261]]],
  ['dream',-3,[[-2,63,-7.2],[1.7,63],[1.8,68],[-1.8,73],[-1.8,81],[1.8,86],[1.8,95],[1.8,106]]],
  ['backrooms',0,[[-2,41,-2.4],[1.61,41],[1.8,46],[-1.66,51],[-1.68,61],[-1.6,69]]],
  ['backrooms',4.7,[[74,-70,-2.4],[74,-66.3],[66,-66],[62,-70],[50,-70],[47.5,-66],[38,-66],[34,-70],[28,-70],[11,-68],[4,-68],[4,-50]]],
]){
  test(id+' recovers from the low floor at '+plan[0].slice(0,2).join('/')+' without jumping',()=>{
    selectLevel(id);
    const [x,z,h]=plan[0];
    const ground=floorAt(x,h,z);
    const yaw=Math.atan2(plan[1][0]-x,plan[1][1]-z);
    const events=[],p=new Runner(e=>events.push(e)),bot=new Pilot(plan);
    p.safe={x,y:heightAt(ground,x,z),z,body:ground,yaw};
    p.spawn();
    const [endX,endZ]=plan.at(-1);
    for(let i=0;i<1800;i++){
      const input=bot.drive(p);
      p.tick({forward:input.forward,strafe:input.strafe});
      if(Math.hypot(p.x-endX,p.z-endZ)<.5)break;
    }
    assert.ok(Math.hypot(p.x-endX,p.z-endZ)<.5);
    assert.ok(Math.abs(p.y-height)<.02&&p.ground);
    assert.equal(p.falls,0);
    for(const kind of ['bump','vault','jump','wall','climb'])assert.ok(!events.includes(kind));
  });
}
test('the white door above reception cannot trigger from the lobby below it',()=>{
  selectLevel('backrooms');
  const p=new Runner();
  Object.assign(p,{z:18,x:0,y:0});p.progress(0,17.9);
  assert.equal(p.complete,false);assert.equal(p.cp,0);
  assert.equal(bearing(chapter,p)[2],'档案室');
  Object.assign(p,{z:18,x:0,y:4.7});p.progress(0,17.9);
  assert.ok(p.complete);
  assert.deepEqual(bearing(chapter,p),[0,18]);
});

// Ignore the swing's ropes and braces (drawn as beams) and allow offshore
// columns to have their own foundations. Every other obstacle must connect
// to an architectural mass, even if it is approached from underneath.
test('no disconnected platforms in the four chapters or the returning halls',()=>{
  for(const id of Object.keys(runs))for(let i=0;i<(id==='loop'?5:1);i++){
    selectLevel(id,i);
    const loose=unsupported(solids,o=>o===spawnFloor||id==='pool'&&o.base===-25);
    assert.deepEqual(loose,id==='dream'?['top-bar','seat','seat','top-bar','seat','seat']:[],id);
  }
});
