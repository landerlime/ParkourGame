import test from 'node:test';
import assert from 'node:assert/strict';
import {floorAt,selectLevel} from '../src/level.js';
import {arenas} from '../src/maps/catalog.js';
import {Runner,DT,tune} from '../src/physics.js';
import {TagBot} from '../src/tag-bot.js';
import {distance} from '../src/tag-nav.js';
import {TagRound} from '../src/tag-round.js';

function runner({x,y=0,z,yaw=0}){
  const p=new Runner();
  p.safe={x,y,z,yaw,body:floorAt(x,y,z)};
  p.spawn();
  return p;
}

for(const map of arenas){
  test('七名 Bot 分散躲藏后开始追捕 · '+map.arena,()=>{
    selectLevel(map);
    const players=map.spawns.map(runner);
    const round=new TagRound(players,{random:()=>.42});
    const bots=players.map((_,i)=>new TagBot(i,()=>.42));
    const tick=()=>round.step(bots.map((bot,i)=>i?bot.drive(players,round,DT):{}));
    for(let n=0;n<4/DT;n++)tick();
    const midway=players.map(p=>p.travelled);
    for(let n=0;n<3/DT;n++)tick();
    assert.equal(round.phase,'hide');
    for(let i=1;i<8;i++){
      const p=players[i];
      assert.ok(p.travelled-midway[i]>12&&!p.falls&&!p.complete,'bot '+i+' keeps moving between cover');
      for(let j=0;j<i;j++)assert.ok(distance(p,players[j])>2,'bot '+i+' and '+j);
    }
    const before=players.map(p=>p.travelled);
    for(let n=0;n<6/DT;n++)tick();
    assert.ok(players[round.first].travelled-before[round.first]>12);
    assert.ok(players.every(p=>Number.isFinite(p.x+p.y+p.z)&&!p.falls));
  });
}

for(const [area,start,finish] of [
  ['水塔斜坡',{x:17,z:86},{x:17,z:113,y:4.8}],
  ['水塔低梁',{x:0,z:80},{x:0,z:100,y:-.82}],
  ['海门',{x:-10,z:339,y:4.8},{x:-10.8,z:358,y:4.8}]
]){
  test('池核追捕可穿过 '+area,()=>{
    selectLevel('tag');
    const players=[runner(finish),runner(start)],bot=new TagBot(1,()=>.5);
    const round=new TagRound(players,{random:()=>.75});
    round.phase='hunt';
    round.infect(1);
    round.actors[1].skill=null;
    for(let n=0;n<6/DT&&round.phase==='hunt';n++)
      round.step([{},bot.drive(players,round,DT)]);
    assert.equal(round.winner,'ghost');
    assert.equal(players[1].falls,0);
  });
}

test('抽到鬼时人类会跑离威胁，自己被感染则立即转身追人',()=>{
  selectLevel('tag');
  const round={phase:'hunt',actors:[{ghost:true},{ghost:false}]};
  const ghost=runner({x:0,z:-5}),p=runner({x:0,z:0});
  const players=[ghost,p],bot=new TagBot(1,()=>.5);
  for(let n=0;n<.6/DT;n++)p.tick(bot.drive(players,round,DT));
  assert.ok(distance(p,ghost)>8);
  round.actors[0].ghost=false;
  round.actors[1].ghost=true;
  for(let n=0;n<2/DT&&distance(p,ghost)>1;n++)p.tick(bot.drive(players,round,DT));
  assert.ok(distance(p,ghost)<=1);
});

test('鬼的飞扑预判跟随 970 地速和当前加速，放弃够不到的目标',()=>{
  selectLevel('tag');
  const human=runner({x:0,z:8.6}),ghost=runner({x:0,z:0});
  const players=[human,ghost],bot=new TagBot(1,()=>.5);
  const round=new TagRound(players,{random:()=>.75});
  round.phase='hunt';
  round.infect(1);
  ghost.vz=9.7;
  assert.equal(bot.drive(players,round,DT).skill,false);
  ghost.vz=12;
  assert.equal(bot.drive(players,round,DT).skill,true);
});

test('Bot 仅在可用时发动震撼、瞄准飞扑及最后一人的超级滑铲',()=>{
  selectLevel('tag');
  for(const skill of ['shock','pounce','super']){
    const actor={ghost:skill!=='super',skill,cooldown:0};
    const round={phase:'hunt',actors:[{ghost:!actor.ghost},actor]};
    const p=runner({x:0,z:0}),players=[runner({x:0,z:4}),p];
    const bot=new TagBot(1,()=>.5);
    p.vz=tune.ground;
    assert.equal(bot.drive(players,round,DT).skill,true,skill);
    actor.cooldown=2;
    assert.equal(bot.drive(players,round,DT).skill,false);
    actor.dead=true;
    assert.deepEqual(bot.drive(players,round,DT),{});
  }
});

// Chase a stationary runner using only movement input, without a pounce
// or shock to mask missing transfers, late takeoffs or bad landings.
function chase(id,start,finish,seconds){
  selectLevel(arenas.find(m=>m.arena===id));
  const players=[runner(finish),runner(start)],p=players[1];
  const bot=new TagBot(1,()=>.5),round=new TagRound(players,{random:()=>.75});
  round.phase='hunt';round.infect(1);
  round.actors[1].skill=null;
  const walls=[],hops=[];
  let kicks=0,slides=0;
  p.emit=event=>{
    if(event==='wall')walls.push(p.wall.body);
    if(event==='kick')kicks++;
    if(event==='slide')slides++;
    if(event==='jump'&&p.bonus?.kind==='chain'&&p.bonus.at===p.time)hops.push(p.bonus.grade);
  };
  for(let n=0;n<seconds/DT&&round.phase==='hunt';n++){
    const before=[p.x,p.y,p.z,p.vx,p.vy,p.vz,p.boost];
    const input=bot.drive(players,round);
    assert.deepEqual([p.x,p.y,p.z,p.vx,p.vy,p.vz,p.boost],before);
    round.step([{},input]);
  }
  assert.equal(round.winner,'ghost');
  assert.equal(p.falls,0);
  return {p,walls,kicks,slides,hops};
}

for(const [id,start,finish] of [
  ['pool',{x:-16,z:-12.9,yaw:Math.PI/2},{x:14,z:-12.9}],
  ['backrooms',{x:120.9,z:57},{x:120.9,z:87}],
  ['loop',{x:6.1,z:-14},{x:6.1,z:15}]
]){
  test('Bot 沿长墙起跳、蹬出并重新接墙加速 · '+id,()=>{
    const {p,walls,kicks}=chase(id,start,finish,2.65);
    assert.ok(kicks>=1&&walls.length>=2);
    assert.equal(walls[0],walls[1]);
    assert.ok(p.peak>=p.motion.wallBase+1.8*p.motion.wallBoost);
  });
}

test('池核连续挡墙前能交替换边，最后落回地面追上人类',()=>{
  const {walls,kicks}=chase('pool',{x:-2.1,z:28},{x:2.1,z:78},4.8);
  assert.ok(kicks>=2&&walls.length>=3);
  assert.notEqual(walls[0],walls[1]);
  assert.equal(walls[0],walls[2]);
});

test('巨构风廊跨越十二米裂口，靠同墙重接落上对岸',()=>{
  const {walls,kicks}=chase('city',{x:-.1,z:10},{x:-.1,z:30,y:-.45},2.3);
  assert.ok(walls.length>=2&&kicks>=1);
  assert.equal(walls[0],walls[1]);
});

test('梦核直线滑跳起速并连续踩中完美落地窗口',()=>{
  const {slides,hops}=chase('dream',{x:0,z:-13},{x:0,z:16},2.85);
  assert.ok(slides>0&&hops.length>=2);
  assert.deepEqual(hops.slice(0,2),[1,1]);
});

test('后室连续低梁前收起跳跃，滑铲穿过两道闸门',()=>{
  const {slides}=chase('backrooms',{x:6,z:16},{x:6,z:46},3.5);
  assert.ok(slides>=2);
});

test('鬼预判横向跑动的目标，向拦截点飞扑',()=>{
  selectLevel('tag');
  const human=runner({x:-3,z:6}),ghost=runner({x:0,z:0});
  const players=[human,ghost],bot=new TagBot(1,()=>.5);
  const round=new TagRound(players,{random:()=>.75});
  round.phase='hunt';round.infect(1);
  human.vx=tune.ground;ghost.vz=ghost.motion.ground;
  for(let n=0;n<.5/DT&&round.phase==='hunt';n++)
    round.step([{strafe:1},bot.drive(players,round)]);
  assert.ok(round.actors[1].cooldown>0);
  assert.equal(round.winner,'ghost');
});

test('人类长时间看不到鬼仍会寻找新掩体并维持速度',()=>{
  selectLevel('tag');
  const p=runner({x:-4,z:0}),players=[runner({x:-10,z:339,y:4.8}),p];
  const bot=new TagBot(1,()=>.42);
  const round={phase:'hunt',actors:[{ghost:true},{ghost:false}]};
  for(let i=0;i<6;i++){
    const before=p.travelled;
    for(let n=0;n<2/DT;n++)p.tick(bot.drive(players,round));
    assert.ok(p.travelled-before>6,'keep moving in interval '+i);
  }
  assert.ok(p.peak>tune.ground+1);
  assert.equal(p.falls,0);
});

test('追捕方向被挡时让出墙角，自行找绕行点',()=>{
  selectLevel('tag');
  const p=runner({x:-8.4,z:-2.71}),players=[runner({x:-8.4,z:6}),p];
  const bot=new TagBot(1,()=>.5),round=new TagRound(players);
  round.phase='hunt';round.infect(1);round.actors[1].skill=null;
  for(let n=0;n<4/DT&&round.phase==='hunt';n++)round.step([{},bot.drive(players,round)]);
  assert.equal(round.winner,'ghost');
  assert.equal(p.falls,0);
});
