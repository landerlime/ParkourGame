import test from 'node:test';
import assert from 'node:assert/strict';
import {installToyDisplay} from '../src/toy-display.js';
import {bindViewport,viewport} from '../src/viewport.js';
import {screenButton} from '../src/interface.js';

const enter={orientation:'landscape',immersive:true};
const leave={orientation:'portrait',immersive:false};
const portrait={deviceType:'phone',...leave,safeArea:{top:57,right:0,bottom:34,left:0}};
const horizontal={...portrait,...enter,safeArea:{top:24,right:44,bottom:16,left:0}};
const desktop={...horizontal,deviceType:'desktop',immersive:false};
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function browser(t,{initial=portrait,app=false,touch=true,hidden=false}={}){
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const full={hidden:false,setAttribute(){}},button={hidden:true},modes=[],vars={},sizes=[];
  const style={setProperty(k,v){vars[k]=v},removeProperty(k){delete vars[k]}};
  const css={normalStyle:{textContent:'body{width:100vw}'},sidewaysStyle:{},screenBtn:full};
  const document=Object.assign(new EventTarget(),{
    hidden,documentElement:{style},body:{classList:{toggle(){}}},getElementById:id=>css[id]
  });
  let notify,closed=0,subscribed=false,clears=0;
  const toy={
    onContainerChange(fn){
      notify=fn;
      if(initial)fn(initial);
      subscribed=true;
      return ()=>closed++;
    },
    async setContainerMode(req){modes.push({...req,subscribed})}
  };
  const window=Object.assign(new EventTarget(),{document,toy,
    navigator:{userAgent:app?'Mobile BiliApp/8':'Mobile Safari',maxTouchPoints:touch?5:0},
    requestAnimationFrame:fn=>setTimeout(fn,16),cancelAnimationFrame:clearTimeout
  });
  Object.assign(globalThis,{window,document,innerWidth:390,innerHeight:844});
  const screen=bindViewport(button);
  let off;
  t.after(()=>{
    off?.();
    viewport.sideways=false;
    for(const k of ['window','document','innerWidth','innerHeight'])delete globalThis[k];
  });
  return {window,button,full,vars,sizes,modes,
    bindFull(){screenButton(screen)},
    install(){off=installToyDisplay(window,screen,full);return off},
    attach(){screen.attach({touch,clear(){clears++}},()=>sizes.push([viewport.width,viewport.height]))},
    notify(state){notify(state)},
    get clears(){return clears},get closed(){return closed},
    hide(value){document.hidden=value;document.dispatchEvent(new Event('visibilitychange'))},
    async tick(ms){t.mock.timers.tick(ms);await flush()}
  };
}

test('phone requests both native options once, rotates the loading screen and hands off to native bounds',async t=>{
  const b=browser(t);
  const off=b.install();
  assert.deepEqual(b.modes,[{...enter,subscribed:true}]);
  assert.equal(b.full.hidden,true);
  assert.equal(viewport.sideways,true);
  b.attach();
  assert.equal(b.button.textContent,'退出横屏');
  await b.tick(16);
  // Neither the resolved SDK call nor an early notification rotates the game twice.
  b.notify(horizontal);
  await b.tick(16);
  assert.equal(viewport.sideways,true);
  assert.equal(b.vars['--safeR'],'44px');
  Object.assign(globalThis,{innerWidth:844,innerHeight:390});
  window.dispatchEvent(new Event('resize'));
  assert.equal(viewport.sideways,false);
  assert.equal(b.clears,1);
  assert.deepEqual(b.sizes,[[844,390]]);
  b.notify(horizontal);
  b.hide(true);b.hide(false);
  await b.tick(1500);
  assert.equal(b.modes.length,1);
  off();
  assert.equal(b.closed,1);
});

test('tablet already in immersive landscape skips entry and manual exit survives focus, resize and late notifications',async t=>{
  const b=browser(t,{initial:{...horizontal,deviceType:'tablet'}});
  Object.assign(globalThis,{innerWidth:1024,innerHeight:768});
  b.install();b.attach();
  assert.equal(b.modes.length,0);
  b.button.onclick();
  assert.deepEqual(b.modes,[{...leave,subscribed:true}]);
  b.hide(true);
  b.notify(horizontal);
  b.hide(false);
  window.dispatchEvent(new Event('focus'));
  Object.assign(globalThis,{innerWidth:768,innerHeight:1024});
  b.notify(portrait);
  await b.tick(500);
  assert.equal(viewport.sideways,false);
  assert.equal(b.button.textContent,'横屏游玩');
  assert.equal(b.modes.length,1);
  b.button.onclick();
  assert.equal(viewport.sideways,true);
  assert.deepEqual(b.modes[1],{...enter,subscribed:true});
});

test('a snapshot-only tablet can rotate without a window resize event',async t=>{
  const b=browser(t);
  const tablet={...portrait,deviceType:'tablet'};
  delete b.window.toy.onContainerChange;
  b.window.toy.getContainerState=async()=>tablet;
  b.install();b.attach();
  await flush();
  assert.equal(viewport.sideways,true);
  assert.equal(b.modes.length,1);
  Object.assign(globalThis,{innerWidth:1024,innerHeight:768});
  await b.tick(16);
  assert.equal(viewport.sideways,false);
  assert.deepEqual(b.sizes.at(-1),[1024,768]);
});

test('rejected mode requests and locked portrait preserve touch geometry and the manual exit',async t=>{
  const b=browser(t);
  let calls=0;
  b.window.toy.setContainerMode=async()=>{calls++;throw {type:'unsupported'}};
  b.install();b.attach();
  b.notify(portrait);
  await b.tick(5000);
  assert.equal(calls,1);
  assert.deepEqual(viewport.point({clientX:100,clientY:220}),{x:220,y:290});
  b.button.onclick();
  assert.equal(viewport.sideways,false);
});

test('a legacy App can use the rotated layout even without any container APIs',async t=>{
  const b=browser(t,{app:true});
  b.window.toy={};
  b.install();b.attach();
  await b.tick(500);
  assert.equal(viewport.sideways,true);
  b.button.onclick();
  assert.equal(viewport.sideways,false);
});

test('a late App SDK respects an earlier manual exit and never forces a second entry',async t=>{
  const b=browser(t,{app:true,initial:null});
  const toy=b.window.toy;
  delete b.window.toy;
  b.window.toyReady=Promise.resolve();
  b.install();b.attach();
  await flush();
  b.button.onclick();
  b.window.toy=toy;
  window.dispatchEvent(new Event('load'));
  b.notify(portrait);
  await b.tick(1000);
  assert.equal(viewport.sideways,false);
  assert.ok(b.modes.every(req=>req.orientation==='portrait'));
});

test('a hidden App waits for the foreground and discards delayed requests on page close',async t=>{
  const b=browser(t,{app:true,initial:null,hidden:true});
  b.install();b.attach();
  await b.tick(1000);
  assert.equal(b.modes.length,0);
  b.hide(false);
  window.dispatchEvent(new Event('pagehide'));
  await b.tick(1000);
  assert.equal(b.modes.length,0);
  assert.equal(b.closed,1);
});

test('desktop requests immersion once, keeps orientation and waits for confirmation before switching the button',async t=>{
  const b=browser(t,{initial:desktop,touch:false});
  Object.assign(globalThis,{innerWidth:1280,innerHeight:720});
  b.install();b.attach();b.bindFull();
  assert.deepEqual(b.modes,[{immersive:true,subscribed:true}]);
  await b.tick(300);
  assert.ok(b.button.hidden&&b.full.hidden);
  b.notify({...desktop,immersive:true});
  assert.equal(b.full.hidden,false);
  assert.equal(b.full.textContent,'退出全屏');
  await b.full.onclick();
  assert.equal(b.full.textContent,'退出全屏');
  b.notify(desktop);
  assert.equal(b.full.textContent,'全屏');
  b.hide(true);b.hide(false);
  window.dispatchEvent(new Event('focus'));
  b.notify(desktop);
  await b.tick(1000);
  assert.deepEqual(b.modes,[{immersive:true,subscribed:true},{immersive:false,subscribed:true}]);
  await b.full.onclick();
  assert.deepEqual(b.modes[2],{immersive:true,subscribed:true});
  assert.equal(viewport.sideways,false);
});

test('an already immersive desktop needs no startup request, even on a touch screen',async t=>{
  const b=browser(t,{initial:{...desktop,immersive:true}});
  b.install();b.attach();b.bindFull();
  assert.equal(viewport.sideways,false);
  assert.equal(b.full.textContent,'退出全屏');
  assert.deepEqual(b.modes,[]);
});

test('snapshot-only desktop confirms each change with one delayed read and never polls',async t=>{
  const b=browser(t,{initial:null,touch:false});
  delete b.window.toy.onContainerChange;
  let reads=0;
  b.window.toy.getContainerState=async()=>{
    reads++;
    return {...desktop,immersive:b.modes.at(-1)?.immersive??false};
  };
  b.install();b.attach();b.bindFull();
  await flush();
  assert.equal(reads,1);
  assert.equal(b.full.hidden,true);
  await b.tick(250);
  assert.equal(b.full.textContent,'退出全屏');
  await b.full.onclick();
  await b.tick(250);
  assert.equal(b.full.textContent,'全屏');
  await b.tick(10000);
  assert.equal(reads,3);
  assert.equal(b.modes.length,2);
});

test('unsupported desktop bridge leaves the browser fullscreen gesture available',async t=>{
  const b=browser(t,{initial:desktop,touch:false});
  let calls=0,full=0;
  b.window.toy.setContainerMode=async()=>{calls++;throw {type:'unsupported'}};
  document.documentElement.requestFullscreen=()=>{full++;document.fullscreenElement=document.documentElement};
  document.exitFullscreen=()=>{document.fullscreenElement=null};
  b.install();b.attach();b.bindFull();
  b.notify(desktop);
  await b.tick(1000);
  assert.equal(calls,1);
  assert.equal(full,0);
  assert.equal(b.full.hidden,false);
  await b.full.onclick();
  assert.equal(full,1);
  assert.equal(b.full.textContent,'退出全屏');
  await b.full.onclick();
  assert.equal(b.full.textContent,'全屏');
});

for(const supported of [true,false]){
  test('desktop without a snapshot checks SDK support before requesting immersion: '+supported,async t=>{
    const b=browser(t,{initial:null,touch:false});
    const probes=[];
    b.window.toy.isSupport=async name=>{probes.push(name);return supported};
    b.install();b.attach();
    await flush();
    assert.deepEqual(probes,['setContainerMode']);
    assert.deepEqual(b.modes,supported?[{immersive:true,subscribed:true}]:[]);
  });
}

for(const env of ['mobile-web','standalone']){
  test(env+' retains its original screen controls',async t=>{
    const b=browser(t);
    if(env==='standalone')delete b.window.toy;
    if(env==='mobile-web'){
      const unsupported=()=>{throw {type:'unsupported'}};
      Object.assign(b.window.toy,{onContainerChange:unsupported,getContainerState:unsupported});
    }
    b.install();b.attach();
    await b.tick(1000);
    assert.equal(b.full.hidden,false);
    assert.equal(b.button.hidden,false);
    assert.equal(viewport.sideways,false);
    b.button.onclick();assert.equal(viewport.sideways,true);
    assert.deepEqual(b.modes,[]);
  });
}
