import {respawnDelay} from './physics.js';
import {clamp,smooth,chapter,timeText} from './level.js';
import {score} from './music.js';
import {showRanks} from './rank-view.js';
import {clockIcon} from './unlock-view.js';
import {layoutEditor} from './touch-layout.js';
import {canEquip,skinNames} from './skins.js';
export const $=id=>document.getElementById(id);
const primary=(action,t)=>`<button class="primary" data-do="${action}">${t}</button>`;
const minor=(action,t)=>`<button class="minor" data-do="${action}">${t}</button>`;
const line=(action,t,key)=>`<button class="lineBtn" data-do="${action}">${t}<span>${key}</span></button>`;
const cmPerSecond=speed=>Math.round(speed*100);
const optLabel={
  touchSensX:'水平灵敏度',touchSensY:'垂直灵敏度',touchAccel:'转向加速',autoRun:'自动奔跑',leftJump:'左手跳跃键',haptics:'触感反馈',
  sens:'视角灵敏度',fov:'垂直视野',motion:'镜头晃动',wallAlign:'跑墙视角回正',quality:'画质',crosshair:'圆点准星',speedometer:'速度表',speedBlur:'高速拉伸 / 虚化',limbs:'第一人称动作',ghost:'个人最佳影子',invert:'反转纵向视角',volume:'音效音量',music:'音乐音量'
};
const range=(id,value,min,max,step,unit='')=>`<label class="setting"><span>${optLabel[id]}</span><input type="range" min="${min}" max="${max}" step="${step}" name="${id}" value="${value}"><output id="out-${id}" data-unit="${unit}">${format(value,unit)}</output></label>`;
const format=(v,u)=>u==='%'?Math.round(v*100)+'%':u==='°'?v+'°':Number(v).toFixed(2);
const toggle=(id,value)=>`<label class="setting"><span>${optLabel[id]}</span><input type="checkbox" name="${id}" ${value?'checked':''}></label>`;
function touchSettings(s,supported){
  return `<div class="touchOptions">
    <button data-do="layout">自定义按键<span>位置 · 大小 · 透明度</span></button>
    ${range('touchSensX',s.touchSensX,.25,3,.05)}
    ${range('touchSensY',s.touchSensY,.25,3,.05)}
    ${toggle('touchAccel',s.touchAccel)}
    <label class="setting"><span>跑墙模式</span><select name="touchWallMode">
      <option value="smart">智能跑墙</option>
      <option value="classic" ${s.touchWallMode==='classic'?'selected':''}>经典跑墙</option>
    </select></label>
    <p>智能模式下，空中向墙侧推也能跑墙。经典模式需要前推摇杆。</p>
    ${toggle('autoRun',s.autoRun)}
    <p>向前推到底，等金环转满再松手。下拉或轻点摇杆停止。</p>
    ${toggle('leftJump',s.leftJump)}
    ${supported?toggle('haptics',s.haptics):''}
  </div>`;
}
const touchGuide=mode=>`<dl class="guide touchGuide">
  <dt>左手拖动</dt><dd>移动</dd>
  <dt>右手滑动</dt><dd>转动视角</dd>
  <dt>按住跳跃再滑动</dt><dd>空中转向</dd>
  <dt>跑动时按住滑铲</dt><dd>滑行</dd>
  <dt>从滑铲划到跳跃</dt><dd>滑跳</dd>
  <dt>${mode==='classic'?'贴墙前推摇杆':'前推或向墙侧推'}</dt><dd>沿墙跑</dd>
  <dt>正对墙壁前推</dt><dd>攀爬</dd>
  <dt>贴墙时点跳跃</dt><dd>蹬墙起跳</dd>
</dl><p class="note">在游戏设置里可以调整按键位置，开启自动奔跑或左手跳跃键。</p>`;
const guide=`<dl class="guide">
  <dt><kbd>W / ↑</kbd></dt><dd>前进</dd>
  <dt><kbd>S / ↓</kbd></dt><dd>后退</dd>
  <dt><kbd>A / D</kbd></dt><dd>左移 / 右移</dd>
  <dt><kbd>← / →</kbd></dt><dd>左转 / 右转</dd>
  <dt><kbd>空格</kbd></dt><dd>跳跃</dd>
  <dt><kbd>C / Ctrl</kbd></dt><dd>下蹲 / 滑铲</dd>
  <dt><kbd>Q</kbd></dt><dd>按住慢行</dd>
  <dt><kbd>R</kbd></dt><dd>重新开始</dd>
  <dt><kbd>Esc / P</kbd></dt><dd>暂停 / 继续</dd>
  <dt><kbd>M</kbd></dt><dd>切换静音</dd>
</dl>`;
export function updateSkinOption(page){
  const select=$('content').querySelector('select[name=skin]');
  if(!select)return;
  for(const option of select.options){
    const id=option.value;
    option.disabled=!canEquip(page.gate.access,id);
    option.textContent=skinNames[id]+(option.disabled?' · 待解锁':id==='pilot'?' · 头盔 HUD':'');
  }
  select.value=page.activeSkin;
}
export function displayModal(page,type){
  const s=page.settings,p=page.player;
  page.refreshRanks=null;
  let content='',title='';
  if(type==='options'){
    title='游戏设置';
    content=`<label class="setting"><span>角色皮肤</span><select name="skin">
      ${Object.entries(skinNames).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}
    </select></label>`+
      (page.controls.touch?touchSettings(s,page.haptics.supported):range('sens',s.sens,.25,3,.05))+
      range('fov',s.fov,55,88,1,'°')+
      range('motion',s.motion,0,1,.05,'%')+range('volume',s.volume,0,1,.05,'%')+
      range('music',s.music,0,1,.05,'%')+
      `<div class="scoreCredit">${score[chapter.id]?score[chapter.id].title+'　·　HoliznaCC0':'松柏公墓　·　只有雨声与脚步'}</div>`+
      `<label class="setting"><span>画质</span><select name="quality">${['流畅','均衡','精细'].map((text,i)=>`<option value="${i}" ${s.quality===i?'selected':''}>${text}</option>`).join('')}</select></label>`+
      toggle('wallAlign',s.wallAlign)+toggle('crosshair',s.crosshair)+
      `<label class="setting"><span>准星颜色</span><input type="color" name="crosshairColor" value="${s.crosshairColor}"></label>`+
      ['speedometer','speedBlur','limbs','ghost','invert'].map(k=>toggle(k,s[k])).join('')+
      `<div class="actionRow">${minor('defaults','恢复默认')}${primary('close','完成')}</div>`;
  } else if(type==='layout'){
    title='按键布局';content=layoutEditor;
  } else if(type==='help'){
    title='操作指南';content=page.controls.touch?touchGuide(s.touchWallMode):guide;
  } else if(type==='pause'){
    title='已暂停';
    if(chapter.stages)title=chapter.stages[p.cp].name+'　'+(p.cp+1)+' / '+chapter.stages.length;
    content=primary('resume','继续')
      +line('restart','重新开始',page.controls.touch?'':'R')+line('help','操作指南','')+line('options','游戏设置','')+minor('menu','返回主菜单');
  } else if(type==='ranks'){
    title='排行榜';
  } else if(type==='characters'){
    title='选择角色';
  } else if(type==='unlock'){
    title='解锁地图';
  } else if(type==='comingSoon'){
    title='正在制作中';
    const target=page.modalMap;
    content=`<div class="upcomingMap">${clockIcon}${target.number}　${target.theme}</div>`+
      primary('close',page.mode==='menu'?'返回选关':'返回结算');
  } else if(type==='result'){
    title=chapter.finale?chapter.theme:chapter.pinwheels?'夏日圆满':'穿越完成';
    const sub=page.record?'新的个人最佳':('个人最佳　'+timeText(page.best?.time));
    content=`<div class="note win">${sub}</div><div class="resultTime">${timeText(p.time)}</div>`+
      [['实际水平路程',Math.round(p.travelled)+' m'],['最高地速',cmPerSecond(p.peak)+' cm/s'],chapter.pinwheels?['风车',p.cp+' / '+chapter.pinwheels.length]:['掉落次数',p.falls+' 次']].map(([k,v])=>`<div class="stat">${k}<b>${v}</b></div>`).join('')+
      `<div class="resultLinks">${line('ranks','排行榜','')}${page.best?.replay?line('watch','回看个人最佳',''):''}</div>`+
      primary('restart','再跑一次')+(chapter.finale?'':minor('next','下一关'))+minor('menu','返回主菜单');
  }
  const root=$('overlay');root.hidden=!type;
  if(!type){root.classList.remove('reunion','epilogue');$('content').replaceChildren();return}
  root.dataset.type=type;
  root.classList.toggle('epilogue',type==='result'&&!!chapter.finale);
  root.classList.toggle('reunion',type==='result'&&!!chapter.pinwheels);
  $('heading').textContent=title;
  $('content').innerHTML=content;
  $('dialog').scrollTop=0;
  if(type==='characters'){
    page.showCharacters($('content'));
    return;
  }
  if(type==='unlock'){
    page.gate.show($('content'),page.modalMap);
    $('close').focus({preventScroll:true});
    return;
  }
  if(type==='ranks')page.refreshRanks=showRanks($('content'),page.ranks,chapter.id,page.localTimes());
  if(type==='options'){
    updateSkinOption(page);
    for(const el of $('content').querySelectorAll('input,select')){
      el.addEventListener('input',()=>{
        const out=$('out-'+el.name);
        const value=el.type==='checkbox'?el.checked:typeof s[el.name]==='string'?el.value:+el.value;
        if(out)out.textContent=format(value,out.dataset.unit);
        page.set(el.name,value);
      });
    }
  }
  if(type==='help')$('close').focus({preventScroll:true});
  else $('dialog').querySelector('.primary')?.focus({preventScroll:true});
}

export function say(text,duration=1950) {
  const el=$('notice');el.hidden=!text;el.textContent=text;
  clearTimeout(say.timer);
  if(text)say.timer=setTimeout(()=>{el.hidden=true},duration);
}
export function updateRecord(best){
  $('best').textContent=best?timeText(best.time):'暂无成绩';
}
export function updateAudio(s){
  const off=s.muted||(!s.volume&&!s.music);
  const btn=$('audioBtn');
  btn.title=off?'打开声音':'静音';
  btn.setAttribute('aria-label',btn.title);
  btn.textContent=off?'开启声音':'静音';
}
export function screenButton(){
  const btn=$('screenBtn'), doc=document;
  if(!doc.documentElement.requestFullscreen&&!doc.documentElement.webkitRequestFullscreen){btn.hidden=true;return}
  const sync=()=>{
    const full=!!(doc.fullscreenElement||doc.webkitFullscreenElement);
    btn.title=full?'退出全屏':'全屏';btn.setAttribute('aria-label',btn.title);
    btn.textContent=btn.title;
  };
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  btn.onclick=async()=>{
    try{
      if(doc.fullscreenElement||doc.webkitFullscreenElement){
        await (doc.exitFullscreen||doc.webkitExitFullscreen).call(doc);
      }else{
        const el=doc.documentElement;
        await (el.requestFullscreen||el.webkitRequestFullscreen).call(el);
      }
    }catch{say('当前窗口不支持全屏')}
    sync();
  };
}
// Start dimming nine metres above the fall limit. Finish in free fall,
// keep the checkpoint switch black, then reveal it on the simulation clock.
export function plungeOpacity(p){
  if(chapter.id!=='mall'||(p.respawning&&p.plungeAt==null))return 0;
  if(p.plungeAt!=null&&!p.respawning){
    const age=p.time-p.plungeAt-respawnDelay;
    if(age<.29)return 1-smooth(.035,.29,age);
  }
  const stage=chapter.stages[p.cp];
  if(!stage||p.ground)return 0;
  const depth=smooth(9,-10,p.y-stage.kill);
  return p.respawning?Math.max(depth,smooth(respawnDelay,.10,p.respawning)):depth;
}

export function hud(page,p=page.player,dt=0){
  const crosshair=$('crosshair');
  const mark=p.respawning?'':p.wall?(p.wall.side<0?'wall-left':'wall-right'):
    p.action==='run'||p.action==='max'||p.action==='slide'?'on-ground':'';
  if(crosshair.className!==mark)crosshair.className=mark;
  if(chapter.pinwheels){
    crosshair.hidden=!!p.mount||!page.settings.crosshair;
    const tray=$('summerStatus'),heads=p.held.join('-');
    tray.classList.toggle('fitting',!!p.mount);
    if(tray.dataset.held!==heads){
      tray.dataset.held=heads;
      tray.innerHTML=p.held.map(i=>{
        const color='#'+chapter.pinwheels[i].color.toString(16).padStart(6,'0');
        return `<svg viewBox="-12 -12 24 24"><g fill="${color}"><path d="M0 0L9 9V0Z M0 0L-9 9H0Z M0 0L-9-9V0Z M0 0L9-9H0Z"/><path fill="#fff3bd" d="M0 0L9 9L2 5Z M0 0L-9 9L-5 2Z M0 0L-9-9L-2-5Z M0 0L9-9L5-2Z"/><circle r="1.78" fill="#ffd05d"/></g></svg>`;
      }).join('');
    }
  }
  page.meter.draw(p,page.settings,$,dt);
  const shade=plungeOpacity(p);
  if(shade||p.respawning||page.falling){
    const flash=$('flash');
    // Use CSS easing only for ordinary retries, including their fade back.
    if(shade||p.respawning)flash.className=shade?'plunge':'retry';
    else flash.classList.remove('plunge');
    flash.style.opacity=String(shade||(p.respawning?clamp((respawnDelay-p.respawning)*5.2):0));
    page.falling=!!(shade||p.respawning);
  }
}
