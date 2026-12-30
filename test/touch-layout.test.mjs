import test from 'node:test';
import assert from 'node:assert/strict';
import {placePads,TouchLayout} from '../src/touch-layout.js';
import {viewport} from '../src/viewport.js';

test('every pad can reach the top of the safe area in both orientations',()=>{
  for(const [w,h] of [[390,844],[844,390]])for(const dpad of [true,false]){
    for(const id of ['stick','jump','slide','leftJump']){
      const p=placePads(w,h,{[id]:{x:.5,y:0}},true,dpad)[id];
      assert.equal(p.y-p.size/2,7,id);
    }
  }
});

function screen(editing){
  const pads=['stick','jump','slide'].map(pad=>({
    dataset:{pad},classList:{toggle(){}},style:{setProperty(){}},
    setAttribute(){},closest(){return this},setPointerCapture(){}
  }));
  const controls={'[data-pad=stick]':pads[0],'#resetLayout':{},'#selectedPad':{},
    '#padSize':{nextElementSibling:{}},'#padOpacity':{nextElementSibling:{}}};
  const area={id:editing?'layoutArea':'touch',clientWidth:800,clientHeight:366,
    offsetLeft:24,offsetTop:12,querySelectorAll:()=>pads,querySelector:q=>controls[q]};
  const bar={style:{},offsetLeft:editing?60:604,offsetTop:editing?0:18,
    offsetWidth:editing?680:198,offsetHeight:editing?84:42};
  area.parentElement={querySelector:()=>bar};
  bar.parentElement=editing?area:area.parentElement;
  controls['#padPanel']=bar;
  function checkClear(p){
    const [dx,dy]=(bar.style.transform.match(/-?[\d.]+/g)??[0,0]).map(Number);
    const x=bar.offsetLeft+dx-(editing?0:area.offsetLeft);
    const y=bar.offsetTop+dy-(editing?0:area.offsetTop);
    assert.ok(x>=0&&y>=0&&x+bar.offsetWidth<=area.clientWidth&&y+bar.offsetHeight<=area.clientHeight);
    const r=p.size/2;
    assert.ok(x>=p.x+r||x+bar.offsetWidth<=p.x-r||y>=p.y+r||y+bar.offsetHeight<=p.y-r);
  }
  return {area,bar,jump:pads[1],checkClear};
}

for(const rotated of [false,true])test('drag through the editor panel, save and avoid the pause row ('+(rotated?'rotated':'native')+')',t=>{
  viewport.sideways=rotated;
  Object.assign(globalThis,{innerWidth:rotated?390:844,innerHeight:rotated?844:390});
  t.after(()=>{viewport.sideways=false;delete globalThis.innerWidth;delete globalThis.innerHeight});
  const storage={read(){return this.data},save(key,value){this.data=structuredClone(value)}};
  const layout=new TouchLayout(storage,{}),editor=screen(true);
  const {area,bar,jump}=editor;
  layout.mount(area);
  function pointer(x,y){
    x+=area.offsetLeft;y+=area.offsetTop;
    return {target:jump,pointerId:1,preventDefault(){},clientX:rotated?390-y:x,clientY:rotated?x:y};
  }
  const start=layout.pads.jump;
  area.onpointerdown(pointer(start.x+3,start.y+5));
  area.onpointermove(pointer(683,59));
  assert.ok(bar.hidden);
  area.onpointerup(pointer(683,59));
  assert.equal(bar.hidden,false);
  const placed=layout.pads.jump;
  assert.equal(placed.x,680);
  assert.equal(placed.y,54);
  editor.checkClear(placed);
  area.onpointerdown({target:area});assert.ok(bar.hidden);
  area.onpointerdown({target:area});assert.equal(bar.hidden,false);
  const game=screen(false),restored=new TouchLayout(storage,{});
  restored.mount(game.area);
  assert.deepEqual(restored.pads.jump,placed);
  game.checkClear(placed);
});
