import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,DT,tune as T} from '../src/physics.js';

const sliding={forward:1,crouch:true};
function startSlide(x,y,z,yaw){
  const p=Object.assign(new Runner(),{x,y,z,yaw,floor:y,
    vx:T.ground*Math.sin(yaw),vz:T.ground*Math.cos(yaw)});
  p.tick({forward:1}); // Establish the actual floor before pressing crouch.
  p.tick({...sliding,slide:true});
  assert.equal(p.action,'slide');
  return p;
}

test('south terrace to gallery: a slide accelerates the full 25 m descent and brakes on the flat',()=>{
  const p=startSlide(44,5,-19,-Math.PI/2);
  let downhill=0;
  for(let i=0;i<4/DT&&p.x>16.5;i++){
    const speed=p.speed,y=p.y;
    p.tick(sliding);
    assert.ok(p.ground&&p.slide>0);
    if(y<5&&p.y>0){
      assert.ok(p.speed>speed,`lost downhill acceleration at x=${p.x}`);
      downhill+=DT;
    }
  }
  assert.ok(downhill>T.slideTime&&p.x<=16.5);
  assert.equal(p.y,0);
  const exit=p.speed;
  for(let i=0;i<Math.round(.2/DT);i++)p.tick(sliding);
  assert.ok(p.speed<exit-1,'flat ground should shed over 100 cm/s in 0.2 s');
});

test('coasting down the gentle west bypass gains speed without W, turning uphill loses it',()=>{
  const p=startSlide(-18,7.75,174,Math.PI);
  for(let i=0;i<60&&p.z>171;i++)p.tick(sliding);
  assert.ok(p.z<=171&&p.y<7.75);
  for(let i=0;i<36;i++){
    const speed=p.speed,y=p.y;
    p.tick({crouch:true});
    assert.ok(p.ground&&p.slide>0&&p.y<y&&p.speed>speed);
  }
  p.yaw=0;
  const speed=p.speed,y=p.y;
  p.tick(sliding);
  assert.ok(p.vz<0&&p.speed<speed);
  for(let i=0;i<26;i++)p.tick(sliding);
  assert.ok(p.ground&&p.slide>0&&p.vz>6&&p.y>y&&p.speed<speed);
  const uphill=p.speed;
  for(let i=0;i<12;i++)p.tick(sliding);
  assert.ok(p.speed<uphill);
});

test('a buffered reverse jump cannot stand up through the last millimetre of the fissure',()=>{
  const p=Object.assign(new Runner(),{x:20.6721,z:91.3093,y:1.4,floor:1.4,low:true,
    vx:-1.4049,vz:2.2112,yaw:1.0522,buffer:.15});
  p.tick({forward:-1});
  assert.ok(p.low&&p.ground);
  for(let i=0;i<20;i++){
    p.tick({forward:-1});
    assert.ok(p.hasClearance(p.x,p.z,p.y,p.h));
  }
});
