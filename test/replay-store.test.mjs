import test from 'node:test';
import assert from 'node:assert/strict';
import {BestStore,replayBytes} from '../src/replay-store.js';
import {MAX_BYTES,encodeReplay,decodeReplay} from '../src/replay-codec.js';

const key='best-nap-high-gate-14';
const result={time:52.5,splits:[41,52.5],samples:[[1,2,3,0,0,0,0,0,0]],peak:18,falls:0};
const ticks=result.time*120,width=1;
const packet=encodeReplay({course:key,ticks,scoreTicks:ticks,width,frames:new Int32Array(ticks/4+1)});
function adapter(allowed=()=>true){
  const disk=new Map(),writes=[];
  return {
    disk,writes,
    read(k){return structuredClone(disk.get(k)??null)},
    remove(k){disk.delete(k);return true},
    save(k,best){
      writes.push(k);
      if(!allowed(best))return false;
      disk.set(k,structuredClone(best));
      return true;
    }
  };
}

test('time, legacy ghost and Base64 replay persist together under the existing course key',()=>{
  const storage=adapter(),store=new BestStore(storage);
  assert.equal(store.read(key),null);
  const saved=store.save(key,result,packet);
  assert.deepEqual(storage.writes,[key]);
  assert.equal(saved.replay,Buffer.from(packet).toString('base64'));
  const loaded=new BestStore(storage).read(key);
  assert.deepEqual(loaded,saved);
  assert.deepEqual(loaded.samples,result.samples);
  assert.ok(!('replay' in result));
  const bytes=replayBytes(loaded);
  bytes[0]^=1;
  assert.deepEqual(replayBytes(loaded),packet);
  assert.equal(decodeReplay(replayBytes(loaded),key,width).scoreTicks,ticks);
  assert.equal(store.read('best-shift-office'),null);
  assert.deepEqual(store.save(key,{...result,time:55},null),saved);
  assert.deepEqual(store.save(key,result,null),saved);
  assert.equal(storage.writes.length,1);
  const improved=store.save(key,{...saved,time:50},null);
  assert.equal(improved.time,50);
  assert.equal(replayBytes(improved),null);
});

test('deleting a confirmed best removes only that course, including its ghost and replay',()=>{
  const storage=adapter(),store=new BestStore(storage);
  const other=['best-shift-office','playtest-'+key,'best-nap-older','preferences'];
  for(const id of other)storage.disk.set(id,{time:30});
  store.save(key,result,packet);
  assert.equal(store.remove(key,ticks),true);
  assert.equal(storage.disk.has(key),false);
  assert.equal(store.read(key),null);
  assert.equal(new BestStore(storage).read(key),null);
  assert.equal(store.remove(key,ticks),false);
  for(const id of other)assert.deepEqual(storage.disk.get(id),{time:30});
  assert.equal(store.save(key,{time:60},null).time,60);
});

test('a stale or invalid confirmation cannot delete an improved record from another tab',()=>{
  const storage=adapter(),store=new BestStore(storage);
  store.save(key,result,packet);
  const faster=new BestStore(storage).save(key,{time:result.time-1/120},null);
  for(const expected of [ticks,0,undefined,String(ticks-1),NaN]){
    assert.equal(store.remove(key,expected),false);
    assert.deepEqual(store.read(key),faster);
  }
  assert.equal(store.remove(key,ticks-1),true);
});

test('quota fallbacks are cleared only once local deletion succeeds',()=>{
  for(const memoryOnly of [false,true]){
    const storage=adapter(best=>!memoryOnly&&!best.replay),store=new BestStore(storage);
    const best=store.save(key,result,packet);
    const remove=storage.remove;
    storage.remove=()=>false;
    assert.equal(store.remove(key,ticks),false);
    assert.deepEqual(store.read(key),best);
    assert.equal(storage.disk.has(key),!memoryOnly);
    storage.remove=remove;
    assert.equal(store.remove(key,ticks),true);
    assert.equal(store.read(key),null);
    assert.equal(storage.disk.has(key),false);
  }
});

test('old personal bests keep their ghosts and a matching finish can supply missing replay data',()=>{
  const storage=adapter(),store=new BestStore(storage);
  storage.disk.set(key,result);
  assert.deepEqual(store.read(key),result);
  assert.equal(replayBytes(store.read(key)),null);
  assert.equal(replayBytes(null),null);
  assert.deepEqual(replayBytes(store.save(key,result,packet)),packet);
  for(const time of [0,NaN,-1,'52',Infinity]){
    storage.disk.set(key,{time});
    assert.equal(store.read(key),null);
    assert.throws(()=>store.save(key,{time},packet));
  }
});

test('quota fallback keeps replay before samples, then time, then the entire best in memory',()=>{
  for(const level of [1,2,3]){
    const storage=adapter(b=>level===1?!b.samples?.length:level===2?!b.replay:false);
    const store=new BestStore(storage);
    const best=store.save(key,result,packet);
    assert.deepEqual(storage.writes,Array(level===1?2:3).fill(key));
    const disk=new BestStore(storage).read(key);
    if(level===1){
      assert.deepEqual(disk.samples,[]);
      assert.deepEqual(replayBytes(disk),packet);
    }else assert.deepEqual(disk,level===2?{time:result.time}:null);
    assert.deepEqual(store.read(key).samples,result.samples);
    assert.deepEqual(replayBytes(store.read(key)),packet);
    assert.deepEqual(store.save(key,{time:60},null),best);
    storage.disk.set(key,{time:50});
    assert.deepEqual(store.read(key),{time:50});
  }
});

test('storage validates canonical Base64 and bounds decoded size even when padding differs',()=>{
  const store=new BestStore(adapter());
  for(const replay of ['',123,'Abc','!!!!','AB==','AAAA\n   ','A'.repeat(4*Math.ceil(MAX_BYTES/3))]){
    assert.throws(()=>replayBytes({replay}));
  }
  assert.throws(()=>store.save(key,result,new Uint8Array(MAX_BYTES+1)));
  const data=new Uint8Array(MAX_BYTES);
  data[0]=128;data[MAX_BYTES-1]=255;
  assert.deepEqual(replayBytes(store.save(key,result,data)),data);
});
