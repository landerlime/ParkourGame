import driverPortrait from '../assets/portrait-driver.webp';
import ninjaPortrait from '../assets/portrait-ch24.webp';
import rangerPortrait from '../assets/portrait-akai.webp';
import {actions,driverActions} from './unlocks.js';
import {canEquip,skinNames} from './skins.js';

const portraits={pilot:driverPortrait,ch24:ninjaPortrait,akai:rangerPortrait};
const check='<path d="m5 12 4.5 4.5L19 7"/>';
const lock='<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>';
const icon=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const card=([id,name])=>`<button class="runnerCard" data-skin="${id}">
  ${portraits[id]?`<img alt="" src="${portraits[id]}" draggable="false">`:
    '<span class="runnerWordmark" aria-hidden="true" lang="en">Run<br>Your<br>Way</span>'}
  <span class="runnerCaption">
    ${id==='pilot'?'<b>专属 UI · 专属音效 · 计时器</b>':''}
    <span>${name}</span><small></small>
  </span>
</button>`;

export class CharacterSelect{
  constructor(page,root){
    this.page=page;
    this.gate=page.gate;
    const saved=page.settings.skin;
    this.target=saved!=='default'?saved:this.gate.access.videoUnlocked?'pilot':'ch24';
    root.innerHTML=`<div class="runnerPicker">
      <div class="runnerPair" role="group" aria-label="可选角色">
        ${Object.entries(skinNames).map(card).join('')}
      </div>
      <section class="driverGate" aria-label="角色解锁">
        <div class="driverTasks">
          <span></span>
          <ul class="unlockActions">${driverActions.map(id=>
            `<li data-action="${id}"><i aria-hidden="true"></i>${actions[id]}</li>`).join('')}</ul>
        </div>
        <div class="driverLinks">
          <button data-driver="video">去视频页</button>
          <button data-driver="space">去关注</button>
          <button data-driver="verify">验证并选用</button>
        </div>
        <div class="driverStatus" role="status"></div>
      </section>
    </div>`;
    this.root=root.firstElementChild;
    this.cards=[...root.querySelectorAll('.runnerCard')];
    this.status=root.querySelector('.driverStatus');
    this.tasks=root.querySelector('.driverGate');
    this.verify=root.querySelector('[data-driver=verify]');
    this.video=root.querySelector('[data-driver=video]');
    this.space=root.querySelector('[data-driver=space]');
    for(const card of this.cards)card.onclick=()=>this.choose(card.dataset.skin);
    this.verify.onclick=()=>{
      this.requested=this.target;
      this.gate.check(true);
    };
    this.video.onclick=()=>this.visit('video',this.gate.access.bvid);
    this.space.onclick=()=>this.visit('space',this.gate.mid);
  }
  get scope(){return this.target==='pilot'?'driver':'video'}
  open(){
    if(this.gate.access.driverUnlocked)this.render(false);
    else this.gate.check();
    this.root.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  visit(type,id){
    // Recheck on return. A navigation never counts as a completed task.
    this.requested=this.target;
    this.gate.navigate(type,id,this.status);
  }
  choose(id){
    this.requested=null;
    if(!canEquip(this.gate.access,id)){
      const previous=this.scope;
      this.requested=this.target=id;
      if(this.scope!==previous)return this.gate.check();
    }else{
      this.page.set('skin',id);
      if(id!=='default')this.target=id;
    }
    this.render(this.busy);
  }
  render(busy){
    this.busy=busy;
    const access=this.gate.access;
    const requested=this.requested;
    if(!busy&&requested){
      this.requested=null;
      if(canEquip(access,requested)){
        this.page.set('skin',requested);
        this.root.querySelector(`[data-skin=${requested}]`).focus({preventScroll:true});
      }
    }
    for(const card of this.cards){
      const id=card.dataset.skin,selected=id===this.page.activeSkin;
      const locked=!canEquip(access,id);
      card.setAttribute('aria-pressed',String(selected));
      card.classList.toggle('target',locked&&this.target===id);
      const condition=id==='pilot'?'点赞·投币·关注':'点赞或投币';
      card.querySelector('small').innerHTML=selected?(this.page.view.skin===id?icon(check)+'使用中':'载入中…'):
        locked?icon(lock)+condition:'选用';
    }
    this.tasks.hidden=canEquip(access,this.target);
    if(this.tasks.hidden)return;
    const driver=this.scope==='driver';
    this.tasks.querySelector('.driverTasks span').textContent=driver?
      '完成三项解锁驾驶员':'给视频点赞或投币，即可解锁忍者和游侠';
    this.tasks.querySelector('ul').hidden=!driver;
    this.space.hidden=!driver;
    for(const line of this.tasks.querySelectorAll('li')){
      const kind=line.dataset.action,done=!!access.progress[kind];
      line.classList.toggle('earned',done);
      line.setAttribute('aria-label',actions[kind]+(done?'，已完成':'，待完成'));
    }
    const canJump=typeof window.toy?.navigate==='function';
    this.video.disabled=!canJump||!access.bvid;
    this.space.disabled=!canJump||!this.gate.mid;
    this.verify.disabled=busy;
    this.verify.textContent=busy?'正在验证…':driver?'验证并选用':'验证并选用'+skinNames[this.target];
    const missing=driver?driverActions.filter(id=>!access.progress[id]).map(id=>actions[id]).join('、'):'点赞或投币';
    this.status.textContent=busy?'':access.message||(requested?'还需完成'+missing+'。':'');
  }
}
