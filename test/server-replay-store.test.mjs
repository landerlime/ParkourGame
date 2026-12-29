import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {courseKey} from '../src/replay.js';
import {MAX_BYTES} from '../src/replay-codec.js';
import {createReplayStore} from '../server/replay-store.mjs';

const score=(scoreTicks,mapId='station')=>({mapId,course:courseKey({id:mapId}),scoreTicks});
const packet=Uint8Array.of(10,11,12);
function open(t,filename=':memory:'){
  const store=createReplayStore(filename);
  t.after(()=>store.close());
  return store;
}
function file(t){
  const dir=mkdtempSync(join(tmpdir(),'ryw-db-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return join(dir,'scores.db');
}

test('only three distinct verified players qualify, ties favor the first to reach the time',t=>{
  const db=open(t);
  for(const [player,ticks] of [['first',3400],['second',3000],['third',3100]]){
    assert.equal(db.recordVerified(player,score(ticks)),true);
  }
  assert.equal(db.recordVerified('late',score(3400)),false);
  assert.equal(db.recordVerified('second',score(3300)),false);
  assert.equal(db.recordVerified('first',score(3000)),true);
  assert.equal(db.recordVerified('fast',score(2900)),true);
  assert.deepEqual(db.top('station').map(r=>[r.rank,r.playerId]),[[1,'fast'],[2,'second'],[3,'first']]);
  assert.equal(db.eligible('third',score(3100)),false);
  assert.equal(db.commit('third',score(3100),packet),false);
  assert.equal(db.recordVerified('third',score(3100,'shift')),true);
  assert.equal(db.top('shift').length,1);
});

test('upload eligibility and reads are bound to player, route version and exact best',t=>{
  const db=open(t),best=score(3400),better=score(3200);
  assert.equal(db.recordVerified('a',best),true);
  for(const [id,meta] of [['b',best],['a',better],['a',score(3400,'shift')],['a',{...best,course:'old'}]]){
    assert.equal(db.eligible(id,meta),false);
    assert.equal(db.commit(id,meta,packet),false);
  }
  assert.equal(db.commit('a',best,packet),true);
  assert.equal(db.recordVerified('a',best),false);
  assert.equal(db.eligible('a',best),false);
  assert.deepEqual(db.top('station'),[{playerId:'a',...best,hasReplay:true,rank:1}]);
  assert.equal(db.read('b',best),null);
  assert.equal(db.read('a',better),null);
  assert.equal(db.recordVerified('a',better),true);
  assert.equal(db.read('a',best),null);
  assert.equal(db.read('a',better),null);
  assert.equal(db.commit('a',best,packet),false);
  assert.equal(db.eligible('a',better),true);
  assert.equal(db.top('station')[0].hasReplay,false);
});

test('concurrent connections cannot replace committed data or restore an evicted score',t=>{
  const name=file(t),first=open(t,name),other=open(t,name),best=score(3200);
  first.recordVerified('a',best);
  assert.equal(other.eligible('a',best),true);
  assert.equal(first.commit('a',best,packet),true);
  assert.equal(other.commit('a',best,Uint8Array.of(9)),false);
  assert.deepEqual(other.read('a',best),packet);
  for(const id of ['b','c','d'])other.recordVerified(id,score(3000));
  assert.equal(first.read('a',best),null);
  assert.equal(first.commit('a',best,packet),false);
});

test('missing arguments, invalid players, malformed scores and oversized payloads fail closed',t=>{
  const db=open(t),best=score(3200);
  for(const id of [undefined,null,{},1,'','a/b','a '.repeat(30),'a'.repeat(65)]){
    assert.equal(db.recordVerified(id,best),false);
  }
  for(const meta of [undefined,null,{},score(0),score(1.5),score(3200,'unknown'),{...best,course:'old'}]){
    assert.equal(db.recordVerified('a',meta),false);
    assert.equal(db.eligible('a',meta),false);
    assert.equal(db.commit('a',meta,packet),false);
    assert.equal(db.read('a',meta),null);
  }
  assert.deepEqual(db.top('station'),[]);
  assert.equal(db.recordVerified('a',best),true);
  for(const bytes of [undefined,'x',[],new Uint8Array(),new Uint8Array(MAX_BYTES+1)]){
    assert.equal(db.commit('a',best,bytes),false);
  }
  assert.equal(db.eligible('a',best),true);
});

test('reopening keeps current recordings and purges removed maps and outdated versions',t=>{
  const name=file(t),db=createReplayStore(name),best=score(3200);
  db.recordVerified('a',best);
  db.commit('a',best,packet);
  db.close();
  const raw=new DatabaseSync(name);
  raw.exec(`INSERT INTO replay_best(playerId,mapId,course,scoreTicks)
    VALUES('b','station','old',3400),('c','removed','old',3200)`);
  raw.close();
  assert.deepEqual(open(t,name).read('a',best),packet);
  const check=new DatabaseSync(name);
  assert.equal(check.prepare('SELECT COUNT(*) AS n FROM replay_best').get().n,1);
  check.close();
});
