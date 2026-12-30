import test from 'node:test';
import assert from 'node:assert/strict';
import {showResultRanks} from '../src/rank-view.js';

function result(t,stale){
  t.mock.timers.enable({apis:['setTimeout']});
  globalThis.document={createElement:()=>({})};
  t.after(()=>{delete globalThis.document});
  const lines=[],reads=[];
  const panel={isConnected:true,replaceChildren(){lines.length=0},append(el){lines.push(el.textContent)}};
  const first={rank:1,score:-5600,ranked:true};
  const ranks={
    host:{toy:{}},generation:0,confirmed:new Map([[1,{times:{strand:5600}}]]),
    async mine(board,force){return !force&&stale==='mine'?{ranked:false,entered:true}:first},
    async list(board,force){
      reads.push([board,force]);
      const synced=force||!stale;
      return {total:10,finishers:synced?1:0,list:synced?[first]:[]};
    }
  };
  showResultRanks(panel,ranks,'strand');
  return {panel,lines,reads,async tick(ms){
    t.mock.timers.tick(ms);
    await new Promise(resolve=>setImmediate(resolve));
  }};
}

for(const stale of ['mine','list']){
  test('a visible result retries a stale '+stale+' once after the Toy cache expires',async t=>{
    const {lines,reads,tick}=result(t,stale);
    await tick(450);
    await tick(4999);
    assert.deepEqual(lines,[]);
    await tick(1);
    assert.deepEqual(lines,['10 人参赛 · 1 人过关','第 1 名 · 你超越了 90% 的玩家']);
    await tick(10000);
    assert.deepEqual(reads,[[1,false],[1,true]]);
  });
}

test('a restart cancels the delayed result refresh',async t=>{
  const {panel,lines,reads,tick}=result(t,'list');
  await tick(450);
  panel.isConnected=false;
  await tick(5000);
  assert.deepEqual(lines,[]);
  assert.deepEqual(reads,[[1,false]]);
});
