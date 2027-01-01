import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Scene,Texture,PerspectiveCamera,Vector3} from 'three';
import {chapter,selectLevel,solids,floorAt,timeText} from '../src/level.js';
import {Runner,DT} from '../src/physics.js';
import {RoofCat,catDuration} from '../src/maps/strand-cat.js';
import {hud,displayModal} from '../src/interface.js';
import {MallPilot} from './mall-line.mjs';

selectLevel('strand');
const spot=chapter.roofCat;
const roof=floorAt(spot.x,spot.y,spot.z);

test('from the west the lion cat sits at the far left roof corner behind the three teal ribs',()=>{
  const ribs=solids.filter(b=>b.id==='shaft-window');
  assert.equal(ribs.length,3);
  assert.equal(roof.id,'east-tower');
  assert.equal(roof.top,73.4);
  assert.equal(spot.y,roof.top);
  assert.ok(ribs.every(b=>b.x1===roof.x0&&b.z1<spot.z));
  for(const offset of [roof.x1-spot.x,roof.z1-spot.z]){
    assert.ok(offset>spot.height/2&&offset<1);
  }
  const old=new Runner();
  Object.assign(old,{x:roof.x0+.5,y:roof.top,z:spot.z});
  old.progress(old.x,old.z);
  assert.equal(old.catAt,null);
  Object.assign(old,{x:-59.42,y:75.677,z:20.58});
  old.progress(old.x,old.z);
  assert.equal(old.catAt,null);
  try{
    selectLevel('nap');
    assert.notEqual(chapter.roofCat,spot);
    const p=new Runner();
    Object.assign(p,{x:spot.x,y:spot.y,z:spot.z});
    p.progress(p.x,p.z);
    assert.equal(p.catAt,null);
  }finally{selectLevel('strand')}
});

test('the panda cat sits by the northeast island door and greets a direct approach once',()=>{
  try{
    selectLevel('nap');
    const panda=chapter.roofCat,{x,y,z}=panda;
    const island=floorAt(x,y,z);
    assert.equal(island.id,'horizon-island');
    assert.equal(island.top,y);
    const door=solids.find(o=>o.id==='horizon-door'&&o.x>240&&o.z>140);
    assert.ok(x>door.x1&&x-door.x1<2&&z>door.z0&&z<door.z1);
    assert.equal(panda.popAt,spot.popAt);
    const cues=[],p=new Runner(name=>{if(name.startsWith('cat'))cues.push(name)});
    const start={x:251.82,y:8,z:148.31};
    const yaw=Math.atan2(x-start.x,z-start.z);
    Object.assign(p.safe,start,{yaw,body:island});
    p.spawn();
    for(let i=0;i<180&&p.catAt===null;i++)p.tick({forward:1});
    assert.equal(p.catAt,p.time);
    assert.equal(p.support,island);
    assert.equal(p.unranked,false);
    assert.deepEqual(cues,['catMeow']);
    for(let i=0;i<2/DT;i++)p.tick({});
    assert.deepEqual(cues,['catMeow','catPop']);
    assert.equal(p.cp,0);
    assert.equal(p.falls,0);
    p.newRun();
    Object.assign(p,{x:x+1,y,z,time:1});
    p.progress(x-1,z);
    assert.equal(p.catAt,null);
    assert.deepEqual(cues,['catMeow','catPop']);
    selectLevel('station');
    assert.equal(chapter.roofCat,undefined);
  }finally{selectLevel('strand')}
});

test('each discovery survives a restart, a map change and loading saved progress',t=>{
  t.after(()=>selectLevel('strand'));
  const cues=[],record=name=>{if(name.startsWith('cat'))cues.push(name)};
  const runner=new Runner(record);
  const visit=(p,id)=>{
    selectLevel(id);
    p.newRun();
    const {x,y,z}=chapter.roofCat;
    Object.assign(p,{x,y,z,time:1,started:true});
    p.progress(x,z);
    return p.catAt;
  };
  const maps=['strand','nap','summer','mall'];
  for(const id of maps){
    assert.equal(visit(runner,id),1);
    assert.ok(runner.foundCats.has(id));
    assert.equal(visit(runner,id),null);
  }
  const restored=new Runner(record);
  for(const id of runner.foundCats)restored.foundCats.add(id);
  for(const p of [runner,restored]){
    for(const id of maps){
      assert.equal(visit(p,id),null);
      for(let i=0;i<2/DT;i++)p.tick({});
    }
  }
  assert.deepEqual(cues,maps.map(()=>'catMeow'));
});

test('the lion cat moves the low pier for just one run, with one meow and one pop',()=>{
  const cues=[];
  const p=new Runner(name=>{if(name.startsWith('cat'))cues.push([name,p.time])});
  const original=solids.find(b=>b.id==='last-launch');
  const x=spot.x-1,z=spot.z-4;
  Object.assign(p.safe,{x,y:spot.y,z,body:floorAt(x,spot.y,z)});
  p.spawn();
  assert.equal(p.support.id,'high-shaft');
  assert.equal(p.y,spot.y);
  assert.equal(p.catAt,null);
  p.yaw=Math.atan2(spot.x-p.x,spot.z-p.z);
  for(let i=0;i<155&&p.catAt==null;i++)p.tick({forward:1,walk:true,align:false});
  assert.equal(p.catAt,p.time);
  const [gx,gy,gz]=chapter.gate;
  const pier=p.support;
  assert.equal(pier.id,'last-launch');
  assert.equal(p.safe.body,pier);
  assert.equal(pier.top,original.top);
  assert.equal(floorAt(original.x,original.top,original.z),null);
  assert.ok(p.ground&&p.y===pier.top&&p.y>gy);
  assert.ok(Math.hypot(p.x-pier.x,p.z-pier.z)<1e-6);
  assert.ok(Math.hypot(p.x-gx,p.z-gz)<9);
  assert.ok(Math.abs(p.yaw-Math.atan2(gx-p.x,gz-p.z))<1e-6);
  assert.ok(p.pitch<0);
  assert.deepEqual([p.speed,p.vy,p.falls],[0,0,0]);
  assert.equal(p.unranked,true);
  assert.equal(p.cp,0);
  assert.equal(p.complete,false);
  const when=p.catAt;
  assert.deepEqual(cues,[['catMeow',when]]);
  for(let i=0;i<2/DT;i++)p.tick({align:false});
  assert.deepEqual(cues.map(c=>c[0]),['catMeow','catPop']);
  assert.ok(cues[1][1]>=when+spot.popAt&&cues[1][1]<when+spot.popAt+DT);
  assert.equal(p.catAt,when);
  assert.equal(p.complete,false);
  p.returnToCheckpoint();
  for(let i=0;i<.5/DT;i++)p.tick({});
  assert.equal(p.catAt,when);
  assert.equal(p.unranked,true);
  assert.equal(p.support,pier);
  for(let i=0;i<120&&!p.complete;i++)p.tick({jump:i===0});
  assert.ok(p.complete&&p.unranked);
  assert.deepEqual(p.splits,[0]);
  assert.equal(cues.length,2);
  p.newRun();
  assert.equal(p.catAt,null);
  assert.equal(p.unranked,false);
  assert.ok(p.foundCats.has('strand'));
  assert.deepEqual([p.x,p.y,p.z],[0,0,0]);
  assert.equal(floorAt(original.x,original.top,original.z),original);
  assert.equal(floorAt(pier.x,pier.top,pier.z),null);
  Object.assign(p,{x:gx,y:gy,z:gz,time:25});
  p.progress(gx,gz);
  assert.ok(p.complete&&!p.unranked);
  assert.deepEqual(p.splits,[0,25]);
});

test('a flying pickup cancels momentum and a fall cannot turn the shortcut into a ranked finish',()=>{
  const cues=[],p=new Runner(name=>cues.push(name));
  const {x,y,z}=spot;
  Object.assign(p,{x,y:y+.1,z,started:true,time:7,ground:false,vx:18,vy:-12,vz:21});
  p.progress(x-1,z);
  assert.ok(p.unranked&&p.ground&&!p.complete);
  assert.deepEqual([p.speed,p.vy,p.support.id],[0,0,'last-launch']);
  Object.assign(p,{x:0,z:-60,y:chapter.waterline-2,ground:false,support:null});
  p.tick({});
  assert.equal(p.falls,1);
  for(let i=0;i<120&&p.respawning;i++)p.tick({});
  assert.ok(p.unranked&&p.ground&&!p.complete);
  assert.equal(p.support.id,'last-launch');
  for(let i=0;i<120&&!p.complete;i++)p.tick({forward:1,jump:i===0});
  assert.ok(p.complete&&p.unranked&&p.time<p.catAt+spot.popAt);
  assert.deepEqual(cues.filter(name=>name.startsWith('cat')),['catMeow','catPop']);
  assert.deepEqual(cues.slice(-2),['splash','finish']);
  p.newRun();
});

test('the cat jump reaches the water from rest or the edge even with a drifting stick',()=>{
  const [gx,gy,gz]=chapter.gate;
  for(const delay of [0,12,240])for(const movement of [
    {},{forward:1},{forward:.4,strafe:.7},{forward:-1},{strafe:-1,walk:true}
  ]){
    const p=new Runner();
    const {x,y,z}=spot;
    Object.assign(p,{started:true,x,y,z});
    p.progress(x,z);
    for(let i=0;i<delay;i++)p.tick(movement);
    assert.ok(p.ground&&!p.falls&&!p.complete&&p.support===p.safe.body);
    const height=p.y;
    p.tick({...movement,jump:true,disableClimbJump:true});
    assert.ok(!p.ground&&p.y>height&&p.vy>0);
    for(let i=0;i<130&&!p.complete;i++)p.tick({forward:.5,strafe:-.7});
    assert.ok(p.complete&&p.unranked&&!p.falls);
    assert.ok(Math.hypot(p.x-gx,p.z-gz)<.1&&p.y<=gy);
    p.newRun();
  }
});

test('the shortcut shows the jump binding, ordinary results and a small unranked note under the time',t=>{
  const p=new Runner();
  const nodes={overlay:{classList:{toggle(){}},dataset:{}},dialog:{querySelector:()=>null}};
  const old=globalThis.document;
  globalThis.document={getElementById:id=>nodes[id]??={}};
  t.after(()=>{p.newRun();if(old)globalThis.document=old;else delete globalThis.document});
  const page={player:p,best:{time:50,replay:'old'},settings:{},meter:{draw(){}},controls:{touch:true},bindings:{jump:'KeyJ'}};
  const {x,y,z}=spot;
  Object.assign(p,{x,y,z,started:true});
  p.progress(x,z);
  hud(page);
  assert.equal(nodes.catJumpHint.hidden,false);
  assert.equal(nodes.catJumpKey.textContent,'跳跃');
  page.controls.touch=false;
  hud(page);
  assert.equal(nodes.catJumpKey.textContent,'J');
  p.tick({jump:true});
  hud(page);
  assert.equal(nodes.catJumpHint.hidden,true);
  for(let i=0;i<120&&!p.complete;i++)p.tick({});
  assert.ok(p.complete);
  displayModal(page,'result');
  assert.equal(nodes.heading.textContent,'穿越完成');
  const html=nodes.content.innerHTML;
  assert.ok(html.includes(`<div class="resultTime">${timeText(p.time)}</div><div class="resultRanks" aria-live="polite"><small>成绩不参与排名</small></div>`));
  for(const text of ['个人最佳　00:50.00','实际水平路程','最高地速','掉落次数','排行榜','回看个人最佳','再跑一次','下一关'])assert.ok(html.includes(text),text);
  assert.doesNotMatch(html,/新的个人最佳|彩蛋通关/);
  assert.equal(page.refreshRanks,null);
  page.best=null;
  displayModal(page,'result');
  assert.match(nodes.content.innerHTML,/暂无个人最佳/);
  assert.doesNotMatch(nodes.content.innerHTML,/回看个人最佳/);
  assert.equal(page.refreshRanks,null);
});

test('starting a new run before the cat vanishes cancels the old bubble sound',()=>{
  const cues=[];
  const p=new Runner(name=>{if(name.startsWith('cat'))cues.push(name)});
  Object.assign(p,{x:spot.x,y:spot.y,z:spot.z,started:true});
  p.progress(p.x,p.z);
  p.newRun();
  for(let i=0;i<2/DT;i++)p.tick({forward:1});
  assert.deepEqual(cues,['catMeow']);
});

test('only actual contact counts, including crossing between fixed steps',()=>{
  const p=new Runner(),{x,y,z}=spot;
  for(const [height,offset] of [[y-4,0],[y+spot.height+.1,0],[y,.78]]){
    Object.assign(p,{x:x+1,z:z+offset,y:height});
    p.progress(x-1,p.z);
    assert.equal(p.catAt,null);
  }
  Object.assign(p,{y,z,time:3});
  p.progress(x-1,z);
  assert.equal(p.catAt,3);
});

test('the cat flies in camera space, finishes on game time and resets cleanly',()=>{
  const bytes=readFileSync(new URL('../assets/strand-cat.bin',import.meta.url));
  const cat=new RoofCat(new Scene(),spot,bytes,new Texture());
  const {geometry}=cat.cat;
  assert.equal(geometry.index.count,1412*3);
  assert.ok(geometry.index.array.every(i=>i<geometry.attributes.position.count));
  const base=new Box3().setFromBufferAttribute(geometry.attributes.position);
  assert.ok(Math.abs(base.min.y+.5)<.001);
  for(const pose of geometry.morphAttributes.position){
    for(let i=0;i<pose.count;i++)if(geometry.attributes.position.getY(i)<-.3)assert.ok(pose.getY(i)===0);
  }
  for(const aspect of [16/9,9/19]){
    const cam=new PerspectiveCamera(72,aspect,.054,1850);
    cam.position.set(spot.x,spot.y+1.6,-spot.z-.52);
    cam.updateMatrixWorld();
    const p={catAt:null,time:20};
    cat.update(p,cam,false,1);
    assert.ok(cat.cat.visible&&cat.shadow.visible&&!cat.active);
    p.catAt=p.time;
    cat.update(p,cam,false,1);
    assert.ok(!cat.cat.visible&&!cat.shadow.visible&&cat.active);
    p.time+=.78;
    cat.update(p,cam,false,1);
    const pos=cat.flyer.position.clone();
    assert.ok(pos.x>cat.flyer.scale.x/2&&pos.x+cat.flyer.scale.x/2<cat.camera.right);
    cam.rotation.y=Math.PI;cam.updateMatrixWorld();
    cat.update(p,cam,false,1);
    assert.ok(cat.flyer.position.equals(pos));
    p.time=p.catAt+spot.popAt+.001;
    cat.update(p,cam,false,1);
    assert.ok(cat.active&&!cat.flyer.visible);
    p.time=p.catAt+catDuration+.01;
    cat.update(p,cam,false,1);
    assert.ok(!cat.cat.visible&&!cat.active);
    cat.update({time:0,catAt:null},cam,true,1);
    assert.ok(!cat.cat.visible&&!cat.active);
  }
  cat.dispose();
});

test('the winged cat on No. 9 greets a runner carrying two pinwheels without advancing the course',t=>{
  selectLevel('summer');
  t.after(()=>selectLevel('strand'));
  const c=chapter.roofCat,building=floorAt(c.x,c.y,c.z);
  assert.equal(building.id,'flat-shell');
  assert.equal(building.x0,14);
  assert.equal(building.z,-53);
  assert.ok(Math.abs(c.y-building.top-.225)<1e-6);
  assert.ok(Math.hypot(c.x-14.73,c.z+54.75)<.15);
  const cues=[],p=new Runner(name=>{if(name.startsWith('cat'))cues.push(name)});
  Object.assign(p.safe,{x:14.308,y:building.top,z:-56.973,yaw:.189,body:building});
  p.spawn();
  Object.assign(p,{held:[0,1],pinwheels:3});
  for(let i=0;i<100&&p.catAt===null;i++)p.tick({walk:true,forward:1,align:false});
  assert.equal(p.catAt,p.time);
  assert.equal(p.support,building);
  assert.equal(p.unranked,false);
  assert.deepEqual(cues,['catMeow']);
  for(let i=0;i<2/DT;i++)p.tick({align:false});
  assert.deepEqual(cues,['catMeow','catPop']);
  assert.deepEqual(p.held,[0,1]);
  assert.equal(p.pinwheels,3);
  assert.equal(p.cp,0);
  assert.equal(p.complete,false);
  assert.deepEqual(p.installed,[-1,-1,-1,-1]);
  const bytes=readFileSync(new URL('../assets/summer-cat.bin',import.meta.url));
  const cat=new RoofCat(new Scene(),c,bytes,new Texture());
  const cam=new PerspectiveCamera(72,16/9,.054,1850);
  cat.update({...p,time:p.catAt+.75},cam,false,1,p.foundCats.has('summer'));
  assert.ok(cat.active&&cat.flyer.position.x<0);
  cat.dispose();
});

test('Guan Yu is reachable above the mall spawn without changing the checkpoint or score',t=>{
  selectLevel('mall');
  t.after(()=>selectLevel('strand'));
  const cues=[],p=new Runner(name=>{if(name.startsWith('cat'))cues.push(name)});
  const {x,y,z}=chapter.roofCat,canopy=floorAt(x,y,z);
  assert.deepEqual([x,z],[p.x,p.z]);
  assert.equal(canopy.id,'soffit');
  assert.equal(canopy.top,y);
  p.progress(x,z);
  assert.equal(p.catAt,null);

  const pilot=new MallPilot();
  for(let i=0;i<1200&&!p.cp;i++)p.tick(pilot.drive(p));
  assert.equal(p.cp,1);
  p.spawn();
  // Line up beside the first post. Kick across to the entrance wall,
  // release above the lip and step onto the canopy.
  for(let i=0;i<65;i++)p.tick({forward:i<25?1:0});
  let crossed=false;
  for(let i=0;i<500&&p.support!==canopy;i++){
    const kick=p.scramble?.o.id==='clock-post'&&p.y>=4.15;
    if(kick)crossed=true;
    p.yaw=crossed?-Math.PI/2:p.z>=-59.4?Math.PI/2:0;
    p.tick({forward:p.scramble&&p.y>8?0:1,jump:i===47||kick,align:false});
  }
  assert.equal(p.support,canopy);
  for(let i=0;i<1000&&p.catAt===null;i++){
    p.yaw=Math.atan2(x-p.x,z-p.z);
    p.tick({forward:1,align:false});
  }
  assert.equal(p.catAt,p.time);
  assert.deepEqual(cues,['catMeow']);
  for(let i=0;i<2/DT;i++)p.tick({});
  assert.deepEqual(cues,['catMeow','catPop']);
  assert.equal(p.support,canopy);
  assert.equal(p.cp,1);
  assert.equal(p.falls,0);
  assert.equal(p.unranked,false);
  assert.equal(p.complete,false);
});

for(const [id,ground] of [['strand','takeoff'],['nap','schoolyard'],['summer','lane-square'],['mall','foyer']]){
  test(`${id} discovery moves the cat from the course to the ${ground} menu preview`,t=>{
    selectLevel(id);
    t.after(()=>selectLevel('strand'));
    const bytes=readFileSync(new URL(`../assets/${id}-cat.bin`,import.meta.url));
    const cat=new RoofCat(new Scene(),chapter.roofCat,bytes,new Texture());
    const start=cat.cat.position.clone();
    const p={catAt:null,time:0};
    for(const aspect of [16/9,9/19]){
      const cam=new PerspectiveCamera(68,aspect,.054,1850);
      const [cx,cy,cz]=chapter.hero;
      cam.position.set(cx,cy,-cz);
      cat.update(p,cam,true,1,false,5);
      assert.ok(!cat.guest.visible&&!cat.guestShadow.visible&&!cat.cat.visible);
      cat.update(p,cam,false,1,false,5);
      assert.ok(cat.cat.visible&&cat.shadow.visible&&!cat.guest.visible&&!cat.guestShadow.visible);
      assert.ok(cat.cat.position.equals(start));
      cat.update(p,cam,true,1,true,6);
      assert.ok(cat.guest.visible&&cat.guestShadow.visible&&!cat.active&&!cat.cat.visible);
      const {x,y,z}=cat.guest.position;
      const forward=cat.guest.getWorldDirection(new Vector3());
      const toCamera=new Vector3(cx-x,0,-cz-z).normalize();
      assert.ok(forward.dot(toCamera)>.9999);
      const platform=floorAt(x,0,-z);
      assert.equal(platform.id,ground);
      assert.equal(y-cat.guest.scale.y/2,platform.top);
      assert.ok(cat.guest.morphTargetInfluences[1]!==0);
      cat.update(p,cam,true,0,true,7);
      assert.deepEqual(cat.guest.morphTargetInfluences,[0,0]);
      cat.update(p,cam,false,1,true,8);
      assert.ok(!cat.cat.visible&&!cat.shadow.visible&&!cat.guest.visible&&!cat.guestShadow.visible&&!cat.active);
      cat.update({time:1},cam,false,1,false,9);
      assert.ok(!cat.cat.visible&&!cat.guest.visible&&!cat.active);
    }
    cat.dispose();
  });
}
