import test from 'node:test';
import assert from 'node:assert/strict';
import {ChapterAccess} from '../src/unlocks.js';
import {maps} from '../src/maps/catalog.js';

const bvid='BV17x411w7KC';
const video={status:'ok',aid:170001,bvid,liked:false,coinCount:0,favorited:false};
const upcoming=['station','shift','dusk','monument'];
// These tests exercise the unlock rules. The real queue and cooldowns
// run against a virtual clock in toy-requests.test.mjs.
function makeAccess(host,videoId){
  return new ChapterAccess(host,videoId,{
    async run(method,send,active){
      if(!active())throw {type:'changed'};
      return send();
    }
  });
}
function fixture(){
  const state={cloud:{},video:{...video},following:false,queries:[],writes:[]};
  const toy={
    async getCloudStorage(keys){
      return Object.fromEntries(Object.entries(state.cloud).filter(([key])=>!keys?.length||keys.includes(key)));
    },
    async setCloudStorage(items){
      state.writes.push(items);
      Object.assign(state.cloud,items);
    },
    async getAuthorRelation(){return {status:'ok',data:{isFollowing:state.following}}},
    async getVideoUserActions(req){
      state.queries.push(req);
      return {items:[{...state.video}]};
    }
  };
  const host={toy};
  return {state,host,toy,access:makeAccess(host,bvid)};
}
function onlyFirst(access){
  for(const {id} of maps){
    assert.equal(access.canPlay(id),id==='strand',id);
    assert.equal(access.status(id),id==='strand'?'playable':'locked',id);
  }
  assert.equal(access.all,false);
  assert.equal(access.remaining,0);
}
function allEarned(access){
  assert.equal(access.all,true);
  assert.equal(access.remaining,0);
  for(const id of [...maps.map(m=>m.id),'future']){
    assert.equal(access.status(id),upcoming.includes(id)?'comingSoon':'playable',id);
    assert.equal(access.canPlay(id),!upcoming.includes(id),id);
  }
}
function hasMessage(access){
  assert.equal(typeof access.message,'string');
  assert.ok(access.message.trim());
}

test('first finish waits for the account and writes one marker without spending unlocks',async()=>{
  const {state,host,access}=fixture();
  state.cloud={ryw_unlock_v1_like:'mall',ryw_unlock_v1_coin:'*'};
  const initial=access.refresh();
  assert.equal(await access.firstFinish(false),true);
  await initial;
  assert.equal(await access.firstFinish(true),false);
  assert.deepEqual(state.writes,[{ryw_first_finish_v1:'1'}]);
  const next=makeAccess(host,bvid);
  await next.refresh();
  assert.equal(await next.firstFinish(true),false);
  assert.equal(state.writes.length,1);
  assert.deepEqual(next.progress,{like:'mall',coin:'*'});
  assert.equal(next.remaining,1);
  assert.equal(next.canPlay('mall'),true);
  assert.equal(next.canPlay('summer'),false);
});

test('the first-finish marker follows the current account on a shared device',async()=>{
  const {state,access}=fixture();
  const previous=state.cloud={ryw_first_finish_v1:'1'};
  await access.refresh();
  assert.equal(await access.firstFinish(true),false);
  state.cloud={};
  await access.refresh();
  assert.equal(await access.firstFinish(false),true);
  assert.equal(state.cloud.ryw_first_finish_v1,'1');
  state.cloud=previous;
  await access.refresh();
  assert.equal(await access.firstFinish(true),false);
  onlyFirst(access);
});

test('offline and failed cloud saves defer to the local first-finish result',async()=>{
  for(const firstHere of [true,false]){
    const offline=new ChapterAccess({});
    await offline.refresh();
    assert.equal(await offline.firstFinish(firstHere),firstHere);
    const {toy,access,state}=fixture();
    await access.refresh();
    toy.setCloudStorage=async()=>{throw {type:'http_error'}};
    assert.equal(await access.firstFinish(firstHere),firstHere);
    assert.deepEqual(state.cloud,{});
    onlyFirst(access);
  }
});

test('only the first chapter is available by default or outside Toy',async()=>{
  assert.deepEqual(maps.filter(m=>m.comingSoon).map(m=>m.id),upcoming);
  const access=new ChapterAccess({},bvid);
  onlyFirst(access);
  assert.deepEqual(await access.refresh('mall'),[]);
  onlyFirst(access);
  hasMessage(access);
  const online=fixture();
  assert.deepEqual(await online.access.refresh('dusk'),[]);
  onlyFirst(online.access);
  assert.deepEqual(online.state.queries,[{videos:[{bvid}]}]);
});

test('a single interaction unlocks exactly the selected map',async()=>{
  const {access,state,host}=fixture();
  state.video.liked=true;
  assert.deepEqual(await access.refresh('nap'),['nap']);
  assert.equal(access.progress.like,'nap');
  assert.equal(access.canPlay('nap'),true);
  assert.equal(access.status('nap'),'playable');
  assert.equal(access.canPlay('mall'),false);
  assert.deepEqual(await access.refresh('summer'),[]);
  assert.equal(access.canPlay('summer'),false);
  assert.equal(access.remaining,0);
  state.video.liked=false;
  const elsewhere=makeAccess(host,bvid);
  assert.deepEqual(await elsewhere.refresh(),[]);
  assert.equal(elsewhere.canPlay('nap'),true);
  assert.equal(elsewhere.remaining,0);
});

test('three simultaneous actions open the selected and next two maps in one write, even with two coins',async()=>{
  const {access,state,host}=fixture();
  Object.assign(state.video,{coinCount:2,favorited:true,liked:true});
  const unlocked=['nap','summer','mall'];
  assert.deepEqual(await access.refresh('nap'),unlocked);
  assert.equal(state.writes.length,1);
  assert.equal(access.remaining,0);
  assert.equal(access.all,false);
  const next=makeAccess(host,bvid);
  assert.deepEqual(await next.refresh('nap'),[]);
  assert.deepEqual(await next.refresh('dusk'),[]);
  assert.equal(state.writes.length,1);
  for(const {id} of maps)assert.equal(next.canPlay(id),id==='strand'||unlocked.includes(id),id);
  for(const id of upcoming)assert.equal(next.status(id),'locked');
});

test('two new actions skip any previously unlocked chapter in the way',async()=>{
  const {access,state}=fixture();
  state.following=true;
  assert.deepEqual(await access.refresh('summer'),['summer']);
  Object.assign(state.video,{liked:true,coinCount:1});
  assert.deepEqual(await access.refresh('nap'),['nap','mall']);
  assert.equal(access.progress.follow,'summer');
  assert.equal(access.canPlay('dusk'),false);
  assert.equal(access.remaining,0);
});

test('the sequence wraps past unfinished chapters and the free first chapter',async()=>{
  const {access,state}=fixture();
  Object.assign(state.video,{liked:true,coinCount:1});
  assert.deepEqual(await access.refresh('mall'),['mall','nap']);
  assert.equal(access.canPlay('strand'),true);
  assert.equal(access.canPlay('summer'),false);
  assert.equal(access.remaining,0);
});

test('checking an unfinished chapter banks all credits until an available map is selected',async()=>{
  const {access,state,host}=fixture();
  Object.assign(state.video,{liked:true,coinCount:2,favorited:true});
  for(const id of upcoming){
    assert.deepEqual(await access.refresh(id),[]);
    assert.equal(access.status(id),'locked');
    assert.equal(access.canPlay(id),false);
    assert.equal(access.remaining,3);
    assert.deepEqual(access.progress,{like:'*',coin:'*',favorite:'*'});
  }
  const next=makeAccess(host,bvid);
  assert.deepEqual(await next.refresh('summer'),['summer','mall','nap']);
  assert.equal(next.remaining,0);
  for(const id of upcoming)assert.equal(next.status(id),'locked');
});

test('legacy credits on unfinished chapters become reusable without disturbing other unlocks',async()=>{
  const {access,state,host}=fixture();
  state.cloud={ryw_unlock_v1_like:'shift',ryw_unlock_v1_coin:'mall'};
  assert.deepEqual(await access.refresh(),[]);
  assert.equal(access.remaining,1);
  assert.equal(access.status('shift'),'locked');
  assert.equal(access.status('mall'),'playable');
  assert.deepEqual(await access.refresh('nap'),['nap']);
  assert.equal(access.progress.like,'nap');
  assert.equal(access.progress.coin,'mall');
  const next=makeAccess(host,bvid);
  assert.deepEqual(await next.refresh('summer'),[]);
  assert.equal(next.remaining,0);
  assert.equal(next.canPlay('nap'),true);
  assert.equal(next.canPlay('summer'),false);
});

test('automatic checks bank credits that can be spent together on the next locked selection',async()=>{
  const {access,state,host}=fixture();
  Object.assign(state.video,{liked:true,coinCount:2});
  assert.deepEqual(await access.refresh(),[]);
  assert.equal(access.remaining,2);
  assert.deepEqual(access.progress,{like:'*',coin:'*'});
  state.video={...video};
  const next=makeAccess(host,bvid);
  assert.deepEqual(await next.refresh('summer'),['summer','mall']);
  assert.equal(next.remaining,0);
  assert.equal(next.canPlay('nap'),false);
});

test('checking the same unlocked chapter again leaves additional credits unspent',async()=>{
  const {access,state}=fixture();
  state.video.liked=true;
  assert.deepEqual(await access.refresh('mall'),['mall']);
  state.following=true;
  assert.deepEqual(await access.refresh('mall'),[]);
  assert.equal(access.remaining,1);
  assert.equal(access.canPlay('summer'),false);
  state.video.favorited=true;
  assert.deepEqual(await access.refresh('summer'),['summer','nap']);
  assert.equal(access.remaining,0);
});

test('the fourth action marks unfinished maps coming soon after individual claims',async()=>{
  const {access,state}=fixture();
  state.video.coinCount=2;
  assert.deepEqual(await access.refresh('summer'),['summer']);
  state.video.liked=true;
  state.video.favorited=true;
  assert.deepEqual(await access.refresh('mall'),['mall','nap']);
  assert.equal(access.all,false);
  for(const id of upcoming)assert.equal(access.status(id),'locked');
  state.following=true;
  await access.refresh('monument');
  allEarned(access);
});

test('full access persists after returning but cannot start an unfinished map',async()=>{
  const {access,state,host}=fixture();
  Object.assign(state.video,{liked:true,coinCount:1,favorited:true});
  state.following=true;
  await access.refresh('monument');
  allEarned(access);
  state.video={...video};
  state.following=false;
  const next=makeAccess(host,bvid);
  await next.refresh();
  allEarned(next);
});

test('without a video ID only following the current Toy author can be verified',async()=>{
  const {host,state}=fixture();
  state.following=true;
  state.video.liked=true;
  const access=makeAccess(host);
  assert.deepEqual(await access.refresh('summer'),['summer']);
  assert.equal(access.progress.follow,'summer');
  assert.equal(access.canPlay('summer'),true);
  assert.equal(access.remaining,0);
  assert.deepEqual(state.queries,[]);
});

test('guest, unavailable and mismatched action responses never grant access',async()=>{
  for(const mode of ['guest','unavailable','wrongVideo','invalid','error']){
    const {toy,state,access}=fixture();
    Object.assign(state.video,{liked:true,coinCount:2,favorited:true});
    if(mode==='guest')toy.getCloudStorage=async()=>{throw {type:'not_logged_in'}};
    if(mode==='unavailable'){
      state.video.status='unavailable';
      toy.getAuthorRelation=async()=>({status:'unavailable',data:{isFollowing:true}});
    }
    if(mode==='wrongVideo')state.video.bvid='BV1Hh411S7Ys';
    if(mode==='invalid')toy.getVideoUserActions=async()=>({items:null});
    if(mode==='error')toy.getVideoUserActions=async()=>{throw {type:'http_error'}};
    assert.deepEqual(await access.refresh('mall'),[],mode);
    onlyFirst(access);
    hasMessage(access);
    assert.equal(state.writes.length,0,mode);
  }
});

test('an interrupted batch write returns no unlocks until a successful retry',async()=>{
  const {toy,access,state}=fixture();
  const save=toy.setCloudStorage;
  state.video.coinCount=1;
  state.video.liked=true;
  toy.setCloudStorage=async()=>{throw {type:'http_error'}};
  assert.deepEqual(await access.refresh('mall'),[]);
  onlyFirst(access);
  hasMessage(access);
  toy.setCloudStorage=save;
  assert.deepEqual(await access.refresh('mall'),['mall','nap']);
  assert.equal(access.canPlay('mall'),true);
  assert.equal(access.canPlay('nap'),true);
});

test('closing the modal during verification does not spend a credit on a stale selection',async()=>{
  const {toy,access}=fixture();
  const began=Promise.withResolvers(),reply=Promise.withResolvers();
  toy.getVideoUserActions=()=>{began.resolve();return reply.promise};
  let active=true;
  const pending=access.refresh('mall',()=>active);
  await began.promise;
  active=false;
  reply.resolve({items:[{...video,favorited:true,liked:true}]});
  assert.deepEqual(await pending,[]);
  assert.equal(access.canPlay('mall'),false);
  assert.equal(access.canPlay('nap'),false);
  assert.deepEqual(await access.refresh('nap'),['nap','summer']);
});

test('changing the signed-in Toy account cannot transfer unlocks through the same browser',async()=>{
  const {access,state}=fixture();
  state.following=true;
  await access.refresh('nap');
  assert.equal(access.canPlay('nap'),true);
  const firstCloud=state.cloud;
  state.cloud={};
  state.following=false;
  await access.refresh();
  onlyFirst(access);
  state.cloud=firstCloud;
  await access.refresh();
  assert.equal(access.canPlay('nap'),true);
});

test('a confirmed follow suppresses the invitation without unlocking on a failed save',async()=>{
  const {access,state,toy}=fixture();
  state.following=true;
  const save=toy.setCloudStorage;
  toy.setCloudStorage=async()=>{throw {type:'http_error'}};
  assert.deepEqual(await access.refresh('nap'),[]);
  assert.equal(access.followed,true);
  onlyFirst(access);
  access.invalidate();
  assert.equal(access.followed,false);
  toy.setCloudStorage=save;
  await access.refresh('nap');
  state.following=false;
  access.invalidate();
  await access.refresh();
  assert.equal(access.followed,true);
  assert.equal(access.canPlay('nap'),true);
});

test('a suspended cloud read and its queued checks cannot spend credits or mark a new account',async()=>{
  const {access,state,toy}=fixture();
  state.cloud={ryw_unlock_v1_follow:'*'};
  await access.refresh();
  const read=toy.getCloudStorage,reply=Promise.withResolvers();
  toy.getCloudStorage=()=>reply.promise;
  const old=access.refresh('nap'),queued=access.refresh('summer'),first=access.firstFinish(true);
  const snapshot=state.cloud;
  state.cloud={};
  access.invalidate();
  assert.equal(access.followed,false);
  toy.getCloudStorage=read;
  await access.refresh('mall');
  reply.resolve(snapshot);
  assert.deepEqual(await Promise.all([old,queued,first]),[[],[],false]);
  assert.deepEqual(state.writes,[]);
  onlyFirst(access);
});

test('late verification cannot write an old interaction into the new account',async()=>{
  const {access,state,toy}=fixture();
  const began=Promise.withResolvers(),reply=Promise.withResolvers();
  const relation=toy.getAuthorRelation;
  toy.getAuthorRelation=()=>{began.resolve();return reply.promise};
  const old=access.refresh('nap');
  await began.promise;
  access.invalidate();
  toy.getAuthorRelation=relation;
  state.cloud={ryw_unlock_v1_like:'summer'};
  await access.refresh();
  reply.resolve({status:'ok',data:{isFollowing:true}});
  assert.deepEqual(await old,[]);
  assert.deepEqual(state.writes,[]);
  assert.equal(access.followed,false);
  assert.deepEqual(access.progress,{like:'summer'});
});

test('a late cloud write response cannot replace the new account or its message',async()=>{
  for(const failed of [false,true]){
    const {access,state,toy}=fixture();
    const began=Promise.withResolvers(),reply=Promise.withResolvers();
    toy.setCloudStorage=()=>{began.resolve();return reply.promise};
    state.following=true;
    const old=access.refresh('nap');
    await began.promise;
    access.invalidate();
    state.following=false;
    state.cloud={ryw_unlock_v1_coin:'mall'};
    await access.refresh();
    if(failed)reply.reject({type:'not_logged_in'});
    else reply.resolve();
    assert.deepEqual(await old,[]);
    assert.equal(access.followed,false);
    assert.deepEqual(access.progress,{coin:'mall'});
    assert.equal(access.message,'');
  }
});

test('overlapping verifications cannot spend the same interaction on two maps',async()=>{
  const {access,state}=fixture();
  state.video.liked=true;
  assert.deepEqual(await Promise.all([access.refresh('mall'),access.refresh('summer')]),[['mall'],[]]);
  assert.equal(access.canPlay('mall'),true);
  assert.equal(access.canPlay('summer'),false);
  assert.equal(access.remaining,0);
  assert.equal(state.writes.length,1);
});

test('only confirmed action fields grant credits and the first chapter never spends them',async()=>{
  const {access,state}=fixture();
  Object.assign(state.video,{liked:'false',favorited:true,coinCount:'2'});
  state.following='true';
  assert.deepEqual(await access.refresh('strand'),[]);
  assert.deepEqual(access.progress,{favorite:'*'});
  assert.equal(access.remaining,1);
  assert.deepEqual(await access.refresh('mall'),['mall']);
  assert.deepEqual(access.progress,{favorite:'mall'});
  assert.equal(access.canPlay('mall'),true);
});

test('startup reads the five keys together, rapid opens reuse progress and a manual check sees changes',async()=>{
  const {access,state,toy}=fixture();
  let reads=0,follows=0;
  const read=toy.getCloudStorage,author=toy.getAuthorRelation;
  toy.getCloudStorage=async keys=>{reads++;assert.equal(keys.length,5);return read(keys)};
  toy.getAuthorRelation=async()=>{follows++;return author()};
  await access.refresh('',undefined,{initial:true});
  assert.deepEqual([reads,follows,state.queries.length],[1,0,0]);
  await Promise.all(Array.from({length:20},()=>access.refresh('nap',undefined,{reuse:true})));
  assert.deepEqual([reads,follows,state.queries.length],[1,1,1]);
  state.following=true;
  assert.deepEqual(await access.refresh('nap'),['nap']);
  assert.deepEqual([reads,follows,state.queries.length],[2,2,2]);
  access.invalidate();
  state.cloud={};state.following=false;
  await access.refresh('nap',undefined,{reuse:true});
  onlyFirst(access);
  assert.deepEqual([reads,follows,state.queries.length],[3,3,3]);
});

test('first finish after a menu restore checks only follow and does not spend a credit',async()=>{
  const {access,state}=fixture();
  state.following=true;
  await access.refresh('',undefined,{initial:true});
  assert.equal(await access.firstFinish(true),true);
  assert.equal(access.followed,true);
  assert.equal(state.queries.length,0);
  assert.deepEqual(state.writes,[{ryw_first_finish_v1:'1'}]);
  assert.deepEqual(await access.refresh('nap',undefined,{reuse:true}),['nap']);
});

test('a rate-limited refresh preserves earned progress for this account only',async()=>{
  const {access,toy,state}=fixture();
  state.cloud={ryw_unlock_v1_follow:'summer'};
  await access.refresh('',undefined,{initial:true});
  let reads=0;
  toy.getCloudStorage=async()=>{reads++;throw {code:307044,retryAfter:5400}};
  await access.refresh('nap');
  assert.equal(access.canPlay('summer'),true);
  assert.match(access.message,/频繁/);
  await access.refresh('nap');
  assert.equal(reads,1);
  access.invalidate();
  onlyFirst(access);
});
