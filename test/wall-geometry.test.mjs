import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,tune} from '../src/physics.js';
import {selectLevel,solids,heightAt} from '../src/level.js';

const forward={forward:1},jump={forward:1,jump:true};

// Only change render metadata. Each simulation must see the same surface.
function compareLabels(body,simulate){
  const original=body.type;
  try{
    const reference=simulate();
    for(const type of ['stone','slot','sill','arch','slab']){
      body.type=type;
      assert.deepEqual(simulate(),reference,type);
    }
  }finally{body.type=original}
}

function approach(x,z,yaw=0){
  const ramp=solids.find(o=>o.id==='overflow');
  const y=heightAt(ramp,x,z-tune.radius);
  return Object.assign(new Runner(),{x,y,z,yaw,lastYaw:yaw,support:ramp,floor:y,
    vx:Math.sin(yaw)*tune.ground,vz:Math.cos(yaw)*tune.ground});
}

test('the suspended wall on the pool descent supports a running climb and a pull-over',()=>{
  selectLevel('pool');
  const wall=solids.find(o=>o.z0===174&&o.x0===12);
  compareLabels(wall,()=>{
    const p=approach(17,171),trace=[];
    for(let i=0;i<240;i++){
      p.tick(i?forward:jump);
      trace.push([p.action,p.y,p.z]);
      if(p.ground)break;
    }
    assert.ok(trace.some(([action])=>action==='climb'));
    assert.ok(p.ground&&p.y===wall.top&&p.z>wall.z0);
    return trace;
  });
});

test('a lateral jump and a turn during ascent can both run along the suspended face',()=>{
  selectLevel('pool');
  const wall=solids.find(o=>o.z0===174&&o.x0===12);
  compareLabels(wall,()=>[true,false].map(side=>{
    const p=side?approach(14,173.6,Math.PI/2):approach(17,171);
    for(let i=0;i<60&&!p.wall;i++){
      if(p.scramble)p.yaw=Math.PI/2;
      p.tick(i?forward:jump);
    }
    assert.equal(p.wall?.body,wall);
    for(let i=0;i<12;i++)p.tick(forward);
    assert.ok(p.wall&&p.vx>0&&p.hasClearance(p.x,p.z,p.y,p.h));
    return [p.time,p.speed,p.y,p.wallTime];
  }));
});

test('the pool wall blocks a standing runner but allows a slide without grabbing the ceiling',()=>{
  selectLevel('pool');
  for(const slide of [true,false]){
    const p=approach(17,170);
    for(let i=0;i<90&&p.z<177;i++){
      p.tick({forward:1,crouch:slide,slide:slide&&!i});
      assert.ok(!p.wall&&!p.scramble&&!p.vault&&p.hasClearance(p.x,p.z,p.y,p.h));
    }
    if(slide)assert.ok(p.z>=177&&p.low);
    else assert.ok(Math.abs(p.z-(174-tune.radius))<1e-6&&p.speed===0);
  }
});

test('the same low narrow obstacle always uses the same vault grade regardless of label',()=>{
  selectLevel('city');
  const rail=solids.find(o=>o.id==='bench');
  compareLabels(rail,()=>{
    const p=Object.assign(new Runner(),{x:4.08,y:-.45,z:34,yaw:Math.PI/2,vx:tune.ground});
    assert.ok(p.frontObstacle().short);
    p.tick(jump);
    assert.equal(p.action,'vault');
    return [p.lastVault.grade,p.vault.m,p.vault.dur];
  });
});
