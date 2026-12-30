import test from 'node:test';
import assert from 'node:assert/strict';
import {ToyRanks,breakdown,publishedMaps,rankError} from '../src/rank-service.js';
import {maps} from '../src/maps/catalog.js';
import {ENTRY_SCORE,boardFor} from '../src/rank-score.js';

const unranked={ranked:false,rank:0,score:0,scoreNote:''};
const ranked=(score,scoreNote='',rank=1)=>({ranked:true,rank,score,scoreNote});
const immediate={async run(method,send,active){
  if(!active())throw {type:'changed'};
  return send();
}};

// Like Toy's all-time boards, keep the old note on a tie or slower run.
function fixture(requests=immediate){
  const records=new Map(),reads=[],writes=[],clears=[];
  const toy={
    async getMyRank({board}){
      reads.push(board);
      return records.get(board)??unranked;
    },
    async clearScore(req){
      clears.push(req);
      for(const board of req.boards)records.delete(board);
    },
    async submitScore(req){
      writes.push(req);
      const {board,score,scoreNote}=req;
      if(!records.has(board)||score>records.get(board).score)
        records.set(board,ranked(score,scoreNote));
      return {score:records.get(board).score};
    }
  };
  return {ranks:new ToyRanks({toy},requests),records,toy,reads,writes,clears};
}

test('starting a published course registers once per board without writing any aggregate',async()=>{
  const {ranks,records,writes,reads}=fixture();
  for(const id of ['station','unknown','nap','nap','strand','mall','summer']){
    await Promise.all([ranks.enter(id),ranks.enter(id)]);
  }
  assert.deepEqual(reads,[4,1,2,3]);
  assert.deepEqual(writes,reads.map(board=>({board,score:ENTRY_SCORE})));
  assert.equal(records.has(5),false);
  assert.deepEqual(await ranks.mine(4),{ranked:false,entered:true});
  ranks.invalidate();
  await ranks.enter('nap');
  assert.equal(writes.length,4);
  assert.deepEqual(await ranks.submit(4,{nap:6500}),{hadScore:false});
  assert.equal(records.get(4).score,-6500);
  assert.deepEqual(breakdown(records.get(5)),{nap:6500});
  ranks.invalidate();
  await ranks.enter('nap');
  assert.equal(writes.length,6);
});

test('an in-flight registration and finish serialize without losing the real time',async()=>{
  const {ranks,toy,records,writes}=fixture();
  const posted=Promise.withResolvers(),consent=Promise.withResolvers(),post=toy.submitScore;
  toy.submitScore=async req=>{
    if(req.score===ENTRY_SCORE){posted.resolve();await consent.promise}
    return post(req);
  };
  const entering=ranks.enter('strand');
  await posted.promise;
  const finish=ranks.submit(1,{strand:5800});
  assert.equal(entering,ranks.enter('strand'));
  consent.resolve();
  await entering;
  assert.deepEqual(await finish,{hadScore:false});
  assert.deepEqual(writes.map(w=>w.score),[ENTRY_SCORE,-5800,1_994_200]);
  assert.equal(records.get(1).score,-5800);
});

test('registration respects stale accounts, refusals and manual recovery',async()=>{
  const {ranks,toy,writes,records}=fixture();
  const request=Promise.withResolvers(),release=Promise.withResolvers(),read=toy.getMyRank;
  toy.getMyRank=()=>{request.resolve();return release.promise};
  const entering=ranks.enter('strand');
  await request.promise;
  ranks.invalidate();
  release.resolve(unranked);
  await entering;
  assert.equal(writes.length,0);
  toy.getMyRank=read;
  const post=toy.submitScore;
  let prompts=0;
  toy.submitScore=()=>{prompts++;throw {type:'user_denied'}};
  await Promise.all([ranks.enter('strand'),ranks.enter('summer')]);
  await assert.rejects(ranks.submit(1,{strand:6300}),{type:'user_denied'});
  assert.equal(prompts,1);
  toy.submitScore=post;
  await ranks.submit(1,{strand:6300},true);
  await ranks.enter('summer');
  assert.equal(records.get(3).score,ENTRY_SCORE);
  assert.deepEqual(breakdown(records.get(5)),{strand:6300});
});

test('guests and failed entries never block a later finish',async()=>{
  const {ranks,toy,writes}=fixture(),read=toy.getMyRank;
  toy.getMyRank=()=>{throw {type:'not_logged_in'}};
  await ranks.enter('strand');
  assert.deepEqual(writes,[]);
  toy.getMyRank=read;
  const post=toy.submitScore;
  toy.submitScore=()=>{throw {type:'timeout'}};
  await ranks.enter('nap');
  toy.submitScore=post;
  await ranks.submit(4,{nap:5750});
  assert.deepEqual(writes.map(w=>w.score),[-5750,1_994_250]);
});

test('only show a finish count when the entry boundary or the entire board is visible',async()=>{
  const {ranks,toy}=fixture();
  const finish=rank=>ranked(-6000-rank,'',rank);
  const entry=rank=>ranked(ENTRY_SCORE,'',rank);
  const read=(total,list)=>{
    toy.getRankInfo=()=>({total,list});
    return ranks.list(1,true);
  };
  const rows=Array.from({length:100},(_,i)=>finish(i+1));
  assert.deepEqual(await read(500,[entry(3),finish(1),finish(2),entry(4)]),
    {total:500,list:[finish(1),finish(2)],finishers:2});
  assert.deepEqual(await read(250,[entry(1),entry(2)]),{total:250,list:[],finishers:0});
  assert.equal((await read(100,rows)).finishers,100);
  assert.equal((await read(101,rows)).finishers,undefined);
  assert.equal((await read(101,[finish(1),entry(3)])).finishers,undefined);
  assert.equal((await read(101,[finish(1),entry(2),finish(3)])).finishers,undefined);
  toy.getRankInfo=undefined;
  toy.getRankList=()=>[finish(1),entry(2)];
  assert.deepEqual(await ranks.list(1,true),{total:null,list:[finish(1)]});
});

test('menu reordering keeps existing Toy scores and posts each improved time to the same map',async()=>{
  const {ranks,records,writes}=fixture();
  const old={strand:1000,mall:2000,summer:3000,nap:4000};
  records.set(5,ranked(7_990_000,'t1|strand:1000|mall:2000|summer:3000|nap:4000'));
  const expected=[1,4,3,2,5,5,5,5];
  assert.deepEqual(maps.map(m=>boardFor(m.id)),expected);
  for(const [i,{id}] of maps.entries()){
    const board=boardFor(id);
    if(board===5)continue;
    const ticks=old[id];
    records.set(board,ranked(-ticks,'t1|'+id+':'+ticks));
    await ranks.submit(board,{[id]:ticks+1});
    assert.equal(writes.length,0);
    await ranks.submit(board,{[id]:ticks-1});
    assert.deepEqual(writes.map(w=>w.board),[expected[i],5]);
    assert.equal(writes[0].score,1-ticks);
    old[id]=ticks-1;
    assert.deepEqual(breakdown(records.get(5)),old);
    writes.length=0;
  }
});

test('only released local scores are eligible, with all historical cloud times intact',async()=>{
  const {ranks,records,writes}=fixture();
  assert.deepEqual(publishedMaps.map(m=>m.id),['strand','nap','summer','mall']);
  const future={station:3000,shift:2600,dusk:2400,monument:2100};
  await assert.rejects(ranks.submit(5,future,true),{type:'invalid_time'});
  await ranks.submit(5,{...future,nap:7500,strand:6000},true);
  assert.deepEqual(writes,[{board:5,score:3_986_500,scoreNote:'t1|strand:6000|nap:7500'}]);
  records.set(5,ranked(1_996_000,'t1|station:4000'));
  await ranks.submit(1,{...future,strand:6120});
  assert.deepEqual(breakdown(records.get(5)),{station:4000,strand:6120});
  assert.equal(records.get(1).scoreNote,'t1|strand:6120|station:4000');
});

test('public top 100 and my rank beyond 100 use separate all-time queries',async()=>{
  const rows=Array.from({length:100},(_,i)=>({rank:i+1,score:-5100-i,nickname:'玩家'+i}));
  const params={board:4,period:'all',withScoreNote:true};
  const ranks=new ToyRanks({toy:{
    getRankInfo(req){
      assert.deepEqual(req,{...params,limit:100});
      return {total:4000,list:[null,{rank:0,score:1},{rank:101,score:-5300},...rows.slice().reverse()]};
    },
    getMyRank(req){
      assert.deepEqual(req,params);
      return ranked(-6516,'t1|nap:6516',1368);
    }
  }},immediate);
  assert.deepEqual(await ranks.list(4),{total:4000,list:rows});
  assert.deepEqual(await ranks.mine(4),ranked(-6516,'t1|nap:6516',1368));
});

test('guests can read older hosts without totals, including unsupported getRankInfo',async()=>{
  const row={rank:1,score:1_994_000,nickname:'跑者'};
  for(const getRankInfo of [undefined,async()=>{throw {type:'unsupported'}}]){
    const ranks=new ToyRanks({toy:{
      getRankInfo,
      getRankList(req){
        assert.deepEqual(req,{board:5,period:'all',withScoreNote:true,limit:100});
        return [row];
      },
      getMyRank(){throw {type:'not_logged_in'}}
    }},immediate);
    await assert.rejects(ranks.mine(5),{type:'not_logged_in'});
    assert.deepEqual(await ranks.list(5),{list:[row],total:null});
  }
  assert.match(rankError({type:'not_logged_in'}),/登录/);
});

test('failed reads are retryable and do not silently become empty leaderboards',async()=>{
  const host={},ranks=new ToyRanks(host,immediate);
  await assert.rejects(ranks.list(2),{type:'offline'});
  const ready=Promise.withResolvers();
  host.toyReady=ready.promise;
  const pending=ranks.list(2);
  host.toy={
    getRankInfo(){throw {type:'http_error'}},
    getRankList(){assert.fail('should fall back only when unsupported')},
    getMyRank(){return {ranked:true,rank:0,score:0}}
  };
  ready.resolve();
  await assert.rejects(pending,{type:'http_error'});
  host.toy.getRankInfo=()=>({total:0,list:null});
  await assert.rejects(ranks.list(2),{type:'invalid'});
  host.toy.getRankInfo=()=>({total:0,list:[]});
  assert.deepEqual(await ranks.list(2),{list:[],total:0,finishers:0});
  await assert.rejects(ranks.mine(2),{type:'invalid'});
  host.toy.getMyRank=()=>unranked;
  assert.deepEqual(await ranks.mine(2),unranked);
});

test('clearing my single board refreshes entries and lists without restoring a faster aggregate time',async()=>{
  const {ranks,toy,records,clears}=fixture();
  toy.getRankInfo=({board})=>({total:Number(records.has(board)),list:[]});
  await ranks.enter('nap');
  await ranks.submit(4,{nap:5000});
  const overall=await ranks.mine(5);
  assert.equal((await ranks.list(4)).total,1);
  const mine=await ranks.mine(4);
  records.set(4,{...mine,rank:118}); // My rank can change without a new score.
  await ranks.clear(4,mine);
  assert.deepEqual(clears,[{boards:[4]}]);
  assert.deepEqual(await ranks.mine(4),unranked);
  assert.equal((await ranks.list(4)).total,0);
  assert.equal(records.get(5),overall);
  await ranks.enter('nap');
  assert.equal(records.get(4).score,ENTRY_SCORE);
  for(const nap of [6000,5500]){
    await ranks.submit(4,{nap});
    assert.equal(records.get(4).score,-nap);
    assert.equal(records.get(4).scoreNote,'t1|nap:'+nap);
    assert.equal(records.get(5),overall);
  }
});

test('clearing the aggregate preserves single boards and invalidates every confirmed run',async()=>{
  const {ranks,records,clears}=fixture();
  await ranks.submit(1,{strand:5900});
  await ranks.submit(3,{summer:3500});
  await ranks.clear(5,await ranks.mine(5));
  assert.deepEqual(clears,[{boards:[5]}]);
  assert.equal(records.get(1).score,-5900);
  assert.equal(records.get(3).score,-3500);
  assert.deepEqual(await ranks.mine(5),unranked);
  assert.equal(ranks.confirmed.size,0);
});

test('clear requires the personal record displayed for that board and rechecks its score before writing',async()=>{
  const {ranks,records,clears}=fixture();
  records.set(1,ranked(-5800));
  records.set(2,ranked(-5800));
  records.set(3,ranked(ENTRY_SCORE));
  const mine=await ranks.mine(1);
  await ranks.mine(2);
  for(const board of [undefined,0,6,1.5,'1',2]){
    await assert.rejects(ranks.clear(board,mine),{type:'changed'});
  }
  for(const board of [3,4])await assert.rejects(ranks.clear(board,await ranks.mine(board)),{type:'changed'});
  for(const updated of [ranked(-5600),ranked(-5800,'other'),unranked,{...mine,ranked:'true'}]){
    records.set(1,updated);
    await assert.rejects(ranks.clear(1,mine),{type:'changed'});
  }
  records.set(1,mine);
  ranks.invalidate();
  await assert.rejects(ranks.clear(1,mine),{type:'changed'});
  assert.deepEqual(clears,[]);
});

test('a queued clear checks the account and active view again when the request is dispatched',async()=>{
  for(const leave of ['account','view']){
    const queued=Promise.withResolvers(),release=Promise.withResolvers();
    const {ranks,records,clears}=fixture({async run(method,send,active){
      if(method==='clearScore'){
        queued.resolve();
        await release.promise;
      }
      return immediate.run(method,send,active);
    }});
    let visible=true;
    records.set(1,ranked(-5200));
    const mine=await ranks.mine(1),job=ranks.clear(1,mine,()=>visible);
    await queued.promise;
    await assert.rejects(ranks.clear(1,mine),{type:'busy'});
    if(leave==='account')ranks.invalidate();
    else visible=false;
    release.resolve();
    await assert.rejects(job,{type:'changed'});
    assert.deepEqual(clears,[]);
  }
});

test('a pending finish cannot be deleted using the previous confirmation',async()=>{
  const {ranks,records,toy,clears}=fixture();
  records.set(1,ranked(-6200));
  const mine=await ranks.mine(1),post=toy.submitScore;
  const posted=Promise.withResolvers(),release=Promise.withResolvers();
  toy.submitScore=async req=>{posted.resolve();await release.promise;return post(req)};
  const run=ranks.submit(1,{strand:5000});
  await posted.promise;
  const job=ranks.clear(1,mine);
  release.resolve();
  await run;
  await assert.rejects(job,{type:'changed'});
  assert.equal(records.get(1).score,-5000);
  assert.deepEqual(clears,[]);
});

test('clear failures leave the original score and write queue available for an explicit retry',async()=>{
  const {ranks,toy,records,clears}=fixture();
  records.set(1,ranked(-5400));
  const mine=await ranks.mine(1),clear=toy.clearScore;
  toy.clearScore=undefined;
  await assert.rejects(ranks.clear(1,mine),{type:'unsupported'});
  toy.clearScore=()=>{throw {type:'http_error',code:307044}};
  await assert.rejects(ranks.clear(1,mine),{code:307044});
  await ranks.busy;
  assert.equal(await ranks.mine(1),mine);
  assert.deepEqual(clears,[]);
  toy.clearScore=clear;
  await ranks.clear(1,mine);
  assert.deepEqual(clears,[{boards:[1]}]);
});

test('pending reads coalesce, while force, expiry and successful posts refresh the relevant cache',async t=>{
  const {ranks,toy}=fixture(),gate=Promise.withResolvers();
  let now=100_000,calls=0;
  t.mock.method(Date,'now',()=>now);
  toy.getRankInfo=()=>++calls===1?gate.promise:{list:[],total:calls};
  const pending=ranks.list(1);
  assert.equal(ranks.list(1,true),pending);
  gate.resolve({list:[],total:1});
  assert.equal((await pending).total,1);
  assert.equal((await ranks.list(1)).total,1);
  assert.equal((await ranks.list(1,true)).total,2);
  now+=30_001;
  assert.equal((await ranks.list(1)).total,2);
  now+=30_000;
  assert.equal((await ranks.list(1)).total,3);
  await ranks.list(2);
  await ranks.submit(1,{strand:2320});
  assert.equal((await ranks.mine(1)).score,-2320);
  assert.equal((await ranks.mine(5)).score,1_997_680);
  assert.equal((await ranks.list(1)).total,5);
  assert.equal((await ranks.list(2)).total,4);
});

test('a delayed pre-submit error cannot evict a fresh list',async()=>{
  const {ranks,toy}=fixture(),gate=Promise.withResolvers();
  let calls=0;
  toy.getRankInfo=()=>++calls===1?gate.promise:{list:[],total:calls};
  const stale=ranks.list(5);
  await ranks.submit(5,{nap:2500});
  assert.equal((await ranks.list(5)).total,2);
  gate.reject({type:'http_error'});
  await assert.rejects(stale,{type:'http_error'});
  assert.equal((await ranks.list(5)).total,2);
});

test('Toy requests share backoff, never retry on their own and allow a later explicit read',async t=>{
  let now=100_000,calls=0;
  t.mock.method(Date,'now',()=>now);
  const ranks=new ToyRanks({toy:{
    async getMyRank(){
      if(++calls===1)throw {code:307044};
      return unranked;
    },
    getRankInfo(){assert.fail('must respect shared cooldown')}
  }});
  await assert.rejects(ranks.mine(1),{code:307044});
  await assert.rejects(ranks.list(2),{code:307044});
  await assert.rejects(ranks.mine(1),{code:307044});
  assert.equal(calls,1);
  now+=6001;
  assert.deepEqual(await ranks.mine(1),unranked);
  assert.equal(calls,2);
  assert.match(rankError({code:'307044'}),/频繁/);
});

test('manual refresh and submission have independent five-second cooldowns across tabs',async t=>{
  let now=100_000;
  t.mock.method(Date,'now',()=>now);
  const {ranks,reads}=fixture();
  assert.ok(ranks.allow('refresh'));
  await ranks.submit(1,{strand:7000},true);
  const count=reads.length;
  now+=4999;
  assert.equal(ranks.allow('refresh'),false);
  await assert.rejects(ranks.submit(2,{mall:6200},true),{type:'cooldown'});
  assert.match(rankError({type:'cooldown'}),/5 秒/);
  assert.equal(reads.length,count);
  now++;
  assert.ok(ranks.allow('refresh'));
  await ranks.submit(2,{mall:6200},true);
});

test('a confirmed slower run needs no traffic until expiry, improvement or account change',async t=>{
  let now=100_000;
  t.mock.method(Date,'now',()=>now);
  const {ranks,reads,writes,records}=fixture();
  await ranks.submit(1,{strand:6000});
  now+=59_999;
  for(const strand of [6000,6050,7000])assert.deepEqual(await ranks.submit(1,{strand}),{hadScore:true});
  assert.deepEqual(reads,[5,1]);
  assert.equal(writes.length,2);
  now++;
  await ranks.submit(1,{strand:6500});
  assert.deepEqual(reads,[5,1,5,1]);
  records.set(5,ranked(3_988_900,'t1|strand:6000|mall:5100'));
  await ranks.submit(1,{strand:5950});
  assert.deepEqual(breakdown(records.get(5)),{strand:5950,mall:5100});
  ranks.invalidate();
  records.clear();
  assert.deepEqual(await ranks.submit(1,{strand:6600}),{hadScore:false});
  assert.deepEqual(breakdown(records.get(5)),{strand:6600});
});

test('a partial write stays eligible for a later run and preserves its fastest single score',async()=>{
  const {ranks,toy,records}=fixture(),post=toy.submitScore;
  toy.submitScore=req=>{
    if(req.board===5)throw {type:'http_error'};
    return post(req);
  };
  await assert.rejects(ranks.submit(4,{nap:5120}),{type:'http_error'});
  assert.equal(records.has(5),false);
  toy.submitScore=post;
  await ranks.submit(4,{nap:5600});
  assert.deepEqual(breakdown(records.get(5)),{nap:5120});
});

test('many rapid completions during consent retain a single fastest queued run per board',async()=>{
  const {ranks,toy,records,writes}=fixture(),post=toy.submitScore;
  const first=Promise.withResolvers(),proceed=Promise.withResolvers();
  toy.submitScore=async req=>{
    first.resolve();
    await proceed.promise;
    return post(req);
  };
  const run=ranks.submit(1,{strand:7000});
  await first.promise;
  const queued=Array.from({length:200},(_,i)=>ranks.submit(2,{mall:6000-i}));
  assert.equal(new Set(queued).size,1);
  proceed.resolve();
  await Promise.all([run,...queued]);
  assert.deepEqual(writes.map(row=>row.board),[1,5,2,5]);
  assert.deepEqual(breakdown(records.get(5)),{strand:7000,mall:5801});
});

test('the dispatcher checks view and account freshness before sending, including writes',async()=>{
  const pending=Promise.withResolvers(),release=Promise.withResolvers();
  const {ranks,toy,writes}=fixture({async run(method,send,active){
    if(method==='submitScore'){
      pending.resolve();
      await release.promise;
    }
    return immediate.run(method,send,active);
  }});
  toy.getRankInfo=()=>assert.fail('an obsolete tab should not reach the SDK');
  await assert.rejects(ranks.list(1,false,()=>false),{type:'changed'});
  const run=ranks.submit(1,{strand:7000});
  await pending.promise;
  ranks.invalidate();
  release.resolve();
  await assert.rejects(run,{type:'changed'});
  assert.equal(writes.length,0);
});

test('hadScore reflects the account before this run writes either board',async()=>{
  const {ranks,records}=fixture();
  assert.deepEqual(await ranks.submit(1,{strand:6200}),{hadScore:false});
  assert.deepEqual(await ranks.submit(1,{strand:6100}),{hadScore:true});
  records.delete(5);
  assert.deepEqual(await ranks.submit(1,{strand:6000}),{hadScore:true});
  assert.deepEqual(await ranks.submit(2,{mall:5200}),{hadScore:true});
  assert.deepEqual(await ranks.submit(2,{mall:5200}),{hadScore:true});
});

test('an existing rank still suppresses first-finish prompts after a failed post or missing note',async()=>{
  const {ranks,records,toy}=fixture(),post=toy.submitScore;
  records.set(1,ranked(-5200));
  const denied=Object.freeze({type:'user_denied',code:123});
  toy.submitScore=()=>{throw denied};
  await assert.rejects(ranks.submit(1,{strand:5100}),{type:'user_denied',code:123,hadScore:true});
  toy.submitScore=post;
  await assert.rejects(ranks.submit(1,{strand:5100}),{type:'user_denied'});
  assert.deepEqual(await ranks.submit(1,{strand:5100},true),{hadScore:true});
  records.set(5,ranked(1_994_900,''));
  await assert.rejects(ranks.submit(5,{nap:5500}),{type:'old_note',hadScore:true});
  const read=toy.getMyRank;
  toy.getMyRank=req=>{
    if(req.board===1)throw {type:'http_error',code:307044};
    return read(req);
  };
  await assert.rejects(ranks.submit(1,{strand:5000}),{type:'http_error',code:307044,hadScore:true});
});

test('single and aggregate posts keep faster times from other devices, skipping repeats',async()=>{
  const {ranks,writes,records}=fixture();
  records.set(5,ranked(3_989_000,'t1|strand:6000|mall:5000'));
  await ranks.submit(1,{strand:5894});
  assert.deepEqual(writes,[
    {board:1,score:-5894,scoreNote:'t1|strand:5894|mall:5000'},
    {board:5,score:3_989_106,scoreNote:'t1|strand:5894|mall:5000'}
  ]);
  await ranks.submit(1,{strand:5894});
  await ranks.submit(1,{strand:6000});
  assert.equal(writes.length,2);
  await ranks.submit(5,{summer:3000,mall:5800});
  assert.deepEqual(writes.slice(2),[
    {board:5,score:5_986_106,scoreNote:'t1|strand:5894|mall:5000|summer:3000'}
  ]);
});

test('a faster score accepted during a race is used in the aggregate',async()=>{
  const {ranks,toy,records,writes}=fixture(),post=toy.submitScore;
  toy.submitScore=req=>{
    if(req.board===4)records.set(4,ranked(-6100));
    return post(req);
  };
  await ranks.submit(4,{nap:6516});
  assert.deepEqual(writes[1],{board:5,score:1_993_900,scoreNote:'t1|nap:6100'});
});

test('switching accounts after browsing cached results cannot transfer personal bests',async()=>{
  const {ranks,records}=fixture();
  records.set(3,ranked(-2400));
  records.set(5,ranked(3_993_400,'t1|summer:2400|nap:4200'));
  await ranks.mine(3);
  await ranks.mine(5);
  records.clear();
  assert.deepEqual(await ranks.submit(3,{summer:7500}),{hadScore:false});
  assert.equal(records.get(3).score,-7500);
  assert.deepEqual(breakdown(records.get(5)),{summer:7500});
});

test('returning to the game discards cached reads, pending merges and queued submissions',async()=>{
  const {ranks,toy,records,writes}=fixture();
  const start=Promise.withResolvers(),read=Promise.withResolvers();
  records.set(4,ranked(-7400));
  records.set(5,ranked(1_992_600,'t1|nap:7400'));
  await ranks.mine(4);
  const original=toy.getMyRank;
  toy.getMyRank=req=>{
    if(req.board!==1)return original(req);
    start.resolve();
    return read.promise;
  };
  const running=ranks.submit(1,{strand:6000});
  await start.promise;
  const queued=ranks.submit(4,{nap:7100});
  ranks.invalidate();
  records.clear();
  toy.getMyRank=original;
  read.resolve(unranked);
  await Promise.all([
    assert.rejects(running,{type:'changed',hadScore:true}),
    assert.rejects(queued,{type:'changed'})
  ]);
  assert.equal(writes.length,0);
  assert.deepEqual(await ranks.mine(4),unranked);
  await ranks.submit(1,{strand:6200});
  assert.deepEqual(breakdown(records.get(5)),{strand:6200});
});

test('returning from first-score consent can finish the aggregate only for a confirmed run',async()=>{
  for(const switched of [false,true]){
    const {ranks,toy,records,writes}=fixture(),post=toy.submitScore;
    toy.submitScore=async req=>{
      const ack=await post(req);
      if(req.board===1){
        ranks.invalidate();
        if(switched)records.clear();
      }
      return ack;
    };
    const task=ranks.submit(1,{strand:6200});
    if(switched){
      await assert.rejects(task,{type:'changed'});
      assert.equal(writes.length,1);
    }else{
      assert.deepEqual(await task,{hadScore:false});
      assert.deepEqual(breakdown(records.get(5)),{strand:6200});
    }
  }
});

test('missing, non-integer or worse acknowledgments do not count as successful posts',async()=>{
  const {ranks,toy}=fixture();
  for(const result of [undefined,{}, {score:'-6000'}, {score:-5999.5}, {score:-6001}]){
    toy.submitScore=()=>result;
    await assert.rejects(ranks.submit(1,{strand:6000}),{type:'invalid'});
  }
});

test('an aggregate changed elsewhere requires an explicit retry with the updated course list',async()=>{
  const {ranks,toy,records}=fixture(),post=toy.submitScore;
  toy.submitScore=req=>{
    records.set(5,ranked(1_997_600,'t1|dusk:2400'));
    return post(req);
  };
  await assert.rejects(ranks.submit(5,{mall:3100}),{type:'changed'});
  assert.match(rankError({type:'changed'}),/刷新/);
  toy.submitScore=post;
  await ranks.submit(5,{mall:3100},true);
  assert.deepEqual(breakdown(records.get(5)),{mall:3100,dusk:2400});
});

test('rapid restarts during an authorization prompt serialize without losing a course',async()=>{
  const {ranks,toy,records,writes}=fixture(),post=toy.submitScore;
  const started=Promise.withResolvers(),consent=Promise.withResolvers();
  toy.submitScore=async req=>{
    if(req.board===2){
      started.resolve();
      await consent.promise;
    }
    return post(req);
  };
  const first=ranks.submit(2,{mall:5220});
  await started.promise;
  const next=ranks.submit(5,{nap:3000});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(writes.length,0);
  consent.resolve();
  assert.deepEqual(await Promise.all([first,next]),[{hadScore:false},{hadScore:true}]);
  assert.deepEqual(breakdown(records.get(5)),{mall:5220,nap:3000});
});

test('invalid runs, unknown notes and mismatched totals cannot overwrite aggregate history',async()=>{
  const {ranks,records,reads,writes}=fixture();
  await assert.rejects(ranks.submit(4,{mall:100}),{type:'invalid_time'});
  assert.equal(reads.length,0);
  for(const note of ['','t2|strand:5000','t1|strand:5500']){
    records.set(5,ranked(1_995_000,note));
    assert.deepEqual(breakdown(records.get(5)),{});
    await assert.rejects(ranks.submit(5,{nap:2200}),{type:'old_note'});
  }
  assert.equal(writes.length,0);
});

test('denial suppresses later automatic submission until the player retries manually',async()=>{
  const {ranks,toy,reads,records}=fixture(),post=toy.submitScore;
  toy.submitScore=()=>{throw {type:'user_denied'}};
  await assert.rejects(ranks.submit(5,{nap:2530}),{type:'user_denied'});
  toy.submitScore=post;
  const count=reads.length;
  await assert.rejects(ranks.submit(5,{nap:2500}),{type:'user_denied'});
  assert.equal(reads.length,count);
  await ranks.submit(5,{nap:2500},true);
  await ranks.submit(5,{nap:2420});
  assert.deepEqual(breakdown(records.get(5)),{nap:2420});
});
