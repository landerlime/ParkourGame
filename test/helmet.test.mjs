import test from 'node:test';
import assert from 'node:assert/strict';
import {SpeedMeter,edgePower} from '../src/speed-meter.js';
import {selectLevel} from '../src/level.js';
import {DT,Runner} from '../src/physics.js';

function setup(){
  selectLevel('strand');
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
  m.event('jet',p);draw();
  assert.equal($('comboValue').textContent,'×4');
  assert.equal($('rewardValue').textContent,'');
  p.time+=2.21;draw();
  assert.equal($('chain').hidden,true);
  m.event('wall',p);draw();
  assert.equal($('comboValue').textContent,'×1');
  m.event('bump',p);draw();
  assert.equal($('chain').hidden,true);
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
    while(m.count<hits)m.event('wall',p);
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
  check(24,15,'red','red');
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
