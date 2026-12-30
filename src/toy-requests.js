// One budget for the whole page, including new account sessions. Only timings
// survive a reload. Never store SDK parameters, results or pending writes.
const clients=new WeakMap();
export function toyRequests(host){
  if(!clients.has(host))clients.set(host,new ToyRequests(host));
  return clients.get(host);
}

const intervals={
  getCloudStorage:2000,setCloudStorage:1000,
  getAuthorRelation:2500,getVideoUserActions:2500,
  getRankInfo:900,getRankList:900,getMyRank:250,submitScore:300,clearScore:1000
};
const family=name=>name==='navigate'?'jump':name.endsWith('CloudStorage')?'cloud':
  name==='getAuthorRelation'||name==='getVideoUserActions'?'actions':'rank';
const error=(type,extra)=>Object.assign(new Error(type),{type,...extra});
const windowMs=10_000,limit=12;
export const startupDelay=()=>250+Math.floor(Math.random()*5000);

export class ToyRequests{
  constructor(host){
    this.host=host;
    this.queue=[];
    this.running=0;
    this.recent=[];
    this.blocks={};
    this.jumpAt=0;
    this.key='ryw-traffic-v1:'+(host.location?.pathname||'');
    try{
      const saved=JSON.parse(host.sessionStorage?.getItem(this.key));
      const now=Date.now();
      if(saved){
        this.recent=saved.recent.filter(([method,at])=>Object.prototype.hasOwnProperty.call(intervals,method)&&
          Number.isFinite(at)&&at<=now&&at>now-windowMs).slice(-limit);
        for(const group of ['rank','cloud','actions','jump']){
          const block=saved.blocks[group];
          if(block?.until>now&&block.until<=now+60000&&Number.isInteger(block.step)&&block.step>=1&&block.step<=5)
            this.blocks[group]=block;
        }
        if(saved.jumpAt>now&&saved.jumpAt<=now+1500)this.jumpAt=saved.jumpAt;
      }
    }catch{} // Storage can be disabled in embedded browsers.
  }
  save(){
    try{
      const {recent,blocks,jumpAt}=this;
      this.host.sessionStorage?.setItem(this.key,JSON.stringify({recent,blocks,jumpAt}));
    }catch{}
  }
  blocked(group){
    const retryAfter=this.blocks[group]?.until-Date.now();
    if(retryAfter>0)return error('http_error',{code:307044,retryAfter});
  }
  async send(group,send){
    try{
      const value=await send();
      if(this.blocks[group]&&!this.blocked(group)){
        delete this.blocks[group];
        this.save();
      }
      return value;
    }catch(reason){
      if(Number(reason?.code)!==307044)throw reason;
      // Concurrent failures in the same burst count as a single step.
      if(!this.blocked(group)){
        const step=Math.min(5,(this.blocks[group]?.step||0)+1);
        const delay=Math.min(60000,5000*2**(step-1));
        const jitter=Math.floor(Math.random()*delay*0.2);
        this.blocks[group]={step,until:Date.now()+delay+(step===5?-jitter:jitter)};
        this.save();
      }
      throw this.blocked(group);
    }
  }
  // Must run in the click stack. A delayed navigation loses user activation.
  async navigate(send){
    const blocked=this.blocked('jump');
    if(blocked)throw blocked;
    if(this.jumping||Date.now()<this.jumpAt)throw error('cooldown');
    this.jumping=true;
    this.jumpAt=Date.now()+1500;
    this.save();
    try{return await this.send('jump',send)}
    finally{this.jumping=false}
  }
  run(method,send,active=()=>true,delay=0){
    return new Promise((resolve,reject)=>{
      if(this.queue.length>=8)return reject(error('busy'));
      this.queue.push({method,send,active,resolve,reject,group:family(method),at:Date.now()+delay});
      this.pump();
    });
  }
  pump(){
    clearTimeout(this.timer);
    const now=Date.now();
    this.recent=this.recent.filter(([,at])=>at>now-windowMs&&at<=now);
    this.queue=this.queue.filter(job=>{
      const reason=job.active()?this.blocked(job.group):error('changed');
      if(reason)job.reject(reason);
      return !reason;
    });
    if(this.running>=2||!this.queue.length)return;
    // A delayed background read should never hold up an unrelated action.
    let next,when=Infinity;
    for(const job of this.queue){
      let at=job.at;
      for(const [method,time] of this.recent){
        at=Math.max(at,time+150,method===job.method?time+(intervals[method]||0):0);
      }
      if(at<when){next=job;when=at}
    }
    if(this.recent.length>=limit)when=Math.max(when,this.recent[0][1]+windowMs);
    if(when>now){
      this.timer=setTimeout(()=>this.pump(),when-now);
      return;
    }
    this.queue.splice(this.queue.indexOf(next),1);
    this.recent.push([next.method,now]);
    this.running++;
    this.save();
    this.send(next.group,next.send).then(next.resolve,next.reject).finally(()=>{
      this.running--;
      this.pump();
    });
    if(this.queue.length)this.pump();
  }
}
