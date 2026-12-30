import {clamp} from './level.js';
import {viewport} from './viewport.js';

const names={stick:'摇杆',jump:'跳跃',slide:'滑铲',leftJump:'左手跳'};
const key='touch-layout';
const valid=(value,initial,min,max)=>Number.isFinite(value)?clamp(value,min,max):initial;
// One hit region keeps the same pointer as the thumb crosses the gaps.
const directionKeys=`<span class="directions" aria-hidden="true">${[
  ['ul',-45],['u',0],['ur',45],
  ['l',-90],['center',0],['r',90],
  ['dl',-135],['d',180],['dr',135]
].map(([dir,angle])=>`<i class="${dir}" style="--angle:${angle}deg"></i>`).join('')}</span>`;

// Keep the centres inside the usable area, clear of the editor and pause row.
// Both modes use the same geometry, including in a rotated Toy container.
export function placePads(w,h,saved,leftJump,dpad=false){
  const base=Math.min(w,h),stack=w<500;
  const sizes={
    stick:dpad?clamp(base*.35,132,195):clamp(base*.23,92,155),jump:clamp(base*.207,94,150),
    slide:clamp(base*.154,72,116),leftJump:clamp(base*.17,68,110)
  };
  const top=w<540?112:88,placed={};
  for(const id of Object.keys(names)){
    if(id==='leftJump'&&!leftJump)continue;
    const spec=saved?.[id],scale=valid(spec?.size,100,70,145);
    const size=Math.min(sizes[id]*scale/100,Math.max(48,h-top-14),w*.42);
    const r=size/2,edge=7+r;
    const right=w*.94;
    const defaults={
      stick:[w*.06+r,h*.92-r],
      jump:[right-r,stack?h*.95-sizes.slide-12-r:h*.86-r],
      slide:[right-r-(stack?0:(placed.jump?.size||sizes.jump)+12),h*.95-r],
      leftJump:[w*.07+r,h*.37]
    };
    const [x,y]=defaults[id];
    const cx=valid(spec?.x,x/w,0,1)*w,cy=valid(spec?.y,y/h,0,1)*h;
    const limitX=x=>clamp(x,edge,w-edge),limitY=y=>clamp(y,Math.min(top+r,h-edge),h-edge);
    const others=Object.values(placed);
    const free=(x,y)=>others.every(p=>{
      if(dpad&&p===placed.stick){
        // Reserve the corners even when their diagonal keys are hidden.
        const dx=Math.max(0,Math.abs(p.x-x)-p.size/2);
        const dy=Math.max(0,Math.abs(p.y-y)-p.size/2);
        return Math.hypot(dx,dy)>=r+6;
      }
      return Math.hypot(p.x-x,p.y-y)>=r+p.size/2+6;
    });
    let px=limitX(cx),py=limitY(cy);
    // Reflow crowded layouts on smaller devices or after a change of size.
    if(!free(px,py)){
      let best=Infinity;
      for(let dx=edge;dx<=w-edge;dx+=6)for(let dy=h-edge;dy>=limitY(0);dy-=6){
        const cost=(dx-cx)**2+(dy-cy)**2;
        if(cost<best&&free(dx,dy)){px=dx;py=dy;best=cost}
      }
    }
    placed[id]={x:px,y:py,size,scale,opacity:valid(spec?.opacity,100,25,100)};
  }
  return placed;
}

export const layoutEditor=`
  <div id="layoutArea" class="padArea">
    <div class="layoutHead">
      <span>拖动按键调整位置</span>
      <button id="resetLayout">重置布局</button>
      <button data-do="close">完成</button>
    </div>
    <div class="layoutTools">
      <strong id="selectedPad"></strong>
      <label>大小<input type="range" id="padSize" min="70" max="145" step="5"><output></output></label>
      <label>透明度<input type="range" id="padOpacity" min="25" max="100" step="5"><output></output></label>
    </div>
    ${Object.entries(names).map(([id,name])=>`<button data-pad="${id}" aria-label="${name}">${name}</button>`).join('')}
  </div>`;

export class TouchLayout {
  constructor(storage,settings){
    this.storage=storage;
    this.settings=settings;
    const saved=storage.read(key);
    this.saved={landscape:saved?.landscape,portrait:saved?.portrait};
    this.selected='jump';
    if(typeof ResizeObserver!=='undefined')this.observer=new ResizeObserver(()=>this.draw());
  }
  mount(area){
    this.observer?.disconnect();
    this.area=area;
    this.drag=null;
    if(!area)return;
    this.dpad=this.settings.touchMoveMode==='dpad';
    const stick=area.querySelector('[data-pad=stick]');
    stick.classList.toggle('dpad',this.dpad);
    if(this.dpad&&!stick.querySelector('.directions')){
      if(area.id==='layoutArea'){
        stick.textContent='';
        stick.setAttribute('aria-label','四向键');
      }
      stick.insertAdjacentHTML('beforeend',directionKeys);
    }
    if(area.id==='layoutArea')this.edit(area);
    this.observer?.observe(area);
    this.draw();
  }
  reset(all=false){
    if(all)this.saved={};
    else delete this.saved[this.orientation];
    this.storage.save(key,this.saved);
    this.draw();
  }
  draw(){
    const area=this.area;
    if(!area||!area.clientWidth||!area.clientHeight)return;
    const orientation=viewport.width>viewport.height?'landscape':'portrait';
    if(orientation!==this.orientation)this.drag=null;
    this.orientation=orientation;
    this.pads=placePads(area.clientWidth,area.clientHeight,this.saved[orientation],this.settings.leftJump,this.dpad);
    if(!this.pads[this.selected])this.selected='jump';
    const editing=area.id==='layoutArea';
    for(const el of area.querySelectorAll('[data-pad]')){
      const id=el.dataset.pad,p=this.pads[id];
      el.hidden=!p;
      if(!p)continue;
      el.style.setProperty('--padX',p.x+'px');
      el.style.setProperty('--padY',p.y+'px');
      el.style.width=p.size+'px';
      el.style.opacity=p.opacity/100;
      if(editing)el.setAttribute('aria-pressed',id===this.selected);
    }
    if(!editing)return;
    area.querySelector('#selectedPad').textContent=this.dpad&&this.selected==='stick'?'四向键':names[this.selected];
    const pad=this.pads[this.selected];
    for(const [id,value] of [['padSize',pad.scale],['padOpacity',pad.opacity]]){
      const input=area.querySelector('#'+id);
      input.value=value;input.nextElementSibling.textContent=value+'%';
    }
  }
  change(delta){
    const side=this.orientation,id=this.selected,group=this.saved[side];
    this.saved[side]={...group,[id]:{...group?.[id],...delta}};
    this.draw();
  }
  edit(area){
    const save=()=>this.storage.save(key,this.saved);
    area.querySelector('#resetLayout').onclick=()=>this.reset();
    for(const [id,field] of [['padSize','size'],['padOpacity','opacity']]){
      const slider=area.querySelector('#'+id);
      slider.oninput=()=>this.change({[field]:+slider.value});
      slider.onchange=save;
    }
    area.onpointerdown=e=>{
      const pad=e.target.closest('[data-pad]');
      if(!pad||this.drag)return;
      e.preventDefault();
      this.selected=pad.dataset.pad;
      const {x,y}=viewport.point(e),p=this.pads[this.selected];
      this.drag={id:e.pointerId,dx:x-p.x,dy:y-p.y};
      pad.setPointerCapture(e.pointerId);
      this.draw();
    };
    area.onpointermove=e=>{
      if(e.pointerId!==this.drag?.id)return;
      const {x,y}=viewport.point(e);
      this.change({x:clamp((x-this.drag.dx)/area.clientWidth),y:clamp((y-this.drag.dy)/area.clientHeight)});
    };
    area.onlostpointercapture=area.onpointerup=area.onpointercancel=e=>{
      if(e.pointerId!==this.drag?.id)return;
      this.drag=null;save();
    };
  }
}
