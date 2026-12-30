import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,tune} from '../src/physics.js';
import {selectLevel,floorAt,chapter,nearby,solids} from '../src/level.js';
import {sillHeight} from '../src/maps/nap-after.js';
import {scenery} from '../src/maps/scenery.js';

selectLevel('nap');
const forward={forward:1};

test('露天教室高窗没有铁栅栏或隐形挡墙，跑道和放学门从开局就可见',()=>{
  const opening=solids.filter(b=>b.x1>135&&b.x0<136&&b.z1>54.5&&b.z0<64.6&&
    b.top>sillHeight&&b.base<sillHeight+13);
  // The first wall-run surface continues through the side of the window.
  assert.deepEqual(opening.map(b=>[b.id,b.z0,b.top]),[['board-bank',63.6,sillHeight+7]]);
  const visible=new Set();
  const {atlas}=scenery(({p},name,late)=>{
    assert.notEqual(name,'Before bell');
    assert.ok(!late,'仍有延迟显示的物件 '+name);
    for(let i=0;i<p.length;i+=3){
      if(p[i]<75||p[i]>174||p[i+1]<7||p[i+2]>-35||p[i+2]<-45)continue;
      visible.add(name);
      break;
    }
    return {name,p};
  },()=>{});
  atlas.dispose();
  assert.deepEqual(visible,new Set(['Architecture','Fixtures','Signage']));
});

test('未存档、铃响前后和通过裁判席后都能穿过高窗，穿窗不会提前存档',()=>{
  const yaw=Math.PI/2;
  for(const cp of [0,chapter.bellAt-1,chapter.bellAt,chapter.bellAt+1]){
    for(const [z,above] of [[55.2,.6],[61,.6],[61,4.5],[63.2,1],[64.1,8]]){
      const p=Object.assign(new Runner(),{cp,x:134,y:sillHeight+above,z,yaw,lastYaw:yaw,
        vx:12,ground:false,support:null});
      for(let i=0;i<28;i++)p.tick(forward);
      assert.ok(p.x>136+tune.radius,'高窗受阻 cp='+cp+' z='+z+' y='+p.y);
      assert.equal(p.cp,cp);
      assert.equal(p.falls,0);
    }
  }
});

test('铃响前从球场起跳攀墙，无法从教室入口、日历回程或两端绕入',()=>{
  for(const z of [34.55,40,45,54.5,56,61,63.6,69.4,75,84.55]){
    const p=Object.assign(new Runner(),{cp:chapter.bellAt-1,x:150,y:4,z,
      yaw:-Math.PI/2,floor:4,support:floorAt(150,4,z)});
    let jumped=false,peak=4;
    for(let t=0;t<3.5/DT;t++){
      const jump=!jumped&&p.x<=137.8;
      jumped||=jump;
      p.tick({forward:1,jump});
      peak=Math.max(peak,p.y);
      assert.ok(p.x>=136,'穿过了球场西墙 z='+z);
    }
    assert.ok(peak>8&&p.falls===0);
    assert.equal(p.cp,chapter.bellAt-1);
  }
});

// Reproduce the old skip from the far goal with W alone. Carry the same
// runner through each stage transition so a cached unlock cannot leak.
function crossPitch(p){
  Object.assign(p,{x:169.8,y:4,z:80,yaw:Math.PI,ground:true,support:floorAt(169.8,4,80)});
  const path=[];
  for(let i=0;i<5/DT&&p.z>40;i++){
    p.tick(forward);
    assert.ok(p.ground&&!p.respawning);
    if(path.at(-1)!==p.support.id)path.push(p.support.id);
  }
  assert.ok(p.z<=40);
  return path;
}

test('露天教室之前走过足球场，原白坡和红坡位置仍是可跑的草地',()=>{
  const p=Object.assign(new Runner(),{cp:7});
  assert.deepEqual(crossPitch(p),['football-field']);
  assert.equal(p.y,4);
  assert.equal(p.cp,7);
});

test('球场上没有接地支柱或斜坡，跳起攀墙也够不到教室高窗',()=>{
  const field=floorAt(150,4,56.5);
  for(const b of solids){
    if(b.top>field.top&&b.id!=='goal-bar'&&b.id!=='goalpost'&&
      b.x1>field.x0&&b.x0<field.x1&&b.z1>field.z0&&b.z0<field.z1)
      assert.ok(b.base>=field.top+4,b.id+' 离草地过近');
  }
  const sill=floorAt(135.5,sillHeight,61,0,chapter.bellAt);
  assert.equal(sill.id,'pitch-wall');
  assert.equal(sill.top-field.top,10);
  assert.equal(sill.top-floorAt(134,8,61).top,6);
  for(const cp of [chapter.bellAt,chapter.bellAt+1]){
    for(const z of [55,56.5,59,61,63.2,64.3])for(const speed of [tune.ground,13,23,29]){
      for(const angle of [0,.4,-.4]){
        const yaw=-Math.PI/2+angle;
        const p=Object.assign(new Runner(),{cp,x:139,y:field.top,z,yaw,lastYaw:yaw,
          vx:speed*Math.sin(yaw),vz:speed*Math.cos(yaw),floor:field.top,support:field});
        let peak=p.y;
        for(let t=0;t<2/DT;t++){
          p.tick({forward:1,jump:t===0});
          peak=Math.max(peak,p.y);
          assert.ok(p.x>=sill.x1);
        }
        assert.ok(peak+tune.gripHeight<sill.top);
        assert.equal(p.cp,cp);
        assert.equal(p.falls,0);
      }
    }
  }
});

test('跳段不存档，重试保留进度，重新开始后高窗仍然畅通',()=>{
  function checkRoute(){
    assert.equal(nearby(135.5,61).some(b=>b.id==='bell-gate'),false);
    assert.equal(floorAt(168,9+sillHeight,61).id,'referee');
    assert.equal(floorAt(135.5,13+sillHeight,40).id,'bench');
    assert.equal(floorAt(79,14+sillHeight,40).id,'home-door');
  }
  for(const cp of [6,7]){
    const p=Object.assign(new Runner(),{cp,x:104,y:11,z:61,ground:false,support:null});
    for(let i=0;i<1/DT&&!p.ground;i++)p.tick({});
    assert.equal(p.support?.id,'classroom');
    checkRoute();
    if(cp===6){
      assert.equal(p.cp,6);
      assert.deepEqual(crossPitch(p),['football-field']);
      continue;
    }
    assert.equal(p.cp,8);
    p.recover();
    for(let i=0;i<.5/DT&&p.respawning;i++)p.tick({});
    assert.equal(p.support.id,'classroom');
    checkRoute();
    assert.equal(p.cp,8);
    assert.deepEqual(crossPitch(p),['football-field']);
    assert.equal(p.cp,8);
    p.newRun();
    checkRoute();
    assert.deepEqual(crossPitch(p),['football-field']);
    assert.equal(p.cp,0);
  }
});

test('红弯道外的教学楼在铃响前后都挡住第二排断墙的直跳和斜跳',()=>{
  // These approaches used to land at the middle and both ends of the bend.
  for(const cp of [6,9])for(const [x,aim,speed] of [
    [167,167,13],[161,155,18],[173,170,13],[178,167,29],[161,145,29]
  ]){
    const z=29.3,support=floorAt(x,27,z,0,cp),y=support.top;
    assert.equal(support.id,'wind-cap');
    const yaw=Math.atan2(aim-x,39.5-z);
    const p=Object.assign(new Runner(),{cp,x,y,z,yaw,lastYaw:yaw,support,floor:y,
      vx:speed*Math.sin(yaw),vz:speed*Math.cos(yaw)});
    for(let i=0;i<1.75/DT;i++){
      p.tick({forward:1,jump:i===0});
      assert.ok(p.z<33.5,'穿过教学楼 '+x+' → '+aim);
    }
    assert.equal(p.falls,0);
    assert.equal(p.cp,cp);
  }
});

test('沿足球场边线起跳不会吸附到新教学楼的墙脚',()=>{
  for(const x of [141,151,167]){
    const z=34.05,support=floorAt(x,4,z),yaw=Math.PI/2;
    assert.equal(support.id,'football-field');
    const p=Object.assign(new Runner(),{cp:6,x,z,y:4,floor:4,support,yaw,lastYaw:yaw,vx:tune.ground});
    for(let i=0;i<.8/DT;i++){
      p.tick({forward:1,jump:i===0});
      assert.ok(!p.wall&&!p.scramble);
    }
    assert.ok(p.ground&&p.support===support);
  }
});

test('从十七墙跳到日历走廊或直接落到放学门，都不能跳过教室通关',()=>{
  const x=97,z=29.3,support=floorAt(x,33,z);
  assert.equal(support.id,'wind-cap');
  const p=Object.assign(new Runner(),{cp:6,x,z,y:support.top,support});
  let caught=false;
  for(let i=0;i<2/DT;i++){
    p.tick(forward);
    caught||=p.wall?.body.id==='parapet'||p.scramble?.o?.id==='parapet';
  }
  assert.ok(caught);
  assert.equal(p.cp,6);
  const [gx,gy,gz]=chapter.gate;
  Object.assign(p,{x:gx,y:gy,z:gz,ground:true,support:floorAt(gx,gy,gz,0,p.cp)});
  p.progress(gx,gz);
  assert.ok(!p.complete&&p.cp===6);
});

test('从起点到裁判席各阶段，悬墙、红跑道、日历走廊与红门都有实体',()=>{
  const targets=[[138,64,'board-bank'],[168,61,'referee'],[156,55,'corner-screen'],
    [165,41,'bank-turn'],[137,40,'bench'],[119,40,'tread'],[96,40,'last-gallery'],[79,40,'gate-cap']];
  for(const cp of [0,3,7,8,9])for(const [x,z,id] of targets){
    const p=Object.assign(new Runner(),{cp,x,y:22+sillHeight,z,ground:false,support:null});
    for(let i=0;i<2/DT&&!p.ground&&p.y>0;i++)p.tick({});
    assert.equal(p.support?.id,id,'落点 '+x+','+z+' 进度 '+cp);
    assert.equal(p.falls,0);
    assert.equal(p.cp,cp===8&&id==='referee'?9:cp);
  }
});
