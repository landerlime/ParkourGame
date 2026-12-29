import test from 'node:test';
import assert from 'node:assert/strict';
import {selectLevel,chapter,solids,floorAt} from '../src/level.js';
import {Runner,DT} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';
import {strandLine} from './strand-line.mjs';

test('the inner pool has no small piers, bath, side ramp or checkpoint',()=>{
  selectLevel('strand');
  assert.ok(!solids.some(b=>b.id==='inner-pier'||b.id==='inner-bath'||
    (b.id==='north-bank'&&b.slope?.side)));
  assert.ok(!('innerPool' in chapter.checkpoints));
});

test('both sides of the new gallery pillar lead to a running transfer across the water',()=>{
  selectLevel('strand');
  const pillar=floorAt(-80.1,40.69,-1.45);
  assert.equal(pillar.id,'sun-stand');
  for(const side of [-1,1]){
    const x=-61,z=-1.45,y=16.99,support=floorAt(x,y,z);
    assert.equal(support.id,'low-gallery');
    const target=side<0?floorAt(-93.5,40.69,-12):floorAt(-93.2,30.78,7.9);
    const p=Object.assign(new Runner(),{x,y,z,floor:y,support});
    const run=(ticks,angle,jump=false)=>{
      p.yaw=(-90+side*angle)*Math.PI/180;
      for(let i=0;i<ticks;i++)p.tick({forward:1,align:false,jump:jump&&i===0});
    };
    run(77,8);
    run(179,8,true);
    assert.equal(p.wall?.body,pillar);
    assert.equal(p.wall.tx,-1);
    run(1,25,true);
    assert.ok(p.lostWall?.kicked);
    run(110,25);
    assert.equal(p.wall?.body,target);
    const contact=p.x;
    run(12,0);
    assert.equal(p.wall?.body,target);
    assert.ok(p.x<contact-1&&p.falls===0);
  }
});

// Hold forward. Each cue gives ticks, heading (0° west, 90° north),
// optional key (jump once, strafe A or D), and optional turn duration.
const towerKick=angle=>[[4,99,'',4],[1,99,'j'],[37,angle,'a',9]];
const north=[
  [27,0],[93,61,'j'],...towerKick(47),...towerKick(67),...towerKick(63),
  [27,22],[23,0],[1,9,'j'],[98,-35,'',18],[33,-81],[20,-23],
  [4,-9,'',4],[1,-9,'j'],[37,39,'d',9],[5,0],[1,-6,'j'],[44,0],
  [5,0],[1,8.2,'j'],[38,-51,'a'],[3,0],[70,30,'j'],
  [2,0],[1,-8.15,'j'],[36,51,'d'],[4,0],[113,-11,'j'],[23,-80],[10,-20],
  [1,-8.05,'j'],[38,50,'d'],[3,0],[100,-69,'j'],[35,0],[110,27.75,'j'],
  [14,18],[16,-76],[18,-87],[1,-41,'j'],[116,-93],[45,-103]
];
const south=[
  [26,0],[12,-83],[35,-90],[1,-99,'j'],[47,-130,'a'],[4,-173],[79,-10,'j'],
  [34,-90],[11,-7],[1,0],[1,9,'j'],[54,40,'d'],[6,83],[2,90],[1,99,'j'],
  [58,130,'d'],[4,173],[125,-14,'j'],[4,0],[1,9,'j'],[38,-40,'a'],
  [4,0],[9,-83],[50,-90],[5,-173],[68,24,'j'],[4,0],[1,-9,'j'],[43,40,'d'],
  [4,83],[139,-21,'j'],[39,0],[7,-83],[71,42,'j'],[37,0],[8,83],[35,90],
  [103,-12,'j'],[12,0],[35,80,'j'],[6,0],[4,83],[91,-48,'j'],
  [51,-90],[1,-100.5,'j'],[72,-65,'d']
];

function crossPool(cues,landingTick,expectedKicks){
  const p=new Runner(),pillars=new Set();
  const tick=()=>Math.round(p.time/DT);
  function follow(line,ticks){
    const bot=new Pilot(line);
    for(let i=0;i<ticks&&!p.complete;i++)p.tick(bot.drive(p));
  }
  const rad=Math.PI/180,wrap=angle=>(angle+540)%360-180;
  function steer([ticks,heading,key,turn=0],check){
    const start=p.yaw,delta=wrap(heading-wrap(start/rad+90))*rad;
    const strafe=key==='a'?-1:key==='d'?1:0;
    for(let i=0;i<ticks;i++){
      p.yaw=start+delta*(i<turn?(i+1)/turn:1);
      p.tick({forward:1,strafe,align:false,jump:i===0&&key==='j'});
      check?.();
    }
  }

  follow(strandLine,833);
  steer([44,69]);
  steer([10,25]);
  const intake=p.safe;
  assert.ok(p.ground&&p.support===intake.body);
  assert.equal(intake.x,chapter.checkpoints.intake.x);
  assert.equal(intake.z,chapter.checkpoints.intake.z);
  assert.equal(tick(),887);
  let kicks=0;
  p.emit=e=>{if(e==='kick')kicks++};
  for(const cue of [[40,9,'j'],...cues])steer(cue,()=>{
    if(p.wall?.body.id==='medal-stand')pillars.add(p.wall.body);
    assert.equal(p.safe,intake);
    assert.ok(p.y>chapter.waterline);
    assert.equal(p.ground,tick()>=landingTick);
  });
  assert.equal(kicks,expectedKicks);
  assert.equal(p.support.id,'west-step');
  follow([[-155.6,25],...strandLine.slice(65)],1800);
  assert.equal(p.falls,0);
  assert.ok(p.complete);
  return pillars;
}

test('two airborne crossings use different large pillars and both finish',()=>{
  selectLevel('strand');
  const a=crossPool(north,2221,15);
  const b=crossPool(south,2369,14);
  assert.equal(a.size,5);
  assert.equal(b.size,4);
  assert.equal(new Set([...a,...b]).size,8);
  assert.equal([...a].at(-1),[...b].at(-1));
});
