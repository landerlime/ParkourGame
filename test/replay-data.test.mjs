import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {decodeReplay,median} from '../scripts/replay-data.mjs';
import {collectTurns,predictHeading} from '../scripts/profile-controls.mjs';
import {Runner} from '../src/physics.js';

// Generate a complete recording in memory for each test.
function replay(frames){
  const encoded=Buffer.from(JSON.stringify({
    version:'v2',metadata:{map:'test',completed:true,sampleInterval:.05,duration:frames.at(-1).t},frames,
  }));
  const size=Buffer.alloc(4);
  size.writeUInt32LE(encoded.length);
  return Buffer.concat([size,gzipSync(encoded)]);
}
const groups=()=>({air:[],ground:[],slide:[],stop:[]});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);

test('replay reader accumulates deltas and holds the last keys until explicitly cleared',()=>{
  const raw=replay([
    {t:0,anim:{mode:0,movementMode:1,speed:980},inp:17,loc:[0,0,1],rot:[0,4,0],vel:[980,0,0]},
    {t:.05,dloc:[49,0,0],drot:[0,3,0]},
    {t:.1,dloc:[49,0,0],drot:[0,1,0]},
    {t:.15,dloc:[49,0,0]},
    {t:.2,inp:0,dvel:[-230,0,0],anim:{speed:750}},
    {t:.25,loc:[300,0,4],vel:[300,400,0],anim:{speed:500}},
  ]);
  const {samples:s}=decodeReplay(raw);
  assert.deepEqual(s.map(x=>x.keys),[1,1,1,1,0,0]);
  assert.deepEqual(s.map(x=>x.h),[980,980,980,980,750,500]);
  near(s[3].yaw,8*Math.PI/180);
  near(s[3].x,147);near(s[5].x,300);
  const g=groups();
  assert.ok(collectTurns(s,g));
  assert.equal(g.ground.length,1);
  assert.deepEqual(g.ground[0],[s[1],s[2]]);
  assert.equal(collectTurns(s.map(x=>({...x,keys:0})),groups()),false);
  raw.writeUInt32LE(0);
  assert.throws(()=>decodeReplay(raw),/长度/);
  assert.equal(median([2,5,4,1]),3);
});

test('air, slide and stop samples require stable inputs and contiguous movement states',()=>{
  const sample={vx:980,vy:0,h:980,mode:0,motion:3,keys:1,yaw:.21};
  const air=Array.from({length:4},(_,k)=>({...sample,up:700-107.8*k}));
  const slide=air.map(s=>({...s,slide:true,h:1200,vx:1200}));
  const stop=air.map(s=>({...s,motion:1,keys:0}));
  const g=groups();
  collectTurns([...air,...slide,...stop],g);
  assert.deepEqual(Object.values(g).map(rows=>rows.length),[1,0,1,1]);
  collectTurns(air.map((s,i)=>({...s,keys:i===3?9:1})),g);
  assert.equal(g.air.length,1);
});

test('the offline direction check uses real 120 Hz input integration and the short turn across ±180°',()=>{
  for(const mode of ['ground','slide','air']){
    const slide=mode==='slide',air=mode==='air';
    const ref={keys:5,vx:slide?-1170:-950,vy:0,h:slide?1170:950,yaw:Math.PI-.02};
    const next={yaw:-Math.PI+.02};
    const p=Object.assign(new Runner(),{x:0,z:1,ground:!air,y:air?2:0,slide:slide?.9:0,
      vz:slide?-11.7:-9.5,slideLimit:11.7,airLimit:9.5});
    for(let j=0;j<6;j++){
      p.yaw=ref.yaw+.04*j/6;
      p.tick({forward:1,strafe:1,crouch:slide});
    }
    near(predictHeading(ref,next,mode),Math.atan2(p.vx,p.vz));
  }
});
