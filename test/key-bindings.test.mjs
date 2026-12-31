import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultBindings,keyLabel,loadBindings,rebind} from '../src/key-bindings.js';
import {keyEditor,bindKeyEditor} from '../src/key-editor.js';
import {Controls} from '../src/input.js';

function keyboard(bindings){
  const events=[];
  const page={bindings,player:{yaw:0},settings:{},inMenu:()=>false,playable:()=>!page.modal};
  for(const method of ['pause','resume','start','returnToCheckpoint','mute','escape']){
    page[method]=()=>events.push(method);
  }
  const input=Object.assign(Object.create(Controls.prototype),{
    page,keys:new Set(),pointers:{jump:new Set(),slide:new Set()},forward:0,strafe:0
  });
  const down=(code,repeat=false)=>input.down({code,repeat,preventDefault(){}});
  return {page,events,down,up:code=>input.keys.delete(code),read:()=>input.read()};
}

test('the tag skill fires once per press and preserves pre-existing bindings on E',()=>{
  const keys=loadBindings({jump:'KeyE'});
  assert.equal(keys.jump,'KeyE');
  assert.ok(keys.skill&&keys.skill!=='KeyE');
  const {down,read,page}=keyboard(keys);
  down(keys.skill);
  assert.ok(!read().skill);
  page.tag={};
  down(keys.skill);
  assert.equal(read().skill,true);
  down(keys.skill,true);
  assert.equal(read().skill,false);
  down('KeyE');
  assert.equal(read().jump,true);
});

test('only left Shift crouches by default, held keys do not retrigger slide',()=>{
  const {down,up,read}=keyboard(loadBindings(null));
  for(const code of ['KeyC','ControlLeft','ControlRight','ShiftRight']){
    down(code);
    assert.equal(read().crouch,false);
    up(code);
  }
  down('ShiftLeft');
  const first=read();
  assert.ok(first.crouch&&first.slide);
  down('ShiftLeft',true);
  const held=read();
  assert.ok(held.crouch&&!held.slide);
  up('ShiftLeft');
  assert.equal(read().crouch,false);
});

test('rebinding survives a reload and keeps both actions available on a conflict',()=>{
  const {next,other}=rebind(defaultBindings,'slide','Space');
  assert.equal(other,'jump');
  const saved=loadBindings(JSON.parse(JSON.stringify(next)));
  assert.equal(saved.jump,'ShiftLeft');
  assert.equal(saved.slide,'Space');
  const {down,up,read}=keyboard(saved);
  down('ShiftLeft');
  const jump=read();
  assert.ok(jump.jump&&jump.hold&&!jump.touchJump&&!jump.crouch);
  up('ShiftLeft');
  down('Space');
  const slide=read();
  assert.ok(slide.slide&&slide.crouch&&!slide.jump&&!slide.hold);
  assert.equal(defaultBindings.jump,'Space');
});

test('movement, alternate directions, turning and walking all use the saved keys',()=>{
  const {down,up,read,page}=keyboard(loadBindings({forward:'KeyI',forwardAlt:'KeyY',
    back:'KeyK',backAlt:'KeyH',left:'KeyJ',right:'KeyL',turnLeft:'KeyU',turnRight:'KeyO',walk:'KeyB'}));
  for(const code of ['KeyW','KeyD','KeyQ','ArrowRight'])down(code);
  let state=read();
  assert.ok(!state.forward&&!state.strafe&&!state.walk&&!page.player.yaw);
  for(const [code,value] of [['KeyI',1],['KeyY',1],['KeyK',-1],['KeyH',-1]]){
    down(code);assert.equal(read().forward,value);up(code);
  }
  down('KeyB');down('KeyJ');down('KeyU');state=read();
  assert.ok(state.walk&&state.strafe===-1&&page.player.yaw<0);
  up('KeyJ');up('KeyU');down('KeyL');down('KeyO');
  assert.equal(read().strafe,1);
  assert.equal(page.player.yaw,0);
});

test('checkpoint, restart, pause and mute respect contexts and ignore repeats after remapping',()=>{
  const {page,events,down}=keyboard(loadBindings({checkpoint:'KeyG',restart:'KeyR',pause:'KeyB',mute:'KeyN'}));
  for(const modal of ['','pause','result','help']){
    page.modal=modal;
    for(const code of ['KeyG','KeyR','KeyP','KeyB','KeyM','KeyN']){
      down(code);down(code,true);
    }
  }
  down('Escape');
  assert.deepEqual(events,['returnToCheckpoint','start','pause','mute','returnToCheckpoint','start','resume','start','escape']);
});

test('corrupt saved data, unknown slots and reserved keys cannot break or replace bindings',()=>{
  for(const code of ['Escape','Tab','AltLeft','MetaRight','F5','<script>','constructor',[],null]){
    assert.equal(rebind(defaultBindings,'slide',code),null);
    assert.deepEqual(loadBindings({slide:code}),defaultBindings);
  }
  assert.equal(rebind(defaultBindings,'unexpected','KeyC'),null);
  assert.deepEqual(loadBindings({slide:'Space',extra:'KeyC'}),defaultBindings);
  assert.equal(keyLabel(loadBindings({slide:'ShiftRight'}).slide),'右 Shift');
});

test('parkour hides the tag skill and can still rebind its key without naming it',()=>{
  const markup=keyEditor();
  assert.doesNotMatch(markup,/鬼抓人|data-bind="skill"/);
  const slide={dataset:{bind:'slide',label:'下蹲 / 滑铲'},focus(){},setAttribute(){}};
  const status={};
  const root={querySelectorAll:()=>[slide],querySelector:s=>s==='.keyStatus'?status:{}};
  const page={bindings:defaultBindings,setBindings(keys){this.bindings=keys;return true}};
  bindKeyEditor(root,page);
  slide.onclick();
  slide.onkeydown(Object.assign(new Event('keydown'),{code:'KeyE'}));
  assert.equal(page.bindings.slide,'KeyE');
  assert.equal(page.bindings.skill,'ShiftLeft');
  assert.doesNotMatch(status.textContent,/鬼抓人/);
});

test('key editor captures a focused key, cancels on Esc or blur, swaps, and resets only bindings',()=>{
  const buttons=[...keyEditor(true).matchAll(/data-bind="([^"]+)" data-label="([^"]+)"/g)]
    .map(([,bind,label])=>({dataset:{bind,label},focus(){},setAttribute(k,v){this[k]=v}}));
  assert.deepEqual(buttons.map(b=>b.dataset.bind).sort(),Object.keys(defaultBindings).sort());
  const status={},reset={};
  const root={querySelectorAll:()=>buttons,querySelector:s=>s==='.keyStatus'?status:reset};
  let saves=0;
  const page={bindings:defaultBindings,setBindings(keys){saves++;this.bindings=keys;return true}};
  bindKeyEditor(root,page);
  const slide=buttons.find(b=>b.dataset.bind==='slide');
  function key(code){
    const event=new Event('keydown',{cancelable:true});
    slide.onkeydown(Object.assign(event,{code}));
    return event.defaultPrevented;
  }
  slide.onclick();
  assert.ok(key('Escape'));
  assert.equal(slide.textContent,'左 Shift');
  slide.onclick();slide.onblur();
  assert.equal(key('Space'),false);
  assert.equal(saves,0);
  slide.onclick();
  assert.ok(key('F5'));
  assert.equal(saves,0);
  assert.ok(key('Space'));
  assert.match(status.textContent,/跳跃 → 左 Shift/);
  assert.equal(slide.textContent,'空格');
  reset.onclick();
  assert.equal(saves,2);
  assert.equal(slide.textContent,'左 Shift');
});
