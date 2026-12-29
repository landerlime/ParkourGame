import test from 'node:test';
import assert from 'node:assert/strict';
import {installToySafeArea} from '../src/toy-safe-area.js';

const portrait={safeArea:{top:60,right:0,bottom:46,left:0}};
const landscape={safeArea:{top:28.5,right:44,bottom:21,left:48}};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const pageEvent=(type,persisted)=>Object.assign(new Event(type),{persisted});
function browser(t,toy){
  const vars={};
  const style={setProperty(k,v){vars[k]=v},removeProperty(k){delete vars[k]}};
  const document=Object.assign(new EventTarget(),{documentElement:{style},hidden:false});
  const host=Object.assign(new EventTarget(),{document,toy,devicePixelRatio:3});
  t.mock.timers.enable({apis:['setTimeout','Date']});
  return {host,vars,
    event(type,persisted){host.dispatchEvent(pageEvent(type,persisted))},
    hide(value){document.hidden=value;document.dispatchEvent(new Event('visibilitychange'))},
    async tick(ms){t.mock.timers.tick(ms);await flush()}
  };
}

test('Toy insets replace browser defaults in CSS pixels and track rotation and immersion',t=>{
  let notify,closed=0;
  const {host,vars}=browser(t,{onContainerChange(fn){notify=fn;fn(portrait);return ()=>closed++}});
  const dispose=installToySafeArea(host);
  assert.deepEqual(vars,{'--safeT':'60px','--safeR':'0px','--safeB':'46px','--safeL':'0px'});
  notify(landscape);
  notify(null);
  notify({safeArea:{top:'1px'}});
  notify({safeArea:{...portrait.safeArea,bottom:-1}});
  assert.deepEqual(vars,{'--safeT':'28.5px','--safeR':'44px','--safeB':'21px','--safeL':'48px'});
  notify({safeArea:{top:0,right:0,bottom:0,left:0}});
  assert.deepEqual(Object.values(vars),Array(4).fill('0px'));
  host.dispatchEvent(pageEvent('pagehide',false));
  dispose();
  notify(portrait);
  assert.equal(closed,1);
  assert.deepEqual(vars,{});
});

test('a delayed first snapshot cannot undo rotation and returning from cache refreshes once',async t=>{
  let notify,resolve,reads=0;
  const {host,vars,tick,event,hide}=browser(t,{
    onContainerChange(fn){notify=fn;return ()=>{}},
    getContainerState(){reads++;return new Promise(done=>{resolve=done})}
  });
  installToySafeArea(host);
  await tick(200);
  assert.equal(reads,1);
  notify(landscape);
  resolve(portrait);
  await flush();
  assert.equal(vars['--safeT'],'28.5px');
  event('pagehide',true);
  event('pageshow',true);
  hide(false);
  event('focus');
  await tick(250);
  assert.equal(reads,2);
  resolve(portrait);
  await flush();
  assert.equal(vars['--safeT'],'60px');
  hide(true);
  event('focus');
  await tick(500);
  assert.equal(reads,2);
  hide(false);
  event('focus');
  await tick(250);
  assert.equal(reads,3);
  event('pagehide',false);
  resolve(landscape);
  await flush();
  assert.deepEqual(vars,{});
});

test('snapshot-only bridge handles resize bursts after a delayed SDK load',async t=>{
  const {host,vars,tick,event}=browser(t);
  let reads=0;
  host.toyReady=Promise.resolve();
  installToySafeArea(host);
  await flush(); // The loader timed out before the SDK arrived.
  host.toy={async getContainerState(){return ++reads===1?portrait:landscape}};
  event('load');
  await flush();
  assert.equal(vars['--safeB'],'46px');
  for(let i=0;i<15;i++){
    event('resize');
    event('focus');
    await tick(16);
  }
  assert.equal(reads,1);
  await tick(10);
  assert.equal(reads,2);
  assert.equal(vars['--safeL'],'48px');
  await tick(10000);
  assert.equal(reads,2);
});

test('standalone web, unsupported bridges and navigation before SDK readiness leave CSS alone',async t=>{
  installToySafeArea({})();
  let reads=0;
  const unsupported=()=>{throw {type:'unsupported'}};
  const {host,vars,tick,event}=browser(t,{onContainerChange:unsupported,getContainerState(){reads++;unsupported()}});
  installToySafeArea(host);
  event('resize');
  event('focus');
  await tick(5000);
  assert.equal(reads,1);
  assert.deepEqual(vars,{});
  installToySafeArea(host)();
  delete host.toy;
  host.toyReady=Promise.resolve();
  installToySafeArea(host);
  event('pagehide',false);
  host.toy={onContainerChange(fn){fn(portrait);return ()=>{}}};
  event('load');
  await flush();
  assert.deepEqual(vars,{});
});

test('duplicate installers share one subscription and native notifications cancel redundant reads',async t=>{
  let notify,subscriptions=0,reads=0,closed=0;
  const {host,vars,event,tick,hide}=browser(t,{
    onContainerChange(fn){notify=fn;subscriptions++;return ()=>closed++},
    async getContainerState(){reads++;return portrait}
  });
  const off=installToySafeArea(host);
  assert.equal(installToySafeArea(host),off);
  await tick(110);
  notify(portrait);
  await tick(500);
  event('focus');
  event('resize');
  notify(landscape);
  await tick(500);
  assert.equal(subscriptions,1);
  assert.equal(reads,0);
  assert.equal(vars['--safeL'],'48px');
  hide(true);
  notify(portrait);
  hide(false);
  assert.equal(vars['--safeT'],'60px');
  event('focus');
  off();
  await tick(5000);
  assert.equal(reads,0);
  assert.equal(closed,1);
  installToySafeArea(host);
  assert.equal(subscriptions,2);
});

test('a slow snapshot is never multiplied by focus or resize and the final direction is fetched once',async t=>{
  let resolve,reads=0;
  const {host,vars,event,tick}=browser(t,{
    getContainerState(){reads++;return new Promise(done=>{resolve=done})}
  });
  installToySafeArea(host);
  for(let i=0;i<60;i++){
    event('resize');
    event('focus');
    await tick(16);
  }
  assert.equal(reads,1);
  resolve(portrait);
  await flush();
  await tick(80);
  assert.equal(reads,2);
  for(let i=0;i<20;i++)event('focus');
  resolve(landscape);
  await flush();
  await tick(5000);
  assert.equal(reads,2);
  assert.equal(vars['--safeL'],'48px');
});

test('errors back off across resize storms, no requests while hidden, and no polling after recovery',async t=>{
  let reads=0;
  const {host,vars,tick,event,hide}=browser(t,{
    async getContainerState(){
      if(++reads===1)throw Error('offline');
      if(reads<4)throw {code:'307044'};
      return landscape;
    }
  });
  installToySafeArea(host);
  await flush();
  for(let i=0;i<9;i++){event('resize');await tick(100)}
  assert.equal(reads,1);
  await tick(100);
  assert.equal(reads,2);
  event('resize');
  await tick(4999);
  assert.equal(reads,2);
  await tick(1);
  assert.equal(reads,3);
  event('resize');
  await tick(9999);
  assert.equal(reads,3);
  hide(true);
  await tick(20000);
  assert.equal(reads,3);
  hide(false);
  await tick(100);
  assert.equal(reads,4);
  assert.equal(vars['--safeT'],'28.5px');
  await tick(60000);
  assert.equal(reads,4);
});

test('a throttled subscription cools down before the fallback and a stalled request can recover',async t=>{
  let reads=0,resolve;
  const {host,vars,tick,event}=browser(t,{
    onContainerChange(){throw {code:307044}},
    getContainerState(){return ++reads===1?new Promise(done=>{resolve=done}):landscape}
  });
  installToySafeArea(host);
  event('resize');
  await tick(4999);
  assert.equal(reads,0);
  await tick(1);
  assert.equal(reads,1);
  event('resize');
  await tick(4000);
  await tick(10000);
  assert.equal(reads,2);
  resolve(portrait);
  await flush();
  assert.equal(vars['--safeL'],'48px');
});
