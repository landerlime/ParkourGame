// Older WebViews render <dialog> as ordinary content. Keep the same buttons,
// focus and Escape behavior without relying on a native modal or backdrop.
export function prepareDialog(dialog){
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
