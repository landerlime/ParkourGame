import test from 'node:test';
import assert from 'node:assert/strict';
import {Controls} from '../src/input.js';
import {TouchMovement} from '../src/touch-movement.js';
import {TouchLook} from '../src/touch-look.js';
import {bindViewport,sidewaysStyle,viewport} from '../src/viewport.js';

function phone(t){
  const elements={
    normalStyle:{textContent:'body{width:100vw}'},sidewaysStyle:{},
    stick:{clientWidth:100,style:{}},knob:{style:{}},touch:{offsetLeft:0,offsetTop:0}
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
      stick:new TouchMovement(),touchLook:new TouchLook(),
      page:{playable:()=>true,player,settings:{sens:1,touchMoveMode:'floating'}},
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

test('a rotated slider follows the touching finger and saves once on release',t=>{
  phone(t);
  const button={},listen=t.mock.method(window,'addEventListener');
  bindViewport(button,{touch:true,clear(){}},()=>{});
  const down=listen.mock.calls.find(call=>call.arguments[0]==='pointerdown').arguments[1];
  const range=Object.assign(new EventTarget(),{
    type:'range',min:'10',max:'110',value:'10',
    getBoundingClientRect:()=>({top:200,height:116}),setPointerCapture(){}
  });
  let changes=0;
  range.addEventListener('change',()=>changes++);
  const press={target:range,pointerType:'touch',pointerId:4,clientY:258,preventDefault(){}};
  down(press);
  assert.equal(range.value,'10');
  button.onclick();
  down(press);
  assert.equal(+range.value,60);
  const send=(type,pointerId,clientY)=>range.dispatchEvent(Object.assign(new Event(type),{pointerId,clientY}));
  send('pointermove',5,208);
  assert.equal(+range.value,60);
  send('pointermove',4,400);
  assert.equal(+range.value,110);
  send('lostpointercapture',4);
  send('pointermove',4,200);
  assert.equal(+range.value,110);
  assert.equal(changes,1);
});
