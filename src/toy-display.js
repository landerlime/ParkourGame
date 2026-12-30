import {installToySafeArea} from './toy-safe-area.js';

// The SDK exposes the same methods on the Web, where they reject. Prefer
// deviceType from the App. Older BiliApp WebViews may never send a snapshot.
export function installToyDisplay(host,display,fullscreen){
  if(!host.toy&&!host.toyReady)return ()=>{};
  const touch=host.matchMedia?.('(pointer: coarse)').matches||host.navigator?.maxTouchPoints>1;
  const legacy=touch&&/BiliApp|BiliHarmony/i.test(host.navigator?.userAgent);
  let sdk,state,mobile=false,requested=false,choice,frame,timeout;
  const wasHidden=fullscreen.hidden;
  function activate(){
    if(mobile)return;
    mobile=true;
    // The one menu toggle controls both native orientation and immersion.
    fullscreen.hidden=true;
    display.setLandscape(choice??true);
  }
  async function request(landscape){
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
    if(!mobile||!sdk||requested||host.document.hidden)return;
    if(choice===undefined&&state?.orientation==='landscape'&&state.immersive){
      requested=true;
      return;
    }
    request(choice??true);
  }
  display.onToggle=landscape=>{
    choice=landscape;
    request(landscape);
  };
  const dispose=installToySafeArea(host,{
    connected(api){
      sdk=api;
      if(state)start();
      else if(legacy)timeout=setTimeout(start,300);
    },
    state(next){
      state=next;
      if(next.deviceType==='desktop'){
        if(mobile){
          mobile=false;
          fullscreen.hidden=wasHidden;
          display.setLandscape(choice??false);
        }
        return;
      }
      if(next.deviceType==='phone'||next.deviceType==='tablet'||(touch&&next.safeArea))activate();
      if(!mobile)return;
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
    }
  });
  if(legacy&&!state)activate();
  return dispose;
}
