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

// The area's insets already exclude the phone and Toy safe areas.
// Editing and playing must use exactly the same bounds.
export function placePads(w,h,saved,leftJump,dpad=false){
  const base=Math.min(w,h),stack=w<500;
  const sizes={
    stick:dpad?clamp(base*.35,132,195):clamp(base*.23,92,155),jump:clamp(base*.207,94,150),
    slide:clamp(base*.154,72,116),leftJump:clamp(base*.17,68,110)
  };
  const placed={};
  for(const id of Object.keys(names)){
    if(id==='leftJump'&&!leftJump)continue;
    const spec=saved?.[id],scale=valid(spec?.size,100,70,145);
    const size=Math.min(sizes[id]*scale/100,Math.max(48,h-14),w*.42);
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
    let px=clamp(cx,edge,w-edge),py=clamp(cy,edge,h-edge);
    // Reflow crowded layouts on smaller devices or after a change of size.
    if(!free(px,py)){
      let best=Infinity;
      for(let dx=edge;dx<=w-edge;dx+=6)for(let dy=h-edge;dy>=edge;dy-=6){
        const cost=(dx-cx)**2+(dy-cy)**2;
        if(cost<best&&free(dx,dy)){px=dx;py=dy;best=cost}
      }
    }
    placed[id]={x:px,y:py,size,scale,opacity:valid(spec?.opacity,100,25,100)};
  }
  return placed;
}

// Move the editor or the in-game pause row around the pads, never vice versa.
// Untransformed offsets stay in game coordinates even in a rotated WebView.
function dockBar(area,bar,pads,selected){
  const w=area.clientWidth,h=area.clientHeight,bw=bar.offsetWidth,bh=bar.offsetHeight;
  const ox=bar.offsetLeft-(bar.parentElement===area?0:area.offsetLeft);
  const oy=bar.offsetTop-(bar.parentElement===area?0:area.offsetTop);
  const xs=[ox],ys=[oy];
  const boxes=Object.values(pads).map(p=>{
    const r=p.size/2+6;
    const left=Math.floor(p.x-r)-bw,right=Math.ceil(p.x+r);
    const top=Math.floor(p.y-r)-bh,bottom=Math.ceil(p.y+r);
    xs.push(left,right);ys.push(top,bottom);
    return {left,right,top,bottom,p};
  });
  // The nearest free position is at the original anchor or a pad edge.
  // If crowded, keep the selected pad visible ahead of the others.
  let best=Infinity,dx=0,dy=0;
  for(const cx of xs)for(const cy of ys){
    const x=clamp(cx,0,Math.max(0,w-bw)),y=clamp(cy,0,Math.max(0,h-bh));
    let cost=Math.hypot(x-ox,y-oy);
    for(const box of boxes){
      if(x>box.left&&x<box.right&&y>box.top&&y<box.bottom)
        cost+=(w+h)*(box.p===selected?boxes.length:1);
    }
    if(cost<best){best=cost;dx=x-ox;dy=y-oy}
  }
  bar.style.transform=dx||dy?`translate(${dx}px,${dy}px)`:'';
}

export const layoutEditor=`
  <div id="layoutArea" class="padArea">
    <div id="padPanel">
      <div class="layoutHead">
        <span>点空白处收起或展开面板</span>
        <button id="resetLayout">重置布局</button>
        <button data-do="close">完成</button>
      </div>
      <div class="layoutTools">
        <strong id="selectedPad"></strong>
        <label>大小<input type="range" id="padSize" min="70" max="145" step="5"><output></output></label>
        <label>透明度<input type="range" id="padOpacity" min="25" max="100" step="5"><output></output></label>
      </div>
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
    this.endDrag();
    this.area=area;
    this.collapsed=false;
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
  endDrag(){
    if(!this.drag)return;
    this.drag=null;
    this.storage.save(key,this.saved);
  }
  dockSkill(){
    if(this.area?.id!=='touch')return;
    const skill=this.area.parentElement.querySelector('#tagSkill');
    if(skill&&!skill.hidden)dockBar(this.area,skill,this.pads);
  }
  draw(keepPanel=false){
    const area=this.area;
    if(!area||!area.clientWidth||!area.clientHeight)return;
    const orientation=viewport.width>viewport.height?'landscape':'portrait';
    if(orientation!==this.orientation)this.endDrag();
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
    if(!editing){
      dockBar(area,area.parentElement.querySelector('#pauseBtnWrap'),this.pads);
      this.dockSkill();
      return;
    }
    const panel=area.querySelector('#padPanel');
    panel.hidden=this.collapsed||!!this.drag?.moved;
    if(panel.hidden)return;
    area.querySelector('#selectedPad').textContent=this.dpad&&this.selected==='stick'?'四向键':names[this.selected];
    const pad=this.pads[this.selected];
    for(const [id,value] of [['padSize',pad.scale],['padOpacity',pad.opacity]]){
      const input=area.querySelector('#'+id);
      input.value=value;input.nextElementSibling.textContent=value+'%';
    }
    if(!keepPanel)dockBar(area,panel,this.pads,pad);
  }
  change(delta,keepPanel=false){
    const side=this.orientation,id=this.selected,group=this.saved[side];
    this.saved[side]={...group,[id]:{...group?.[id],...delta}};
    this.draw(keepPanel);
  }
  edit(area){
    area.querySelector('#resetLayout').onclick=()=>this.reset();
    for(const [id,field] of [['padSize','size'],['padOpacity','opacity']]){
      const slider=area.querySelector('#'+id);
      // Don't move a slider out from under a finger while resizing a pad.
      slider.oninput=()=>this.change({[field]:+slider.value},true);
      slider.onchange=()=>{this.storage.save(key,this.saved);this.draw()};
    }
    area.onpointerdown=e=>{
      if(this.drag)return;
      if(e.target===area){
        this.collapsed=!this.collapsed;
        this.draw();
        return;
      }
      const pad=e.target.closest('[data-pad]');
      if(!pad)return;
      e.preventDefault();
      this.selected=pad.dataset.pad;
      const {x,y}=viewport.point(e),p=this.pads[this.selected];
      this.drag={id:e.pointerId,dx:x-p.x,dy:y-p.y};
      pad.setPointerCapture(e.pointerId);
      this.draw();
    };
    area.onpointermove=e=>{
      if(e.pointerId!==this.drag?.id)return;
      this.drag.moved=true;
      const {x,y}=viewport.point(e);
      this.change({x:clamp((x-this.drag.dx)/area.clientWidth),y:clamp((y-this.drag.dy)/area.clientHeight)});
    };
    area.onlostpointercapture=area.onpointerup=area.onpointercancel=e=>{
      if(e.pointerId!==this.drag?.id)return;
      this.endDrag();
      this.draw();
    };
  }
}
