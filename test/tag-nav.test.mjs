import test from 'node:test';
import assert from 'node:assert/strict';
import {selectLevel} from '../src/level.js';
import {tagNav,distance} from '../src/tag-nav.js';

const at=(x,z,y=0)=>({x,y,z});
function scene(id,build){
  selectLevel({id:'nav-'+id,tag:true,gate:[0,0,24],marks:[],build});
  return tagNav();
}
function hall(id,build){
  return scene(id,g=>{
    g.deck('floor',-12,12,-12,24,0);
    build(g);
  });
}

test('导航按角色宽度扫过整段路径，挡住采样点之间的薄墙和对角墙角',()=>{
  const nav=hall('sweep',g=>{
    g.box('thin',-6,-2,.37,.42,0,7);
    g.box('corner',1.06,1.5,0,.46,0,7);
  });
  assert.equal(nav.clear(at(-4,0),at(-4,1.6)),false);
  assert.equal(nav.clear(at(0,0),at(2,2)),false);
  assert.equal(nav.clear(at(0,0),at(1.5,2)),true);
});

test('通行高度需要覆盖起跳点，不能从天花板下穿到楼上或从楼板落到楼下',()=>{
  const nav=hall('headroom',g=>{
    g.box('step',-6,0,2,6,0,1.3);
    g.box('lintel',-6,-3,1,1.9,2,8);
    g.deck('upper',2,10,-4,8,2.35,.4);
  });
  assert.equal(nav.clear(at(-5,0),at(-5,4,1.3)),false);
  assert.equal(nav.clear(at(-1,0),at(-1,4,1.3)),true);
  assert.equal(nav.clear(at(-1,0),at(-1,4,1.3),true),false);
  assert.equal(nav.clear(at(6,0),at(6,4)),true);
  assert.equal(nav.clear(at(6,0),at(6,4,2.35)),false);
  assert.equal(nav.clear(at(6,4,2.35),at(6,0)),false);
});

test('墙边的起点只能连接同侧节点，隔墙目标会指向可达的墙端',()=>{
  const nav=hall('corner',g=>g.box('wall',.4,.49,-3,3,0,7));
  const a=at(.85,0),b=at(-4,0);
  nav.prepare(a);
  assert.ok(nav.queue[0].x>.49);
  const q=nav.waypoint(a,b);
  assert.ok(Math.abs(q.z)>3&&nav.clear(a,q));
});

test('不可达目标和窄到没有网格节点的走道都能找到离开原地的方向',()=>{
  const blocked=hall('blocked',g=>g.box('wall',-12,12,.34,1.2,0,8));
  const p=at(0,0);
  blocked.prepare(p);
  const q=blocked.waypoint(p,at(0,1.6));
  assert.ok(distance(p,q)>1&&blocked.clear(p,q));
  const narrow=scene('narrow',g=>{
    g.deck('start',-.2,.2,-.2,.2,0);
    g.deck('off-grid',.35,1.65,2,22,0);
  });
  const a=at(1,6),b=at(1,18);
  narrow.prepare(a);
  assert.equal(narrow.queue.length,0);
  const way=narrow.waypoint(a,b);
  assert.ok(way.z>a.z+1&&narrow.clear(a,way));
});

test('绕行保留左右偏好，提前探测低梁可以跨越碰撞网格',()=>{
  const nav=hall('duck',g=>g.slot(-6,6,18,20,0,6));
  const a=at(0,9),b=at(0,23);
  assert.equal(nav.duck(a,b),false);
  assert.equal(nav.duck(a,b,10),true);
  assert.equal(nav.clear(a,b),true);
  assert.equal(nav.clear(a,b,true),false);
  for(const turn of [-1,1]){
    const q=nav.sidestep(a,b,turn);
    assert.ok(turn*q.x>0&&q.z<a.z&&distance(a,q)>=5&&nav.clear(a,q));
  }
});

test('池核楼梯双向可走，水塔梁顶可以退到下层，后室外墙可以贴墙通行',()=>{
  selectLevel('tag');
  const pool=tagNav(),lower=at(20,230,2.4),upper=at(20,241,4.8);
  assert.ok(pool.clear(lower,upper)&&pool.clear(upper,lower));
  const shutter=at(0,88.9,6),basin=at(0,100,-.82);
  pool.prepare(shutter);
  assert.equal(pool.waypoint(shutter,basin),basin);
  assert.ok(pool.sidestep(shutter,basin,-1).y<shutter.y);
  selectLevel('backrooms');
  const nav=tagNav();
  assert.ok(nav.clear(at(121.68,57),at(120.9,87)));
  assert.equal(nav.clear(at(-12.3,40.31),at(-16,26)),false);
});

test('后室下层冲向东厅时，悬在虚空上的高层楼板不算脚下支撑',()=>{
  selectLevel('backrooms');
  const nav=tagNav();
  assert.ok(nav.supported(75,50.5,-3.3));
  assert.equal(nav.supported(78,50,-3.3),false);
  assert.equal(nav.supported(78,50.5,-3.3),false);
  assert.equal(nav.clear(at(75,50.5,-3.3),at(78,50.5)),false);
  assert.ok(nav.supported(78,50,0));
  assert.ok(nav.clear(at(74,47,-.398),at(78,47)));
});

test('看得见对岸时仍会识别脚下缺口，实墙能挡住视线和横向漂移',()=>{
  const nav=scene('sight',g=>{
    g.deck('near',-5,4,-8,4,0);
    g.deck('far',-5,4,10,18,0);
    g.box('wall',4,5,-8,4,0,7);
  });
  const p={...at(0,0),h:1.8,vx:0,vz:10},q={...at(0,15),h:1.8};
  assert.ok(nav.visible(p,q));
  assert.equal(nav.clear(p,q),false);
  assert.ok(nav.exposed(p,.48));
  assert.equal(nav.visible(p,{...at(9,0),h:1.8}),false);
  assert.equal(nav.exposed({...p,x:3.4,vx:9,vz:0},.36),false);
});
