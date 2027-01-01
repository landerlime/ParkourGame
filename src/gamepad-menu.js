// Use the existing UI controls so confirmation dialogs, locks and saved
// settings behave exactly as they do on mouse and touch.
function adjust(el,delta){
  if(el.type==='range'){
    if(delta>0)el.stepUp();else el.stepDown();
  }else if(el.tagName==='SELECT'){
    let i=el.selectedIndex+delta;
    while(el.options[i]?.disabled)i+=delta;
    if(!el.options[i])return;
    el.selectedIndex=i;
  }else return;
  el.dispatchEvent(new Event('input',{bubbles:true}));
  el.dispatchEvent(new Event('change',{bubbles:true}));
}
function focus(el){
  el.focus({preventScroll:true});
  if(el.closest('#dialog'))el.scrollIntoView({block:'nearest',inline:'nearest'});
}
export function padMenu(page,pad,dir){
  const e=pad.edges,back=e[1],confirm=e[0],pause=e[pad.settings.bindings.pause];
  const dx=dir==='left'?-1:dir==='right'?1:0;
  const dy=dir==='up'?-1:dir==='down'?1:0;
  if(page.replay){
    if(back)page.escape();
    else if(confirm||pause)page.replay.toggle();
    else if(dx)page.replay.seek(page.replay.position+5*dx);
    else if(e[3])page.replay.speed();
    return;
  }
  const prompt=document.querySelector('dialog[open]');
  if(back){
    if(prompt)prompt.querySelector('.followClose')?.click();
    else if(page.modal)page.escape();
    return;
  }
  const active=document.activeElement;
  if(!prompt&&page.modal==='pause'&&pause&&!confirm&&!dir)return page.resume();
  const home=!prompt&&page.inMenu();
  if(home&&dx)return page.cycle(dx);
  if(!home&&!page.modal&&!prompt)return;
  const root=prompt||document.getElementById('dialog');
  if(!prompt&&page.modal==='help'&&(e[4]||e[5]||dx&&active.matches('[data-input-tab]'))){
    const tabs=[...root.querySelectorAll('[data-input-tab]')];
    const i=tabs.findIndex(tab=>tab.getAttribute('aria-selected')==='true');
    const tab=tabs[(i+(dx|| (e[4]?-1:1))+tabs.length)%tabs.length];
    tab.click();focus(tab);return;
  }
  if(!dy&&!dx&&!confirm)return;
  const nodes=home?document.querySelectorAll('.choices button,#characterBtn,#watchBest'):
    root.querySelectorAll('button,input:not([type=color]),select,summary');
  const items=[...nodes].filter(el=>!el.disabled&&el.getClientRects().length&&el.getAttribute('aria-selected')!=='false');
  if(!items.length)return;
  const i=items.indexOf(active);
  if(dy){
    const next=i<0?(dy>0?0:items.length-1):(i+dy+items.length)%items.length;
    focus(items[next]);
  }else if(confirm){
    const el=items[i]||items[0];
    focus(el);el.click();
  }else if(dx&&i>=0)adjust(active,dx);
}
