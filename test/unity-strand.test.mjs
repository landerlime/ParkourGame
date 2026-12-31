import test from 'node:test';
import assert from 'node:assert/strict';
import {createStrand} from '../scripts/unity/strand.mjs';

const links={stamp:'d767e587048e73623869',items:[{gid:'pier',key:'S624'},{gid:'sea',key:'P000'}]};
function block(name,x,height=1){
  const points=[[0,0,0],[4,0,0],[4,0,4],[0,0,4],[0,1,0],[4,height,0],[4,height,4],[0,1,4]];
  const faces=[[0,1,2,3],[7,6,5,4],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];
  return {kind:'PB',name,points:points.map(([u,y,z])=>[x+u,y,z]),
    triangles:faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d])};
}
const fixture=name=>({name,kind:name.slice(0,4),origin:[0,-2.35,0],right:[0,0,-2],forward:[1.5,0,0]});
const capture=[
  {...block('改名后的终点柱',10),gid:'pier'},block('S026  canopy (1)',20),block('S143  north-dive',30,2),
  {...fixture('海面'),gid:'sea'},fixture('P002  touchline'),fixture('P006  ladder (1)'),fixture('P065  drain'),
  {name:'Sphere',kind:'Sphere',origin:[12,1.5001,2]}
];

test('离岸转换按场景标识识别改名物件，复制件沿用模型默认值，顶点决定实际位置和坡度',()=>{
  const {goal,blocks,props}=createStrand(capture,links);
  assert.deepEqual(goal,[12,1.5,2,1.5,1]);
  assert.deepEqual(blocks.map(b=>[b.id,b.x0,b.type,b.skin]),[
    ['start-block',10,'stone','lagoon'],['canopy',20,'slab',''],['north-dive',30,'ramp','']
  ]);
  assert.deepEqual(blocks[2].slope,{y0:1,y1:2,side:true});
  assert.deepEqual(props.map(p=>[p.type,p.q,p.args]),[
    ['water',1,[568,432]],['touchline',1,[8.8]],['ladder',1,[-1]],['drain',1,[9.7]]
  ]);
  assert.deepEqual(createStrand(capture,links),{goal,blocks,props});
});

test('离岸采集保留模型编号时可独立转换',()=>{
  const names=capture.map(o=>o.gid?{...o,name:o.gid==='pier'?'S624  start-block':'P000  water'}:o);
  assert.deepEqual(createStrand(names),createStrand(capture,links));
});

test('离岸转换拒绝不匹配的标识、未知设施和缺失的终点',()=>{
  assert.throws(()=>createStrand(capture,{...links,stamp:'other'}),/标识不匹配/);
  assert.throws(()=>createStrand([...capture,fixture('P999')],links),/未支持的设施/);
  assert.throws(()=>createStrand(capture.slice(0,-1),links),/终点球/);
});
