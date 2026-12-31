import {installToySafeArea} from './toy-safe-area.js';

// The SDK exposes the same methods on the Web, where they reject. Prefer
// deviceType from the App. Older BiliApp WebViews may never send a snapshot.
export function installToyDisplay(host,display,fullscreen){
  if(!host.toy&&!host.toyReady)return ()=>{};
  const touch=host.matchMedia?.('(pointer: coarse)').matches||host.navigator?.maxTouchPoints>1;
  const legacy=touch&&/BiliApp|BiliHarmony/i.test(host.navigator?.userAgent);
  let sdk,state,refresh,mobile=false,requested=false,choice,frame,timeout;
  const wasHidden=fullscreen.hidden;
  function activate(){
    if(mobile)return;
    mobile=true;
    display.toyFullscreen=null;
    // The one menu toggle controls both native orientation and immersion.
    fullscreen.hidden=true;
    display.setLandscape(choice??true);
  }
  async function setImmersive(immersive){
    await sdk.setContainerMode({immersive});
    // Reuse the throttled snapshot reader if a notification is missing.
    if(state?.immersive!==immersive)refresh();
  }
  function desktop(){
    if(!sdk?.setContainerMode||host.document.hidden)return;
    // Keep the browser button until the host confirms native entry.
    if(state?.immersive||display.toyFullscreen){
      display.toyFullscreen={
        active:state.immersive,
        toggle:()=>setImmersive(!state.immersive)
      };
      display.syncFullscreen?.();
    }
    if(requested)return;
    requested=true;
    if(!state?.immersive&&!host.document.fullscreenElement&&!host.document.webkitFullscreenElement){
      setImmersive(true).catch(()=>{});
    }
  }
  async function orient(landscape){
    if(!mobile||!sdk?.setContainerMode||host.document.hidden)return;
    requested=true;
    const orientation=landscape?'landscape':'portrait';
    try{
      await sdk.setContainerMode({orientation,immersive:landscape});
    }catch{
      // Unsupported or rejected. Keep using the actual window dimensions.
    }
  }
  function start(){
    if(state?.deviceType==='desktop')return desktop();
    if(!mobile||!sdk||requested||host.document.hidden)return;
    if(choice===undefined&&state?.orientation==='landscape'&&state.immersive){
      requested=true;
      return;
    }
    orient(choice??true);
  }
  display.onToggle=landscape=>{
    choice=landscape;
    orient(landscape);
  };
  const dispose=installToySafeArea(host,{
    async connected(api,schedule){
      sdk=api;
      refresh=schedule;
      if(state)start();
      else if(legacy)timeout=setTimeout(start,300);
      else if(!touch&&api.setContainerMode&&api.isSupport){
        // Some bridges expose capability checks before sending device state.
        try{
          if(await api.isSupport('setContainerMode')&&sdk&&!state)desktop();
        }catch{}
      }
    },
    state(next){
      state=next;
      if(next.deviceType==='desktop'){
        if(mobile){
          mobile=false;
          fullscreen.hidden=wasHidden;
          display.setLandscape(choice??false);
        }
      }else{
        if(next.deviceType==='phone'||next.deviceType==='tablet'||(touch&&next.safeArea))activate();
        if(!mobile)return;
      }
      start();
      // Mode resolution isn't a success receipt. The actual WebView bounds
      // determine whether to keep the CSS turn or remove it after rotation.
      if(frame==null)frame=host.requestAnimationFrame(()=>{
        frame=null;
        display.sync();
      });
    },
    dispose(){
      clearTimeout(timeout);
      if(frame!=null)host.cancelAnimationFrame(frame);
      display.onToggle=null;
      display.toyFullscreen=null;
      sdk=null;
    }
  });
  if(legacy&&!state)activate();
  return dispose;
}
