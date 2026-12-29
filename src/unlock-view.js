import {ChapterAccess,actions} from './unlocks.js';
import {chapters,defaultMap,maps} from './maps/catalog.js';

const setting=name=>document.querySelector('meta[name="unlock-'+name+'"]')?.content.trim()||'';
const unlockable=maps.filter(m=>m.id!==defaultMap&&!m.comingSoon).map(m=>m.theme).join('、');
const padlock='<svg class="mapLock" viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 10V7a5 5 0 0 1 10 0v3M10 13v4"/><rect x="2" y="10" width="16" height="10" rx="2"/></svg>';
export const clockIcon='<svg class="mapClock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 5.7V12l4.2 2.7"/></svg>';

// Older WebViews render <dialog> as ordinary content. Keep the same buttons,
// focus and Escape behavior without relying on a native modal or backdrop.
function prepareDialog(dialog){
  if(typeof dialog.showModal==='function'&&typeof dialog.close==='function')return;
  const layer=document.createElement('div');
  layer.hidden=true;
  layer.style.cssText='position:fixed;top:0;bottom:0;left:0;right:0;z-index:100;display:flex;background:#111b2c99;overflow:auto';
  dialog.before(layer);
  layer.append(dialog);
  dialog.style.position='relative';
  dialog.setAttribute('aria-modal','true');
  if(!dialog.hasAttribute('role'))dialog.setAttribute('role','dialog');
  let previous;
  dialog.showModal=()=>{
    if(!layer.hidden)return;
    previous=document.activeElement;
    layer.hidden=false;
    dialog.setAttribute('open','');
    dialog.querySelector('[autofocus]').focus({preventScroll:true});
  };
  dialog.close=()=>{
    if(layer.hidden)return;
    layer.hidden=true;
    dialog.removeAttribute('open');
    if(previous?.isConnected)previous.focus({preventScroll:true});
    dialog.onclose?.();
  };
  layer.onclick=e=>{if(e.target===layer)dialog.close()};
  layer.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      e.stopPropagation();e.preventDefault();
      dialog.close();
    }else if(e.key==='Tab'){
      e.preventDefault();
      const buttons=[...dialog.querySelectorAll('button:enabled')];
      const i=buttons.indexOf(document.activeElement);
      buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
    }
  },true);
}

export class ChapterGate{
  constructor(page){
    this.page=page;
    this.access=new ChapterAccess(window,setting('video-bvid'));
    prepareDialog(document.getElementById('followPrompt'));
    const mid=setting('author-mid');
    this.mid=/^[1-9]\d{0,19}$/.test(mid)?mid:'';
    for(const button of document.getElementById('mapList').children){
      const clock=chapters[button.dataset.map].comingSoon?clockIcon:'';
      button.querySelector('small').insertAdjacentHTML('afterend',padlock+clock);
    }
    this.markMaps();
    if(!document.hidden)this.check(false,true);
    else this.stale=true;

    // Returning from another tab or the App can change the active account.
    // Revoke stale access immediately, even during a run, pause or replay.
    let timer;
    const leave=()=>{
      clearTimeout(timer);
      clearTimeout(this.retryTimer);
      this.retryTimer=null;
      timer=null;
      if(this.stale)return;
      this.stale=true;
      this.latest=this.manualPane=null;
      this.opened=[];
      this.access.invalidate();
      page.equip();
      page.characters?.render(true);
      page.ranks.invalidate();
    };
    const returned=()=>{
      if(document.hidden)return;
      leave();
      // Focus, pageshow and visibilitychange usually arrive together.
      timer=setTimeout(()=>{
        timer=null;
        if(document.hidden)return;
        page.refreshRanks?.();
        if(this.stale)this.check();
      },300+Math.random()*250);
    };
    document.addEventListener('visibilitychange',()=>document.hidden?leave():returned());
    window.addEventListener('blur',leave);
    window.addEventListener('focus',returned);
    window.addEventListener('pageshow',event=>{if(event.persisted)returned()});
  }
  beforePlay(){
    // Keep ordinary starts synchronous for audio and pointer-lock gestures.
    if(this.stale&&!document.hidden)this.check();
    return this.latest||null;
  }
  markMaps(){
    for(const button of document.getElementById('mapList').children){
      const id=button.dataset.map;
      const status=this.access.status(id);
      button.classList.toggle('locked',status==='locked');
      button.classList.toggle('comingSoon',status==='comingSoon');
      const label=status==='locked'?'，待解锁':status==='comingSoon'?'，正在制作中':'';
      button.setAttribute('aria-label',chapters[id].theme+label);
    }
  }
  async check(manual=false,initial=false,retry=false){
    const session=this.access.session;
    const pane=this.pane;
    const picker=this.page.characters;
    const active=()=>picker?picker===this.page.characters&&this.page.modal==='characters':
      pane?.isConnected&&this.page.modal==='unlock';
    const id=active()?(picker?picker.scope:pane.dataset.id):'';
    // A focus check queued behind a button press must still report its outcome.
    if(manual){
      if(this.latest)return;
      const remaining=Math.max(this.nextCheck||0,this.access.retryAt)-Date.now();
      if(remaining>0){
        const status=picker?picker.status:pane.querySelector('.unlockStatus');
        status.textContent='请在 '+Math.ceil(remaining/1000)+' 秒后再验证';
        return;
      }
      this.nextCheck=Date.now()+5000;
      this.manualPane=picker||pane;
      this.beforeCheck=this.access.progress;
    }
    this.stale=false;
    if(picker)picker.render(true);
    else if(id)this.render(true);
    const operation=this.access.refresh(id,active,{reuse:!manual&&!retry,initial,restore:!id});
    this.latest=operation;
    const opened=await operation;
    if(session!==this.access.session)return;
    // A focus event may queue a second check before the first write returns.
    // Keep the first result on this dialog even if the next read is a no-op.
    if(!picker&&active()&&opened.length)this.opened=opened;
    if(this.latest!==operation)return;
    this.latest=null;
    this.markMaps();
    this.page.equip();
    if(active()){
      if(picker)picker.render(false);
      else this.render(false,this.manualPane===pane);
    }
    this.manualPane=null;
    // One new read after a rate limit, never replay an old account's write.
    if(!retry&&this.access.retryAt>Date.now()&&!this.retryTimer){
      this.retryTimer=setTimeout(()=>{
        this.retryTimer=null;
        if(session===this.access.session&&!document.hidden&&!this.latest&&this.access.retryAt)
          this.check(false,false,true);
      },this.access.retryAt-Date.now()+100+Math.random()*500);
    }
  }
  async invite(){
    // First-score consent may just have returned us to the foreground.
    // Recheck the follow record before showing an invitation on this result.
    const result=document.getElementById('content').firstElementChild;
    const session=this.access.session;
    const pending=this.beforePlay();
    if(pending)await pending;
    const active=()=>!document.hidden&&result?.isConnected&&this.page.modal==='result'&&
      session===this.access.session&&!this.access.followed;
    if(!active())return;
    // A consent sheet can invalidate the follow check made at the finish.
    if(this.access.cleared!==null&&!this.access.author){
      await this.access.follow(session,true).catch(()=>{});
      if(!active())return;
    }
    const dialog=document.getElementById('followPrompt');
    const status=dialog.querySelector('[role=status]');
    const profile=dialog.querySelector('.followProfile');
    status.textContent='';
    dialog.querySelector('.followClose').onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
    // Keep the native dialog's Escape and button keys out of gameplay.
    dialog.onkeydown=e=>e.stopPropagation();
    profile.onclick=async()=>{
      if(!this.mid){status.textContent='UP 主主页暂未配置';return}
      profile.disabled=true;
      if(await this.navigate('space',this.mid,status))dialog.close();
      profile.disabled=false;
    };
    dialog.showModal();
  }
  async navigate(type,id,status=this.pane.querySelector('.unlockStatus')){
    try{
      // Keep navigation directly inside the player's click handler.
      await this.access.navigate(type,id);
      return true;
    }catch(error){
      if(status.isConnected)status.textContent=error?.type==='cooldown'||Number(error?.code)===307044?
        '操作频繁，请稍后再试':'暂时无法跳转，请在 B 站内打开后重试';
      return false;
    }
  }
  show(root,map){
    root.innerHTML=`<section class="unlockPane">
      <div class="unlockRequest">
        <p class="unlockRule">${map.comingSoon?'完成以下四项解锁该地图。':'完成以下任意一项解锁该地图。'}</p>
        <div class="unlockTasks">
          <ul class="unlockActions">${Object.entries(actions).map(([kind,text])=>
            `<li data-action="${kind}"><i aria-hidden="true"></i>${text}</li>`).join('')}</ul>
          <div class="unlockLinks">
            <button data-unlock="video">去视频页三连</button>
            <button data-unlock="space">去UP主页关注</button>
          </div>
        </div>
        <p class="unlockFuture">全部完成以上四项解锁所有地图及后续更新地图</p>
        <div class="unlockStatus" role="status"></div>
        <button data-unlock="refresh">解锁地图</button>
      </div>
      <dialog class="unlockFailure" role="alertdialog" aria-labelledby="unlockFailureTitle" aria-describedby="unlockFailureReason">
        <div>
          <h3 id="unlockFailureTitle">解锁失败</h3>
          <p id="unlockFailureReason"></p>
          <button data-unlock="dismiss" autofocus>知道了</button>
        </div>
      </dialog>
      <div class="unlockSuccess" hidden>
        <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="32" cy="32" r="29" stroke-width="1.6"/>
          <path d="m18 32 9 9 19-20" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div class="unlockReward" role="status"></div>
        <p>${map.comingSoon?'当前选择':'即将进入'}「${map.theme}」</p>
        <button data-unlock="play">开始游戏</button>
      </div>
    </section>`;
    this.pane=root.firstElementChild;
    this.pane.dataset.id=map.id;
    this.opened=[];
    const button=key=>this.pane.querySelector('[data-unlock='+key+']');
    button('play').onclick=()=>this.page.playUnlocked(map);
    button('video').onclick=()=>this.navigate('video',this.access.bvid);
    button('space').onclick=()=>this.navigate('space',this.mid);
    button('refresh').onclick=()=>this.check(true);
    const failure=this.pane.querySelector('.unlockFailure');
    prepareDialog(failure);
    const refresh=button('refresh');
    button('dismiss').onclick=()=>failure.close();
    failure.onclick=e=>{if(e.target===failure)failure.close()};
    failure.onclose=()=>{if(refresh.isConnected&&!refresh.disabled)refresh.focus({preventScroll:true})};
    this.check();
  }
  render(busy,manual=false){
    const pane=this.pane,access=this.access;
    const get=selector=>pane.querySelector(selector);
    const id=pane.dataset.id;
    const success=get('.unlockSuccess');
    const failure=get('.unlockFailure');
    const showSuccess=busy?!success.hidden:access.status(id)!=='locked';
    const entering=success.hidden&&showSuccess;
    success.hidden=!showSuccess;
    get('.unlockRequest').hidden=showSuccess;
    const heading=document.getElementById('heading');
    if(showSuccess){
      if(failure.hasAttribute('open'))failure.close();
      const play=get('[data-unlock=play]');
      play.disabled=busy;
      if(busy)return;
      heading.textContent=access.all?'成功解锁所有地图':'解锁成功';
      const reward=get('.unlockReward');
      if(access.all){
        reward.textContent='后续更新的地图也将自动解锁';
      }else{
        const ids=this.opened.includes(id)?this.opened:[id];
        reward.replaceChildren(...ids.map(key=>{
          const item=document.createElement('span');
          const number=document.createElement('small');
          number.textContent=chapters[key].number;
          item.append(number,chapters[key].theme);
          return item;
        }));
      }
      if(entering){
        document.getElementById('dialog').scrollTop=0;
        play.focus({preventScroll:true});
      }
      return;
    }
    heading.textContent='解锁「'+chapters[id].theme+'」';
    for(const line of pane.querySelectorAll('li')){
      const kind=line.dataset.action,earned=!!access.progress[kind];
      line.classList.toggle('earned',earned);
      line.setAttribute('aria-label',actions[kind]+(earned?'，已完成':'，待完成'));
    }
    const canJump=typeof window.toy?.navigate==='function';
    get('[data-unlock=video]').disabled=!canJump||!access.bvid;
    get('[data-unlock=space]').disabled=!canJump||!this.mid;
    get('[data-unlock=refresh]').disabled=busy;
    const banked=chapters[id].comingSoon&&access.remaining;
    get('.unlockStatus').textContent=busy?'正在验证…':access.message||
      (banked?'已保留 '+banked+' 次解锁机会，可用于'+unlockable+'。':'')||
      (!access.bvid?(access.progress.follow?'视频发布后可继续完成三连。':'视频尚未发布，可先在 B 站关注作者。'):'');
    if(manual&&!busy&&!Object.keys(access.progress).some(kind=>!this.beforeCheck[kind])){
      get('#unlockFailureReason').textContent=access.message||'未检测到新的互动，请完成一项任务后再试。';
      failure.showModal();
    }
  }
}
