// Exercise the offline guides as pure scripts. A drawing recorder checks
// numeric arguments and timings without a browser or live server.
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const noop=()=>{};
function guide(name,hash='',width=704){
  const html=readFileSync(new URL('../'+name,import.meta.url),'utf8');
  const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const nodes={};
  let now=0,callback=null,draws=0;
  function record(...args){
    if(!args.every(Number.isFinite))throw Error('Invalid drawing argument '+args);
    draws++;
  }
  const pen={
    moveTo:record,lineTo:record,arc:record,fillRect:record,strokeRect:record,
    beginPath:noop,stroke:noop,fill:noop,scale:noop,setLineDash:noop,setTransform:noop,clearRect:noop,
    fillText(label,x,y){
      record(x,y);
      if(/NaN|undefined/.test(label))throw Error(label);
    }
  };
  function node(){
    return {children:[],style:{setProperty:noop},add:noop,setAttribute:noop,
      append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},
      get firstChild(){return this.children[0]},
      getBoundingClientRect(){return {width:this.clientWidth,height:this.clientHeight}},
      clientWidth:width,clientHeight:318,scrollIntoView:noop,getContext:()=>pen,
      click(){this.onclick()}};
  }
  for(const [,id,tail] of html.matchAll(/\bid="([^"]+)"([^>]*)>/g)){
    nodes[id]=Object.assign(node(),{href:tail.match(/href="([^"]+)"/)?.[1],checked:tail.includes('checked'),value:tail.match(/value="([^"]+)"/)?.[1]});
  }
  const context={devicePixelRatio:2,Option:class{},performance:{now:()=>now},location:{hash},
    window:{addEventListener:noop,scrollTo:noop},matchMedia:()=>({matches:width<500}),
    document:{getElementById:id=>nodes[id],createElement:node,querySelector:node},
    requestAnimationFrame(fn){callback=fn;return 1},cancelAnimationFrame(){callback=null}};
  runInNewContext(code,context,{filename:name,timeout:4000});
  assert.ok(draws>0);
  function tick(){
    if(!callback)return false;
    now+=100;callback(now);return true;
  }
  return {nodes,tick};
}

test('atlas can scrub each transfer, play it slowly and return to the correct map time',()=>{
  const {nodes:n,tick}=guide('RouteAtlas.html','#transfer',326);
  assert.equal(n.name.textContent,'路线组 25');
  assert.match(n.arc.textContent,/6\.09/);
  assert.equal(+n.clock.min,16);
  n.play.click();tick();
  assert.ok(Math.abs(+n.clock.value-16.025)<1e-6);
  for(let i=0;i<30&&tick();i++);
  assert.equal(+n.clock.value,16.45);
  n.cross.children[1].click();
  assert.match(n.arc.textContent,/5\.13/);
  n.lens.click();
  assert.equal(+n.clock.min,0);
  assert.equal(+n.clock.max,38.75);
  assert.equal(+n.clock.value,32.45);
  let total=0;
  for(const map of n.grid.children){
    map.click();
    for(const route of n.paths.children){
      route.click();
      for(const transfer of n.cross.children){
        transfer.click();
        assert.ok(+n.clock.max>+n.clock.min);
        n.clock.oninput({target:{value:n.clock.max}});
        assert.ok(n.cursor.textContent.includes('cm/s'));
        total++;
      }
    }
  }
  assert.equal(total,169);
});

test('archived routes link to the game menu and expose three timing outcomes',()=>{
  const {nodes:n,tick}=guide('CourseGuide.html','#transfer');
  assert.match(n.title.textContent,/何时离墙/);
  for(const [i,result] of ['蹬早了','时机合适','蹬晚了'].entries()){
    n.trials.children[i].click();
    assert.ok(n.verdict.textContent.startsWith(result));
    n.jump.firstChild.click();
    assert.ok(tick());
  }
  assert.deepEqual(n.maps.children.map(el=>el.textContent),['池核','后室','梦核','无限回廊','换墙实验']);
  let played=0;
  for(const [i,chapter] of ['一','二','三','四'].entries()){
    n.maps.children[i].click();
    assert.ok(n.number.textContent.startsWith('第 '+chapter+' 章'));
    for(const el of n.lines.children){
      el.click();
      assert.equal(n.try.href,'dist/index.html');
      n.play.click();
      assert.ok(tick()&&n.clock.value>0);
      played++;
      for(const action of n.jump.children)action.click();
      n.clock.oninput({target:{value:n.clock.max}});
      assert.doesNotMatch(n.status.textContent,/NaN|undefined/);
    }
  }
  assert.equal(played,14);
});
