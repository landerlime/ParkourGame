import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT} from '../src/physics.js';
import {Controls} from '../src/input.js';
import {selectLevel,chapter,floorAt,solids} from '../src/level.js';
import {Pilot} from '../src/pilot.js';
import {napSections} from './nap-line.mjs';
import {airSections,campusAir,campusMixes} from './nap-air.mjs';
import {afterSections,afterFast,afterCut,aroundBell} from './nap-after.mjs';
import {MallPilot} from './mall-line.mjs';
import {sightline} from './sightline.mjs';

test('游玩和暂停时忽略 F，R 回检查点，G 重新开始',()=>{
  for(const id of ['nap','mall','summer','strand','pool']){
    selectLevel(id);
    const player=new Runner();
    for(const modal of [null,'pause']){
      let starts=0,returns=0;
      const page={player,modal,playable:()=>!modal,inMenu:()=>false,
        returnToCheckpoint:()=>returns++,
        resume:()=>assert.fail('F 不应解除暂停'),start:()=>starts++};
      const input=Object.assign(Object.create(Controls.prototype),{keys:new Set(),page});
      for(const repeat of [false,true]){
        input.down({code:'KeyF',repeat,preventDefault:()=>assert.fail('不应拦截 F')});
      }
      assert.equal(player.falls,0);
      assert.equal(starts,0);
      input.down({code:'KeyR',repeat:false,preventDefault(){}});
      input.down({code:'KeyR',repeat:true,preventDefault(){}});
      assert.equal(returns,1);
      assert.equal(starts,0);
      input.down({code:'KeyG',repeat:false,preventDefault(){}});
      assert.equal(starts,1);
    }
  }
});

const campus=[...napSections,...afterSections];
function pilot(i){
  const {x,z}=chapter.stages[i];
  return chapter.id==='mall'?new MallPilot(i):new Pilot([[x,z],...campus.slice(i).flat()]);
}

function checkRespawn(p){
  const cp=p.cp,time=p.time,falls=p.falls;
  Object.assign(p,{x:-150,z:200,y:chapter.stages[cp].kill-1,ground:false,support:null});
  p.tick({});
  for(let i=0;i<.5/DT&&p.respawning;i++)p.tick({});
  assert.equal(p.falls,falls+1);
  assert.equal(p.cp,cp);
  assert.ok(p.time>time);
  const {x,y,z,yaw}=chapter.stages[cp];
  assert.deepEqual([p.x,p.y,p.z,p.yaw,p.speed],[x,y,z,yaw,0]);
  assert.equal(p.support,floorAt(x,y,z));
  assert.ok(p.ground&&p.hasClearance(p.x,p.z,p.y,p.h));
}
for(const id of ['nap','mall']){
  for(const cold of [false,true])test(id+(cold?' 逐个安全台归零再起跑':' 全程不断线，检查镜头和加速收益'),()=>{
    selectLevel(id);
    const count=id==='nap'?10:8;
    assert.equal(chapter.stages.length,count);
    assert.equal(chapter.hints.length,count);
    const check=cold?null:sightline(),splits=[],walls=Array(count).fill(0),hops=Array(count).fill(0);
    const p=new Runner((e,i)=>{
      if(e==='split')splits.push(i);
      if(e==='wall')walls[p.cp]++;
    });
    let bot=pilot(0);
    if(cold)checkRespawn(p);
    for(let t=0;t<115/DT&&!p.complete;t++){
      const cp=p.cp,b=p.bonus;
      p.tick(bot.drive(p));
      if(p.bonus!==b&&p.bonus?.action==='jump')hops[cp]++;
      if(!p.scramble&&!p.vault)assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
      assert.equal(p.respawning,0,'意外坠落 '+cp);
      check?.(p);
      if(cold&&p.cp!==cp&&!p.complete){checkRespawn(p);bot=pilot(p.cp)}
    }
    assert.ok(p.complete);
    assert.equal(p.cp,count);
    assert.deepEqual(splits,Array.from({length:count-1},(_,i)=>i+1));
    assert.ok(p.splits.length===count+1&&p.splits.slice(1).every((s,i)=>s>p.splits[i]));
    assert.ok(p.peak>21);
    if(!cold)assert.ok(p.travelled>(id==='nap'?875:700));
    if(id==='nap'){
      assert.ok(walls[6]>=4);
      assert.ok(hops[6]>=8);
    }else assert.ok(walls[5]>=10);
    p.newRun();
    assert.deepEqual([p.cp,p.time,p.falls,p.complete,p.x,p.y,p.z,p.yaw],[0,0,0,false,0,0,0,chapter.stages[0].yaw]);
  });
}

for(const id of ['nap','mall','station','shift','dusk','monument']){
  test(id+' 实际落地可跳级，折返不降级，手动返回和失足均从新点复活',()=>{
    selectLevel(id);
    for(let i=2;i<chapter.stages.length;i++){
      const splits=[];
      const p=new Runner((e,n)=>{if(e==='split')splits.push(n)});
      const contact=({x,y,z},ground)=>{
        Object.assign(p,{x,y,z,ground,support:floorAt(x,y,z),started:true,time:5});
        p.progress(x,z);
      };
      const stage=chapter.stages[i];
      contact(stage,false);
      assert.equal(p.cp,0);
      contact(stage,true);
      assert.equal(p.cp,i);
      assert.ok(!p.complete);
      assert.deepEqual(p.splits,[0,...Array(i-1).fill(null),5]);
      const safe=p.safe;
      contact(stage,true);
      contact(chapter.stages[i-1],true);
      assert.equal(p.safe,safe);
      assert.deepEqual(splits,[i]);
      p.returnToCheckpoint();
      for(let j=0;j<.5/DT&&p.respawning;j++)p.tick({});
      assert.deepEqual([p.cp,p.x,p.y,p.z,p.yaw,p.falls],[i,stage.x,stage.y,stage.z,stage.yaw,0]);
      checkRespawn(p);
      p.newRun();
      assert.equal(p.cp,0);
      assert.deepEqual(p.splits,[0]);
    }
  });
}

function campusRun(start,points,to=campus.length){
  selectLevel('nap');
  const s=chapter.stages[start];
  let kicks=0;
  const walls=[],sections=[];
  const p=new Runner(e=>{
    if(e==='wall'){walls.push(p.wall.body.id);sections.push(p.cp)}
    if(e==='kick')kicks++;
  });
  if(start){
    p.cp=start;
    p.safe={...s,body:floorAt(s.x,s.y,s.z)};
    p.spawn();
  }
  const check=sightline(),bot=new Pilot([[s.x,s.z],...points]);
  for(let n=0;n<95/DT&&p.cp<to;n++){
    p.tick(bot.drive(p));
    assert.equal(p.falls,0,'意外掉落 '+p.cp);
    if(!p.vault&&!p.scramble)assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
    check(p);
  }
  assert.equal(p.cp,to);
  assert.equal(p.complete,to===campus.length);
  return {p,kicks,walls,sections};
}
test('午睡全程换墙，不改速度或位置通过十个路段',()=>{
  const {p,kicks,walls,sections}=campusRun(0,[...campusAir,...afterFast.flat()]);
  assert.equal(new Set(sections).size,10);
  assert.equal(walls.filter((_,i)=>sections[i]===0).length,4);
  assert.ok(walls.length>=67&&kicks>=26&&p.peak>=29&&p.splits[8]<44&&p.time<55);
  assert.equal(new Set(walls.filter(id=>id.startsWith('wind-'))).size,17);
  assert.ok(walls.includes('music-4'));
});
test('起跑区左右各两面断墙，蹬跳两次接回左侧',()=>{
  selectLevel('nap');
  const screens=solids.filter(b=>b.id.startsWith('screen-lane-')).sort((a,b)=>a.z0-b.z0);
  assert.deepEqual(screens.map(b=>Math.sign(b.x)),[-1,1,1,-1]);
  assert.equal(solids.filter(b=>b.id==='screen-cap').length,4);
  const {walls,kicks}=campusRun(0,[...airSections[0],...airSections[1].slice(0,2)],1);
  assert.deepEqual(walls,screens.map(b=>b.id));
  assert.equal(kicks,2);
});
test('所有复活点都能从静止走换墙近路',()=>{
  for(const [i,line] of [...airSections,...afterFast].entries()){
    const lookAhead=campus[i+1]?.slice(0,2)??[];
    const {walls}=campusRun(i,[...line,...lookAhead],i+1);
    assert.ok(walls.length>=[4,6,8,4,4,6,17,8,5,8][i],i+' '+walls.join(' '));
  }
});
for(const [name,...parts] of campusMixes)test(name,()=>{
  const {p}=campusRun(0,[...parts,...afterSections].flat());
  assert.ok(p.splits[8]<59&&p.time<76);
});
test('从花坛中路斜跳到校门低台后能立刻换到外廊',()=>{
  const {p}=campusRun(0,[...napSections.slice(0,3).flat(),...airSections[3],...napSections[4]],4);
  assert.equal(p.safe.body.id,'window-seat');
});
test('从考点楼顶朝琴房前白砖平台正跳或斜跳，都会被教学楼挡住',()=>{
  selectLevel('nap');
  const roof=floorAt(22,10.65,60),landing=floorAt(34.57,6,60.14);
  assert.equal(roof.id,'school-building');
  assert.equal(landing.id,'turn');
  const x=roof.x1-.1,y=roof.top;
  for(const z of [39,49,55,60,65,71,75])for(const target of [55.5,60,64.5]){
    const yaw=Math.atan2(landing.x0-x,target-z);
    for(const speed of [9.5,13,29]){
      const p=Object.assign(new Runner(),{x,y,z,yaw,lastYaw:yaw,floor:y,support:roof,
        vx:speed*Math.sin(yaw),vz:speed*Math.cos(yaw)});
      for(let i=0;i<1.8/DT;i++){
        p.tick({forward:1,jump:i===0});
        assert.ok(p.x<landing.x0);
      }
      assert.equal(p.falls,0);
    }
  }
});
test('十七墙连续跑中漏一次换边或末段蹬跳会错过悬空落点',()=>{
  selectLevel('nap');
  const s=chapter.stages[6],line=airSections[6];
  for(const [i,step] of line.entries()){
    if(step[2]!=='k')continue;
    const bot=new Pilot([[s.x,s.z],...line.map((a,j)=>j===i?a.slice(0,2):a)]);
    const p=new Runner();
    p.cp=6;p.safe={...s,body:floorAt(s.x,s.y,s.z)};p.spawn();
    for(let frame=0;frame<20/DT&&!p.falls&&p.cp===6;frame++)p.tick(bot.drive(p));
    assert.equal(p.cp,6);
    assert.equal(p.falls,1);
    for(let t=0;t<.5/DT;t++)p.tick({});
    assert.deepEqual([p.x,p.y,p.z,p.speed],[s.x,s.y,s.z,0]);
  }
});

test('从裁判席内切，斜墙可以接到末段断墙',()=>{
  const {walls,p}=campusRun(8,afterCut.flat());
  assert.ok(walls.includes('corner-screen')&&walls.includes('parapet'));
  assert.ok(p.time-p.splits.at(-2)<7.5);
});

test('电铃下滑铲和绕铃起步都能交替蹬墙，带速落上高处红跑道',()=>{
  for(const [route,count] of [[afterSections[0],7],[afterFast[0],8],[aroundBell,8]]){
    const {p,walls,kicks}=campusRun(8,route,9);
    assert.equal(kicks,count);
    assert.deepEqual(walls,['board-bank','board-bank','pitch-wall',...Array(count-3).fill('board-bank')]);
    assert.equal(p.support.id,'referee');
    assert.equal(p.y,chapter.stages[8].y+15);
    assert.ok(p.speed>12);
  }
});

test('教室里漏掉第二蹬可爬上窗沿补救，再从悬墙接回红跑道',()=>{
  const [path]=afterSections,second=path.filter(step=>step[2]==='k')[1];
  // Stay on the second wall a little longer to face the lowered sill.
  const {p,walls}=campusRun(8,path.map(step=>step===second?[132.4,step[1]]:step),9);
  assert.ok(walls.includes('pitch-wall'));
  assert.equal(p.support.id,'referee');
});

test('直跳或漏掉窗外的蹬墙会跌回球场或飞出边线，坠入云海后回到教室',()=>{
  selectLevel('nap');
  const s=chapter.stages[8],route=afterSections[0];
  const straight=[route[0],[132.5,61,'j'],[168,61]];
  const misses=route.filter(a=>a[2]==='k').slice(3);
  for(const step of [null,...misses]){
    const path=step?route.map(a=>a===step?a.slice(0,2):a):straight;
    // A late approach can now land on the referee deck without the last
    // kick. Leave the preceding wall earlier to test the out-of-bounds fall.
    if(step===misses.at(-1)){
      path[path.indexOf(misses.at(-2))]=[148.6,63.27,'k'];
      path[path.length-2]=[167,60.5];
    }
    const p=new Runner(),bot=new Pilot([[s.x,s.z],...path]);
    p.cp=8;p.safe={...s,body:floorAt(s.x,s.y,s.z)};p.spawn();
    for(let n=0;n<8/DT&&p.y>=4&&p.support?.id!=='football-field';n++)p.tick(bot.drive(p));
    if(step===misses.at(-1))assert.ok(p.x>175&&p.y<4&&!p.ground);
    else assert.equal(p.support?.id,'football-field');
    assert.equal(p.cp,8);
    assert.equal(p.falls,0);
    checkRespawn(p);
  }
});

test('校园落到课桌可跳级存档，落在普通草地和楼顶不会改变进度',()=>{
  selectLevel('nap');
  assert.ok(!solids.some(b=>b.id.startsWith('nap-out-')));
  for(const [x,z,top,id] of [[155.5,59.5,4,'football-field'],[139,39,4,'football-field'],
    [16,26,-3,'west-yard'],[96,86,-3,'north-yard'],[22,49,10.65,'school-building'],
    [108,63.18,9.00016,'classroom-desk'],[-31,-51,-9,'horizon-island']]){
    const p=Object.assign(new Runner(),{x,y:top+2,z,support:null,ground:false,cp:6});
    for(let i=0;i<1/DT;i++)p.tick({});
    assert.equal(p.support?.id,id);
    assert.ok(p.ground&&Math.abs(p.y-top)<.001);
    assert.equal(p.falls,0);
    assert.equal(p.cp,id==='classroom-desk'?chapter.bellAt:6);
  }
});

test('气球落点到无墙教室全程等宽 1.5 米，接缝可踩且两边没有残留地面',()=>{
  selectLevel('nap');
  for(const x of [40.71,40.72,40.73,47,49.21,49.22,49.23,52.41]){
    assert.equal(floorAt(x,4.5,10)?.top,4.5);
  }
  assert.equal(floorAt(52.43,4.5,10),null);
  for(const x of [40.73,44.97,49.21,49.22,50.82,52.41]){
    for(const [z,inward] of [[9.25,.01],[10.75,-.01]]){
      assert.equal(floorAt(x,4.5,z+inward)?.top,4.5);
      assert.equal(floorAt(x,4.5,z-inward),null);
    }
  }
});

test('两处旧天窗旁完全悬空，穿过云层才复活',()=>{
  selectLevel('nap');
  for(const [cp,x,y,z] of [[1,0,0,64],[1,2.7,0,68],[1,-2.7,0,68],
       [6,57,18,10],[6,51,18,7],[6,51,18,13]]){
    assert.equal(floorAt(x,y,z),null);
    const p=Object.assign(new Runner(),{x,y,z,cp,support:null,ground:false});
    let low=y;
    for(let i=0;i<3/DT&&!p.falls;i++){
      low=p.y;p.tick({});
      assert.ok(!p.ground);
    }
    assert.ok(low< -24&&low>=-25);
    assert.equal(p.falls,1);
  }
});

test('低处草坪都有实际可跑回主路的出口',()=>{
  selectLevel('nap');
  for(const [x,z,y,dir,goal] of [[14,86,-3,1,'north-bridge'],[106,95,-3,1,'gate-square'],
      [150,97.75,-3,-1,'football-field']]){
    const p=Object.assign(new Runner(),{x,z,y,support:floorAt(x,y,z),yaw:dir>0?0:Math.PI});
    for(let i=0;i<4/DT&&p.support?.id!==goal;i++){
      p.tick({forward:1});
      assert.equal(p.falls,0);
    }
    assert.equal(p.support?.id,goal);
  }
});

test('教室跳到真实桌面上也能存档，坠落后回到过道',()=>{
  selectLevel('nap');
  const p=Object.assign(new Runner(),{x:108,z:63.18,y:10.5,ground:false,support:null,cp:7});
  for(let n=0;n<1/DT&&!p.ground;n++)p.tick({});
  assert.equal(p.support?.id,'classroom-desk');
  assert.equal(p.cp,8);
  checkRespawn(p);
  assert.equal(p.support.id,'classroom');
});
