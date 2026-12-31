import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,tune} from '../src/physics.js';
import {selectLevel,floorAt,chapter,nearby,solids,decor} from '../src/level.js';
import {faceGap} from '../src/facets.js';
import {classroomSill,finishPoint,sillHeight} from '../src/maps/nap-after.js';
import {scenery} from '../src/maps/scenery.js';
import {exterior} from '../src/maps/nap-details.js';
import {Batch} from '../src/geometry.js';
import {MeshBasicMaterial,Raycaster,Vector3} from 'three';

selectLevel('nap');
const forward={forward:1};

test('倒悬看台外的东侧绿丘保留，移除的两座绿丘原址没有山体或门框',()=>{
  assert.equal(floorAt(257.2,8,135.58)?.id,'horizon-island');
  for(const [x,z] of [[278,48],[171,191]]){
    assert.equal(floorAt(x,32,z),null);
    assert.ok(!solids.some(o=>o.id.startsWith('horizon-')&&Math.hypot(o.x-x,o.z-z)<5));
  }
});

test('七座绿丘的每层顶面和外沿与碰撞轮廓一致，水塔保留外露的上下沿',()=>{
  const material=new MeshBasicMaterial(),ray=new Raycaster();
  let terraces=0,vertices=0,triangles=0;
  for(const o of solids){
    if(!o.id.startsWith('horizon-'))continue;
    const batch=new Batch();
    exterior(batch,o);
    vertices+=batch.p.length/3;
    triangles+=batch.idx.length/3;
    if(!o.cut)continue;
    const mesh=batch.mesh(material,o.id);
    const {x,z,top,base,cut:{points}}=o;
    const island=o.id==='horizon-island';
    if(island)terraces++;
    const stack=solids.filter(s=>s.id===o.id&&Math.hypot(s.x-x,s.z-z)<.001);
    const lid=!stack.some(s=>s.base===top&&s.width>=o.width);
    const bottom=base>-30&&!stack.some(s=>s.top===base&&s.width>=o.width);
    // Sample the exposed part of the rim, including the closing panel.
    for(let i=0;i<points.length;i++){
      const [a,b]=points[i],[c,d]=points[(i+1)%points.length];
      const u=(a+c)/2,v=(b+d)/2;
      const inward=new Vector3(x-u,0,v-z).normalize();
      ray.set(new Vector3(u,(base+top)/2,-v).addScaledVector(inward,-1),inward);
      const side=ray.intersectObject(mesh)[0];
      assert.ok(side&&Math.abs(side.distance-1)<.001,o.id);
      for(const dir of [1,-1]){
        const y=dir===1?top:base;
        ray.set(new Vector3(u,y+dir,-v).addScaledVector(inward,.05),new Vector3(0,-dir,0));
        const hit=ray.intersectObject(mesh)[0];
        const expected=dir===1?lid:bottom;
        assert.equal(!!hit&&Math.abs(hit.distance-1)<.001,expected,o.id);
      }
    }
    mesh.geometry.dispose();
  }
  material.dispose();
  assert.equal(terraces,35);
  assert.ok(vertices<21000&&triangles<14000);
});

test('露天教室高窗没有铁栅栏或隐形挡墙，跑道和放学门从开局就可见',()=>{
  const opening=solids.filter(b=>b.x1>135&&b.x0<136&&b.z1>54.5&&b.z0<64.6&&
    b.top>classroomSill&&b.base<sillHeight+13);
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
      const p=Object.assign(new Runner(),{cp,x:134,y:classroomSill+above,z,yaw,lastYaw:yaw,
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
  const sill=floorAt(135.5,classroomSill,61,0,chapter.bellAt);
  assert.equal(sill.id,'pitch-wall');
  assert.equal(sill.top-field.top,9.85);
  assert.equal(sill.top-floorAt(134,8,61).top,5.85);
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
    assert.equal(floorAt(...chapter.gate.slice(0,3)).id,'home-door');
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

test('飞渡段窗墙与向上标牌平齐，挡住从十七墙直跳日历走廊的路线',()=>{
  const sign=decor.find(o=>o.args[0]==='plaque'&&o.args[3]==='向上');
  const wing=floorAt(127,64,32);
  assert.equal(wing.id,'track-wing');
  assert.equal(wing.x0,sign.x);
  assert.equal(floorAt(sign.x+.1,12,32).x0,sign.x);
  assert.equal(floorAt(sign.x-.1,64,32),null);
  for(const x of [96,104.64,117,127]){
    const z=29.3,support=floorAt(x,33,z);
    assert.equal(support.id,'wind-cap');
    const p=Object.assign(new Runner(),{cp:6,x,z,y:support.top,support});
    let caught=false;
    for(let i=0;i<2/DT;i++){
      p.tick(forward);
      caught||=p.wall?.body===wing||p.scramble?.o===wing;
      assert.ok(p.z<wing.z0);
    }
    assert.ok(caught);
    assert.ok(!p.complete&&p.cp===6);
  }
});

test('从矮梁后向右转，课桌、白砖和红门沿起跳视线排列，旧直道留空',()=>{
  const angle=42.6*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const [gx,gy,gz]=chapter.gate;
  assert.equal(floorAt(127.95,27,40.42).id,'bench');
  assert.ok(Math.abs((gx-127.95)*s+(gz-40.42)*c)<.03);
  assert.ok(Math.abs(Math.hypot(gx-126.7,gz-41.56)-47.7)<.001);
  const point=(along,across=0)=>[126.7-along*c+across*s,41.56+along*s+across*c];
  for(const [id,start,end,width,y] of [
    ['tread',6,8.2,2.36,27],['tread',13.9,16,2.36,27],
    ['last-gallery',21.6,34.7,5.1,27.4],['home-door',40.7,50.7,6,28]
  ]){
    const onDeck=(u,v)=>{
      const [x,z]=point(u,v);
      return floorAt(x,y,z)?.id===id;
    };
    for(const side of [-1,1]){
      assert.ok(onDeck(start+.01,side*(width/2-.01))&&onDeck(end-.01,side*(width/2-.01)),id);
      assert.ok(!onDeck((start+end)/2,side*(width/2+.01)),id);
    }
    assert.ok(!onDeck(start-.01,0)&&!onDeck(end+.01,0),id);
  }
  for(const x of [119,112,96,79])assert.ok((floorAt(x,34,40)?.top??0)<21);
  const p=Object.assign(new Runner(),{x:79,y:gy,z:40});
  p.progress(79,40);
  assert.ok(!p.complete);
});

test('29 号挂历前的三面条纹墙各有一根横梁，错层接到教学楼窗间墙',()=>{
  const strips=solids.filter(o=>o.id==='parapet'&&!o.finishLane&&o.z<38);
  const beams=solids.filter(o=>o.id==='parapet-beam');
  assert.equal(strips.length,3);
  assert.equal(beams.length,3);
  assert.equal(new Set(beams.map(o=>Math.floor(o.top/4))).size,3);
  for(const wall of strips){
    const beam=beams.find(o=>o.x0>=wall.x0&&o.x1<=wall.x1);
    const wing=solids.find(o=>o.id==='track-wing'&&o.x0<=beam.x0&&o.x1>=beam.x1);
    assert.equal(beam.skin,'blueConcrete');
    assert.ok(Math.abs(beam.width-1.615)<1e-6&&Math.abs(beam.top-beam.base-1.02)<1e-6);
    assert.equal(beam.z0,wing.z1);
    assert.equal(beam.z1,wall.z0);
    assert.ok(beam.base>wall.base&&beam.top<wall.top);
    for(const z of [wing.z1+.01,beam.z,wall.z0-.01])assert.equal(floorAt(beam.x,beam.top,z),beam);
  }
});

test('保留 29 号挂历旁的起跳段，左墙到第一张课桌后结束',()=>{
  const [u,v]=finishPoint(125.9,36),wall=floorAt(u,36,v);
  assert.equal(wall.id,'parapet');
  const [endX,endZ]=finishPoint(117.81,36);
  assert.equal(floorAt(endX,36,endZ),wall);
  for(const along of [117.79,110,99]){
    const [a,b]=finishPoint(along,36);
    assert.ok((floorAt(a,36,b)?.top??0)<wall.base);
  }
  const page=decor.find(o=>o.args[0]==='last-week'&&o.args[3]===1);
  const backing=solids.find(o=>o.id==='parapet-stop'&&o.x1===page.x);
  assert.equal(backing.top,wall.top);
  assert.equal(backing.base,21);
  assert.ok(Math.abs(backing.z0-35.14)<1e-6&&Math.abs(backing.z1-38.41)<1e-6);
  for(const z of [35.15,38.4])assert.equal(floorAt(page.x-.1,36,z),backing);
  // Both edges of the 2.01 m backing must stay in view across the bench.
  for(const [x,z] of [[127.2,38.23],[127.95,40.42],[126.7,42],[132,40]]){
    for(const side of [-1,1])for(let i=0;i<=100;i++){
      const t=i/100;
      assert.ok(faceGap(wall.cut,x+(page.x+.014-x)*t,z+(page.z+side*1.005-z)*t)>0);
    }
  }
  const x=127.2,z=38.23,y=27,yaw=-51.3*Math.PI/180;
  const p=Object.assign(new Runner(),{x,y,z,floor:y,support:floorAt(x,y,z),yaw,lastYaw:yaw,low:true,eye:.79});
  for(let i=0;i<2/DT;i++){
    p.tick({forward:1,jump:i===11});
    if(i*DT>=1.1&&i*DT<=1.3)assert.ok(wall.faces.includes(p.wall?.body));
    if(i*DT>=1.5)assert.equal(p.wall,null);
  }
});

test('从矮梁后的蹲姿站位起身，朝右前方只按前进和跳跃可连跳过两张课桌进门',()=>{
  const x=127.95,z=40.42,y=27,yaw=(42.6-90)*Math.PI/180;
  const support=floorAt(x,y,z),path=[support];
  const p=Object.assign(new Runner(),{x,y,z,floor:y,support,yaw,lastYaw:yaw,low:true,eye:.79});
  const [gx,,gz]=chapter.gate;
  for(let i=0;i<7/DT&&!p.complete&&!p.falls;i++){
    const id=p.support?.id;
    const jump=p.ground&&(id==='bench'&&p.x<127.1||id==='tread'||
      id==='last-gallery'&&Math.hypot(gx-p.x,gz-p.z)<13.8);
    p.tick({forward:1,jump});
    if(p.ground&&p.support!==path.at(-1))path.push(p.support);
  }
  assert.deepEqual(path.map(o=>o.id),['bench','tread','tread','last-gallery','home-door']);
  assert.ok(p.complete&&!p.falls);
});

test('从斜向白砖平台直接跳进放学门，空中即可结算且只触发一次',()=>{
  const [gx,gy,gz,r,height]=chapter.gate;
  const [x,z]=finishPoint(92.5,40),support=floorAt(x,27.4,z),yaw=Math.atan2(gx-x,gz-z);
  assert.equal(support.id,'last-gallery');
  for(const cp of [0,6])for(const speed of [21,22,23]){
    const events=[];
    const p=Object.assign(new Runner(e=>events.push(e)),{cp,x,z,y:support.top,floor:support.top,
      support,yaw,lastYaw:yaw,vx:speed*Math.sin(yaw),vz:speed*Math.cos(yaw),
      splits:Array.from({length:cp+1},(_,i)=>i),time:7});
    const safe=p.safe;
    for(let i=0;i<2/DT&&!p.complete;i++)p.tick({forward:1,jump:i===0});
    assert.ok(p.complete&&!p.ground&&p.y>gy&&p.y<gy+height);
    assert.ok(Math.hypot(p.x-gx,p.z-gz)<=r);
    assert.equal(p.cp,10);
    assert.equal(p.safe,safe);
    assert.deepEqual(p.splits.slice(cp+1),[...Array(9-cp).fill(null),p.time]);
    p.tick(forward);
    p.progress(gx,gz);
    assert.deepEqual(events.filter(e=>e==='split'||e==='finish'),['finish']);
  }
});

test('任何存档进度都能进门通关，擦过草台、门顶或台下不算',()=>{
  const [x,y,z]=chapter.gate,support=floorAt(x,y,z);
  for(const cp of chapter.stages.keys())for(const ground of [true,false]){
    const p=Object.assign(new Runner(),{cp,x:x+3,y,z,support});
    p.progress(x,z);
    assert.ok(!p.complete);
    Object.assign(p,{x,y:y-1,ground:false,support:null});
    p.progress(x,z);
    assert.ok(!p.complete);
    Object.assign(p,{ground:true,y:y+5.28,support:floorAt(x,y+5.28,z)});
    p.progress(x,z);
    assert.ok(!p.complete&&p.cp===cp);
    Object.assign(p,{y:ground?y:y+1,ground,support:ground?support:null});
    p.progress(x,z);
    assert.ok(p.complete&&p.cp===chapter.stages.length);
  }
});

test('从起点到裁判席各阶段，悬墙、红跑道、日历走廊与红门都有实体',()=>{
  const targets=[[138,64,'board-bank'],[168,61,'referee'],[156,55,'corner-screen'],
    [165,41,'bank-turn'],[137,40,'bench'],[...finishPoint(119,40),'tread'],[...finishPoint(112,40),'tread'],
    [...finishPoint(96,40),'last-gallery'],[...finishPoint(79,40),'gate-cap']];
  for(const cp of [0,3,7,8,9])for(const [x,z,id] of targets){
    const p=Object.assign(new Runner(),{cp,x,y:22+sillHeight,z,ground:false,support:null});
    for(let i=0;i<2/DT&&!p.ground&&p.y>0;i++)p.tick({});
    assert.equal(p.support?.id,id,'落点 '+x+','+z+' 进度 '+cp);
    assert.equal(p.falls,0);
    assert.equal(p.cp,cp===8&&id==='referee'?9:cp);
  }
});
