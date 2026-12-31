import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {measure} from '../scripts/course-guide.mjs';
import {readings} from '../scripts/readings.mjs';
import {renderAtlas} from '../scripts/analyze-maps.mjs';

function embedded(file,pattern){
  const html=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert.doesNotMatch(html,/<script[^>]+src=|<iframe|fetch\s*\(/i);
  return JSON.parse(html.match(pattern)[1]);
}

test('the offline field guide is generated from the current collision models and movement controller',()=>{
  const data=embedded('CourseGuide.html',/const \{courses,actions,tests\}=(.*);/);
  assert.deepEqual(data,JSON.parse(JSON.stringify(measure())),'run pnpm guide to refresh the guide');
  assert.deepEqual(data.courses.map(c=>[c.id,c.lines.length]),[
    ['pool',4],['backrooms',4],['dream',4],['loop',2]
  ]);
  for(const course of data.courses)for(const line of course.lines){
    assert.ok(line.title&&line.time>0&&line.metres>0);
    assert.equal(line.trace.at(-1)[0],line.time);
  }
  assert.equal(data.tests.length,33);
  const clean=data.tests.filter(t=>t.low>1250);
  assert.equal(clean.length,15);
  assert.equal(clean[0].at,49.25);
  assert.equal(clean.at(-1).at,52.75);
  assert.ok(data.tests.every(t=>t.kick<t.time));
});

test('the offline atlas keeps three completed runs and a note per numbered group',()=>{
  const maps=embedded('RouteAtlas.html',/const maps=(.*);/);
  assert.equal(maps.length,31);
  const notes=embedded('RouteAtlas.html',/const notes=(.*);/);
  assert.deepEqual(notes,readings(maps));
  const input=maps.map(group=>({...group,name:'private-map-name'}));
  assert.equal(renderAtlas(input),readFileSync(new URL('../RouteAtlas.html',import.meta.url),'utf8'));
  for(const [i,{name,routes}] of maps.entries()){
    assert.equal(name,'路线组 '+String(i+1).padStart(2,'0'));
    assert.equal(routes.length,3);
    assert.ok(notes[name]);
    assert.ok(routes[0].time<=routes[1].time&&routes[1].time<=routes[2].time);
    for(const r of routes)assert.ok(Math.abs(r.trace.at(-1)[0]/20-r.time)<.001);
  }
  assert.equal(maps.flatMap(m=>m.routes).flatMap(r=>r.crossings).length,169);
});

test('closeups preserve 20 Hz and only mark verified static surfaces for matching recordings',()=>{
  const maps=embedded('RouteAtlas.html',/const maps=(.*);/);
  let measured=0,straight=0,tangent=0;
  for(const map of maps)for(const {crossings,sections} of map.routes){
    assert.equal(crossings.length,sections.length);
    for(const [k,{path,survey}] of sections.entries()){
      const [end,time,across,along]=crossings[k];
      assert.equal(path.length,Math.round(time*20)+1);
      assert.deepEqual(path[0].slice(1,3),[0,0]);
      assert.deepEqual(path.at(-1).slice(0,3),[end,Math.round(along*100),Math.round(across*100)]);
      assert.ok(path.every((row,j)=>row.every(Number.isFinite)&&row[0]===path[0][0]+j));
      if(!survey)continue;
      measured++;
      assert.ok(map.name==='路线组 25'||map.name==='路线组 30');
      assert.ok(survey.clear&&survey.near>0&&survey.far>0&&survey.rays[0]>0);
      assert.equal(survey.rays.length,1+Math.floor(across*4));
      if(survey.rays[0]<along)straight++;
      if(survey.tangent<survey.progress)tangent++;
    }
  }
  assert.deepEqual([measured,straight,tangent],[20,7,5]);
});
