import test from 'node:test';
import assert from 'node:assert/strict';
import {Controls} from '../src/input.js';
import {viewport} from '../src/viewport.js';
import {placePads} from '../src/touch-layout.js';
import {selectLevel,solids} from '../src/level.js';
import {Runner,tune,DT} from '../src/physics.js';

function phone(t,rotated=false,level='strand'){
  selectLevel(level);
  const elements={};
  for(const id of ['world','touch','jump','leftJump','slide','stick','knob','runLock']){
    const classes=new Set();
    elements[id]=Object.assign(new EventTarget(),{
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},
      style:{setProperty(k,v){this[k]=v}},focus(){},setPointerCapture(){},
      clientWidth:100,offsetLeft:12,offsetTop:5,dataset:{}
    });
  }
  const screen=(x,y)=>rotated?{clientX:390-y,clientY:x}:{clientX:x,clientY:y};
  elements.stick.getBoundingClientRect=()=>{
    const {clientX,clientY}=screen(170,260);
    return {left:clientX-60,top:clientY-60,width:120,height:120};
  };
  elements.jump.getBoundingClientRect=()=>{
    const {clientX,clientY}=screen(746,288);
    return {left:clientX-47,top:clientY-47,width:94,height:94};
  };
  const document=Object.assign(new EventTarget(),{getElementById:id=>elements[id]});
  viewport.sideways=rotated;
  Object.assign(globalThis,{window:new EventTarget(),matchMedia:()=>({matches:true}),document,
    innerWidth:rotated?390:844,innerHeight:rotated?844:390});
  t.after(()=>{
    viewport.sideways=false;
    for(const k of ['window','document','innerWidth','innerHeight','matchMedia'])delete globalThis[k];
  });
  const events=[];
  const player=Object.assign(new Runner(name=>events.push(name)),{x:0,z:-10,vz:tune.ground,yaw:0,pitch:0});
  const controls=new Controls({player,settings:{touchMoveMode:'floating',autoRun:true,touchAccel:false},playable:()=>true,inMenu:()=>false});
  const send=(type,id,x,y,el=document)=>el.dispatchEvent(Object.assign(new Event(type),{pointerType:'touch',pointerId:id,...screen(x,y)}));
  const press=(pad,id,x,y)=>send('pointerdown',id,x,y,elements[pad]);
  const move=(id,x,y)=>send('pointermove',id,x,y);
  const release=(id,x,y)=>send('pointerup',id,x,y);
  const push=()=>{press('world',1,110,300);move(1,110,254)};
  return {elements,controls,player,events,press,move,release,send,push};
}

for(const rotated of [false,true]){
  test('fixed touch starts at the saved centre, with independent aim, rotated='+rotated,t=>{
    const {controls,elements,player,press,move,release}=phone(t,rotated);
    controls.page.settings.touchMoveMode='fixed';
    press('stick',1,170,216);
    assert.equal(controls.read().forward,1);
    move(1,170,90);
    assert.deepEqual([controls.stick.ox,controls.stick.oy],[170,260]);
    assert.equal(elements.stick.style.left,'');
    assert.equal(elements.stick.style.top,'');
    press('world',2,550,170);move(2,580,170);
    assert.ok(player.yaw>0);
    move(1,170,260);
    assert.equal(controls.read().forward,0);
    release(1,170,260);
    assert.equal(controls.aimId,2);
    assert.equal(elements.knob.style.transform,'');
  });

  test('direction pad steers on one pointer while jumping, rotated='+rotated,t=>{
    const {controls,player,press,move,release,elements,send}=phone(t,rotated);
    controls.page.settings.touchMoveMode='dpad';
    for(const f of [1,-1]){
      const y=260-40*f;
      press('stick',1,170,y);
      for(const side of [0,-1,0,1]){
        move(1,170+side*40,y);
        const data=controls.read();
        assert.deepEqual([data.forward,data.strafe],[f,side]);
        assert.equal(elements.stick.dataset.dir,(f>0?'u':'d')+(side<0?'l':side?'r':''));
        player.tick(data);
        assert.ok(Math.abs(Math.hypot(player.aimX,player.aimZ)-1)<1e-8);
        assert.equal(player.yaw,0);
      }
      press('jump',2,746,288);
      const data=controls.read();
      assert.ok(data.jump&&data.hold&&data.strafe===1&&data.forward===f);
      release(2,746,288);
      send(f>0?'pointerup':'pointercancel',1,210,y);
      assert.equal(elements.stick.dataset.dir,'');
      assert.equal(controls.read().forward,0);
      assert.equal(controls.read().strafe,0);
    }
  });
}

function nearWall(t,side,rotated=false,mode='floating'){
  const device=phone(t,rotated,'city');
  const {controls,player,press,move}=device;
  controls.page.settings.autoRun=false;
  controls.page.settings.touchMoveMode=mode;
  Object.assign(player,{x:side>0?-12.02:11.92,y:22,z:77,ground:false,coyote:0});
  const [cx,cy]=mode==='floating'?[110,300]:[170,260];
  press(mode==='floating'?'world':'stick',1,cx,cy);
  const r=controls.stick.radius;
  const steer=(x,y=0)=>move(1,cx+r*x,cy-r*y);
  const step=()=>player.tick(controls.read());
  return {...device,steer,step};
}

for(const side of [-1,1])test('smart wall run starts sideways, holds with less pressure and tolerates a 100 ms release, side '+side,t=>{
  const {controls,player,events,steer,step,release}=nearWall(t,side,side<0);
  steer(-side);step();
  assert.equal(player.wall,null);
  steer(side*.54);step();
  assert.equal(player.wall,null);
  steer(side*.56);step();
  assert.equal(player.wall?.side,side);
  steer(side*.31);
  for(let i=0;i<25;i++)step();
  assert.equal(player.wall?.side,side);
  assert.equal(player.aimZ,0);
  assert.equal(controls.stick.locked,false);
  release(1,110,300);
  for(let i=0;i<Math.round(.1/DT);i++){step();assert.ok(player.wall)}
  step();
  assert.equal(player.wall,null);
  assert.deepEqual(events.filter(e=>e==='wall'),['wall']);
});

for(const mode of ['fixed','floating','dpad'])for(const side of [-1,1]){
  test(mode+' keeps both forward diagonals on wall side '+side,t=>{
    const {player,steer,step,events,press}=nearWall(t,side,side<0,mode);
    steer(0,1);step();
    const contact=player.wall;
    assert.equal(contact?.side,side);
    for(const x of [side,-side]){
      steer(x*.8,.8);
      for(let i=0;i<24;i++){
        step();
        assert.equal(player.wall,contact);
      }
      assert.ok(player.aimX*x>0&&player.aimZ>0);
    }
    assert.equal(events.filter(e=>e==='wall').length,1);
    press('jump',2,746,288);step();
    assert.ok(player.lostWall?.kicked&&!player.wall);
  });
}

for(const mode of ['fixed','floating'])for(const side of [-1,1]){
  test(mode+' holds through 70 degrees and releases beyond it on wall side '+side,t=>{
    const {player,steer,step}=nearWall(t,side,side<0,mode);
    steer(0,1);step();
    const contact=player.wall;
    assert.equal(contact?.side,side);
    const outward=(degrees,travel=1)=>{
      const a=degrees*Math.PI/180;
      steer(-side*travel*Math.sin(a),travel*Math.cos(a));
    };
    for(const degrees of [46,60,69.9,70]){
      outward(degrees,.6);
      for(let i=0;i<16;i++){step();assert.equal(player.wall,contact)}
    }
    outward(70);step();
    assert.equal(player.wall,contact);
    outward(70.1);step();
    assert.equal(player.wall,null);
    assert.equal(player.lostWall.releasedAt,player.time);
  });
}

test('forward to side keeps the run, outward steering past 70 degrees releases immediately',t=>{
  const {player,steer,step}=nearWall(t,1);
  steer(0,1);step();
  const contact=player.wall;
  assert.ok(contact);
  steer(1);
  for(let i=0;i<24;i++)step();
  assert.equal(player.wall,contact);
  steer(-1,.3);step();
  assert.equal(player.wall,null);
  assert.equal(player.lostWall.releasedAt,player.time);
});

for(const cancel of ['back','slide','pointercancel'])test('smart wall support ends immediately on '+cancel,t=>{
  const {player,steer,step,press,send}=nearWall(t,1);
  steer(1);step();
  assert.ok(player.wall);
  if(cancel==='back')steer(1,-.5);
  if(cancel==='slide')press('slide',2,650,335);
  if(cancel==='pointercancel')send('pointercancel',1,150,300);
  step();
  assert.equal(player.wall,null);
});

test('a released sideways push cannot start a new wall run or add forward movement',t=>{
  const {player,steer,step,release}=nearWall(t,1);
  player.x=-14;
  player.vz=0;player.airLimit=tune.ground;
  steer(1);step();
  assert.ok(!player.wall&&player.vx>0);
  assert.equal(player.vz,0);
  player.x=-12.02;
  release(1,150,300);step();
  assert.equal(player.wall,null);
});

test('sideways input and jump can chain alternating walls without a forward command',t=>{
  const {player,controls,press,release,steer,step,events}=nearWall(t,-1);
  Object.assign(player,{x:-3.2,y:7.6,z:152.3});
  steer(-1);step();
  assert.equal(player.wall?.side,-1);
  for(const side of [1,-1,1,-1]){
    steer(side);
    press('jump',2,746,288);step();release(2,746,288);
    assert.ok(player.lostWall?.kicked&&!player.wall);
    for(let i=0;i<80&&!player.wall;i++){
      const input=controls.read();
      assert.equal(input.forward,0);
      player.tick(input);
    }
    assert.equal(player.wall?.side,side);
  }
  assert.equal(events.filter(e=>e==='wall').length,5);
  assert.equal(events.filter(e=>e==='kick').length,4);
});

test('a sideways push on a bevel follows the camera along the real face',t=>{
  const {player,controls,press,move}=phone(t);
  const body=solids.find(b=>b.id==='turn-cut');
  const {ix,iz}=body.cut;
  for(const side of [-1,1]){
    player.newRun();controls.clear();
    const tx=-iz*side,tz=ix*side,yaw=Math.atan2(tx,tz);
    Object.assign(player,{x:body.x-.32*ix,z:body.z-.32*iz,y:6,yaw,lastYaw:yaw,coyote:0,
      ground:false,vx:tx*tune.ground,vz:tz*tune.ground});
    press('world',1,110,300);move(1,110+side*42,300);
    player.tick(controls.read());
    assert.equal(player.wall?.body,body);
    assert.equal(player.wall.side,side);
    assert.ok(player.vx*tx+player.vz*tz>0);
  }
});

test('sideways touch never substitutes for forward input on a front climb',t=>{
  const {player,steer,step}=nearWall(t,1);
  player.yaw=Math.PI/2;
  steer(1);step();
  assert.equal(player.action,'air');
  steer(0,1);step();
  assert.equal(player.action,'climb');
});

for(const pad of ['jump','leftJump','Space'])for(const phase of ['climb','slip']){
  test(pad+' pushes off by default during '+phase,t=>{
    const {player,controls,events,steer,step,press,release}=nearWall(t,1,pad==='leftJump');
    player.yaw=Math.PI/2;
    if(pad==='Space'){
      release(1,110,300);
      controls.touch=false;
      controls.keys.add('KeyW');
    }else steer(0,1);
    for(let i=0;i<2/DT&&player.action!==phase;i++)step();
    assert.equal(player.action,phase);
    if(pad==='Space')controls.down({code:pad,preventDefault(){}});
    else {press(pad,2,746,288);release(2,746,288)}
    step();
    assert.equal(player.scramble,null);
    assert.equal(player.vx,-tune.reboundSpeed);
    assert.ok(player.vy>0);
    assert.equal(events.filter(e=>e==='kick').length,1);
  });
}

for(const mode of ['smart','classic'])test(mode+' disabled climb jumps keep the front grip during ascent and slip',t=>{
  const {player,controls,events,steer,step,press,release}=nearWall(t,1);
  controls.page.settings.touchWallMode=mode;
  controls.page.settings.disableClimbJump=true;
  player.yaw=Math.PI/2;
  steer(0,1);step();
  const grip=player.scramble;
  assert.ok(grip);
  for(const phase of ['climb','slip']){
    for(let i=0;i<2/DT&&player.action!==phase;i++)step();
    assert.equal(player.action,phase);
    for(const pad of ['jump','leftJump']){
      const y=player.y;
      press(pad,2,746,288);release(2,746,288);step();
      assert.equal(player.scramble,grip);
      assert.ok(phase==='climb'?player.y>y:player.y<y);
      assert.equal(player.buffer,0);
    }
  }
  assert.ok(!events.includes('kick'));
  // An external keyboard uses the same preference. Re-enabling takes
  // effect on a fresh press without replaying a blocked one.
  controls.down({code:'Space',preventDefault(){}});
  step();
  assert.equal(player.scramble,grip);
  assert.equal(player.buffer,0);
  controls.page.settings.disableClimbJump=false;
  step();
  assert.equal(player.scramble,grip);
  controls.keys.delete('Space');
  controls.down({code:'Space',preventDefault(){}});
  step();
  assert.equal(player.scramble,null);
  assert.equal(player.vx,-tune.reboundSpeed);
  assert.equal(events.filter(e=>e==='kick').length,1);
});

test('a blocked climb tap is consumed before turning, then a new tap can kick off the side',t=>{
  const {player,controls,events,steer,step,press,release}=nearWall(t,1);
  controls.page.settings.disableClimbJump=true;
  player.yaw=Math.PI/2;
  steer(0,1);step();
  assert.equal(player.action,'climb');
  press('jump',2,746,288);release(2,746,288);
  player.yaw=0;
  step();
  assert.equal(player.action,'wall');
  assert.ok(!events.includes('kick'));
  press('jump',2,746,288);step();
  assert.ok(player.lostWall?.kicked&&player.vy>0);
});

test('touch still gets 120 ms to kick after running off a wall',t=>{
  const {player,steer,step,press,release}=nearWall(t,1);
  Object.assign(player,{yaw:Math.PI,vz:-19});
  steer(0,1);step();
  assert.ok(player.wall);
  for(let i=0;i<15&&player.wall;i++)step();
  assert.equal(player.action,'air');
  for(let i=1;i<Math.floor(.12/DT);i++)step();
  press('leftJump',2,92,140);release(2,92,140);step();
  assert.ok(player.lostWall?.kicked&&player.vy>0);
});

for(const disabled of [false,true]){
  test('the first tap grabs a ledge, the second follows disableClimbJump='+disabled,t=>{
    const {player,controls,events,step,press,release}=nearWall(t,1);
    controls.page.settings.disableClimbJump=disabled;
    Object.assign(player,{yaw:Math.PI/2,y:34.5,vz:0});
    press('jump',2,746,288);step();release(2,746,288);
    assert.equal(player.action,'climb');
    assert.ok(player.vault?.tall);
    press('jump',2,746,288);step();release(2,746,288);
    if(!disabled){
      assert.equal(player.vault,null);
      assert.equal(player.vx,-tune.reboundSpeed);
      assert.ok(events.includes('kick'));
      return;
    }
    assert.equal(player.action,'climb');
    for(let i=0;i<1/DT&&!player.ground;i++)step();
    assert.ok(player.ground&&player.y===37);
    assert.ok(!events.includes('kick'));
  });

  test('a tap buffered just before frontal contact follows disableClimbJump='+disabled,t=>{
    const {player,controls,events,steer,step,press,release}=nearWall(t,1);
    controls.page.settings.disableClimbJump=disabled;
    Object.assign(player,{x:-12.37,y:34,yaw:Math.PI/2,vx:tune.ground,vz:0,vy:5,
      jumpAge:.1,groundLaunch:true,takeoff:.7,airLimit:tune.ground});
    steer(0,1);
    press('leftJump',2,92,140);release(2,92,140);step();
    assert.ok(player.buffer>0&&!player.vault);
    for(let i=0;i<8;i++)step();
    assert.equal(events.includes('kick'),!disabled);
    assert.equal(player.action,disabled?'climb':'air');
    if(disabled)assert.ok(player.vault?.tall);
    else assert.ok(player.vx<0);
  });
}

test('classic mode requires forward and keeps its original release window',t=>{
  const {controls,player,steer,step}=nearWall(t,1);
  controls.page.settings.touchWallMode='classic';
  steer(1);step();
  assert.equal(player.wall,null);
  steer(1,.3);step();
  assert.ok(player.wall);
  steer(1);
  for(let i=0;i<10;i++){step();assert.ok(player.wall)}
  step();
  assert.equal(player.wall,null);
});

test('smart mode cannot turn keyboard strafing into a wall run on a touch device',t=>{
  const {controls,player,release,step}=nearWall(t,1);
  release(1,110,300);
  controls.keys.add('KeyD');step();
  assert.equal(player.wall,null);
  controls.keys.add('KeyW');step();
  assert.ok(player.wall);
  controls.keys.delete('KeyW');step();
  assert.equal(player.wall,null);
});

for(const rotated of [false,true])test('one thumb can slide, sweep to jump, then look without turning during the sweep '+(rotated?'(rotated)':'(native)'),t=>{
  const {player,controls,events,press,move,release,push,elements}=phone(t,rotated);
  push();
  assert.equal(elements.stick.style.left,'98px');
  assert.equal(elements.stick.style.top,'295px');
  press('slide',2,650,335);
  player.tick(controls.read());
  assert.ok(player.slide);
  move(2,681,320);move(2,746,288);
  assert.equal(player.yaw,0);assert.equal(player.pitch,0);
  assert.equal(elements.jump.classList.contains('down'),true);
  assert.equal(elements.slide.classList.contains('down'),false);
  player.tick(controls.read());
  assert.equal(player.slideJump,true);
  assert.equal(player.ground,false);
  move(2,776,290);
  assert.ok(player.yaw>0);
  release(2,776,290);
  const next=controls.read();
  assert.equal(next.forward,1);
  assert.ok(!next.hold&&!next.jump&&!next.crouch);
  assert.deepEqual(events.filter(e=>e==='jump'||e==='slide'),['slide','jump']);
});

test('even a fast sweep across both buttons between physics ticks produces one slide and one jump',t=>{
  const {player,controls,events,press,release,push}=phone(t);
  push();press('slide',2,650,335);release(2,820,251);
  for(let i=0;i<3;i++)player.tick(controls.read());
  assert.deepEqual(events.filter(e=>e==='jump'||e==='slide'),['slide','jump']);
  assert.ok(player.slideJump);
  assert.equal(player.yaw,0);
});

test('left jump and slide sweeps never take control away from a third finger aiming',t=>{
  const {player,controls,press,move,release,push}=phone(t);
  push();press('world',2,470,135);move(2,480,135);
  press('leftJump',3,92,140);move(3,120,154);
  const a=controls.read();
  assert.ok(a.jump&&a.forward===1&&a.hold);
  press('jump',4,746,288);release(3,120,154);
  const b=controls.read();
  assert.ok(!b.jump&&b.hold);
  release(4,746,288);
  press('slide',3,650,335);move(3,680,321);move(3,746,288);
  assert.equal(controls.aimId,2);
  move(2,490,135);
  assert.ok(Math.abs(player.yaw-20*3.55/844)<1e-9);
  assert.equal(player.pitch,0);
  assert.ok(controls.read().slide);
  assert.ok(controls.read().jump);
});

for(const rotated of [false,true])for(const jumpFirst of [true,false]){
  test(`a screen swipe works through takeoff and jump release, jumpFirst=${jumpFirst}, rotated=${rotated}`,t=>{
    const {controls,player,push,press,move,release,send,events}=phone(t,rotated);
    push();
    if(!jumpFirst)press('world',3,440,132);
    press('jump',2,746,288);
    player.tick(controls.read());
    assert.equal(player.ground,false);
    if(jumpFirst)press('world',3,440,132);
    assert.equal(player.yaw,0);
    move(2,723,275);
    move(3,500,132);
    assert.ok(Math.abs(player.yaw-60*3.55/844)<1e-9);
    assert.equal(player.pitch,0);
    const held=controls.read();
    assert.ok(held.hold&&!held.jump&&held.forward===1);
    release(2,723,275);
    send('lostpointercapture',2,723,275);
    move(3,560,132);
    assert.ok(Math.abs(player.yaw-120*3.55/844)<1e-9);
    assert.equal(controls.aimId,3);
    assert.equal(controls.read().hold,false);
    assert.deepEqual(events.filter(name=>name==='jump'),['jump']);
  });
}

for(const end of ['pointerup','pointercancel','lostpointercapture']){
  test('held jump can resume aiming from its latest coordinates on '+end,t=>{
    const {controls,player,press,move,send}=phone(t);
    press('world',2,445,120);
    press('jump',3,746,288);
    move(3,610,196);
    move(2,485,120);
    const yaw=player.yaw;
    send(end,2,485,120);
    assert.equal(controls.aimId,3);
    move(3,615,196);
    assert.equal(player.yaw,yaw);
    move(3,635,196);
    assert.ok(Math.abs(player.yaw-yaw-20*3.55/844)<1e-9);
    assert.equal(player.pitch,0);
    assert.equal(controls.read().hold,true);
  });
}

test('screen aim survives a concurrent slide-to-jump and a held left jump never takes over',t=>{
  const {controls,player,push,press,move,release}=phone(t);
  push();
  press('slide',2,650,335);
  player.tick(controls.read());
  press('world',3,460,120);
  move(2,691,315);move(2,746,288);
  player.tick(controls.read());
  assert.ok(player.slideJump);
  assert.equal(player.yaw,0);
  move(3,490,120);
  assert.ok(Math.abs(player.yaw-30*3.55/844)<1e-9);
  press('leftJump',4,120,180);
  release(2,746,288);release(3,490,120);
  assert.equal(controls.aimId,null);
  assert.equal(controls.moveId,1);
  assert.ok(controls.read().hold);
});

test('overlapping swipes hand off without replaying ignored motion or retaining cleared contacts',t=>{
  const {controls,player,press,move,release}=phone(t);
  press('world',2,440,132);
  press('jump',3,746,288);
  press('world',4,500,120);
  move(4,630,178);
  move(2,460,132);
  release(2,460,132);
  assert.equal(controls.aimId,4);
  move(4,660,178);
  assert.ok(Math.abs(player.yaw-50*3.55/844)<1e-9);
  assert.equal(player.pitch,0);
  controls.clear();
  press('world',5,400,100);release(5,400,100);
  assert.equal(controls.aimId,null);
  assert.equal(controls.read().hold,false);
});

test('a WebView without pointer capture still accepts a jump and a drag on the button',t=>{
  const {controls,player,press,move,release,elements}=phone(t);
  elements.jump.setPointerCapture=()=>{throw new Error('unavailable')};
  press('jump',2,746,288);
  assert.equal(controls.read().jump,true);
  move(2,781,288);
  assert.ok(Math.abs(player.yaw-30*3.55/844)<1e-9);
  release(2,781,288);
  assert.equal(controls.read().hold,false);
});

test('cancel, reset and pinwheel fitting do not leave actions or auto-run locked',t=>{
  const {controls,player,elements,push,release,press,send}=phone(t);
  for(const reason of ['cancel','clear','mount']){
    push();
    for(let n=0;n<60;n++)controls.read();
    assert.equal(elements.runLock.hidden,false);
    if(reason==='cancel')send('pointercancel',1,110,254);
    else{
      release(1,110,254);
      assert.equal(controls.read().forward,1);
      press('slide',2,650,335);
      if(reason==='clear')controls.clear();
      else{player.mount={};controls.read();player.mount=null;release(2,650,335)}
    }
    assert.equal(elements.runLock.hidden,true);
    const input=controls.read();
    assert.ok(!input.crouch&&!input.jump&&!input.forward);
  }
});

test('pad layout adapts to phone safe areas, saved positions, and invalid preferences',()=>{
  const saved={jump:{x:.6,y:.47,size:120,opacity:65},slide:{x:.6,y:.47},stick:{size:0,x:Infinity,y:-1}};
  for(const [w,h] of [[320,374],[374,320],[390,844],[738,390],[844,390],[1024,768]]){
    for(const prefs of [null,saved]){
      const pads=placePads(w,h,prefs,true);
      for(const p of Object.values(pads)){
        const r=p.size/2;
        assert.ok(p.x>=r&&p.x<=w-r&&p.y>=r&&p.y<=h-r);
        for(const q of Object.values(pads))if(q!==p)assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=(q.size+p.size)/2);
      }
      if(prefs)assert.equal(pads.jump.opacity,65);
    }
    assert.equal(placePads(w,h,saved,false).leftJump,undefined);
  }
});

test('the entire direction square stays clear of other buttons even with a saved layout',()=>{
  for(const [w,h] of [[320,374],[390,844],[640,320],[844,390],[1024,768]]){
    for(const saved of [null,{stick:{x:.5,y:.55,size:145,opacity:70},jump:{x:.6,y:.6}}]){
      const {stick,...buttons}=placePads(w,h,saved,true,true);
      const r=stick.size/2;
      assert.ok(stick.x>=r&&stick.x<=w-r&&stick.y>=r&&stick.y<=h-r);
      if(saved)assert.equal(stick.opacity,70);
      for(const b of Object.values(buttons)){
        const dx=Math.max(0,Math.abs(stick.x-b.x)-r);
        const dy=Math.max(0,Math.abs(stick.y-b.y)-r);
        assert.ok(Math.hypot(dx,dy)>=b.size/2);
      }
    }
  }
});
