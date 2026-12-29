import test from 'node:test';
import assert from 'node:assert/strict';
import {ToyRequests,toyRequests} from '../src/toy-requests.js';
import {ChapterAccess} from '../src/unlocks.js';
import {ToyRanks} from '../src/rank-service.js';

const epoch=100_000;
function clock(t){
  t.mock.timers.enable({apis:['Date','setTimeout'],now:epoch});
  return async ms=>{
    t.mock.timers.tick(ms);
    await new Promise(resolve=>setImmediate(resolve));
  };
}

test('all account services share a dispatch gap, delayed startup does not block a leaderboard',async t=>{
  const tick=clock(t),host={},events=[];
  const client=toyRequests(host);
  assert.equal(new ChapterAccess(host).requests,client);
  assert.equal(new ToyRanks(host).requests,client);
  const run=(name,delay)=>client.run(name,()=>events.push([name,Date.now()-epoch]),undefined,delay);
  const jobs=[run('getCloudStorage',700),run('getRankInfo'),run('getMyRank'),run('getRankInfo')];
  await tick(149);
  assert.equal(events.length,1);
  await tick(1);
  await tick(550);
  await tick(200);
  await Promise.all(jobs);
  assert.deepEqual(events,[['getRankInfo',0],['getMyRank',150],['getCloudStorage',700],['getRankInfo',900]]);
});

test('12 calls in a rolling ten seconds and no dispatch from cancelled sessions',async t=>{
  const tick=clock(t),client=new ToyRequests({}),times=[];
  const read=()=>client.run('getMyRank',()=>times.push(Date.now()-epoch));
  for(let i=0;i<12;i++){
    await read();
    await tick(250);
  }
  let active=true;
  const stale=assert.rejects(client.run('submitScore',()=>assert.fail('stale write'),()=>active),{type:'changed'});
  const last=read();
  active=false;
  await tick(6999);
  assert.equal(times.length,12);
  await tick(1);
  await Promise.all([last,stale]);
  assert.deepEqual(times.slice(-2),[2750,10000]);
});

test('at most two calls run together and a full waiting queue rejects extra work',async t=>{
  const tick=clock(t),client=new ToyRequests({}),gate=Promise.withResolvers();
  let calls=0;
  const read=()=>client.run('getMyRank',()=>{calls++;return gate.promise});
  const jobs=[read()];
  await tick(250);
  jobs.push(read());
  for(let i=0;i<8;i++)jobs.push(read());
  await tick(2000);
  assert.equal(calls,2);
  await assert.rejects(read(),{type:'busy'});
  gate.resolve();
  for(let i=0;i<9;i++)await tick(250);
  await Promise.all(jobs);
  assert.equal(calls,10);
});

test('307044 rejects queued calls in the affected family and uses bounded exponential backoff',async t=>{
  const tick=clock(t),client=new ToyRequests({});
  t.mock.method(Math,'random',()=>0.5);
  let calls=0;
  const fail=()=>{calls++;throw Object.freeze({type:'http_error',code:'307044'})};
  const limited=(method,ms)=>assert.rejects(client.run(method,fail),{type:'http_error',code:307044,retryAfter:ms});
  await Promise.all([limited('getCloudStorage',5500),limited('setCloudStorage',5500)]);
  assert.equal(calls,1);
  await tick(150);
  assert.equal(await client.run('getMyRank',()=>37),37);
  await tick(5349);
  await limited('getCloudStorage',1);
  await tick(1);
  for(const ms of [11000,22000,44000,54000,54000]){
    await limited('getCloudStorage',ms);
    await tick(ms);
  }
  assert.equal(calls,6);
  await client.run('getCloudStorage',()=>({}));
  await tick(2000);
  await limited('getCloudStorage',5500);
  await tick(60000);
  assert.equal(calls,7,'no automatic replay');
});

test('session reload retains request timing and backoff without account data or payloads',async t=>{
  const tick=clock(t);
  let data;
  const host={sessionStorage:{getItem:()=>data,setItem:(_,v)=>{data=v}}};
  const client=new ToyRequests(host);
  await client.run('getCloudStorage',()=>({ryw_unlock_v1_follow:'nap'}));
  await tick(150);
  await assert.rejects(client.run('submitScore',()=>{throw {code:307044,score:12345}}),{code:307044});
  assert.doesNotMatch(data,/nap|12345|ryw_unlock/);
  const reloaded=new ToyRequests(host);
  await assert.rejects(reloaded.run('getRankList',()=>assert.fail()),{code:307044});
  let sent=false;
  const cloud=reloaded.run('getCloudStorage',()=>{sent=true});
  await tick(1849);
  assert.equal(sent,false);
  await tick(1);
  await cloud;
  assert.equal(sent,true);
  const restricted=new ToyRequests({get sessionStorage(){throw Error('denied')}});
  assert.equal(await restricted.run('getRankInfo',()=>98),98);
});

test('navigation stays synchronous, suppresses overlapping clicks and backs off without replay',async t=>{
  const tick=clock(t),client=new ToyRequests({}),gate=Promise.withResolvers();
  let clicks=0;
  const jump=()=>client.navigate(()=>{clicks++;return gate.promise});
  const signed=jump();
  assert.equal(clicks,1);
  await assert.rejects(jump(),{type:'cooldown'});
  await tick(1800);
  await assert.rejects(jump(),{type:'cooldown'});
  gate.resolve();
  await signed;
  await jump();
  await assert.rejects(jump(),{type:'cooldown'});
  await tick(1500);
  await assert.rejects(client.navigate(()=>{throw {code:307044}}),{code:307044});
  await tick(1800);
  await assert.rejects(jump(),{code:307044});
  await tick(60000);
  assert.equal(clicks,2);
});

test('closing a dialog before its scheduled save banks the credit without unlocking the stale selection',async t=>{
  const tick=clock(t),writes=[];
  const access=new ChapterAccess({toy:{
    getCloudStorage:async()=>({}),
    getAuthorRelation:async()=>({status:'ok',data:{isFollowing:true}}),
    setCloudStorage:async data=>writes.push(data)
  }});
  let active=true;
  const job=access.refresh('mall',()=>active);
  await tick(0);
  await tick(150);
  active=false;
  await tick(150);
  assert.deepEqual(await job,[]);
  assert.deepEqual(writes,[{ryw_unlock_v1_follow:'*'}]);
  assert.equal(access.canPlay('mall'),false);
});

test('100 concurrent menu launches spread one cloud read per player across the startup window',async t=>{
  const tick=clock(t);
  let seed=527;
  t.mock.method(Math,'random',()=>((seed=seed*16807%2147483647)/2147483647));
  const times=[],jobs=[];
  for(let i=0;i<100;i++){
    const access=new ChapterAccess({toy:{
      getCloudStorage:async keys=>{times.push(Date.now()-epoch);assert.equal(keys.length,5);return {}},
      getAuthorRelation:()=>times.push(-1),getVideoUserActions:()=>times.push(-1)
    }},'BV17x411w7KC');
    jobs.push(access.refresh('',undefined,{initial:true}));
  }
  assert.equal(times.length,0);
  for(let i=0;i<525;i++)await tick(10);
  await Promise.all(jobs);
  assert.equal(times.length,100);
  assert.ok(times.every(ms=>ms>=250&&ms<=5250));
  const buckets=Array.from({length:6},(_,i)=>times.filter(ms=>Math.floor(ms/1000)===i).length);
  t.diagnostic('100 launches, cloud calls per second: '+buckets.join(', '));
  assert.ok(Math.max(...buckets)<40);
});
