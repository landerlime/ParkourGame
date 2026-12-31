import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Scene,Texture,PerspectiveCamera,Vector3} from 'three';
import {chapter,selectLevel,solids,floorAt} from '../src/level.js';
import {Runner,DT} from '../src/physics.js';
import {RoofCat,catDuration} from '../src/maps/strand-cat.js';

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
    assert.deepEqual(cues,['catMeow']);
    for(let i=0;i<2/DT;i++)p.tick({});
    assert.deepEqual(cues,['catMeow','catPop']);
    assert.equal(p.cp,0);
    assert.equal(p.falls,0);
    p.newRun();
    Object.assign(p,{x:x+1,y,z,time:1});
    p.progress(x-1,z);
    assert.deepEqual(cues,['catMeow','catPop','catMeow']);
    selectLevel('mall');
    assert.equal(chapter.roofCat,undefined);
  }finally{selectLevel('strand')}
});

test('walking to the cat plays one meow at contact and one pop at disappearance',()=>{
  const cues=[];
  const p=new Runner(name=>{if(name.startsWith('cat'))cues.push([name,p.time])});
  const x=spot.x-1,z=spot.z-4;
  Object.assign(p.safe,{x,y:spot.y,z,body:floorAt(x,spot.y,z)});
  p.spawn();
  assert.equal(p.support.id,'high-shaft');
  assert.equal(p.y,spot.y);
  assert.equal(p.catAt,null);
  const aim=p.yaw=Math.atan2(spot.x-p.x,spot.z-p.z);
  const safe=p.safe;
  for(let i=0;i<155&&p.catAt==null;i++)p.tick({forward:1,walk:true,align:false});
  assert.equal(p.catAt,p.time);
  assert.equal(p.support,roof);
  assert.equal(p.yaw,aim);
  assert.equal(p.safe,safe);
  assert.equal(p.cp,0);
  assert.equal(p.complete,false);
  const when=p.catAt;
  assert.deepEqual(cues,[['catMeow',when]]);
  for(let i=0;i<2/DT;i++)p.tick({align:false});
  assert.deepEqual(cues.map(c=>c[0]),['catMeow','catPop']);
  assert.ok(cues[1][1]>=when+spot.popAt&&cues[1][1]<when+spot.popAt+DT);
  assert.equal(p.catAt,when);
  p.returnToCheckpoint();
  for(let i=0;i<.5/DT;i++)p.tick({});
  assert.equal(p.catAt,when);
  assert.equal(cues.length,2);
  p.newRun();
  assert.equal(p.catAt,null);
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
  cat.update({...p,time:p.catAt+.75},cam,false,1);
  assert.ok(cat.active&&cat.flyer.position.x<0);
  cat.dispose();
});

for(const [id,ground] of [['strand','takeoff'],['nap','schoolyard'],['summer','lane-square']]){
  test(`${id} discovery adds a menu guest on the ${ground} without changing the run or replay`,t=>{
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
      assert.ok(cat.cat.visible&&!cat.guest.visible&&!cat.guestShadow.visible);
      assert.ok(cat.cat.position.equals(start));
      cat.update({time:1},cam,false,1,true,9);
      assert.ok(!cat.cat.visible&&!cat.guest.visible&&!cat.active);
    }
    cat.dispose();
  });
}
