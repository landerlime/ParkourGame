import test from 'node:test';
import assert from 'node:assert/strict';
import {ChapterAccess,driverActions,videoActions} from '../src/unlocks.js';

const bvid='BV17x411w7KC';
const saved={ryw_unlock_v1_like:'summer',ryw_unlock_v1_coin:'*',ryw_unlock_v1_follow:'nap'};
function fixture(videoId=bvid){
  const state={
    cloud:{},video:{bvid,status:'ok',liked:true,coinCount:1,favorited:false},
    follow:true,reads:0,videos:0,follows:0,writes:[]
  };
  const toy={
    async getCloudStorage(){state.reads++;return {...state.cloud}},
    async setCloudStorage(data){state.writes.push(data);Object.assign(state.cloud,data)},
    async getAuthorRelation(){state.follows++;return {status:'ok',data:{isFollowing:state.follow}}},
    async getVideoUserActions(params){
      state.videos++;
      assert.deepEqual(params,{videos:[{bvid}]});
      return {items:[{...state.video}]};
    }
  };
  // The shared Toy queue and timing are covered in toy-requests.test.mjs.
  const requests={async run(name,send,active){
    if(!active())throw {type:'changed'};
    return send();
  }};
  const access=new ChapterAccess({toy},videoId,requests);
  return {access,toy,state};
}

test('restoring spent and unspent interactions enables the driver without another query or credit',async()=>{
  const {access,state}=fixture();
  state.cloud={...saved};
  await access.refresh('',undefined,{initial:true});
  assert.equal(access.driverUnlocked,true);
  await access.refresh('driver',undefined,{reuse:true});
  assert.deepEqual([state.reads,state.videos,state.follows,state.writes.length],[1,0,0,0]);
  assert.equal(access.remaining,1);
  assert.equal(access.canPlay('summer'),true);
  assert.equal(access.canPlay('nap'),true);
  assert.equal(access.canPlay('mall'),false);
  assert.equal(access.all,false);
});

test('driver checks require exactly like, coin and follow, even when a favorite is present',async()=>{
  assert.deepEqual(driverActions,['like','coin','follow']);
  for(let mask=0;mask<8;mask++){
    const {access,state}=fixture();
    state.video.liked=!!(mask&1);
    state.video.coinCount=(mask&2)?2:0;
    state.follow=!!(mask&4);
    state.video.favorited=mask!==7;
    assert.deepEqual(await access.refresh('driver'),[]);
    assert.equal(access.driverUnlocked,mask===7);
    assert.equal(access.videoUnlocked,!!(mask&3));
    assert.equal(access.canPlay('mall'),false);
    assert.equal(access.all,false);
    assert.equal(state.cloud.ryw_unlock_v1_favorite,undefined);
    assert.ok(Object.values(state.cloud).every(value=>value==='*'));
  }
});

test('either a like or one coin unlocks both video characters without checking the author',async()=>{
  assert.deepEqual(videoActions,['like','coin']);
  for(let mask=0;mask<4;mask++){
    const {access,state}=fixture();
    state.video.liked=!!(mask&1);
    state.video.coinCount=(mask&2)?1:0;
    state.video.favorited=true;
    assert.deepEqual(await access.refresh('video'),[]);
    assert.equal(access.videoUnlocked,!!mask);
    assert.equal(access.driverUnlocked,false);
    assert.equal(access.all,false);
    assert.deepEqual([state.reads,state.videos,state.follows],[1,1,0]);
    assert.equal(access.canPlay('nap'),false);
    assert.equal(access.remaining,Number(state.video.liked)+state.video.coinCount);
    assert.equal(state.cloud.ryw_unlock_v1_favorite,undefined);
    assert.equal(state.cloud.ryw_unlock_v1_follow,undefined);
    assert.ok(Object.values(state.cloud).every(value=>value==='*'));
  }
});

test('video characters accept spent credits and ignore favorite and follow credits',async()=>{
  for(const key of ['like','coin','favorite','follow']){
    const {access,state}=fixture();
    state.video.liked=false;
    state.video.coinCount=0;
    state.cloud['ryw_unlock_v1_'+key]='summer';
    await access.refresh('',undefined,{initial:true});
    const permitted=key==='like'||key==='coin';
    assert.equal(access.videoUnlocked,permitted);
    await access.refresh('video',undefined,{reuse:true});
    assert.equal(access.videoUnlocked,permitted);
    assert.equal(access.canPlay('summer'),true);
    assert.deepEqual([state.reads,state.videos,state.follows,state.writes.length],[1,permitted?0:1,0,0]);
  }
});

test('automatic driver checks let the video characters through even if following cannot be checked',async()=>{
  for(const error of ['missing','unsupported','unavailable','http_error','unauthorized']){
    const {access,state,toy}=fixture();
    state.video.coinCount=0;
    if(error==='missing')delete toy.getAuthorRelation;
    else toy.getAuthorRelation=async()=>{throw {type:error}};
    await access.refresh('driver',undefined,{reuse:true});
    assert.equal(access.videoUnlocked,true,error);
    assert.equal(access.driverUnlocked,false,error);
    assert.deepEqual(state.writes,[{ryw_unlock_v1_like:'*'}]);
    await access.refresh('video',undefined,{reuse:true});
    assert.equal(access.message,'');
    assert.equal(state.videos,1);
  }
});

test('switching between character checks reuses the same video result, then manual and return checks refresh',async()=>{
  for(const first of ['driver','video']){
    const {access,state}=fixture();
    state.video.liked=false;
    state.video.coinCount=0;
    state.follow=false;
    await Promise.all([access.refresh(first),access.refresh(first==='video'?'driver':'video')]);
    for(const kind of ['driver','video','driver','video'])await access.refresh(kind,undefined,{reuse:true});
    assert.deepEqual([state.reads,state.videos,state.follows],[1,1,1]);
    assert.equal(access.videoUnlocked,false);
    state.video.coinCount=1;
    await access.refresh('video');
    assert.equal(access.videoUnlocked,true);
    assert.equal(access.driverUnlocked,false);
    assert.deepEqual([state.reads,state.videos,state.follows],[2,2,1]);
    access.invalidate();
    assert.equal(access.videoUnlocked,false);
    state.cloud={};
    state.video.coinCount=0;
    state.video.liked=true;
    await access.refresh('video',undefined,{reuse:true});
    assert.deepEqual(access.progress,{like:'*'});
    assert.deepEqual([state.reads,state.videos,state.follows],[3,3,1]);
  }
});

test('a saved like does not suppress the driver coin check, nor the map favorite check',async()=>{
  const {access,state}=fixture();
  state.cloud.ryw_unlock_v1_like='nap';
  state.video.favorited=true;
  await access.refresh('video',undefined,{reuse:true});
  assert.equal(access.videoUnlocked,true);
  assert.equal(state.videos,0);
  await access.refresh('driver',undefined,{reuse:true});
  assert.equal(access.driverUnlocked,true);
  assert.equal(access.all,false);
  assert.deepEqual([state.videos,state.follows],[1,1]);
  await access.refresh('station',undefined,{reuse:true});
  assert.deepEqual([state.videos,state.follows],[2,1]);
  assert.equal(access.all,true);
});

test('mismatched videos, failed saves, anonymous users and stale replies cannot grant video access',async()=>{
  for(const failure of ['wrongVideo','badFields','save','guest','stale']){
    const {access,toy,state}=fixture();
    if(failure==='wrongVideo')state.video.bvid='BV1Hh411S7Ys';
    if(failure==='badFields')Object.assign(state.video,{liked:1,coinCount:'1'});
    if(failure==='save')toy.setCloudStorage=async()=>{throw {type:'http_error'}};
    if(failure==='guest')toy.getCloudStorage=async()=>{throw {type:'not_logged_in'}};
    if(failure==='stale')toy.getVideoUserActions=async()=>{
      access.invalidate();
      return {items:[state.video]};
    };
    await access.refresh('video');
    assert.equal(access.videoUnlocked,false,failure);
    assert.equal(access.driverUnlocked,false,failure);
    assert.equal(state.writes.length,0,failure);
    assert.equal(state.follows,0,failure);
  }
});

test('driver requests wait for startup, share a single check and leave all credits available to maps',async()=>{
  const {access,state}=fixture();
  state.video.favorited=true;
  const loading=access.refresh('',undefined,{initial:true});
  const selections=Array.from({length:8},()=>access.refresh('driver',undefined,{reuse:true}));
  await Promise.all([loading,...selections]);
  assert.equal(access.driverUnlocked,true);
  assert.deepEqual([state.reads,state.videos,state.follows],[1,1,1]);
  assert.deepEqual(state.writes,[{ryw_unlock_v1_follow:'*',ryw_unlock_v1_like:'*',ryw_unlock_v1_coin:'*'}]);
  assert.equal(access.remaining,3);
  await access.refresh('station',undefined,{reuse:true});
  assert.equal(state.videos,2);
  assert.equal(access.all,true);
  assert.equal(access.status('station'),'comingSoon');
});

test('a recent incomplete map check never hides new driver interactions or spends a second credit',async()=>{
  const {access,state}=fixture();
  state.follow=false;
  state.video.coinCount=0;
  assert.deepEqual(await access.refresh('nap',undefined,{reuse:true}),['nap']);
  assert.equal(access.driverUnlocked,false);
  state.video.coinCount=1;
  state.follow=true;
  await access.refresh('driver',undefined,{reuse:true});
  assert.equal(access.driverUnlocked,true);
  assert.equal(access.remaining,2);
  assert.deepEqual(access.progress,{like:'nap',coin:'*',follow:'*'});
  assert.deepEqual([state.reads,state.videos,state.follows],[1,2,2]);
});

test('saved video actions need only the follow check, and a failed save can be retried',async()=>{
  const {access,state,toy}=fixture();
  state.cloud={ryw_unlock_v1_like:'mall',ryw_unlock_v1_coin:'*'};
  const save=toy.setCloudStorage;
  toy.setCloudStorage=async()=>{throw {type:'http_error'}};
  await access.refresh('driver');
  assert.equal(access.driverUnlocked,false);
  assert.match(access.message,/保存/);
  toy.setCloudStorage=save;
  await access.refresh('driver');
  assert.equal(access.driverUnlocked,true);
  assert.equal(state.videos,0);
  assert.deepEqual(state.writes,[{ryw_unlock_v1_follow:'*'}]);
});

test('offline, missing or invalid video and guest responses do not grant the driver',async()=>{
  const offline=new ChapterAccess({},bvid);
  await offline.refresh('driver');
  assert.equal(offline.driverUnlocked,false);
  assert.match(offline.message,/App/);
  const missing=fixture('bad-id');
  await missing.access.refresh('driver');
  assert.equal(missing.access.driverUnlocked,false);
  assert.equal(missing.state.videos,0);
  assert.match(missing.access.message,/视频/);
  const invalid=fixture();
  invalid.state.video.bvid='BV1Hh411S7Ys';
  await invalid.access.refresh('driver');
  assert.equal(invalid.access.driverUnlocked,false);
  assert.equal(invalid.access.progress.like,undefined);
  const guest=fixture();
  guest.state.cloud={...saved};
  await guest.access.refresh('driver');
  guest.toy.getCloudStorage=async()=>{throw {type:'not_logged_in'}};
  await guest.access.refresh('driver');
  assert.equal(guest.access.driverUnlocked,false);
  assert.match(guest.access.message,/登录/);
});

test('switching accounts discards a late driver verification and all previously saved permissions',async()=>{
  const {access,toy,state}=fixture();
  const began=Promise.withResolvers(),answer=Promise.withResolvers();
  toy.getVideoUserActions=()=>{began.resolve();return answer.promise};
  const pending=access.refresh('driver');
  await began.promise;
  access.invalidate();
  state.cloud={ryw_unlock_v1_favorite:'*'};
  await access.refresh('',undefined,{initial:true});
  answer.resolve({items:[state.video]});
  await pending;
  assert.deepEqual(access.progress,{favorite:'*'});
  assert.equal(access.driverUnlocked,false);
  assert.equal(state.writes.length,0);
});

test('closing the character screen before startup finishes cancels the queued action check',async()=>{
  const {access,toy,state}=fixture();
  const answer=Promise.withResolvers();
  toy.getCloudStorage=()=>answer.promise;
  const loading=access.refresh('',undefined,{initial:true});
  let active=true;
  const pending=access.refresh('driver',()=>active,{reuse:true});
  active=false;
  answer.resolve({});
  await Promise.all([loading,pending]);
  assert.equal(access.driverUnlocked,false);
  assert.deepEqual([state.follows,state.videos,state.writes.length],[0,0,0]);
});
