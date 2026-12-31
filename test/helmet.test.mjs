import test from 'node:test';
import assert from 'node:assert/strict';
import {SpeedMeter,edgePower} from '../src/speed-meter.js';
import {selectLevel} from '../src/level.js';
import {DT,Runner} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';

function setup(map='strand'){
  selectLevel(map);
  const nodes={};
  const $=key=>nodes[key]??={
    dataset:{},
    style:{setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}},
    classList:{toggle(k,v){this[k]=v}}
  };
  const settings={motion:1,speedometer:true};
  const m=new SpeedMeter(),p=new Runner(name=>m.event(name,p));
  const draw=(dt=DT)=>m.draw(p,settings,$,dt);
  m.setHelmet(true,$);
  draw();
  return {m,p,settings,draw,$};
}

test('helmet reads live contacts and timing without treating ordinary jumps as rewards',()=>{
  const {m,p,$,draw}=setup();
  assert.equal($('courseName').textContent,'离岸');
  assert.equal($('elapsedTime').textContent,'00.00');
  assert.equal($('speedUnit').textContent,'m/s');
  assert.equal($('velocity').textContent,'0.0');
  p.vz=9.5;
  for(let i=0;i<=91;i++){
    p.tick({forward:1,jump:i===0||i===91});
    draw();
    if(i<91)assert.equal($('chain').hidden,true);
  }
  assert.equal($('chain').hidden,false);
  assert.equal($('comboValue').textContent,'×1');
  assert.equal($('rewardLabel').textContent,'连跳奖励');
  assert.equal($('rewardValue').textContent,'+0.85 m/s');
  assert.equal($('velocity').textContent,'10.4');
  assert.equal($('elapsedTime').textContent,'00.76');
  p.time+=.45;
  m.event('wall',p);draw();
  assert.equal($('comboValue').textContent,'×2');
  assert.equal($('rewardValue').textContent,'+1.00 m/s');
  p.time+=.6;
  p.bonus={kind:'chain',at:p.time,action:'slide',amount:1.225};
  m.event('slide',p);draw();
  assert.equal($('rewardLabel').textContent,'滑铲奖励');
  assert.equal($('rewardValue').textContent,'+1.23 m/s');
  p.lastVault={grade:'perfect'};
  m.event('vault',p);draw();
  assert.equal($('rewardLabel').textContent,'完美翻越');
  assert.equal($('comboValue').textContent,'×4');
  assert.equal($('rewardValue').textContent,'');
  p.time+=2.21;draw();
  assert.equal($('chain').hidden,true);
  m.event('wall',p);draw();
  assert.equal($('comboValue').textContent,'×1');
  m.event('bump',p);draw();
  assert.equal($('chain').hidden,true);
});

test('slower rewards cannot stack or renew the helmet combo, even between frames',()=>{
  const {m,p,$,draw}=setup();
  p.vz=20;m.event('wall',p);draw();
  p.vz=21.04;p.time=.2;m.tickChain(p);
  p.vz=20.9;p.time=.4;m.event('wall',p);draw();
  assert.equal($('comboValue').textContent,'×1');
  assert.equal($('rewardLabel').textContent,'续连目标');
  assert.equal($('rewardValue').textContent,'21.0 m/s');
  assert.equal($('chain').style['--hit'],'0.000');
  p.vz=20.4;p.time=1.3;m.event('wall',p);
  p.vz=19;p.time=2.1;
  p.bonus={kind:'chain',at:p.time,action:'jump',amount:.85};
  m.event('jump',p);draw();
  assert.equal(m.count,1);
  assert.equal(m.last,0);
  p.time=2.21;draw();
  assert.equal($('chain').hidden,true);
  m.event('wall',p);draw();
  assert.equal($('comboValue').textContent,'×1');
  assert.equal($('rewardLabel').textContent,'接墙奖励');
});

test('a short dip suspends red combo feedback until a reward matches the displayed peak',()=>{
  const {m,p,$,draw}=setup();
  p.vz=23.04;
  for(let i=0;i<8;i++)m.event('wall',p);
  draw();
  assert.ok($('chain').style['--shake']);
  p.time=.4;p.vz=12;m.event('wall',p);draw();
  assert.equal($('comboValue').textContent,'×8');
  assert.equal($('rewardValue').textContent,'23.0 m/s');
  assert.equal($('chain').style['--shake'],undefined);
  for(let i=0;i<10;i++)draw(.1); // paused
  p.time+=.29;p.vz=22.96;draw();
  assert.equal(m.count,8);
  m.event('wall',p);draw();
  assert.equal($('comboValue').textContent,'×9');
  assert.equal($('rewardLabel').textContent,'接墙奖励');
  assert.ok($('chain').style['--shake']);
});

test('losing 15% for 0.3 seconds breaks the chain without waiting for a render or reward',()=>{
  const {m,p,$,draw}=setup();
  p.vz=20;m.event('wall',p);
  p.lastVault={grade:'perfect'};m.event('vault',p);
  p.vz=17;
  for(let i=0;i<36;i++){
    p.time+=DT;
    m.tickChain(p);
    assert.equal(m.count,2);
  }
  p.time+=DT;m.tickChain(p);draw();
  assert.equal($('chain').hidden,true);
  m.event('wall',p);draw();
  assert.equal($('comboValue').textContent,'×1');
  p.vz=18;m.event('wall',p);draw();
  assert.equal($('comboValue').textContent,'×2');
});

test('the pool demo builds combos at speed and finishes identically with the helmet',()=>{
  const {m,p,draw}=setup('pool'),reference=new Runner();
  const pilot=new Pilot(),control=new Pilot();
  let best=0;
  for(let i=0;i<60/DT&&!p.complete;i++){
    p.tick(pilot.drive(p));m.tickChain(p);
    if(i%4===0)draw(4*DT);
    reference.tick(control.drive(reference));
    assert.equal(p.speed,reference.speed);
    best=Math.max(best,m.count);
  }
  assert.ok(best>=5);
  assert.ok(p.complete&&reference.complete);
  assert.equal(p.time,reference.time);
});

test('visor settles at the start, handles wrapping yaw, zero motion and a restart',()=>{
  const {m,p,settings,$,draw}=setup();
  const pose=()=>$('speedMeter').style['--pose'];
  const rest=pose();
  p.yaw=Math.PI;p.pitch=1;draw();
  assert.equal(p.time,0);
  assert.match(pose(),/translate\(-10.0px,6.0px\)/);
  for(let i=0;i<90;i++)draw();
  assert.equal(pose().replace('-0.0','0.0'),rest);
  p.yaw=-Math.PI+.01;draw();
  assert.ok(Math.abs(parseFloat(pose().slice(10)))<1);
  m.reset();p.newRun();draw();
  assert.equal(pose(),rest);
  settings.motion=0;p.yaw=-1;draw();
  assert.equal(pose(),rest);
});

test('speed and combo independently change colour and vibrate only in the red tier',()=>{
  const {m,p,settings,$,draw}=setup();
  const speed=$('speedMeter'),chain=$('chain');
  const shakes=()=>[speed,chain].map(el=>el.style['--shake']);
  const check=(value,hits,velocityTier,comboTier)=>{
    p.vz=value;
    for(let i=m.count;i<hits;i++)m.event('wall',p);
    draw();
    assert.equal(speed.dataset.tier,velocityTier);
    assert.equal(chain.dataset.tier,comboTier);
    assert.equal($('comboValue').textContent,'×'+hits);
    assert.equal(speed.style['--drive'],Math.min(1,value/26.53).toFixed(3));
    assert.deepEqual(shakes().map(Boolean),[velocityTier==='red',comboTier==='red']);
  };
  check(17.9,1,'blue','blue');
  check(18,3,'yellow','blue');
  check(22.9,4,'yellow','yellow');
  check(23,7,'red','yellow');
  m.reset();
  check(12,8,'blue','red');
  check(28,15,'red','red');
  const still=shakes();
  draw(.1);
  assert.deepEqual(shakes(),still);
  p.time+=DT;draw();
  for(const [i,shake] of shakes().entries())assert.notEqual(still[i],shake);
  assert.notEqual(shakes()[0],shakes()[1]);
  settings.motion=0;draw();
  assert.deepEqual(shakes(),[undefined,undefined]);
  settings.motion=.75;
  check(28,15,'red','red');
  p.time+=2.1;draw();
  assert.ok(+chain.style['--fade']>0&&+chain.style['--fade']<1);
  p.time+=.11;draw();
  assert.equal(chain.hidden,true);
  assert.deepEqual(shakes().map(Boolean),[true,false]);
  check(12,1,'blue','blue');
  assert.equal(chain.style['--fade'],'1.000');
});

test('changing skin after a red reading clears old motion when the visor returns',()=>{
  const {m,p,$,draw}=setup();
  p.vz=25;
  for(let i=0;i<9;i++)m.event('wall',p);
  draw();
  m.setHelmet(false,$);m.reset();p.newRun();draw();
  assert.equal($('hud').classList.helmet,false);
  assert.equal($('velocity').textContent,'0');
  m.setHelmet(true,$);draw();
  for(const name of ['speedMeter','chain']){
    assert.equal($(name).dataset.tier,'blue');
    assert.equal($(name).style['--shake'],undefined);
  }
  assert.equal($('chain').hidden,true);
});

test('high speed keeps the lens active, with the CSS blur and echo reserved for the classic meter',()=>{
  const {m,p,settings,$,draw}=setup();
  p.vz=24;draw();
  assert.ok(edgePower(p)>0);
  assert.notEqual($('speedBlur').className,'active');
  assert.equal($('velocity').textContent,'24.0');
  m.setHelmet(false,$);draw();
  assert.equal($('velocity').textContent,'2400');
  assert.equal($('speedUnit').textContent,'cm/s');
  assert.equal($('speedBlur').className,'active');
  assert.equal($('speedRim').hidden,false);
  m.setHelmet(true,$);draw();
  assert.equal($('speedBlur').className,'');
  assert.equal($('speedRim').hidden,true);
  assert.equal($('velocity').style.transform,'');
  settings.speedometer=false;
  m.event('wall',p);draw();
  assert.ok($('speedMeter').hidden&&!$('chain').hidden);
});
