import test from 'node:test';
import assert from 'node:assert/strict';
import {bindClimbSettings} from '../src/climb-settings.js';
import {climbAngleDefaults,normalizeClimbAngle} from '../src/physics.js';

test('the live sector shows the selected half-angle on both sides and resets just that mode',()=>{
  const element=()=>({setAttribute(key,value){this[key]=String(value)}});
  const tabs=Object.keys(climbAngleDefaults).map(angle=>({...element(),dataset:{angle}}));
  const [less,more,reset,slider,sector,output]=Array.from({length:6},element);
  const settings={...climbAngleDefaults};
  const nodes={'[data-angle]':tabs,'.climbControl button':[less,more],'.climbNote button':reset,
    '#climbRange':slider,'#climbSector':sector,output};
  const root={querySelector:q=>nodes[q],querySelectorAll:q=>nodes[q]};
  bindClimbSettings(root,{settings,set(key,value){settings[key]=normalizeClimbAngle(key,value)}});
  assert.match(root.innerHTML,/data-angle="runToClimbAngle">跑墙转攀爬</);
  assert.match(root.innerHTML,/id="climbRange" type="range" min="5" max="55" step="0.1"/);
  function check(degrees){
    assert.equal(+slider.value,degrees);
    assert.equal(output.textContent,'±'+degrees.toFixed(1)+'°');
    assert.equal(sector['data-narrow'],String(degrees<17));
    const [cx,cy,lx,ly,rx,ry,,,,hx,hy]=sector.d.match(/[\d.]+/g).map(Number);
    assert.equal(rx,ry);
    for(const [x,y] of [[cx-lx,ly],[hx-cx,hy]]){
      assert.ok(Math.abs(Math.atan2(x,cy-y)*180/Math.PI-degrees)<1e-8);
      assert.ok(Math.abs(Math.hypot(x,cy-y)-rx)<1e-8);
    }
  }
  check(21.7);
  assert.equal(slider['aria-label'],'蹬墙换墙垂直攀爬触发角度');
  slider.value='40';slider.oninput();check(40);
  assert.ok(!more.disabled);
  slider.value='55';slider.oninput();check(55);
  assert.ok(more.disabled);
  tabs.find(tab=>tab.dataset.angle==='climbAngle').onclick();check(31.8);
  assert.equal(slider['aria-label'],'平地攀爬触发角度');
  slider.value='0';slider.oninput();check(5);
  assert.ok(less.disabled);
  more.onclick();check(5.1);
  const turn=tabs.find(tab=>tab.dataset.angle==='runToClimbAngle');
  turn.onclick();check(18.5);
  assert.equal(turn['aria-pressed'],'true');
  assert.equal(slider['aria-label'],'跑墙转垂直攀爬触发角度');
  less.onclick();check(18.4);
  tabs.find(tab=>tab.dataset.angle==='climbAngle').onclick();check(5.1);
  turn.onclick();check(18.4);
  reset.onclick();check(18.5);
  tabs.find(tab=>tab.dataset.angle==='climbAngle').onclick();check(5.1);
  reset.onclick();check(31.8);
  tabs.find(tab=>tab.dataset.angle==='transferClimbAngle').onclick();check(55);
  less.onclick();check(54.9);
  reset.onclick();check(21.7);
  for(const tab of tabs){
    tab.onclick();
    slider.value='5.1';slider.oninput();
    assert.ok(!less.disabled);
    less.onclick();check(5);
    assert.ok(less.disabled);
    reset.onclick();check(climbAngleDefaults[tab.dataset.angle]);
  }
});
