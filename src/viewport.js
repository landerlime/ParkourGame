// The game can stay landscape inside a portrait WebView, including when
// orientation lock or an embedded player prevents the OS from rotating.
export const viewport={
  sideways:false,
  get width(){return this.sideways?innerHeight:innerWidth},
  get height(){return this.sideways?innerWidth:innerHeight},
  point({clientX,clientY}){
    // Inverse of the clockwise quarter turn around the screen's top right.
    return this.sideways?{x:clientY,y:this.height-clientX}:{x:clientX,y:clientY};
  }
};

// A CSS transform rotates the game, but the browser still evaluates media
// queries, viewport units and safe areas against the physical portrait screen.
export function sidewaysStyle(css){
  const edge={T:'R',R:'B',B:'L',L:'T'};
  return css
    .replace(/\((min|max)-(width|height):/g,(_,limit,axis)=>`(${limit}-${axis==='width'?'height':'width'}:`)
    .replace(/\((min|max)-aspect-ratio:(\d+)\/(\d+)\)/g,(_,limit,x,y)=>
      `(${limit==='min'?'max':'min'}-aspect-ratio:${y}/${x})`)
    .replace(/(\d*\.?\d+)v([wh])\b/g,(_,n,axis)=>`calc(${n} * var(--v${axis}))`)
    .replace(/var\(--safe([TRBL])\)/g,(_,side)=>`var(--safe${edge[side]})`);
}

// Some mobile browsers keep a native range's drag axis horizontal even
// though its rendered track has rotated. Drive that track in screen pixels.
function dragSidewaysRange(e){
  const el=e.target;
  if(!viewport.sideways||e.pointerType!=='touch'||el.type!=='range'||el.disabled)return;
  e.preventDefault();
  const {top,height}=el.getBoundingClientRect();
  const initial=el.value;
  el.setPointerCapture(e.pointerId);
  function move(event){
    if(event.pointerId!==e.pointerId)return;
    const t=clampRange((event.clientY-top-8)/Math.max(1,height-16));
    const previous=el.value;
    el.value=+el.min+t*(+el.max-+el.min);
    if(previous!==el.value)el.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function end(event){
    if(event.pointerId!==e.pointerId)return;
    el.removeEventListener('pointermove',move);
    el.removeEventListener('lostpointercapture',end);
    if(initial!==el.value)el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  el.addEventListener('pointermove',move);
  el.addEventListener('lostpointercapture',end);
  move(e);
}
const clampRange=t=>Math.max(0,Math.min(1,t));

export function bindViewport(button,controls,resize){
  let landscape=false;
  const normal=document.getElementById('normalStyle');
  const rotated=document.getElementById('sidewaysStyle');
  function update(){
    const sideways=landscape&&innerHeight>innerWidth;
    if(sideways){
      if(!rotated.textContent)rotated.textContent=sidewaysStyle(normal.textContent);
      const style=document.documentElement.style;
      style.setProperty('--vw',innerHeight/100+'px');
      style.setProperty('--vh',innerWidth/100+'px');
    }
    if(viewport.sideways!==sideways){
      controls.clear();
      viewport.sideways=sideways;
      document.body.classList.toggle('sideways',sideways);
      normal.media=sideways?'not all':'all';
      rotated.media=sideways?'all':'not all';
    }
    resize();
  }
  button.hidden=!controls.touch;
  button.onclick=()=>{
    landscape=!landscape;
    button.textContent=landscape?'退出横屏':'横屏游玩';
    update();
  };
  window.addEventListener('resize',update);
  window.addEventListener('pointerdown',dragSidewaysRange);
}
