import {respawnDelay} from './physics.js';
import {clamp,smooth,chapter,timeText} from './level.js';
import {score} from './music.js';
import {showRanks,showResultRanks} from './rank-view.js';
import {clockIcon} from './unlock-view.js';
import {layoutEditor} from './touch-layout.js';
import {keyLabel} from './key-bindings.js';
import {inputTabs,bindInputTabs} from './gamepad-editor.js';
import {bindClimbSettings} from './climb-settings.js';
import {moveModes} from './touch-movement.js';
import {canEquip,skinNames} from './skins.js';
export const $=id=>document.getElementById(id);
const primary=(action,t)=>`<button class="primary" data-do="${action}">${t}</button>`;
const minor=(action,t)=>`<button class="minor" data-do="${action}">${t}</button>`;
const line=(action,t,key)=>`<button class="lineBtn" data-do="${action}">${t}<span>${key}</span></button>`;
const cmPerSecond=speed=>Math.round(speed*100);
const optLabel={
  disableClimbJump:'攀爬时禁用跳跃',
  touchSensX:'水平灵敏度',touchSensY:'垂直灵敏度',touchAccel:'转向加速',autoRun:'自动奔跑',leftJump:'左手跳跃键',haptics:'触感反馈',
  gyro:'陀螺仪转向',gyroSensX:'陀螺仪水平灵敏度',gyroSensY:'陀螺仪垂直灵敏度',
  sens:'视角灵敏度',fov:'垂直视野',motion:'镜头晃动',wallAlign:'跑墙视角回正',quality:'画质',crosshair:'圆点准星',speedometer:'速度表',speedBlur:'高速边缘特效',limbs:'第一人称动作',ghost:'个人最佳影子',invert:'反转纵向视角',volume:'音效音量',music:'音乐音量'
};
const range=(id,value,min,max,step,unit='')=>`<label class="setting"><span>${optLabel[id]}</span><input type="range" min="${min}" max="${max}" step="${step}" name="${id}" value="${value}"><output id="out-${id}" data-unit="${unit}">${format(value,unit)}</output></label>`;
const format=(v,u)=>u==='%'?Math.round(v*100)+'%':u==='°'?v+'°':Number(v).toFixed(2);
const toggle=(id,value)=>`<label class="setting"><span>${optLabel[id]}</span><input type="checkbox" name="${id}" ${value?'checked':''}></label>`;
const movementHelp={
  fixed:'从摇杆位置推向任意方向，底座保持固定。',
  floating:'在屏幕左侧按下并拖动，摇杆会跟随手指。',
  dpad:'按住前进或后退，向左或右滑到斜向键。滑回原键恢复直行。'
};
const autoRunHelp=mode=>mode==='dpad'?'按住前进，等金环转满再松手。按后退或轻点中心停止。':
  '向前推到底，等金环转满再松手。下拉或轻点摇杆中心停止。';
const gyroHelp={
  off:'转动手机微调视角，仍可滑动屏幕转向。',
  requesting:'请允许访问动作与方向传感器。',
  checking:'请在 5 秒内轻轻左右转动手机，检测陀螺仪。',
  ready:'已开启。转动手机微调视角，也可以同时滑动屏幕。',
  insecure:'请在 HTTPS 页面中开启陀螺仪。',
  unavailable:'当前环境不支持陀螺仪，请滑动屏幕转向。',
  denied:'未获得动作传感器权限，请检查权限后重试。',
  silent:'未检测到转动，陀螺仪已关闭。可重新开启并轻转手机。'
};
export function updateGyroOption(status){
  const help=$('gyroHelp');
  if(!help){
    if(['denied','unavailable','insecure','silent'].includes(status))say(gyroHelp[status],3200);
    return;
  }
  const enabled=['ready','requesting','checking'].includes(status);
  $('content').querySelector('[name=gyro]').checked=enabled;
  help.textContent=gyroHelp[status];
  $('gyroTuning').hidden=!enabled;
}
function touchSettings(s,supported){
  return `<div class="touchOptions">
    <label class="setting"><span>移动方式</span><select name="touchMoveMode" aria-describedby="moveHelp">
      ${Object.entries(moveModes).map(([mode,label])=>`<option value="${mode}" ${s.touchMoveMode===mode?'selected':''}>${label}</option>`).join('')}
    </select></label>
    <p id="moveHelp">${movementHelp[s.touchMoveMode]}</p>
    <button data-do="layout">自定义按键<span>位置 · 大小 · 透明度</span></button>
    ${range('touchSensX',s.touchSensX,.25,3,.05)}
    ${range('touchSensY',s.touchSensY,.25,3,.05)}
    ${toggle('touchAccel',s.touchAccel)}
    ${toggle('gyro',s.gyro)}
    <p id="gyroHelp" role="status"></p>
    <div id="gyroTuning" hidden>
      ${range('gyroSensX',s.gyroSensX,0,3,.05)}
      ${range('gyroSensY',s.gyroSensY,0,3,.05)}
    </div>
    <label class="setting"><span>跑墙模式</span><select name="touchWallMode">
      <option value="smart">智能跑墙</option>
      <option value="classic" ${s.touchWallMode==='classic'?'selected':''}>经典跑墙</option>
    </select></label>
    <p>智能模式下，空中向墙侧移也能跑墙。经典模式需要保持前进。</p>
    ${toggle('autoRun',s.autoRun)}
    <p id="autoRunHelp">${autoRunHelp(s.touchMoveMode)}</p>
    ${toggle('leftJump',s.leftJump)}
    ${supported?toggle('haptics',s.haptics):''}
  </div>`;
}
const touchGuide=({touchMoveMode,touchWallMode,gyro,disableClimbJump})=>`<dl class="guide touchGuide">
  ${touchMoveMode==='dpad'?`<dt>按住方向键</dt><dd>移动</dd>
  <dt>按住前后键再横滑</dt><dd>斜向移动</dd>`:
  `<dt>${touchMoveMode==='floating'?'左侧拖动':'推动摇杆'}</dt><dd>移动</dd>`}
  <dt>右手滑动</dt><dd>转动视角</dd>
  ${gyro?'<dt>转动手机</dt><dd>微调视角</dd>':''}
  <dt>按住跳跃再滑动</dt><dd>空中转向</dd>
  <dt>跑动时按住滑铲</dt><dd>滑行</dd>
  <dt>从滑铲划到跳跃</dt><dd>滑跳</dd>
  <dt>${touchWallMode==='classic'?'贴墙前进':'前进或向墙侧移'}</dt><dd>沿墙跑</dd>
  <dt>正对墙壁前进</dt><dd>攀爬</dd>
  <dt>侧跑时点跳跃</dt><dd>蹬墙起跳</dd>
  ${disableClimbJump?'':'<dt>攀爬时点跳跃</dt><dd>向后蹬离墙面</dd>'}
  <dt>回到检查点</dt><dd>保留进度，继续计时</dd>
  <dt>重开</dt><dd>从关卡起点重新开始</dd>
</dl><p class="note">可以在游戏设置里开启自动奔跑或左手跳跃键。</p>
<div class="touchOptions"><button data-do="layout">自定义触屏按键<span>位置 · 大小 · 透明度</span></button></div>`;
export function updateShortcuts(bindings,pad){
  for(const id of ['checkpoint','restart']){
    const el=$(id),code=bindings[id],label=pad?(id==='restart'?'长按 ':'')+pad.key(id):keyLabel(code);
    el.querySelector('kbd').textContent='('+label+')';
    el.title=el.getAttribute('aria-label')+' '+label;
    el.setAttribute('aria-keyshortcuts',code.replace(/^(Key|Digit)/,'').replace(/^(Control|Shift)(Left|Right)$/,'$1'));
  }
}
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
const qualityOptions=level=>[[-1,'超流畅'],[0,'流畅'],[1,'均衡'],[2,'精细']].map(([i,text])=>`<option value="${i}" ${level===i?'selected':''}>${text}</option>`).join('');

export function updateHomeQuality(level){
  const select=$('homeQuality');
  select.value=String(level);
  $('qualityMenu').querySelector('span').textContent=select.selectedOptions[0].textContent;
}

export function bindHomeQuality(page){
  const select=$('homeQuality');
  select.innerHTML=qualityOptions(page.settings.quality);
  updateHomeQuality(page.settings.quality);
  $('qualityMenu').hidden=false;
  select.onchange=()=>page.set('quality',Number(select.value));
  // Navigation keys belong to the picker while it has keyboard focus.
  select.onkeydown=e=>e.stopPropagation();
}

export function displayModal(page,type){
  const s=page.settings,p=page.player;
  page.refreshRanks=null;
  page.padEditor=null;
  let content='',title='';
  if(type==='options'){
    title='游戏设置';
    content=`<label class="setting"><span>角色皮肤</span><select name="skin">
      ${Object.entries(skinNames).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}
    </select></label>`+
      `<label class="setting"><span>画质</span><select name="quality">${qualityOptions(s.quality)}</select></label>`+
      (page.controls.touch?touchSettings(s,page.haptics.supported):range('sens',s.sens,.25,3,.05))+
      toggle('wallAlign',s.wallAlign)+toggle('disableClimbJump',s.disableClimbJump)+
      '<section id="climbSetting" aria-label="垂直攀爬触发角度"></section>'+
      range('fov',s.fov,55,88,1,'°')+
      range('motion',s.motion,0,1,.05,'%')+range('volume',s.volume,0,1,.05,'%')+
      range('music',s.music,0,1,.05,'%')+
      `<div class="scoreCredit">${score[chapter.id]?score[chapter.id].title+'　·　HoliznaCC0':'松柏公墓　·　只有雨声与脚步'}</div>`+
      toggle('crosshair',s.crosshair)+
      `<label class="setting"><span>准星颜色</span><input type="color" name="crosshairColor" value="${s.crosshairColor}"></label>`+
      ['speedometer','speedBlur','limbs','ghost','invert'].map(k=>toggle(k,s[k])).join('')+
      `<div class="actionRow">${minor('defaults','恢复默认')}${primary('close','完成')}</div>`;
  } else if(type==='layout'){
    title='按键布局';content=layoutEditor;
  } else if(type==='help'){
    title='操作按键';content=inputTabs(page.controls.touch?touchGuide(s):null);
  } else if(type==='pause'){
    const shortcut=id=>page.controls.usingPad?(id==='restart'?'长按 ':'')+page.controls.pad.key(id):
      page.controls.touch?'':keyLabel(page.bindings[id]);
    title='已暂停';
    if(chapter.stages){
      const name=chapter.stages[p.cp].name;
      title=(name?name+'　':'')+(p.cp+1)+' / '+chapter.stages.length;
    }
    content=primary('resume','继续')
      +line('checkpoint','回到检查点',shortcut('checkpoint'))
      +line('restart','重新开始',shortcut('restart'))+line('help','操作按键','')+line('options','游戏设置','')+minor('menu','返回主菜单');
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
    const sub=page.record?'新的个人最佳':page.best?'个人最佳　'+timeText(page.best.time):'暂无个人最佳';
    const rankNote=p.unranked?'<small>成绩不参与排名</small>':'';
    content=`<div class="resultStats"><div class="note win">${sub}</div><div class="resultTime">${timeText(p.time)}</div>`+
      `<div class="resultRanks" aria-live="polite">${rankNote}</div>`+
      [['实际水平路程',Math.round(p.travelled)+' m'],['最高地速',cmPerSecond(p.peak)+' cm/s'],chapter.pinwheels?['风车',p.cp+' / '+chapter.pinwheels.length]:['掉落次数',p.falls+' 次']].map(([k,v])=>`<div class="stat">${k}<b>${v}</b></div>`).join('')+
      `</div><div class="resultActions"><div class="resultLinks">${line('ranks','排行榜','')}${page.best?.replay?line('watch','回看个人最佳',''):''}</div>`+
      primary('restart','再跑一次')+(chapter.finale?'':minor('next','下一关'))+minor('menu','返回主菜单')+'</div>';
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
  if(type==='ranks')page.refreshRanks=showRanks($('content'),page,chapter.id);
  if(type==='result'&&!p.unranked)page.refreshRanks=showResultRanks(root.querySelector('.resultRanks'),page.ranks,chapter.id);
  if(type==='options'){
    updateSkinOption(page);
    if(page.controls.touch)updateGyroOption(page.controls.gyro.status);
    for(const el of $('content').querySelectorAll('input,select')){
      el.addEventListener('input',()=>{
        if(el.name==='gyro'){
          if(el.checked)page.controls.gyro.enable();
          else page.controls.gyro.disable();
          return;
        }
        const out=$('out-'+el.name);
        const value=el.type==='checkbox'?el.checked:typeof s[el.name]==='string'?el.value:+el.value;
        if(out)out.textContent=format(value,out.dataset.unit);
        if(el.name==='touchMoveMode'){
          $('moveHelp').textContent=movementHelp[value];
          $('autoRunHelp').textContent=autoRunHelp(value);
        }
        page.set(el.name,value);
      });
    }
    bindClimbSettings($('climbSetting'),page);
  }
  if(type==='help'){
    bindInputTabs($('content'),page);
  }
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
export function screenButton(display){
  const btn=$('screenBtn'), doc=document;
  const el=doc.documentElement;
  const enter=el.requestFullscreen||el.webkitRequestFullscreen;
  const sync=()=>{
    const native=display.toyFullscreen;
    if(native)btn.hidden=false;
    else if(!enter)btn.hidden=true;
    const full=native?.active||doc.fullscreenElement||doc.webkitFullscreenElement;
    btn.title=full?'退出全屏':'全屏';btn.setAttribute('aria-label',btn.title);
    btn.textContent=btn.title;
  };
  display.syncFullscreen=sync;
  sync();
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  btn.onclick=async()=>{
    try{
      if(doc.fullscreenElement||doc.webkitFullscreenElement){
        await (doc.exitFullscreen||doc.webkitExitFullscreen).call(doc);
      }else if(display.toyFullscreen)await display.toyFullscreen.toggle();
      else await enter.call(el);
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
  const hint=$('catJumpHint'),hideHint=!p.fromCatPier||!p.ground||p.respawning>0;
  if(hint.hidden!==hideHint)hint.hidden=hideHint;
  if(!hideHint){
    const key=$('catJumpKey'),label=page.controls.usingPad?page.controls.pad.key('jump'):
      page.controls.touch?'跳跃':keyLabel(page.bindings.jump);
    if(key.textContent!==label)key.textContent=label;
  }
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
