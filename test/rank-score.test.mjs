import test from 'node:test';
import assert from 'node:assert/strict';
import {RANK_MAPS,boardFor,encodeTimes,decodeTimes,mergeTimes,scoreFor} from '../src/rank-score.js';

test('board assignments and note order are independent of map selection order',()=>{
  assert.ok(Object.isFrozen(RANK_MAPS));
  assert.deepEqual(RANK_MAPS,['strand','mall','summer','nap','station','shift','dusk','monument']);
  assert.deepEqual(RANK_MAPS.map(boardFor),[1,2,3,4,5,5,5,5]);
  assert.equal(boardFor('unknown'),5);
  const times={nap:6516,monument:1944,strand:7501};
  assert.equal(encodeTimes(times),'t1|strand:7501|nap:6516|monument:1944');
  assert.deepEqual(decodeTimes('t1|monument:1944|strand:7501|nap:6516'),times);
  const slowest=Object.fromEntries(RANK_MAPS.map(id=>[id,1_999_999]));
  assert.ok(encodeTimes(slowest).length<=200);
  assert.deepEqual(decodeTimes(encodeTimes(slowest)),slowest);
});

test('scoreNote ignores missing, incompatible and malformed public records',()=>{
  for(const note of [null,{},123,undefined,'','t1','t2|nap:30','nap:32','t1|nap:10|'+'x'.repeat(200)])
    assert.deepEqual(decodeTimes(note),{});
  for(const bad of ['-1','0','100.1','013','1e5','2:3',' 20','2000000','NaN','Infinity'])
    assert.deepEqual(decodeTimes('t1|mall:'+bad+'|strand:105'),{strand:105});
  assert.deepEqual(decodeTimes('t1|__proto__:5|constructor:9|removed:30|nap:32|nap:19|nap:23'),{nap:19});
});

test('cross-device merge keeps each best and ignores invalid courses or times',()=>{
  const local=Object.freeze({nap:6516,strand:7501,other:4});
  const online=Object.freeze({nap:6551,strand:7243,dusk:2100});
  const expected={nap:6516,strand:7243,dusk:2100};
  assert.deepEqual(mergeTimes(local,null,online),expected);
  assert.deepEqual(mergeTimes(online,undefined,local),expected);
  assert.deepEqual(mergeTimes(Object.create({nap:42})),{});
  for(const bad of [null,undefined,0,-5,1.5,'12',NaN,Infinity,2_000_000]){
    assert.deepEqual(mergeTimes({nap:bad}),{});
    assert.equal(scoreFor(4,{nap:bad}),null);
    assert.equal(scoreFor(5,{nap:bad}),null);
  }
});

test('scores improve one point per saved tick on the relevant boards only',()=>{
  const before={nap:6516,strand:7501},after={...before,nap:6515};
  assert.deepEqual([1,2,3,4,5].map(board=>scoreFor(board,before)),[-7501,null,null,-6516,3985983]);
  assert.deepEqual([1,2,3,4,5].map(board=>scoreFor(board,after)),[-7501,null,null,-6515,3985984]);
  assert.equal(scoreFor(5,{...after,monument:1_999_999}),3985985);
  assert.equal(scoreFor(5,Object.fromEntries(RANK_MAPS.map(id=>[id,1]))),15_999_992);
  for(const board of [0,'1',NaN,4.5,6])assert.equal(scoreFor(board,after),null);
});
