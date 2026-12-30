import {RANK_MAPS,ENTRY_SCORE,boardFor,decodeTimes,encodeTimes,mergeTimes,scoreFor} from './rank-score.js';
import {maps} from './maps/catalog.js';
import {toyRequests} from './toy-requests.js';

// Restrict new runs and imported local saves. Older cloud notes still use
// the full protocol so previously earned scores are never silently dropped.
export const publishedMaps=maps.filter(m=>!m.comingSoon&&RANK_MAPS.includes(m.id));
export function publishedTimes(times){
  const best=mergeTimes(times),out={};
  for(const {id} of publishedMaps)if(best[id])out[id]=best[id];
  return out;
}

const failure=type=>Object.assign(new Error(type),{type});
const lifetime=60_000;
const query=board=>({board,period:'all',withScoreNote:true});
const validRank=row=>Number.isSafeInteger(row?.rank)&&row.rank>0&&Number.isInteger(row.score);
export function rankError(error){
  if(Number(error?.code)===307044)return '请求频繁，请稍后刷新';
  switch(error?.type){
    case 'offline':return '在 B 站 Toy 中打开即可查看在线榜单';
    case 'not_logged_in':return '登录 B 站后刷新，即可查看我的排名';
    case 'user_denied':return '未授权提交，成绩已保留在本机';
    case 'unsupported':return '当前环境不支持此榜单操作';
    case 'old_note':return '综合榜缺少分关明细，暂时无法合并成绩';
    case 'changed':return '榜单已变动，请刷新后重试';
    case 'cooldown':return '请间隔 5 秒再操作';
    case 'busy':return '正在处理其他成绩，请稍后重试';
    case 'timeout':return '请求超时，请刷新榜单确认结果';
    case 'invalid_time':return '本次用时超出计分范围';
    default:return '连接失败，请稍后重试';
  }
}

// A note from a different scoring scheme must never be merged into a new score.
export function breakdown(row){
  const times=decodeTimes(row?.scoreNote);
  return scoreFor(5,times)===row?.score?times:{};
}

export class ToyRanks {
  constructor(host,requests=toyRequests(host)){
    this.host=host;
    this.requests=requests;
    this.cache=new Map();
    this.entries=new Map();
    this.confirmed=new Map();
    this.queued=new Map();
    this.nextAction={};
    this.generation=0;
    this.busy=Promise.resolve();
  }
  invalidate(){
    this.cache.clear();
    this.entries.clear();
    this.confirmed.clear();
    this.generation++;
  }
  allow(action){
    const now=Date.now();
    if(now<this.nextAction[action])return false;
    this.nextAction[action]=now+5000;
    return true;
  }
  async call(method,params,active){
    const generation=this.generation;
    if(!this.host.toy)await this.host.toyReady;
    const sdk=this.host.toy;
    if(!sdk)throw failure('offline');
    if(typeof sdk[method]!=='function')throw failure('unsupported');
    return this.requests.run(method,async()=>{
      let timer;
      try{
        return await Promise.race([sdk[method](params),new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(failure('timeout')),method==='submitScore'?60000:9500);
        })]);
      }finally{clearTimeout(timer)}
    },()=>generation===this.generation&&sdk===this.host.toy&&(!active||active()));
  }
  read(key,force,active,fetch){
    const last=this.cache.get(key);
    if(last?.pending){
      // A submission may join a view's queued request. Switching tabs must
      // not cancel a read still needed to merge the current run.
      if(last.active)last.active=active;
      return last.value;
    }
    if(last&&!force&&Date.now()-last.at<lifetime)return last.value;
    const entry={pending:true,active},generation=this.generation;
    entry.value=fetch(()=>generation===this.generation&&(!entry.active||entry.active())).then(value=>{
      if(generation!==this.generation)throw failure('changed');
      entry.pending=false;
      entry.active=null;
      entry.at=Date.now();
      return value;
    },error=>{
      if(this.cache.get(key)===entry)this.cache.delete(key);
      throw error;
    });
    this.cache.set(key,entry);
    return entry.value;
  }
  mine(board,force=false,active){
    return this.read('me'+board,force,active,async live=>{
      const data=await this.call('getMyRank',query(board),live);
      if(typeof data?.ranked!=='boolean'||data.ranked&&!validRank(data))throw failure('invalid');
      const entered=board!==5&&data.ranked&&data.score===ENTRY_SCORE;
      if(live()&&(!data.ranked||entered))this.forgetConfirmed(board);
      // Don't let the entry sort order become a personal record, a first
      // finish or a time imported into the aggregate board.
      return entered?{ranked:false,entered:true}:data;
    });
  }
  forgetConfirmed(board){
    // Every confirmed run depends on the aggregate board.
    if(board===5)this.confirmed.clear();
    else this.confirmed.delete(board);
  }
  list(board,force=false,active){
    return this.read('top'+board,force,active,async live=>{
      const params={...query(board),limit:100};
      let data;
      try{data=await this.call('getRankInfo',params,live)}
      catch(error){
        if(error?.type!=='unsupported')throw error;
        data={list:await this.call('getRankList',params,live)};
      }
      if(!Array.isArray(data?.list))throw failure('invalid');
      const total=Number.isSafeInteger(data.total)&&data.total>=0?data.total:null;
      const rows=data.list.filter(row=>validRank(row)&&row.rank<=100)
        .sort((a,b)=>a.rank-b.rank).slice(0,100);
      if(board===5)return {list:rows,total};
      const list=rows.filter(row=>row.score!==ENTRY_SCORE);
      // A contiguous prefix ending at the first entry marker gives the
      // exact finish count. A full page of finishers alone does not.
      const complete=rows.length===total||rows.length>list.length;
      if(complete&&total!==null&&rows.length<=total&&rows.length===data.list.length&&
          rows.every((row,i)=>row.rank===i+1&&(row.score===ENTRY_SCORE)===(i>=list.length))){
        return {list,total,finishers:list.length};
      }
      return {list,total};
    });
  }
  // Share the write queue with finishes. The game never waits for the
  // network or the first consent sheet, even on a rapid restart.
  enter(mapId){
    const board=boardFor(mapId);
    if(this.declined||board===5||!publishedMaps.some(map=>map.id===mapId))return Promise.resolve();
    if(this.entries.has(board))return this.entries.get(board);
    const generation=this.generation;
    const task=this.busy.then(async()=>{
      if(generation!==this.generation)return;
      // A previous entry may have been declined while this map waited.
      // Allow a later visit after the player manually enables submissions.
      if(this.declined){this.entries.delete(board);return}
      const own=await this.mine(board);
      if(generation!==this.generation||own.ranked||own.entered)return;
      await this.write({board,score:ENTRY_SCORE});
    }).catch(error=>{
      if(error?.type==='user_denied')this.declined=true;
      if(generation===this.generation)this.entries.delete(board);
    });
    this.entries.set(board,task);
    this.busy=task;
    return task;
  }
  async write(params){
    const {board,score}=params;
    const result=await this.call('submitScore',params);
    this.cache.delete('me'+board);
    this.cache.delete('top'+board);
    if(!Number.isInteger(result?.score)||result.score<score)throw failure('invalid');
    if(board===5&&result.score>score)throw failure('changed');
    return result.score;
  }
  post(board,times){
    return this.write({board,score:scoreFor(board,times),scoreNote:encodeTimes(times)});
  }
  clear(board,expected,active){
    // Never let an empty or invalid selection fall back to Toy board 1.
    if(!Number.isInteger(board)||board<1||board>5||expected?.ranked!==true||
       !validRank(expected)||expected.score===ENTRY_SCORE)return Promise.reject(failure('changed'));
    if(this.clearing)return Promise.reject(failure('busy'));
    const generation=this.generation,sdk=this.host.toy;
    const live=()=>generation===this.generation&&sdk===this.host.toy&&(!active||active());
    const {score,scoreNote}=expected;
    const task=this.busy.then(async()=>{
      // Bind the confirmation to the exact personal result shown. Re-read it
      // after earlier writes finish, without joining a pre-confirmation read.
      if(!live()||await this.cache.get('me'+board)?.value!==expected)throw failure('changed');
      const current=await this.call('getMyRank',query(board),live);
      if(current?.ranked!==true||!validRank(current)||current.score!==score||current.scoreNote!==scoreNote)
        throw failure('changed');
      await this.call('clearScore',{boards:[board]},live);
      if(generation!==this.generation)throw failure('changed');
      this.cache.delete('me'+board);
      this.cache.delete('top'+board);
      this.entries.delete(board);
      this.forgetConfirmed(board);
    }).finally(()=>{this.clearing=false});
    this.clearing=true;
    this.busy=task.catch(()=>{});
    return task;
  }
  // Serialize runs, including when the player restarts during the first consent
  // prompt. Reading the current account's record prevents dropping other devices'
  // courses. Never attach local storage history to an automatic submission.
  submit(board,local,manual=false){
    const times=publishedTimes(local);
    if(scoreFor(board,times)===null)return Promise.reject(failure('invalid_time'));
    if(manual&&!this.allow('submit'))return Promise.reject(failure('cooldown'));
    // Keep at most one waiting run per board. Never mix manual imports,
    // sessions, or unconfirmed local bests into another player's run.
    const pending=this.queued.get(board);
    if(pending){
      if(manual||pending.manual||pending.generation!==this.generation)return Promise.reject(failure('busy'));
      Object.assign(pending.times,mergeTimes(pending.times,times));
      return pending.task;
    }
    let generation=this.generation,hadScore=false;
    const check=()=>{if(generation!==this.generation)throw failure('changed')};
    const task=this.busy.then(async()=>{
      this.queued.delete(board);
      check();
      if(this.declined&&!manual)throw failure('user_denied');
      // Only a successful merge of both boards can suppress a repeat run.
      // A faster finish, manual import or incomplete write always reads fresh.
      const known=this.confirmed.get(board);
      if(!manual&&known&&Date.now()-known.at<lifetime&&
         Object.keys(times).every(id=>times[id]>=known.times[id]))return {hadScore:true};
      this.confirmed.delete(board);
      let overall=await this.mine(5,true);
      hadScore=overall.ranked;
      let previous=overall.ranked?breakdown(overall):{};
      let best=mergeTimes(previous,times);
      if(board!==5){
        const id=RANK_MAPS[board-1];
        // The player may have cleared just this course. Its old time in the
        // aggregate must not repopulate the single board on a slower finish.
        best[id]=times[id];
        check();
        const own=await this.mine(board,true);
        if(own.ranked)hadScore=true;
        if(own.ranked)best=mergeTimes(best,{[id]:-own.score});
        if(!own.ranked||scoreFor(board,best)>own.score){
          check();
          const updated=await this.post(board,best);
          // A first-score consent sheet can send the game to the background.
          // On return, carry only the acknowledged score from this account.
          if(generation!==this.generation){
            generation=this.generation;
            const current=await this.mine(board,true);
            if(!current.ranked||current.score!==updated)throw failure('changed');
            overall=await this.mine(5,true);
            previous=overall.ranked?breakdown(overall):{};
            best={...previous,[id]:-updated};
          }
          best=mergeTimes(best,{[id]:-updated});
        }
      }
      check();
      if(overall.ranked&&!Object.keys(previous).length)throw failure('old_note');
      const aggregate=mergeTimes(previous,best);
      if(!overall.ranked||scoreFor(5,aggregate)>overall.score)await this.post(5,aggregate);
      if(generation===this.generation)this.confirmed.set(board,{times:best,at:Date.now()});
      this.declined=false;
      // A score can predate the first-finish flag in cloud storage.
      return {hadScore};
    }).catch(error=>{
      if(!hadScore)throw error;
      // SDK errors may be frozen. Preserve their type/code for retry handling.
      throw Object.assign(new Error(error?.message),{type:error?.type,code:error?.code,hadScore:true});
    });
    this.queued.set(board,{task,times,manual,generation});
    this.busy=task.catch(error=>{
      if(error?.type==='user_denied')this.declined=true;
    });
    return task;
  }
}
