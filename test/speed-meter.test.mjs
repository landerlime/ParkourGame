import {afterPerfectHop} from './pace.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LinearFilter,RGBAFormat,UnsignedByteType} from 'three';
import {SpeedMeter} from '../src/speed-meter.js';
import {layoutSpeedBlur,SpeedLens} from '../src/speed-blur.js';
import {Runner,DT} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';
import {selectLevel} from '../src/level.js';

function setup(){
  const meter=new SpeedMeter(),p={time:0,speed:9.5,vy:0};
  const node=()=>({style:{setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}}});
  const nodes={speedBlur:{...node(),className:''},speedMeter:node(),velocity:node(),speedEcho:node(),speedRim:node()};
  const settings={speedometer:true};
  const draw=time=>{
    p.time=time;
    meter.draw(p,settings,k=>nodes[k]);
  };
  return {meter,p,draw,settings,...nodes};
}
const scale=el=>Number(el.style.transform.match(/scale\(([.\d]+)\)/)[1]);

test('the cm/s label is centred with its digits outside the optional clock',()=>{
  const html=readFileSync(new URL('../src/page.html',import.meta.url),'utf8');
  const meter=html.slice(html.indexOf('id="speedMeter"'),html.indexOf('id="target"'));
  assert.match(meter,/id="velocity"/);
  assert.match(meter,/id="speedUnit">cm\/s</);
  assert.equal(html.match(/id="velocity"/g).length,1);
  assert.match(meter,/id="speedEcho" aria-hidden="true"/);
  assert.match(meter,/id="speedRim" aria-hidden="true"/);
});

test('reward events count once and plain jumps, slides, falls through air and stale bonuses do not award',()=>{
  const {meter:m,p,draw}=setup();
  draw(1);
  for(const key of ['step','slide','jump','kick','land','climb','split','pinwheel'])m.event(key,p);
  p.vy=-26;
  draw(1.1);
  assert.equal(m.count,0);
  p.bonus={kind:'chain',at:p.time};
  m.event('jump',p);
  m.event('wall',p);
  draw(1.2);
  m.event('jump',p);
  assert.equal(m.count,2);
  p.lastVault={grade:'normal'};
  m.event('vault',p);
  assert.equal(m.count,2);
  p.lastVault.grade='perfect';
  m.event('vault',p);
  p.bonus={kind:'chain',at:p.time,action:'slide',amount:.85};
  m.event('slide',p);
  assert.equal(m.count,4);
  p.lastVault.grade='miss';
  m.event('vault',p);
  assert.equal(m.count,0);
});

test('reward strength follows speed and stays identical at the same speed regardless of count',()=>{
  const {meter:m,p,draw,speedMeter,velocity,speedEcho}=setup();
  const sizes=[];
  for(const [i,speed] of [19,10,10,14,19,22,10].entries()){
    p.speed=speed;
    p.time=i;
    m.event('wall',p);
    draw(i);
    assert.ok(+speedMeter.style['--glow']>.6);
    assert.ok(speedEcho.hidden);
    draw(i+.11);
    assert.ok(!speedEcho.hidden);
    const size=scale(speedEcho);
    sizes.push(size);
    assert.ok(+speedEcho.style.opacity>0&&+speedEcho.style.opacity<1);
    p.speed-=.4;
    draw(i+.27);
    assert.equal(speedEcho.textContent,velocity.textContent);
    assert.ok(scale(speedEcho)<size);
    draw(i+.41);
    const frozen=velocity.style.transform;
    draw(i+.41);
    assert.equal(velocity.style.transform,frozen);
    draw(i+.69);
    assert.ok(speedEcho.hidden);
    assert.equal(velocity.style.transform,'');
    assert.equal(speedMeter.style['--glow'],undefined);
  }
  assert.equal(sizes[0],sizes[4]);
  assert.equal(sizes[1],sizes[2]);
  assert.equal(sizes[1],sizes[6]);
  assert.ok(sizes[1]<sizes[3]&&sizes[3]<sizes[0]&&sizes[0]<sizes[5]);
});

test('edge blur starts at a displayed 1800 cm/s and grows to full strength at 2500 even with digits off',()=>{
  const {p,settings,draw,speedBlur,speedMeter,velocity}=setup();
  const strength=()=>speedBlur.className==='active'?Number(speedBlur.style['--strength']):0;
  p.vy=-33;p.speed=17.994;draw(1);
  assert.equal(velocity.textContent,'1799');
  assert.equal(strength(),0);
  p.speed=17.996;draw(2);
  assert.equal(velocity.textContent,'1800');
  const initial=strength();
  assert.equal(initial,.6);
  settings.speedometer=false;
  p.speed=23;draw(3);
  assert.ok(speedMeter.hidden&&strength()>initial&&strength()<1);
  p.speed=25;draw(3.5);
  assert.equal(strength(),1);
  p.speed=35;draw(4);
  assert.equal(strength(),1);
  p.speed=17.99;draw(5);
  assert.equal(strength(),0);
  p.speed=18;draw(6);
  assert.equal(strength(),initial);
  for(const state of ['respawning','scramble','complete']){
    p[state]=true;draw(7);
    assert.equal(strength(),0);
    p[state]=false;draw(8);
    assert.equal(strength(),initial);
  }
});

test('high-speed blur can be switched off mid-run independently of the speedometer',()=>{
  const {p,settings,draw,speedBlur,speedMeter,velocity}=setup();
  p.speed=25;
  draw(1);
  assert.equal(speedBlur.className,'active');
  settings.speedBlur=false;
  draw(2);
  assert.equal(speedBlur.className,'');
  assert.equal(speedMeter.hidden,false);
  assert.equal(velocity.textContent,'2500');
  settings.speedometer=false;
  draw(3);
  assert.equal(speedBlur.className,'');
  settings.speedBlur=true;
  draw(4);
  assert.equal(speedBlur.className,'active');
  assert.equal(speedMeter.hidden,true);
});

test('the four blur masks have repeatable rounded contours and leave the centre clear after rotation',()=>{
  const strips=Array.from({length:4},()=>({style:{setProperty(k,v){this[k]=v}}}));
  const edge={querySelectorAll:()=>strips};
  const masks=()=>strips.map(s=>decodeURIComponent(s.style['--mask']));
  layoutSpeedBlur(edge,1280,720);
  const first=masks();
  assert.equal(new Set(first).size,4);
  layoutSpeedBlur(edge,1920,1080);
  assert.deepEqual(masks(),first);
  layoutSpeedBlur(edge,720,1280);
  assert.notDeepEqual(masks(),first);
  for(const [i,mask] of masks().entries()){
    assert.equal(strips[i].style[i%2?'width':'height'],'13vmin');
    assert.ok(mask.split('Q').length>10);
    assert.match(mask,/feGaussianBlur/);
    const fade=Array.from(mask.matchAll(/stop-opacity="([\d.]+)"/g),m=>Number(m[1]));
    assert.equal(fade[0],1);
    assert.equal(fade.at(-1),0);
    assert.ok(fade.every((opacity,j)=>!j||opacity<fade[j-1]));
    assert.ok(fade[1]>.98&&fade.at(-2)<.02);
    assert.doesNotMatch(mask,/NaN|Infinity/);
  }
});

function lensRenderer(lens,alpha=true){
  const copies=[],disposed=[],frames=[];
  let read=null,draw=null;
  const gl={
    READ_FRAMEBUFFER:1,COLOR_BUFFER_BIT:2,NEAREST:3,getContextAttributes:()=>({alpha}),
    bindFramebuffer(target,buffer){assert.equal(target,gl.READ_FRAMEBUFFER);read=buffer},
    blitFramebuffer(x,y,x1,y1,dx,dy,dx1,dy1,mask,filter){
      assert.equal(read,null);
      assert.equal(draw.texture,lens.uniforms.frame.value);
      assert.deepEqual([dx,dy,dx1,dy1,mask,filter],[x,y,x1,y1,gl.COLOR_BUFFER_BIT,gl.NEAREST]);
      copies.push([x,y,x1-x,y1-y]);
    }
  };
  const onDispose=e=>disposed.push(e.target.texture??e.target);
  const renderer={
    autoClear:true,domElement:{width:1600,height:900},getContext:()=>gl,
    getCurrentViewport(out){return out.set(0,0,this.domElement.width,this.domElement.height)},
    setRenderTarget(target){
      read=draw=target;
      if(!target)return;
      assert.equal(target.depthBuffer,false);
      assert.equal(target.samples,0);
      target.addEventListener('dispose',onDispose);
    },
    copyFramebufferToTexture(texture){
      assert.ok(texture.isFramebufferTexture&&!alpha);
      texture.addEventListener('dispose',onDispose);
      copies.push([0,0,texture.image.width,texture.image.height]);
    },
    render(mesh){
      assert.equal(this.autoClear,false);assert.equal(mesh,lens.mesh);
      assert.equal(read,null);assert.equal(draw,null);
      const t=lens.uniforms.frame.value;
      assert.deepEqual([t.image.width,t.image.height],[this.domElement.width,this.domElement.height]);
      assert.deepEqual([t.format,t.type,t.minFilter,t.magFilter],[RGBAFormat,UnsignedByteType,LinearFilter,LinearFilter]);
      frames.push(t);
    }
  };
  return {renderer,gl,copies,disposed,frames,restored:()=>read===null&&draw===null};
}

test('scenery stretches from 1800 cm/s within the outer 13% of the short side and skips idle frames',()=>{
  const reduced={matches:false},lens=new SpeedLens(reduced);
  const p={speed:17.99};
  const {renderer,frames,disposed,copies}=lensRenderer(lens);
  const draw=(disabled=false)=>lens.draw(renderer,null,p,.3,disabled);
  draw();
  assert.equal(frames.length,0);
  p.speed=18;
  draw();
  const {inset,pull}=lens.uniforms;
  assert.equal(inset.value.x*800,117);
  assert.equal(inset.value.y*450,117);
  const first=pull.value;
  assert.ok(first>0&&renderer.autoClear);
  p.speed=25;
  draw();
  assert.ok(pull.value>first);
  assert.equal(frames[1],frames[0]);
  renderer.domElement={width:900,height:1600};
  draw();
  assert.notEqual(frames[2],frames[0]);
  assert.deepEqual(disposed,[frames[0]]);
  assert.equal(inset.value.x*450,117);
  assert.equal(inset.value.y*800,117);
  lens.draw(renderer,null,p,1/120,true);
  assert.equal(lens.amount,0);
  assert.equal(lens.uniforms.frame.value,null);
  assert.deepEqual(disposed,[frames[0],frames[2]]);
  assert.equal(frames.length,3);
  p.speed=17.99;
  draw();
  p.speed=25;
  draw(true);
  reduced.matches=true;
  draw();
  assert.equal(frames.length,3);
  assert.equal(copies.length,12);
});

test('lens copies the complete sampling band once, with filtering margin and a clear centre',()=>{
  const lens=new SpeedLens({matches:false});
  const {renderer,copies}=lensRenderer(lens);
  for(const [w,h] of [[2622,1206],[625,1359],[901,901],[2,3]]){
    copies.length=0;
    renderer.domElement={width:w,height:h};
    lens.draw(renderer,null,{speed:25},1,false);
    const b=Math.ceil(Math.min(w,h)*.13)+2;
    if(2*b>=Math.min(w,h))assert.deepEqual(copies,[[0,0,w,h]]);
    else{
      assert.deepEqual(copies,[[0,0,w,b],[0,h-b,w,b],[0,b,b,h-2*b],[w-b,b,b,h-2*b]]);
      assert.ok(copies.reduce((sum,[,,x,y])=>sum+x*y,0)<w*h*.5);
    }
  }
});

test('switching to the lens preserves a viewport rounded up by a fractional pixel ratio',()=>{
  const lens=new SpeedLens({matches:false});
  const {renderer}=lensRenderer(lens);
  renderer.domElement={width:914,height:1989};
  renderer.getCurrentViewport=out=>out.set(0,0,915,1989);
  renderer.getViewport=out=>out.set(0,0,402,874);
  let restored;
  renderer.setViewport=rect=>{restored=rect.toArray()};
  lens.draw(renderer,null,{speed:25},1,false);
  assert.deepEqual(restored,[0,0,402,874]);
});

test('interrupted lens blits restore the canvas for drawing and reading',()=>{
  const lens=new SpeedLens({matches:false});
  const {renderer,gl,restored}=lensRenderer(lens);
  gl.blitFramebuffer=()=>{throw Error('interrupted')};
  assert.throws(()=>lens.draw(renderer,null,{speed:25},1,false),/interrupted/);
  assert.ok(restored()&&renderer.autoClear);
});

test('RGB-only canvases keep the original frame copy and filtering',()=>{
  const lens=new SpeedLens({matches:false});
  const {renderer,copies,disposed,frames}=lensRenderer(lens,false);
  lens.draw(renderer,null,{speed:25},1,false);
  assert.deepEqual(copies,[[0,0,1600,900]]);
  lens.draw(renderer,null,{speed:25},1,true);
  assert.deepEqual(disposed,frames);
});

test('2300 cm/s sustains the vibrating outline without rewards and freezes with play time',()=>{
  const {meter,p,draw,velocity,speedEcho,speedRim,settings}=setup();
  p.speed=22.99;p.vy=-40;
  draw(0);
  assert.ok(!velocity.style.transform);
  p.speed=23;
  draw(1);
  assert.equal(meter.count,0);
  assert.equal(speedRim.hidden,false);
  assert.equal(speedRim.textContent,'2300');
  const snapshot=()=>[velocity.style.transform,speedRim.style.transform];
  const first=snapshot();
  assert.ok(first.every(t=>t&&!t.includes('NaN')));
  assert.notEqual(first[0],first[1]);
  draw(1);assert.deepEqual(snapshot(),first);
  draw(1+DT);
  assert.ok(snapshot().every((t,i)=>t!==first[i]));
  meter.event('wall',p);
  draw(2);draw(2.12);
  assert.ok(!speedEcho.hidden&&!speedRim.hidden);
  p.speed=26.7;
  draw(30);
  assert.ok(speedEcho.hidden&&!speedRim.hidden);
  assert.equal(speedRim.textContent,'2670');
  draw(30+DT);
  assert.equal(speedRim.textContent,velocity.textContent);
  p.speed=22.99;draw(31);
  assert.equal(velocity.style.transform,'');
  assert.ok(speedRim.hidden);
  p.speed=24;draw(32);
  p.scramble={};p.vy=4;draw(33);
  assert.ok(speedRim.hidden&&!velocity.style.transform);
  p.scramble=null;settings.speedometer=false;draw(34);
  settings.speedometer=true;draw(35);
  assert.ok(!speedRim.hidden);
});

test('a break, impact, return, stop or disabled meter clears the effect and its streak',()=>{
  const {meter:m,p,draw,settings,speedMeter,speedEcho}=setup();
  let t=0;
  for(const cause of ['gap','bump','fall','respawn','stop','hidden','reset']){
    p.ground=false;p.speed=9.5;settings.speedometer=true;
    p.time=t;m.event('wall',p);draw(t);draw(t+.11);
    assert.equal(m.count,1);
    assert.ok(!speedEcho.hidden);
    if(cause==='gap')t+=2.3;
    else if(cause==='stop'){p.ground=true;p.speed=0}
    else if(cause==='hidden')settings.speedometer=false;
    else if(cause==='reset')m.reset();
    else m.event(cause,p);
    draw(t+.14);
    assert.equal(m.count,0);
    assert.ok(speedMeter.hidden||speedEcho.hidden);
    t+=.35;
  }
});

test('jump, fall and a rewarded hop keep the live digits and echo on horizontal speed',()=>{
  selectLevel('city');
  const {meter,settings,velocity,speedMeter,speedEcho,speedRim}=setup();
  const nodes={velocity,speedMeter,speedEcho,speedRim};
  const p=Object.assign(new Runner(name=>meter.event(name,p)),{x:1.5,z:-8,vz:9.5});
  let echoes=0;
  for(let i=0;i<165;i++){
    p.tick({forward:1,jump:i===0||i===91});
    meter.draw(p,settings,key=>nodes[key]);
    const expected=i<91?'950':String(Math.round(afterPerfectHop(10.35,i-91)*100));
    assert.equal(velocity.textContent,expected);
    if(!speedEcho.hidden&&speedEcho.textContent){
      assert.equal(speedEcho.textContent,expected);
      echoes++;
    }
  }
  assert.ok(echoes>0);
  assert.equal(meter.count,1);
});

test('the wall readout holds the reward before decaying through the descent',()=>{
  selectLevel('city');
  const {meter,settings,velocity,speedMeter,speedEcho,speedRim}=setup();
  const nodes={velocity,speedMeter,speedEcho,speedRim};
  const p=Object.assign(new Runner(name=>meter.event(name,p)),{
    x:-12.02,y:25,z:80,vz:9.5,ground:false,coyote:0
  });
  let last=Infinity;
  for(let i=0;i<=260;i++){
    p.tick({forward:1});
    meter.draw(p,settings,key=>nodes[key]);
    const value=Number(velocity.textContent);
    if(i<=42)assert.equal(value,1300);
    if(i===43)assert.equal(value,1299);
    if(i===120)assert.equal(value,1253);
    assert.equal(value,Math.round(p.speed*100));
    assert.ok(p.wall&&value<=last);
    last=value;
  }
  assert.ok(last<1200&&p.vy<0);
  assert.equal(meter.count,1);
});

test('the pool demo emits reward pulses with no feedback into the controller',()=>{
  selectLevel('pool');
  const m=new SpeedMeter(),pilot=new Pilot(),p=new Runner(name=>m.event(name,p));
  const reference=new Runner(),control=new Pilot();
  let best=0;
  for(let i=0;i<60/DT&&!p.complete;i++){
    p.tick(pilot.drive(p));
    reference.tick(control.drive(reference));
    assert.equal(p.speed,reference.speed);
    best=Math.max(best,m.count);
  }
  assert.ok(best>=5);
  assert.ok(p.complete);
  assert.equal(p.falls,0);
  assert.ok(reference.complete);
  assert.equal(p.time,reference.time);
});
