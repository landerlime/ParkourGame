import {maps,chapters} from './maps/catalog.js';
import {toyRequests,startupDelay} from './toy-requests.js';

// Each verified interaction owns one cloud key. '*' is an unused credit.
// A spent credit points to a stable map ID, independent of chapter order.
export const actions={like:'点赞',coin:'投币',favorite:'收藏',follow:'关注'};
// Character checks accept spent map credits too. They never spend credits
// or collect favorites, and only the driver requires an author check.
export const videoActions=Object.freeze(['like','coin']);
export const driverActions=Object.freeze([...videoActions,'follow']);
const characterTarget=id=>id==='driver'||id==='video';
const kinds=Object.keys(actions);
const cloudKey=kind=>'ryw_unlock_v1_'+kind;
const clearKey='ryw_first_finish_v1';
const keys=[...kinds.map(cloudKey),clearKey];
const issue=type=>Object.assign(new Error(type),{type});
const loginRequired=type=>['anonymous','not_logged_in','unauthorized','not_login'].includes(type);

function explain(error){
  const reason=error?.type;
  if(Number(error?.code)===307044)return '验证过于频繁，请稍后重试';
  if(loginRequired(reason))return '请先登录 B 站，再回来验证';
  if(reason==='offline'||reason==='unsupported')return '请在哔哩哔哩 App 内打开本作品进行验证';
  if(reason==='missing_video')return '暂时无法核验这条视频，请稍后重试';
  return '暂时无法验证，请稍后重试';
}
async function wait(value){
  let timer;
  try{
    return await Promise.race([
      value,
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(issue('timeout')),8500)})
    ]);
  }finally{clearTimeout(timer)}
}
function call(sdk,name,params){
  if(typeof sdk?.[name]!=='function')throw issue('unsupported');
  return wait(params===undefined?sdk[name]():sdk[name](params));
}

async function queryVideo(send,bvid){
  const result=await send('getVideoUserActions',{videos:[{bvid}]});
  if(result?.status&&result.status!=='ok')throw issue(result.status);
  const item=result?.items?.find(v=>v?.bvid===bvid);
  if(item?.status!=='ok')throw issue(item?.status||'missing_video');
  return {like:item.liked===true,coin:Number.isInteger(item.coinCount)&&item.coinCount>0,
    favorite:item.favorited===true};
}
async function relation(send){
  const result=await send('getAuthorRelation');
  if(result?.status!=='ok'||typeof result.data?.isFollowing!=='boolean')throw issue(result?.status);
  return {follow:result.data.isFollowing};
}

export class ChapterAccess{
  constructor(host,bvid='',requests=toyRequests(host)){
    this.host=host;
    this.requests=requests;
    this.bvid=/^BV[0-9A-Za-z]{10}$/.test(bvid)?bvid:'';
    this.invalidate();
  }
  // A different account may be active when the Toy regains focus. Ignore
  // callbacks from the previous visit, even if the same task is still open.
  invalidate(){
    this.session={};
    this.progress={};
    this.confirmedFollow=false;
    this.message='';
    this.pending=this.pendingTarget=this.pendingActive=null;
    this.cleared=null;
    this.freshUntil=this.savedUntil=this.videoUntil=this.retryAt=0;
    this.freshScope='map';
    this.author=null;
  }
  navigate(type,id){
    return this.requests.navigate(()=>call(this.host.toy,'navigate',{type,id}));
  }
  send(session,name,params,delay=0){
    const sdk=this.host.toy;
    return this.requests.run(name,()=>call(sdk,name,params),
      ()=>session===this.session&&sdk===this.host.toy,delay);
  }
  failed(error){
    if(error?.retryAfter)this.retryAt=Math.max(this.retryAt,Date.now()+error.retryAfter);
    this.message=explain(error);
  }
  // The first-clear prompt only needs the follow relationship. Share it
  // with an unlock check if the player clicks Next while it is in flight.
  follow(session,reuse){
    if(this.author&&(this.author.pending||reuse&&Date.now()<this.author.until))return this.author.value;
    const entry=this.author={pending:true};
    entry.value=relation(name=>this.send(session,name)).then(result=>{
      entry.until=Date.now()+30000;
      if(session===this.session)this.confirmedFollow=result.follow;
      return result;
    }).finally(()=>{entry.pending=false});
    return entry.value;
  }
  get followed(){return !!this.progress.follow||this.confirmedFollow}
  get videoUnlocked(){return videoActions.some(kind=>this.progress[kind])}
  get driverUnlocked(){return driverActions.every(kind=>this.progress[kind])}
  get all(){return kinds.every(kind=>this.progress[kind])}
  get remaining(){return this.all?0:Object.values(this.progress).filter(id=>id==='*').length}
  status(id){
    if(chapters[id]?.comingSoon)return this.all?'comingSoon':'locked';
    const open=id==='strand'||this.all||id!=='*'&&Object.values(this.progress).includes(id);
    return open?'playable':'locked';
  }
  canPlay(id){return this.status(id)==='playable'}
  // Use the account's saved flag when available. Offline, the existing
  // personal bests (including in-memory saves) tell us if this is a first.
  async firstFinish(firstHere){
    const session=this.session;
    if(this.pending)await this.pending;
    if(session!==this.session||this.cleared)return false;
    if(this.cleared===null)return firstHere;
    this.cleared=true;
    const follow=this.followed?null:this.follow(session,true);
    const [saved]=await Promise.allSettled([this.send(session,'setCloudStorage',{[clearKey]:'1'}),follow]);
    return session===this.session&&(saved.status==='fulfilled'||firstHere);
  }
  refresh(targetId='',active=()=>true,{reuse=false,initial=false,restore=initial}={}){
    if(this.pending&&this.pendingTarget===targetId&&this.pendingActive())return this.pending;
    // A second request while loading an account or saving a credit must
    // observe the completed write before deciding what is still available.
    const session=this.session;
    const character=characterTarget(targetId);
    const scope=character?targetId:'map';
    // Tapping another card during the automatic check shares its video
    // result, but may still need to check the author for the driver.
    if(character&&this.pending&&characterTarget(this.pendingTarget)&&this.pendingActive())reuse=true;
    const check=async()=>{
      if(session!==this.session||character&&!active())return [];
      const spend=!character&&this.remaining&&chapters[targetId]&&!chapters[targetId].comingSoon&&
        !this.canPlay(targetId)&&active();
      const now=Date.now();
      if(now<this.retryAt||reuse&&!spend&&this.freshScope===scope&&now<this.freshUntil)return [];
      const useSaved=reuse&&!spend&&now<this.savedUntil;
      const reuseActions=reuse&&characterTarget(this.freshScope)===character;
      if(!character||!useSaved||!reuseActions)this.videoUntil=0;
      this.message='';
      this.retryAt=0;
      try{return await this.read(targetId,active,session,{initial,restore,useSaved,reuse:reuseActions,character})}
      catch(error){
        if(session!==this.session)return [];
        if(loginRequired(error?.type)){
          this.progress={};
          this.confirmedFollow=false;
          this.cleared=null;
          this.author=null;
          this.savedUntil=0;
        }
        this.failed(error);
        return [];
      }finally{
        if(session===this.session){
          this.freshScope=scope;
          if(this.message)this.freshUntil=Date.now()+5000;
          else if(!restore||this.all)this.freshUntil=Date.now()+30000;
          else this.freshUntil=0;
          if(this.videoUntil)this.freshUntil=Math.min(this.freshUntil,this.videoUntil);
        }
      }
    };
    const task=this.pending?this.pending.then(check):check();
    this.pendingTarget=targetId;
    this.pendingActive=active;
    const result=this.pending=task.finally(()=>{
      if(this.pending===result)this.pending=this.pendingTarget=this.pendingActive=null;
    });
    return result;
  }
  async read(targetId,active,session,{initial,restore,useSaved,reuse,character}){
    if(!this.host.toy)await wait(this.host.toyReady);
    if(session!==this.session)return [];
    if(!this.host.toy)throw issue('offline');
    const send=(name,params)=>this.send(session,name,params);
    // The menu only needs persisted progress. Defer interaction queries
    // until checking a locked map or character, reusing the account snapshot.
    if(!useSaved){
      const saved=await this.send(session,'getCloudStorage',keys,initial?startupDelay():0);
      if(session!==this.session)return [];
      if(!saved||typeof saved!=='object'||Array.isArray(saved))throw issue('invalid');
      this.cleared=saved[clearKey]==='1';
      const previous={};
      for(const kind of kinds){
        const id=saved[cloudKey(kind)];
        // Older versions could spend a credit on a chapter still in production.
        // Make that credit available again without erasing the saved interaction.
        if(id==='*'||typeof id==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(id))
          previous[kind]=chapters[id]?.comingSoon?'*':id;
      }
      this.progress=previous;
      this.confirmedFollow=false;
      this.savedUntil=Date.now()+30000;
    }
    const videoOnly=targetId==='video';
    if(restore||this.all||videoOnly&&this.videoUnlocked||character&&this.driverUnlocked)return [];
    const scope=videoOnly?videoActions:character?driverActions:kinds;
    const previous=this.progress;
    // Schedule video first on the picker. A failed or throttled follow
    // request must not prevent the video-only characters from unlocking.
    const follow=()=>!videoOnly&&!previous.follow?this.follow(session,reuse):null;
    let authorRequest=character?null:follow(),videoRequest;
    if(Date.now()>=this.videoUntil&&scope.some(kind=>kind!=='follow'&&!previous[kind])){
      if(this.bvid)videoRequest=queryVideo(send,this.bvid);
      else if(character)this.failed(issue('missing_video'));
    }
    if(character)authorRequest=follow();
    const granted={...previous};
    const [author,video]=await Promise.allSettled([authorRequest,videoRequest]);
    if(session!==this.session)return [];
    if(character&&video.value)this.videoUntil=Date.now()+30000;
    for(const response of [author,video]){
      if(response.status==='rejected'){
        const optionalFollow=character&&response===author&&
          (this.videoUnlocked||video.value?.like||video.value?.coin);
        if(!optionalFollow&&loginRequired(response.reason?.type))throw response.reason;
        this.failed(response.reason);
      }else if(response.value){
        for(const kind of scope)if(response.value[kind]&&!granted[kind])granted[kind]='*';
      }
    }
    // An acknowledged follow suppresses the invitation even if the save
    // fails. Only persisted credits can unlock courses.
    this.confirmedFollow=!!granted.follow;
    // Walk the visible menu once, starting with the original selection.
    // Skip unlocked courses and wrap at the last one. Never change the scene.
    const unlocked=[];
    const start=character?-1:maps.findIndex(map=>map.id===targetId);
    const full=kinds.every(kind=>granted[kind]);
    if(full&&!character){
      for(const {id} of maps)if(!this.canPlay(id))unlocked.push(id);
    }else if(start>=0&&!maps[start].comingSoon&&!this.canPlay(targetId)&&active()){
      const credits=kinds.filter(kind=>granted[kind]==='*');
      for(let i=0;i<maps.length&&unlocked.length<credits.length;i++){
        const {id,comingSoon}=maps[(start+i)%maps.length];
        if(comingSoon||this.canPlay(id))continue;
        granted[credits[unlocked.length]]=id;
        unlocked.push(id);
      }
    }
    if(session!==this.session||!kinds.some(kind=>granted[kind]!==previous[kind]))return [];
    try{
      // Recheck the selection at dispatch. A closed dialog must not spend
      // the credits while its write is waiting behind other requests.
      const sdk=this.host.toy;
      await this.requests.run('setCloudStorage',()=>{
        if(!full&&unlocked.length&&!active()){
          for(const kind of kinds)if(unlocked.includes(granted[kind]))granted[kind]='*';
          unlocked.length=0;
        }
        const updates={};
        for(const kind of kinds)if(granted[kind]!==previous[kind])updates[cloudKey(kind)]=granted[kind];
        if(Object.keys(updates).length)return call(sdk,'setCloudStorage',updates);
      },()=>session===this.session&&sdk===this.host.toy);
      if(session!==this.session)return [];
      this.progress=granted;
      return unlocked;
    }catch(error){
      if(session!==this.session)return [];
      if(loginRequired(error?.type))throw error;
      this.savedUntil=0;
      if(Number(error?.code)===307044)this.failed(error);
      else this.message='解锁进度未能保存，请稍后重试';
      return [];
    }
  }
}
