import test from 'node:test';
import assert from 'node:assert/strict';
import {Controls} from '../src/input.js';
import {bindViewport,sidewaysStyle,viewport} from '../src/viewport.js';

function phone(t){
  const elements={
    normalStyle:{textContent:'body{width:100vw}'},sidewaysStyle:{},
    stick:{clientWidth:100,style:{}},knob:{style:{}}
  };
  const window=new EventTarget();
  const document={
    documentElement:{style:{setProperty(){}}},
    body:{classList:{toggle(){}}},
    getElementById:id=>elements[id]
  };
  Object.assign(globalThis,{window,document,innerWidth:390,innerHeight:844});
  t.after(()=>{
    viewport.sideways=false;
    for(const key of ['window','document','innerWidth','innerHeight'])delete globalThis[key];
  });
  return elements;
}

test('landscape stays enabled across physical rotation with no screen or fullscreen API',t=>{
  const styles=phone(t),button={},sizes=[];
  let cleared=0;
  bindViewport(button,{touch:true,clear(){cleared++}},()=>sizes.push([viewport.width,viewport.height]));
  assert.equal(button.hidden,false);
  button.onclick();
  assert.equal(button.textContent,'退出横屏');
  assert.equal(styles.sidewaysStyle.media,'all');
  assert.equal(styles.normalStyle.media,'not all');
  const point={clientX:100,clientY:180};
  assert.deepEqual(viewport.point(point),{x:180,y:290});
  function resize(w,h){
    globalThis.innerWidth=w;globalThis.innerHeight=h;
    window.dispatchEvent(new Event('resize'));
  }
  resize(844,390);
  assert.deepEqual(viewport.point(point),{x:100,y:180});
  resize(390,844);
  resize(390,780);
  assert.equal(viewport.sideways,true);
  button.onclick();
  assert.equal(button.textContent,'横屏游玩');
  assert.equal(styles.normalStyle.media,'all');
  assert.equal(cleared,4);
  assert.deepEqual(sizes,[[844,390],[844,390],[844,390],[780,390],[390,780]]);
});

test('rotated movement and camera gestures match native landscape, including aim from jump',t=>{
  const {stick}=phone(t);
  function drag(sideways){
    Object.assign(globalThis,{innerWidth:sideways?390:844,innerHeight:sideways?844:390});
    viewport.sideways=sideways;
    const player={yaw:0,pitch:0};
    const controls=Object.assign(Object.create(Controls.prototype),{
      page:{playable:()=>true,player,settings:{sens:1}},
      canvas:{setPointerCapture(){},focus(){}},touch:true,moveId:null,aimId:null
    });
    const finger=(pointerId,x,y)=>({pointerId,pointerType:'touch',preventDefault(){},
      clientX:sideways?390-y:x,clientY:sideways?x:y});
    controls.point(finger(1,140,300));
    controls.move(finger(1,140,250));
    assert.equal(stick.style.left,'140px');
    assert.equal(stick.style.top,'300px');
    assert.equal(controls.forward,1);
    assert.equal(controls.strafe,0);
    controls.point(finger(2,550,220));
    controls.move(finger(2,600,220));
    assert.ok(player.yaw>0);
    assert.equal(player.pitch,0);
    controls.beginAim(finger(3,740,280));
    controls.move(finger(3,740,250));
    assert.ok(player.pitch>0);
    return player;
  }
  assert.deepEqual(drag(true),drag(false));
});

test('sideways layout maps breakpoints, viewport units and all four safe edges',()=>{
  const css=sidewaysStyle('@media(min-aspect-ratio:6/5) and (max-height:440px){body{width:90vw;height:3.5vh;inset:var(--safeT) var(--safeR) var(--safeB) var(--safeL)}}');
  assert.ok(css.includes('(max-aspect-ratio:5/6) and (max-width:440px)'));
  assert.ok(css.includes('width:calc(90 * var(--vw));height:calc(3.5 * var(--vh))'));
  assert.ok(css.includes('inset:var(--safeR) var(--safeB) var(--safeL) var(--safeT)'));
});
