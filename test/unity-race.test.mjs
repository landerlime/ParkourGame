import test from 'node:test';
import assert from 'node:assert/strict';
import {convert,snapshot} from '../scripts/unity/import.mjs';
import {source,stamp,heads,arches,unityScene,key} from '../scripts/unity/scene.mjs';
import {originalSplits} from '../src/maps/catalog.js';
import {boards} from '../src/maps/race.js';

// Simulate Unity's per-face vertices, float32 transforms and exported indices.
// Shared vertex IDs and the order of the hierarchy must not affect identity.
const scene=unityScene(),f=Math.fround;
function fixture(p){
  const c=Math.round(Math.cos(p.quarter*Math.PI/2)),s=Math.round(Math.sin(p.quarter*Math.PI/2));
  return {key:p.key,name:p.name,origin:{...p.position},up:{x:0,y:1,z:0},right:{x:c,y:0,z:-s},forward:{x:s,y:0,z:c}};
}
function mesh(b){
  const points=[],triangles=[];
  for(const {ids} of b.polygons){
    const i=points.length;
    for(const id of ids){
      const v=b.vertices[id],world=k=>f(f(v[k])+f(b.position[k]));
      points.push({x:world('x'),y:world('y'),z:world('z')});
    }
    triangles.push(i,i+1,i+2);
    if(ids.length===4)triangles.push(i,i+2,i+3);
  }
  return {key:b.key,name:b.name,points,triangles};
}
const doc=()=>({stamp,items:[...scene.props.map(fixture),...scene.blocks.map(mesh)].reverse()});

test('the Unity scene accounts for every structure, arch slice and fixture without rounding edits',()=>{
  const exported=doc();
  assert.equal(scene.blocks.length+scene.props.reduce((n,p)=>n+(p.strips?.length||0),0),source.solids.length);
  assert.deepEqual(convert(exported).patch,{});
  assert.throws(()=>convert({...exported,stamp:'stale'}),/原始/);
});
test('moving, reshaping, copying and removing structures only touches the relevant objects',()=>{
  const d=doc(),item=d.items.find(r=>r.name==='takeoff');
  const id=Number(item.key.slice(1)),o=source.solids[id];
  for(const v of item.points)if(v.y>o.base+.1)v.y+=1.5;
  item.name='renamed';
  const copy=structuredClone(item);copy.key='';
  for(const v of copy.points)v.x+=6;
  d.items.push(copy);
  d.items.splice(d.items.findIndex(r=>r.name==='window'),1);
  const {summary,patch}=convert(d);
  assert.deepEqual(summary,{changed:1,added:1,deleted:1,fixtures:0});
  assert.equal(patch.solids[id].top,o.top+1.5);
  assert.equal(patch.add[0].x0,o.x0+6);
  assert.equal(snapshot(patch).solids.length,source.solids.length);
});
test('translating a numbered vault moves its sixteen collision strips and the split recovery together',()=>{
  const d=doc(),i=arches.find(k=>source.props[k].args[4]===1);
  const h=heads[arches.indexOf(i)];
  d.items.find(p=>p.key===key('P',i)).origin.x+=.1;
  for(const p of d.items.find(s=>s.key===key('S',h)).points)p.x+=.1;
  const {patch}=convert(d);
  assert.equal(Object.keys(patch.solids).length,17);
  assert.equal(patch.splits[0][4],originalSplits[0][4]+.1);
  for(let j=h;j<=h+16;j++)assert.ok(Math.abs(patch.solids[j].x0-source.solids[j].x0-.1)<1e-6);
});
test('moving a springboard keeps its launch strength and synchronizes its trigger',()=>{
  const d=doc(),index=source.props.findIndex(o=>o.type==='springboard');
  d.items.find(p=>p.key===key('P',index)).origin.x+=.1;
  const {patch}=convert(d);
  const pad=snapshot(patch).props[index];
  assert.deepEqual(patch.boards[0],[pad.x,pad.z,pad.y,boards[0][3]]);
  assert.ok(Math.abs(pad.x-boards[0][0]-.1)<1e-6);
});
test('a rotated rectangular mesh or an open face is rejected instead of filling the bounds',()=>{
  const d=doc(),item=d.items.find(r=>r.name==='takeoff');
  for(const p of item.points)p.x+=p.z*.15;
  assert.throws(()=>convert(d),/takeoff.*碰撞/);
  item.triangles.splice(0,3);
  assert.throws(()=>convert(d),/takeoff.*封闭/);
});
