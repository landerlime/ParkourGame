import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Runner,tune} from '../src/physics.js';
import {floorAt,selectLevel,heightAt} from '../src/level.js';
import {arenaSpawns} from '../src/maps/tag-spawns.js';

for(const id of ['pool','backrooms','dream','loop','city']){
  test('追逃出生点落脚、净空、间距及初始视野 · '+id,()=>{
    selectLevel(id);
    const starts=arenaSpawns[id];
    assert.equal(starts.length,8);
    assert.deepEqual(starts[0],{x:0,y:0,z:0,yaw:0});
    let visible=0;
    for(const [i,s] of starts.entries()){
      const {x,y,z,yaw}=s;
      const p=new Runner();
      const body=floorAt(x,y,z);
      assert.ok(body&&Number.isFinite(yaw));
      assert.equal(heightAt(body,x,z),y);
      assert.ok(p.hasClearance(x,z,y,tune.height));
      for(const q of starts.slice(0,i))assert.ok(Math.hypot(q.x-x,q.z-z)>3.5);
      p.safe={...s,body};
      p.spawn();
      for(let tick=0;tick<1/DT;tick++)p.tick({});
      assert.deepEqual([p.x,p.y,p.z],[x,y,z]);
      assert.ok(p.ground&&!p.falls&&!p.respawning&&!p.complete);
      for(let tick=0;tick<.2/DT;tick++)p.tick({forward:1});
      assert.ok(p.ground&&!p.falls&&p.travelled>1.2);
      // Two bots should be visible from the player, without turning.
      if(z<=0||Math.abs(Math.atan2(x,z))>Math.PI/6)continue;
      let clear=true;
      for(let t=0;t<1;t+=.05)if(!p.hasClearance(t*x,t*z,1.45,.18))clear=false;
      if(clear)visible++;
    }
    assert.ok(visible>=2);
  });
}
