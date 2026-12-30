import {prepareDialog} from './dialog.js';

// Keep both steps in the same modal so the board underneath stays inert.
export function deleteDialog(root){
  const dialog=document.createElement('dialog');
  dialog.className='rankConfirm';
  dialog.setAttribute('aria-labelledby','deleteTitle');
  dialog.setAttribute('aria-describedby','deleteRecord deleteScope');
  dialog.innerHTML=`
    <div class="rankConfirmBody">
      <div class="rankStep"></div>
      <h2 id="deleteTitle" aria-live="polite"></h2>
      <div id="deleteRecord"><span></span><strong></strong></div>
      <p id="deleteScope"></p>
      <div class="rankDecisions">
        <button autofocus>取消</button><button class="rankDanger" disabled></button>
      </div>
    </div>`;
  root.append(dialog);
  prepareDialog(dialog);
  const find=s=>dialog.querySelector(s);
  const cancel=find('[autofocus]'),confirm=find('.rankDanger');
  let timer;
  cancel.onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
  };
  dialog.onclose=()=>{if(!dialog.hasAttribute('open'))clearTimeout(timer)};
  function ask({label,value,scope,warning},active,remove){
    if(!active()||dialog.hasAttribute('open'))return;
    find('#deleteRecord span').textContent=label;
    find('#deleteRecord strong').textContent=value;
    function step(final){
      find('.rankStep').textContent=final?'第 2 步 / 共 2 步':'第 1 步 / 共 2 步';
      find('#deleteTitle').textContent=final?'删除后无法撤销':'删除我的成绩？';
      find('#deleteScope').textContent=final?warning:scope;
      const action=final?'确认删除':'继续';
      confirm.disabled=true;
      if(!final)dialog.showModal();
      cancel.focus({preventScroll:true});
      const ready=performance.now()+3000;
      const tick=()=>{
        if(!dialog.isConnected||!dialog.hasAttribute('open'))return;
        if(!active()){dialog.close();return}
        const left=ready-performance.now(),seconds=Math.ceil(left/1000);
        confirm.disabled=left>0;
        confirm.textContent=left>0?action+'（'+seconds+' 秒）':action;
        if(left>0)timer=setTimeout(tick,left-(seconds-1)*1000);
      };
      tick();
      confirm.onclick=()=>{
        if(!dialog.hasAttribute('open')||confirm.disabled||performance.now()<ready)return;
        if(!active()){dialog.close();return}
        if(!final){step(true);return}
        dialog.close();
        remove();
      };
    }
    clearTimeout(timer);
    step(false);
  }
  return {ask,close(){if(dialog.hasAttribute('open'))dialog.close()}};
}
