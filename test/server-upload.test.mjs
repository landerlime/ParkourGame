import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
import {createReplayServer} from '../server/upload-server.mjs';
import {createReplayStore} from '../server/replay-store.mjs';
import {MAX_BYTES} from '../src/replay-codec.js';
import {courseKey,openReplay} from '../src/replay.js';
import {DT} from '../src/physics.js';
import {recordRoute} from './replay-routes.mjs';

const {bytes,runner}=recordRoute('station');
const meta={mapId:'station',course:courseKey(),scoreTicks:Math.round(runner.time/DT)};
const json=JSON.stringify(meta);

async function fixture(t){
  const store=createReplayStore(':memory:');
  let clock=0,checks=0;
  const server=createReplayServer({store,now:()=>clock,authenticate:async token=>{
    checks++;
    if(token==='unavailable')throw Error('private session details');
    return new Map([['session-a','alice'],['session-b','bob']]).get(token);
  }});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async()=>{
    const done=once(server,'close');
    server.close();
    server.closeAllConnections();
    await done;
    store.close();
  });
  const base='http://127.0.0.1:'+server.address().port+'/api/replays/';
  const ask=(body=json,token='session-a',extra={})=>fetch(base+'ticket',{method:'POST',body,headers:{
    Authorization:'Bearer '+token,'Content-Type':'application/json',...extra
  }});
  async function grant(){
    const res=await ask();
    assert.equal(res.status,200);
    assert.equal(res.headers.get('cache-control'),'no-store');
    const {ticket,expiresIn,maxBytes}=await res.json();
    assert.equal(expiresIn,60);
    assert.equal(maxBytes,MAX_BYTES);
    return ticket;
  }
  const headers=(ticket,token='session-a')=>({
    Authorization:'Bearer '+token,'X-Replay-Ticket':ticket,'Content-Type':'application/octet-stream'
  });
  const put=(ticket,body=bytes,token)=>fetch(base+'upload',{method:'PUT',headers:headers(ticket,token),body});
  // Only send a body after the server consents. This also lets a test change
  // the verified leaderboard while the upload is in flight.
  function expectUpload(ticket,size,onContinue){
    return new Promise((resolve,reject)=>{
      const req=request(base+'upload',{method:'PUT',headers:{
        ...headers(ticket),'Content-Length':size,Expect:'100-continue'
      }},res=>{res.resume();resolve(res.statusCode)});
      req.on('error',reject);
      req.on('continue',()=>{
        if(!onContinue){req.destroy();reject(Error('unexpected body accepted'));return}
        onContinue();
        req.end(bytes);
      });
      req.flushHeaders();
    });
  }
  return {store,ask,grant,put,expectUpload,advance:ms=>clock+=ms,checks:()=>checks};
}

test('no anonymous fallback, client-supplied identities, ranks or unverified scores',async t=>{
  assert.throws(()=>createReplayServer({store:{}}),TypeError);
  const {ask,store}=await fixture(t);
  assert.equal((await ask(json,'invalid')).status,401);
  const failed=await ask(json,'unavailable');
  assert.equal(failed.status,503);
  assert.equal(await failed.text(),'');
  assert.equal((await ask()).status,204);
  assert.deepEqual(store.top('station'),[]);
  store.recordVerified('alice',meta);
  assert.equal((await ask(json,'session-b')).status,204);
  assert.equal((await ask(JSON.stringify({...meta,scoreTicks:meta.scoreTicks-1}))).status,204);
  for(const body of ['{','null',JSON.stringify({...meta,rank:1}),JSON.stringify({...meta,playerId:'alice'}),
    JSON.stringify({...meta,course:'outdated'})])assert.equal((await ask(body)).status,400);
});

test('concurrent retries spend one grant and save one playable packet for the right player',async t=>{
  const {ask,store,grant,put}=await fixture(t);
  store.recordVerified('alice',meta);
  const ticket=await grant();
  assert.equal((await put(ticket,bytes,'session-b')).status,403);
  const responses=await Promise.all([put(ticket),put(ticket)]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[204,403]);
  assert.equal((await ask()).status,204);
  const saved=store.read('alice',meta);
  assert.deepEqual(saved,bytes);
  assert.equal(openReplay(saved,meta.course,runner.time).scoreTicks,meta.scoreTicks);
  assert.equal(store.read('bob',meta),null);
});

test('expired and replaced tickets are rejected before receiving any bytes',async t=>{
  const {store,grant,expectUpload,advance}=await fixture(t);
  store.recordVerified('alice',meta);
  const first=await grant(),second=await grant();
  assert.notEqual(first,second);
  assert.equal(await expectUpload(first,bytes.length),403);
  advance(60000);
  assert.equal(await expectUpload(second,bytes.length),403);
});

test('reject bad types, encodings and oversized requests before reading bodies',async t=>{
  const {ask,store,grant,expectUpload,checks}=await fixture(t);
  assert.equal((await ask('x'.repeat(513))).status,413);
  assert.equal((await ask(json,'session-a',{'Content-Type':'text/plain'})).status,415);
  assert.equal((await ask(json,'session-a',{'Content-Encoding':'gzip'})).status,415);
  assert.equal(checks(),0);
  store.recordVerified('alice',meta);
  const ticket=await grant();
  assert.equal(await expectUpload(ticket,MAX_BYTES+1),413);
  assert.equal(await expectUpload(ticket,bytes.length,()=>{}),204);
});

for(const when of ['before','during']){
  test('a player displaced '+when+' upload cannot publish',async t=>{
    const {store,grant,expectUpload}=await fixture(t);
    store.recordVerified('alice',meta);
    const ticket=await grant();
    const displace=()=>{
      for(let i=1;i<=3;i++)store.recordVerified('player'+i,{...meta,scoreTicks:meta.scoreTicks-i});
    };
    if(when==='before')displace();
    assert.equal(await expectUpload(ticket,bytes.length,when==='during'?displace:undefined),409);
    assert.equal(store.read('alice',meta),null);
    assert.equal(store.top('station').some(p=>p.hasReplay),false);
  });
}

test('invalid files spend their tickets and upload budget, with recovery next minute',async t=>{
  const {store,grant,put,advance}=await fixture(t);
  store.recordVerified('alice',meta);
  for(let i=0;i<3;i++){
    const ticket=await grant();
    assert.equal((await put(ticket,bytes.slice(2))).status,422);
    assert.equal((await put(ticket)).status,403);
  }
  const res=await put(await grant());
  assert.equal(res.status,429);
  assert.equal(res.headers.get('retry-after'),'60');
  assert.equal(store.read('alice',meta),null);
  advance(60000);
  assert.equal((await put(await grant())).status,204);
});

test('account limits are independent, and unauthenticated requests count against the socket IP',async t=>{
  const {ask,advance,checks}=await fixture(t);
  for(let i=0;i<12;i++)assert.equal((await ask()).status,204);
  assert.equal((await ask()).status,429);
  assert.equal((await ask(json,'session-b')).status,204);
  advance(60000);
  for(let i=0;i<60;i++)assert.equal((await ask(json,'invalid',{'X-Forwarded-For':'192.0.2.'+i})).status,401);
  const count=checks();
  assert.equal((await ask()).status,429);
  assert.equal(checks(),count);
  advance(60000);
  assert.equal((await ask()).status,204);
});
