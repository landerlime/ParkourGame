import {padActions,padRanges,padSettings,bindPad} from './gamepad.js';
import {keyEditor,bindKeyEditor} from './key-editor.js';

const flags={autoSprint:'自动冲刺',invert:'反转纵向视角',swap:'交换左右摇杆'};
const hint='选择键位后按下手柄新键。已占用的按键会自动交换。';
const statusText={waiting:'请连接手柄并按任意键',blocked:'当前窗口限制了手柄读取',missing:'当前窗口没有手柄接口'};
const dial=key=>`<div class="padDial">
  <svg viewBox="-34 -34 68 68" aria-hidden="true">
    <circle r="31" stroke="#ebd69d66" fill="#08100e63"/>
    <path d="M0 -31V31 M-31 0H31" stroke="#ebd69d36"/>
    <circle class="padZone" fill="#ffcf6536" stroke="#ffcf65ba"/>
    <circle class="padDot" r="3.4" fill="#ffdc90"/>
  </svg><div><span></span><small>${key==='move'?'移动':'视角'}</small></div>
</div>`;

const editor=`
  <div class="keyEditor" id="padEditor">
    <div class="padConnection"></div>
    <div class="keyColumns">
      <section><h3>动作与功能</h3>
        ${Object.entries(padActions).map(([key,label])=>`<div class="keyRow"><span>${label}</span><button data-pad-bind="${key}"></button></div>`).join('')}
        <div class="keyNote" id="padNote" role="status">${hint}</div>
      </section>
      <section><h3>摇杆与扳机</h3>
        <div class="padDials">${dial('move')}${dial('look')}</div>
        ${Object.entries(padRanges).map(([key,[label,,min,max,step]])=>`
          <label class="setting"><span>${label}</span><input type="range" name="${key}" min="${min}" max="${max}" step="${step}"><output></output></label>`).join('')}
        ${Object.entries(flags).map(([key,label])=>`<label class="setting"><span>${label}</span><input type="checkbox" name="${key}"></label>`).join('')}
      </section>
    </div>
    <div class="keyNote" id="padTip"></div>
    <div class="actionRow"><button class="minor" data-reset-pad>恢复手柄默认设置</button>
      <button class="primary" data-do="close">完成</button></div>
  </div>`;

export function inputTabs(touchGuide){
  const tabs=touchGuide?[['touch','触屏'],['keys','键鼠'],['pad','手柄']]:[['keys','键鼠'],['pad','手柄']];
  return `<style>
    .inputTabs{--gold:#f4d79b;--line:#ebd69d40;margin-bottom:1em}
    #padEditor{font-size:min(1em,16px)}
    #padEditor .keyColumns{gap:2em;margin-top:.9em;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr))}
    #padEditor .keyRow{min-height:2.6em}
    #padEditor .keyRow button{width:6em;min-height:2.3em}
    #padEditor .setting{font-size:.91em;gap:6px;min-height:2.5em}
    #padEditor .setting>span{flex:0 0 7em}
    #padEditor .setting input[type=range]{min-width:0;flex:1;width:100%;height:30px;accent-color:#e8ca8c}
    #padEditor input[type=checkbox]{margin-left:auto;accent-color:#e8ca8c}
    #padEditor output{width:3em}
    .padConnection{font-size:.87em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dim)}
    .padConnection:before{content:"";display:inline-block;vertical-align:.1em;margin-right:.6em;width:.54em;height:.54em;border-radius:50%;background:currentColor}
    .padConnection[data-ready]{color:#b7d8b4}
    .padDials,.padDial{display:flex;align-items:center;gap:.65em}
    .padDials{justify-content:space-around;padding:.15em 0 .6em}
    .padDial{font-size:.86em;white-space:nowrap}
    .padDial svg{width:4.4em}
    .padDial small{display:block;color:var(--dim);margin-top:.35em}
    #padNote{color:#ecd59f}
    #padTip{padding-top:.75em;border-top:1px solid #ebd69d36}
    #padEditor .keyNote{margin-top:.65em}
    #padEditor .actionRow .primary{margin-block:.4em}
  </style>
  <div class="rankTabs inputTabs" role="tablist" aria-label="输入方式">
    ${tabs.map(([id,label])=>`<button role="tab" id="tab-${id}" data-input-tab="${id}" aria-controls="panel-${id}">${label}</button>`).join('')}
  </div>${tabs.map(([id])=>`<div role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" hidden>${id==='pad'?editor:id==='keys'?keyEditor:touchGuide}</div>`).join('')}`;
}

export function bindInputTabs(root,page){
  const tabs=[...root.querySelectorAll('[data-input-tab]')];
  bindKeyEditor(root,page);
  const editor=bindPadEditor(root.querySelector('#padEditor'),page);
  function select(current){
    editor.cancel();
    for(const tab of tabs){
      const chosen=current===tab;
      tab.setAttribute('aria-selected',chosen);
      tab.setAttribute('aria-pressed',chosen);
      tab.tabIndex=chosen?0:-1;
      root.querySelector('#panel-'+tab.dataset.inputTab).hidden=!chosen;
    }
    page.padEditor=current.dataset.inputTab==='pad'?editor:null;
    page.padEditor?.render();
    root.closest('#dialog').scrollTop=0;
    current.focus({preventScroll:true});
  }
  for(const [i,tab] of tabs.entries()){
    tab.onclick=()=>select(tab);
    tab.onkeydown=e=>{
      const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
      if(!dx)return;
      e.preventDefault();
      select(tabs[(i+dx+tabs.length)%tabs.length]);
    };
  }
  select(page.controls.usingPad?tabs[tabs.length-1]:tabs[0]);
}

function bindPadEditor(root,page){
  const pad=page.controls.pad;
  const buttons=[...root.querySelectorAll('[data-pad-bind]')],inputs=root.querySelectorAll('input');
  const note=root.querySelector('#padNote'),connection=root.querySelector('.padConnection');
  const circles=[...root.querySelectorAll('.padDial')].map(el=>({
    zone:el.querySelector('.padZone'),dot:el.querySelector('.padDot'),label:el.querySelector('span')
  }));
  let listening=null,expires=0,previous=null;
  function cancel(message=hint){
    if(listening){
      listening.setAttribute('aria-pressed',false);
      const slot=listening.dataset.padBind;
      listening.textContent=pad.key(slot);
      listening.setAttribute('aria-label',padActions[slot]+'，'+pad.key(slot));
      listening=null;
    }
    note.textContent=message;
  }
  function render(){
    const {settings:s}=pad,ready=pad.index>=0;
    previous=ready?pad.id:pad.status;
    connection.toggleAttribute('data-ready',ready);
    connection.textContent=ready?(pad.raw?'原始映射':'已连接')+'　'+pad.id:statusText[pad.status];
    for(const btn of buttons){
      const slot=btn.dataset.padBind;
      btn.textContent=listening===btn?'请按键':pad.key(slot);
      btn.setAttribute('aria-pressed',btn===listening);
      btn.setAttribute('aria-label',padActions[slot]+'，'+btn.textContent);
    }
    for(const el of inputs){
      if(el.type==='checkbox')el.checked=s[el.name];
      else{
        el.value=s[el.name];el.nextElementSibling.textContent=el.value+'%';
        el.setAttribute('aria-valuetext',el.value+'%');
      }
    }
    circles.forEach(({zone,label},i)=>{
      zone.setAttribute('r',31*(i?s.lookDead:s.moveDead)/100);
      label.textContent=(i!==+s.swap?'右':'左')+'摇杆';
    });
    root.querySelector('#padTip').textContent=(s.autoSprint?'推满移动摇杆自动冲刺。':
      '移动时按下 '+pad.key('sprint')+' 冲刺，摇杆回中后停止。')+'金圈内的偏移会被忽略。菜单用方向键选择，'+pad.label(0)+' 确认，'+pad.label(1)+' 返回。';
  }
  function save(message){
    cancel(page.savePad()?message:'手柄设置已生效，当前环境无法保存到本机。');
    render();
  }
  for(const input of inputs)input.oninput=()=>{
    pad.settings[input.name]=input.type==='checkbox'?input.checked:+input.value;
    save(hint);
  };
  root.querySelector('[data-reset-pad]').onclick=()=>{
    pad.settings=padSettings();save('已恢复默认手柄按键和摇杆设置。');
  };
  for(const btn of buttons){
    btn.onclick=()=>{
      if(listening===btn)return cancel();
      btn.focus({preventScroll:true});
      listening=btn;expires=performance.now()+10000;
      note.textContent='请按下新键，再点一次取消。10 秒内未按键将自动取消。';
      render();
    };
    btn.onblur=()=>{if(listening===btn)cancel()};
    btn.onkeydown=e=>{
      if(listening&&e.code==='Escape'){e.preventDefault();e.stopPropagation();cancel()}
    };
  }
  function update(now){
    if(previous!==(pad.index>=0?pad.id:pad.status)){
      if(pad.index<0)cancel();
      render();
    }
    for(let i=0;i<2;i++){
      const v=i?pad.look:pad.move;
      const x=pad.index<0?0:Math.round(v.rawX*31),y=pad.index<0?0:Math.round(v.rawY*31);
      const c=circles[i];
      if(x!==c.x||y!==c.y){
        c.x=x;c.y=y;c.dot.setAttribute('transform','translate('+x+' '+y+')');
      }
    }
    if(!listening)return false;
    if(now>=expires){cancel();return true}
    if(pad.index<0||pad.edge<0)return true;
    const slot=listening.dataset.padBind;
    const other=bindPad(pad.settings.bindings,slot,pad.edge);
    if(other===null){note.textContent='系统键不可用，请换一个键。';return true}
    save(padActions[slot]+' → '+pad.key(slot)+(other?'　'+padActions[other]+' → '+pad.key(other):'')+'　已保存');
    return true;
  }
  return {update,cancel,render};
}
