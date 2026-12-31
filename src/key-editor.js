import {defaultBindings,keyLabel,rebind} from './key-bindings.js';

const groups=[
  ['移动与视角',[
    ['前进','forward','forwardAlt'],['后退','back','backAlt'],
    ['左移','left'],['右移','right'],['向左转','turnLeft'],['向右转','turnRight'],['按住不抓墙']
  ]],
  ['动作与功能',[
    ['跳跃','jump'],['下蹲 / 滑铲','slide'],['按住慢行','walk'],['回到检查点','checkpoint'],['重新开始','restart'],
    ['暂停 / 继续','pause'],['切换静音','mute'],['鬼抓人技能','skill']
  ]]
];
const hint='点击键位后按下新键。已占用的按键会自动交换。';
export const keyEditor=(tag=false)=>`
  <div class="keyEditor">
    <div class="keyStatus" role="status">${hint}</div>
    <div class="keyColumns">${groups.map(([title,rows])=>`
      <section><h3>${title}</h3>
      ${rows.filter(([,slot])=>tag||slot!=='skill').map(([label,...slots])=>`<div class="keyRow"><span>${label}</span>
        ${!slots.length?'<kbd>鼠标右键</kbd>':slots[0]==='pause'?'<kbd>Esc</kbd>':''}
        ${slots.map((slot,i)=>`<button data-bind="${slot}" data-label="${label}${i?'备用键':''}"></button>`).join('')}
      </div>`).join('')}
      </section>`).join('')}
    </div>
    <div class="keyNote">回到检查点会继续计时，重新开始会清空本局进度。</div>
    <div class="actionRow"><button class="minor" data-reset-keys>恢复默认按键</button>
      <button class="primary" data-do="close">完成</button></div>
  </div>`;

export function bindKeyEditor(root,page){
  const buttons=[...root.querySelectorAll('[data-bind]')];
  const status=root.querySelector('.keyStatus');
  let listening=null;
  function render(active=null,message=hint){
    listening=active;
    status.textContent=message;
    for(const button of buttons){
      const {bind,label}=button.dataset;
      const name=keyLabel(page.bindings[bind]);
      button.textContent=button===active?'请按键':name;
      button.setAttribute('aria-pressed',button===active);
      button.setAttribute('aria-label',label+'，'+button.textContent);
    }
  }
  function save(keys,message){
    render(null,page.setBindings(keys)?message:'按键已生效，当前环境无法保存到本机。');
  }
  for(const button of buttons){
    const {bind,label}=button.dataset;
    button.onclick=()=>{
      button.focus({preventScroll:true});
      if(listening===button)render();
      else render(button,'请按下「'+label+'」的新键，按 Esc 取消。');
    };
    // Capture only on the focused button. Leaving the dialog drops the listener
    // with the button and never intercepts the next gameplay input.
    button.onblur=()=>{if(listening===button)render()};
    button.onkeydown=e=>{
      if(e.code==='Tab'||e.metaKey||e.altKey)return;
      if(listening!==button&&!e.repeat)return;
      e.preventDefault();
      e.stopPropagation();
      if(e.repeat)return;
      if(e.code==='Escape'){render();return}
      const result=rebind(page.bindings,bind,e.code);
      if(!result){render(button,'这个键暂不可用，请换一个键或按 Esc 取消。');return}
      const {next,other}=result;
      const swapped=other&&buttons.find(b=>b.dataset.bind===other)?.dataset.label;
      save(next,label+' → '+keyLabel(e.code)+(swapped?'　'+swapped+' → '+keyLabel(next[other]):'')+'　已保存');
    };
  }
  root.querySelector('[data-reset-keys]').onclick=()=>save(defaultBindings,'已恢复默认按键。');
  render();
}
