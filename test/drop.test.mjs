import {afterAir} from './pace.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,tune as T} from '../src/physics.js';
import {solids} from '../src/level.js';

const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);
const held={crouch:true};
function falling(state={}){
  const events=[];
  const p=Object.assign(new Runner(e=>events.push(e)),{
    x:1,z:-9,y:8,vz:T.ground,ground:false,coyote:0,...state,
  });
  p.fallPeak=state.fallPeak??p.y;
  return {p,events};
}
function land(p,control=i=>({crouch:true,slide:i===0})){
  let ticks=0;
  while(ticks<240&&!p.ground)p.tick(control(ticks++));
  assert.ok(p.ground);
  return ticks-1;
}

test('holding crouch without forward input cannot boost, stop or start a slide on impact',()=>{
  for(const speed of [0,4.1,4.11,T.ground,18])for(const y of [1.8,8,14]){
    const {p,events}=falling({y,vz:speed});
    const ticks=land(p);
    near(p.speed,afterAir(speed,ticks));
    assert.deepEqual(events,['land']);
    assert.ok(p.low&&!p.slide&&!p.queuedSlide);
    const fast=p.speed>=T.ground-1e-6;
    p.tick({...held,forward:1});
    assert.equal(p.action,fast?'slide':'crouch');
    assert.equal(events.includes('slide'),fast);
    assert.equal(p.bonus,null);
    p.tick({forward:1});
    assert.ok(!p.low&&!p.slide&&p.vz>0);
  }
});

test('early holds always slide, a four metre drop extends only the bonus from 12 to 30 ticks',()=>{
  const run={forward:1};
  for(const y of [1.8,3.99,4,8,14]){
    const contact=land(falling({y,jumped:true}).p,()=>run);
    for(const early of [0,11,12,23,29,30,36]){
      const {p,events}=falling({y,jumped:true});
      const press=contact-early;
      land(p,i=>({...run,crouch:i>=press,slide:i===press}));
      const eligible=early<(y>=4?30:12);
      assert.equal(p.action,'slide',y+' m, '+early+' ticks early');
      assert.equal(events.filter(e=>e==='slide').length,1);
      assert.equal(p.bonus?.action,eligible?'slide':undefined);
      near(p.speed,T.ground+(eligible?T.chainBoost:0));
      assert.equal(p.queuedSlide,0);
    }
  }
});

test('the slide cooldown can block a push but not a held slide after a drop',()=>{
  const run={forward:1};
  const contact=land(falling().p,()=>run);
  for(const mode of ['release','jump','run-off','cooldown']){
    const {p,events}=falling({jumped:mode==='release'||mode==='jump',cool:mode==='cooldown'?2:0});
    const press=contact-24;
    land(p,i=>({...run,slide:i===press,crouch:i>=press&&(mode!=='release'||i<contact-1),
      jump:mode==='jump'&&i===contact}));
    assert.equal(events.includes('slide'),mode==='run-off'||mode==='cooldown');
    near(p.speed,T.ground+(mode==='run-off'?T.slideBoost:0));
    assert.equal(p.bonus,null);
    assert.equal(p.queuedSlide,0);
    if(mode==='jump'){
      p.tick(run);
      assert.ok(p.vy>0&&p.bonus.action==='jump');
    }
  }
});

test('the last airborne step preserves diagonal momentum, accumulated boost and buffered jump',()=>{
  const {p,events}=falling({y:.03,fallPeak:15,vx:-12,vz:16,vy:-26,airTime:.98,
    jumped:true,boost:5,yaw:Math.PI});
  p.tick({crouch:true,slide:true,jump:true});
  assert.ok(p.ground&&p.chainReady&&p.buffer>0&&!p.slide);
  near(p.vx,-12);near(p.vz,16);
  near(p.boost,5);
  assert.deepEqual(events,['land']);
  p.tick({});
  assert.ok(!p.ground&&p.vy>0&&p.speed>20);
  assert.equal(p.bonus.kind,'chain');
});

test('walking off the interior into the chute 10.4 m below leaves ground controls available',()=>{
  const roof=solids.find(o=>o.id==='interior'&&o.top===5.9);
  const {p,events}=falling({x:-8.26,z:259,y:5.9,floor:5.9,ground:true,support:roof});
  for(let i=0;i<70&&p.ground;i++)p.tick({forward:1});
  assert.ok(!p.ground);
  land(p,()=>({forward:1}));
  assert.equal(p.support.id,'base-of-chute');
  near(p.y,-4.5);near(p.speed,T.ground);
  assert.ok(!events.includes('slide'));
  p.tick({forward:1,crouch:true,slide:true});
  assert.equal(p.action,'slide');
  near(p.speed,T.ground+T.slideBoost);
});

test('holding W and crouch across a roof edge resumes the slide on contact without an extra push',()=>{
  const roof=solids.find(o=>o.id==='interior'&&o.top===5.9);
  const {p,events}=falling({x:roof.x,z:roof.z1,y:roof.top,floor:roof.top,ground:true,support:roof});
  const input={forward:1,crouch:true};
  p.tick({...input,slide:true});
  assert.ok(p.ground&&p.slide>0);
  for(let i=0;i<10&&p.ground;i++)p.tick(input);
  assert.ok(!p.ground&&!p.slide);
  near(p.speed,T.ground+T.slideBoost);
  const ticks=land(p,()=>input);
  assert.equal(p.support.id,'base-of-chute');
  assert.equal(p.action,'slide');
  near(p.speed,afterAir(T.ground+T.slideBoost,ticks));
  assert.equal(events.filter(e=>e==='slide').length,2);
  assert.equal(p.bonus,null);
});
