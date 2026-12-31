// The App reports CSS pixels for the whole container, including its controls.
// Replace each env() fallback, including when the App explicitly reports zero.
const edges={top:'--safeT',right:'--safeR',bottom:'--safeB',left:'--safeL'};
const installs=new WeakMap();
const minInterval=250,settle=80,initialWait=200,timeout=4000;

export function installToySafeArea(host,display){
  if(!host.toy&&!host.toyReady)return ()=>{};
  if(installs.has(host))return installs.get(host);
  installs.set(host,dispose);
  const doc=host.document;
  let sdk,off,disposed=false,parked=false,revision=0,deferred;
  let timer,pending,nextRead=0,backoff=0,unsupported=false,applied=false;
  const hidden=()=>disposed||parked||doc.hidden;
  function cancel(){
    clearTimeout(timer);
    timer=null;
  }
  function apply(state){
    const area=state?.safeArea;
    if(disposed||!state)return;
    const valid=area&&Object.keys(edges).every(k=>Number.isFinite(area[k])&&area[k]>=0);
    if(valid){
      for(const [k,key] of Object.entries(edges))doc.documentElement.style.setProperty(key,area[k]+'px');
      applied=true;
    }
    display?.state(state);
    return valid;
  }
  function notify(state){
    if(disposed)return;
    if(hidden()){deferred=state;return}
    if(!apply(state))return;
    // A native notification supersedes pending snapshots and queued resizes.
    revision++;
    nextRead=Math.max(nextRead,Date.now()+minInterval);
    cancel();
  }
  function cooldown(error){
    const base=Number(error?.code)===307044?5000:1000;
    backoff=Math.min(60000,Math.max(base,backoff*2));
    nextRead=Date.now()+backoff;
  }
  function schedule(delay=settle){
    if(hidden()||unsupported||!sdk?.getContainerState||timer!=null)return;
    // One trailing update for the entire burst. Only arm a timeout if a
    // later event actually needs to wait for a stalled bridge.
    if(pending)timer=setTimeout(pending.expire,Math.max(0,pending.until-Date.now()));
    else timer=setTimeout(read,Math.max(delay,nextRead-Date.now()));
  }
  function read(){
    timer=null;
    if(hidden())return;
    nextRead=Date.now()+minInterval;
    const current=revision;
    const task=pending={until:Date.now()+timeout,expire:()=>finish(null,{type:'timeout'})};
    function finish(state,error){
      if(task!==pending)return;
      const queued=timer!=null;
      cancel();
      pending=null;
      if(error?.type==='unsupported')unsupported=true;
      else if(error)cooldown(error);
      else if(current===revision&&!hidden()){
        if(apply(state))backoff=0;
        else cooldown();
      }
      if(queued)schedule();
    }
    try{Promise.resolve(sdk.getContainerState()).then(state=>finish(state),error=>finish(null,error))}
    catch(error){finish(null,error)}
  }
  function resize(){schedule()}
  function focus(){if(Date.now()>=(pending?.until??nextRead))schedule()}
  function pause(){
    cancel();
    revision++;
  }
  function resume(){
    if(hidden())return;
    if(!sdk)return connect();
    if(deferred){notify(deferred);deferred=null}
    else schedule();
  }
  function visibility(){if(doc.hidden)pause();else resume()}
  function shown(event){if(event.persisted){parked=false;resume()}}
  function leaving(event){
    if(!event.persisted)return dispose();
    parked=true;
    pause();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    installs.delete(host);
    host.removeEventListener('load',connect);
    host.removeEventListener('pageshow',shown);
    host.removeEventListener('pagehide',leaving);
    host.removeEventListener('resize',resize);
    host.removeEventListener('focus',focus);
    doc.removeEventListener('visibilitychange',visibility);
    cancel();
    pending=null;
    display?.dispose();
    if(applied)for(const key of Object.values(edges))doc.documentElement.style.removeProperty(key);
    try{if(typeof off==='function')off()}catch{}
  }
  function connect(){
    if(hidden()||sdk||!host.toy)return;
    sdk=host.toy;
    // The listener sends an initial full state. Allow it to arrive before
    // requesting a fallback snapshot, and never poll a working subscription.
    try{off=sdk.onContainerChange?.(notify)}catch(error){
      if(error?.type!=='unsupported')cooldown(error);
    }
    // Even a synchronous initial notification must precede the mode request.
    display?.connected(sdk,schedule);
    if(typeof sdk.getContainerState!=='function')return;
    host.addEventListener('focus',focus);
    const watching=typeof off==='function';
    if(!watching)host.addEventListener('resize',resize);
    if(applied)return;
    if(watching||nextRead)schedule(initialWait);
    else read();
  }
  host.addEventListener('pagehide',leaving);
  host.addEventListener('pageshow',shown);
  doc.addEventListener('visibilitychange',visibility);
  if(host.toy)connect();
  else if(host.toyReady){
    // An async script may finish after the SDK loader's soft timeout.
    host.addEventListener('load',connect,{once:true});
    host.toyReady.then(connect,()=>{});
  }
  return dispose;
}
