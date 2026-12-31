import css from './tag.css';
import {sidewaysStyle} from './viewport.js';
import {Runner,DT} from './physics.js';
import {chapter,floorAt,clamp,pad} from './level.js';
import {arenas} from './maps/catalog.js';
import {TagRound,tagCooldown,tagConfig} from './tag-round.js';
import {TagBot} from './tag-bot.js';
import {TagView} from './tag-view.js';
import {keyLabel} from './key-bindings.js';

const $=id=>document.getElementById(id);
// Only load court-specific UI when the arena is first selected. Keep
// the two orientation sheets in sync if Toy has already rotated once.
$('normalStyle').append(css);
if($('sidewaysStyle').textContent)$('sidewaysStyle').append(sidewaysStyle(css));
$('hud').insertAdjacentHTML('beforeend',`<section id="tagHud" aria-label="追逃状态">
      <div id="tagDanger"></div>
      <div id="tagTeam"><strong id="tagRole"></strong><span id="tagTask"></span></div>
      <div id="tagScore">
        <span>人 <b id="tagHumans"></b></span>
        <div><b id="tagTime"></b><small id="tagPhase"></small></div>
        <span><b id="tagGhosts"></b> 鬼</span>
      </div>
      <div id="tagAnnouncement" role="status" hidden><b></b><span></span></div>
      <button id="tagSkill" hidden>
        <i id="tagGlyph"></i><b id="tagSkillName"></b>
        <span id="tagCooldown"></span><kbd id="tagKey"></kbd>
      </button></section>`);
$('home').insertAdjacentHTML('beforeend',`<section id="tagBrief">
      <small id="arenaTitle"></small>
      <h2>鬼抓人</h2>
      <p>与 7 名电脑玩家一起躲藏<br>随机一人变鬼，触碰即感染<br>最后一人可用超级滑铲反击</p>
      <nav id="arenaList" aria-label="选择追逃地图"></nav></section>`);

const label=(id,value)=>{
  const el=$(id),text=String(value);
  if(el.textContent!==text)el.textContent=text;
};
const skills={
  shock:['震撼','震停周围的人，打断跑墙','<circle cx="16" cy="16" r="3"/><path d="M10 10a8.5 8.5 0 0 0 0 12m12 0a8.5 8.5 0 0 0 0-12M6 6a14 14 0 0 0 0 20m20 0a14 14 0 0 0 0-20"/>'],
  pounce:['飞扑','对准目标，飞扑感染第一人','<path d="m12 8 15-3-3 15-4-8-8-4Zm7 5L6 26m6-12-7 7m13-1-5 5"/>'],
  super:['超级滑铲','满速向前跑，滑铲击杀鬼','<circle cx="8" cy="9" r="3"/><path d="m3 15 6-1 8 6 6-4 5 7H15L6 16M3 21h5m-3 6h24"/>']
};
const clock=seconds=>pad(Math.floor(seconds/60))+':'+pad(seconds%60);
const seconds=t=>Math.ceil(t-1e-7);
const sound={shock:'step5',pounce:'jump',super:'slide'};
const name=i=>i?'电脑 '+pad(i):'你';

// Local playtest links exercise the real skills without waiting to draw a
// particular role. The production build strips this entire setup.
function trySkill(round){
  const trial=new URLSearchParams(location.search).get('try');
  if(!Object.prototype.hasOwnProperty.call(skills,trial))return;
  round.time=tagConfig.hide;
  round.phase='hunt';
  round.remaining=tagConfig.hunt;
  if(trial==='super'){
    round.infect(4);
    for(let i=1;i<round.players.length;i++)if(i!==4)round.infect(i,4);
  }else{
    round.random=()=>trial==='shock'?0:1;
    round.infect(0);
  }
  return trial;
}

export class TagGame {
  constructor(page){
    this.page=page;
    label('arenaTitle',chapter.theme+' · '+chapter.title);
    const list=$('arenaList');
    if(!list.childElementCount)for(const map of arenas){
      const button=document.createElement('button');
      button.dataset.arena=map.arena;
      button.textContent=map.id==='loop'?map.title:map.theme;
      button.title=map.theme+' · '+map.title;
      button.onclick=()=>page.choose(map);
      list.append(button);
    }
    for(const button of list.children)button.setAttribute('aria-pressed',button.dataset.arena===chapter.arena);
    $('tagSkill').onpointerdown=e=>page.controls.pressSkill(e);
    this.visuals=new TagView(page.view);
    this.players=chapter.spawns.map((s,i)=>i?
      new Runner((event,force)=>this.footstep(i,event,force)):page.player);
    this.reset();
  }
  reset(){
    this.round=null;
    this.watch=0;
    this.visuals.reset();
    this.currentSkill=null;
    this.messageEnd=0;
    $('tagSkill').hidden=$('tagAnnouncement').hidden=true;
    $('tagDanger').style.opacity='0';
  }
  start(){
    this.reset();
    this.bots=this.players.map((p,i)=>{
      if(i)p.newRun();
      const s=chapter.spawns[i];
      p.safe={...s,body:floorAt(s.x,s.y,s.z)};
      p.spawn();
      return i?new TagBot(i):null;
    });
    this.inputs=[];
    this.round=new TagRound(this.players,{emit:(...args)=>this.event(...args)});
    this.announce('找地方躲起来',tagConfig.hide+' 秒后随机选出第一只鬼',2.6);
    if(__DEV__){
      this.trial=trySkill(this.round);
      if(this.trial)this.announce(skills[this.trial][0]+'试玩',
        this.trial==='super'?'向前跑到满速，再'+this.button+'反击':'移动开始追捕，或直接'+this.button+'释放',2);
    }
    this.draw();
  }
  get subject(){return this.players[this.watch]}
  get key(){return keyLabel(this.page.bindings.skill)}
  get button(){return this.page.controls.touch?'点技能键':'按 '+this.key}
  // The simulation clock also owns timers for announcements and the ring.
  announce(title,hint='',duration=1.7){
    const el=$('tagAnnouncement');
    this.messageEnd=this.round.time+duration;
    el.firstElementChild.textContent=title;
    el.lastElementChild.textContent=hint;
    el.hidden=false;
  }
  tick(input){
    const {round,players,inputs}=this;
    if(__DEV__&&this.trial){
      if(!input.forward&&!input.strafe&&!input.skill&&!input.jump)return;
      this.trial=null;
    }
    inputs[0]=input;
    for(let i=1;i<players.length;i++)inputs[i]=this.bots[i].drive(players,round,DT);
    round.step(inputs);
    const me=round.actors[0];
    if(input.skill&&me.skill==='super'&&!me.cooldown&&!me.dead)
      this.announce('还不能滑铲','在地面上向前跑到满速，再'+this.button,1.1);
  }
  footstep(i,event,force){
    const {round}=this;
    if(!round||!['step','land','jump'].includes(event)||this.page.settings.muted)return;
    const p=this.subject,q=this.players[i];
    const x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z,q.y-p.y);
    if(d>15)return;
    const pan=clamp((Math.cos(p.yaw)*x-Math.sin(p.yaw)*z)/Math.max(1,d),-1,1);
    const ghost=round.actors[i].ghost;
    const volume=(ghost?.27:.12)*(1-d/15)**1.6;
    const clip=event==='land'?'step5':event==='jump'?'jump':'step'+((i+q.foot)%5);
    this.page.foley.play(clip,volume*(event==='land'?clamp(force/7,.6,1.5):1),ghost?.76:1.09,false,0,pan);
  }
  event(type,i,target){
    const {actors,time}=this.round;
    const f=this.page.foley;
    if(type==='first'){
      const skill=skills[actors[i].skill];
      this.announce(i?'第一只鬼出现了':'你是第一只鬼',i?
        '躲开红色标记，活到倒计时结束':this.button+' 释放'+skill[0]+'　·　'+skill[1],2.7);
      f.play('wallGrip',.4,.68);
    }else if(type==='skill'){
      const p=this.subject,q=this.players[i];
      if(target==='shock')this.visuals.shock(q,time);
      const gain=.46*clamp(1-Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)/20);
      if(gain)f.play(sound[target],gain,target==='shock'?.47:1.35);
    }else if(type==='stun'&&i===0){
      this.announce('受到震撼','',.55);
    }else if(type==='infect'){
      if(i===0)this.announce('你被感染了','追上蓝色标记的人，碰到即可感染',2.6);
      if(target===0)this.announce('抓到 '+name(i),'',1.1);
      if(!i||!target)f.play('wallGrip',.5,.78);
    }else if(type==='last'){
      this.announce(i?'只剩一名人类':'你是最后一人',i?
        '小心金色目标的超级滑铲':'满速前进时'+this.button+'，铲中鬼即可击杀',3);
    }else if(type==='kill'){
      if(!i){
        this.watch=target;
        this.page.view.body.reset();
        this.page.cancelShock();
        this.announce('你被铲倒了','正在观战最后一名人类',2.6);
      }
      if(!target)this.announce('击杀 '+name(i),'',1.1);
      f.play('step5',.37,.7);
    }else if(type==='over')f.play('pass',.32);
  }
  draw(){
    const {round:r,players,watch}=this;
    this.visuals.draw(players,r,watch);
    const a=r.actors[0],skill=a.dead?null:a.skill,hide=r.phase==='hide';
    const role=a.dead?'dead':a.ghost?'ghost':skill?'last':'human';
    const el=$('tagHud');
    if(el.dataset.role!==role)el.dataset.role=role;
    label('tagRole',{dead:'观战中',ghost:r.first===0?'初鬼':'鬼',human:'人类',last:'最后一人'}[role]);
    label('tagTask',a.dead?name(watch):hide?'寻找掩体':a.ghost?'触碰人类进行感染':skill?'滑铲反击':'躲开鬼的追捕');
    label('tagPhase',hide?'躲藏':'追捕');
    const left=seconds(r.remaining);
    label('tagTime',clock(left));
    $('tagTime').classList.toggle('urgent',left<=5);
    label('tagHumans',r.humans);label('tagGhosts',r.ghosts);
    if(r.time>=this.messageEnd)$('tagAnnouncement').hidden=true;
    const button=$('tagSkill');
    if(this.currentSkill!==skill){
      this.currentSkill=skill;
      button.hidden=!skill;
      if(skill){
        label('tagSkillName',skills[skill][0]);
        $('tagGlyph').innerHTML='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+skills[skill][2]+'</svg>';
        button.setAttribute('aria-label',skills[skill][0]);
        this.page.layout.dockSkill();
      }
    }
    if(skill){
      label('tagKey',this.key);
      label('tagCooldown',a.cooldown?seconds(a.cooldown):'');
      button.classList.toggle('cooling',!!a.cooldown);
      button.style.setProperty('--ready',(100-100*a.cooldown/tagCooldown[skill]).toFixed(1)+'%');
    }
    let danger=0;
    if(!a.ghost&&!hide){
      const p=players[0];
      for(let i=1;i<players.length;i++){
        if(!r.actors[i].ghost||r.actors[i].dead)continue;
        const q=players[i];
        danger=Math.max(danger,1-Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)/9);
      }
    }
    $('tagDanger').style.opacity=(a.stun?1:danger*.88).toFixed(2);
  }
  help(short=false){
    const a=this.round?.actors[0];
    const control=this.page.controls.touch?'点技能键':'按 '+this.key+' 或锁定鼠标后按左键';
    if(short&&a?.skill&&!a.dead){
      const [title,text]=skills[a.skill];
      return '<div class="tagHelp"><b>'+title+'</b>　'+text+'。'+control+'，冷却 '+tagCooldown[a.skill]+' 秒。</div>';
    }
    return '<div class="tagHelp"><b>鬼抓人</b>　躲藏 '+tagConfig.hide+' 秒后随机选出初鬼，触碰人类即可感染。人类坚持 '+tagConfig.hunt+' 秒或击杀全部鬼获胜。'+
      (short?'':'<br>初鬼随机获得震撼或飞扑，最后一人获得超级滑铲。'+control+'释放。<br>'+
        Object.entries(skills).map(([key,[title,text]])=>'<b>'+title+'</b>　'+text+'，冷却 '+tagCooldown[key]+' 秒。').join('<br>'))+'</div>';
  }
  result(){
    const r=this.round,a=r.actors[0],limit=tagConfig.hide;
    const role=a.dead?'鬼 · 已被击杀':r.first===0?'初鬼':a.ghost?'鬼 · 被感染':'幸存者';
    const reason=!r.humans?'全员感染':!r.ghosts?'鬼已全部被击杀':'追捕时间结束';
    const stats=[['你的身份',role],['追捕用时',clock(Math.round(r.time-limit))],
      ['作为人类存活',Math.max(0,(a.infectedAt??r.time)-limit).toFixed(1)+' 秒'],
      ['感染人数',a.catches],['滑铲击杀',a.kills]];
    return '<div class="resultStats"><div class="resultTime">'+reason+'</div>'+
      stats.map(([k,v])=>'<div class="stat">'+k+'<b>'+v+'</b></div>').join('')+'</div>';
  }
  dispose(){
    this.reset();
    $('tagSkill').onpointerdown=null;
    this.visuals.dispose();
  }
}
