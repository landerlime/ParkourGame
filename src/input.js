import {clamp} from './level.js';
import {DT} from './physics.js';
import {checkWallLook} from './motion.js';
import {viewport} from './viewport.js';
const $=id=>document.getElementById(id);
const coarse=()=>matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>1&&matchMedia('(hover: none)').matches;
const crouchKeys=['KeyC','ControlLeft','ControlRight'];
const bindings=['KeyW','KeyA','KeyS','KeyD',...crouchKeys,'Space','KeyP','KeyM','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyQ'];
export class Controls {
  constructor(page){
    this.page=page;
    this.canvas=$('world');
    this.keys=new Set();
    this.pointers={jump:new Set(),slide:new Set()};
    this.touch=coarse();
    this.clear();
    document.addEventListener('keydown',e=>this.down(e));
    document.addEventListener('keyup',e=>this.keys.delete(e.code));
    document.addEventListener('pointerlockchange',()=>{
      const held=document.pointerLockElement===this.canvas;
      if(!held && this.held && this.page.playable())this.page.pause();
      this.held=held;
    });
    document.addEventListener('pointerlockerror',()=>this.fallback());
    this.canvas.addEventListener('contextmenu',e=>e.preventDefault());
    this.canvas.addEventListener('pointerdown',e=>this.point(e));
    document.addEventListener('pointermove',e=>this.move(e));
    for(const name of ['pointerup','pointercancel','lostpointercapture'])
      document.addEventListener(name,e=>this.up(e));
    for(const id of ['jump','slide']){
      $(id).addEventListener('pointerdown',e=>{
        if(!this.page.playable())return;
        e.preventDefault();e.stopPropagation();
        $(id).setPointerCapture(e.pointerId);
        if(!this.pressed(id))this[id]=true;
        this.pointers[id].add(e.pointerId);
        // The thumb holding a jump can keep steering the camera.
        if(e.pointerType==='touch'&&this.aimId===null)this.beginAim(e);
        $(id).classList.add('down');
      });
      $(id).addEventListener('contextmenu',e=>e.preventDefault());
    }
    window.addEventListener('blur',()=>this.sleep());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.sleep()});
  }
  // Keyboard aliases and fingers share one press edge until the last release.
  pressed(id){
    if(this.pointers[id].size)return true;
    return id==='jump'?this.keys.has('Space'):crouchKeys.some(k=>this.keys.has(k));
  }
  sleep(){
    this.clear();
    if(this.page.playable()||this.page.replay)this.page.pause();
  }
  down(e){
    if(this.page.loading||e.metaKey||e.altKey)return;
    const k=e.code;
    if(k==='Escape'){
      e.preventDefault();
      if(!e.repeat)this.page.escape();
      return;
    }
    if(this.page.replay){this.page.replay.key(e);return}
    if(this.page.inMenu()&&(k==='ArrowLeft'||k==='ArrowRight')){
      e.preventDefault();
      if(!e.repeat){
        this.page.cycle(k==='ArrowRight'?1:-1);
        e.target.closest('#mapList')?.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      }
      return;
    }
    if(this.page.inMenu()&&(k==='ArrowDown'||k==='ArrowUp')){
      e.preventDefault();
      const buttons=[...document.querySelectorAll('.choices button:not([hidden])')];
      const index=buttons.indexOf(document.activeElement);
      buttons[index<0?0:(index+(k==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
      return;
    }
    if(this.page.inMenu() && (k==='Enter'||k==='Space') &&
       (!e.target.closest('button,input,select')||e.target.closest('#mapList button[aria-pressed=true]'))){
      e.preventDefault();
      if(!e.repeat)this.page.start();
      return;
    }
    if(k==='KeyR'&&(this.page.playable()||this.page.modal==='pause'||this.page.modal==='result')){
      e.preventDefault();
      if(!e.repeat)this.page.start();
      return;
    }
    if(this.page.modal){
      if(this.page.modal==='pause'&&k==='KeyP'&&!e.repeat)this.page.resume();
      return;
    }
    if(!this.page.playable())return;
    if(!bindings.includes(k))return;
    e.preventDefault();
    if(e.repeat)return;
    if(k==='KeyP'){this.page.pause();return}
    if(k==='KeyM'){this.page.mute();return}
    if(k==='Space'&&!this.pressed('jump'))this.jump=true;
    if(crouchKeys.includes(k)&&!this.pressed('slide'))this.slide=true;
    this.keys.add(k);
  }
  lock() {
    this.canvas.focus({preventScroll:true});
    if(this.touch || document.pointerLockElement===this.canvas)return;
    if(!this.canvas.requestPointerLock){this.fallback();return}
    try {
      const req=this.canvas.requestPointerLock();
      req?.catch(()=>this.fallback());
    }catch{this.fallback()}
  }
  unlock(){
    this.held=false;
    if(document.pointerLockElement===this.canvas)document.exitPointerLock?.();
    this.clear();
  }
  fallback(){
    if(this.page.playable()&&!this.touch)this.dragOnly=true;
  }
  clear(){
    this.keys.clear();
    this.pointers.jump.clear();this.pointers.slide.clear();
    this.jump=this.slide=this.focus=false;
    this.aimId=this.moveId=null;
    this.strafe=this.forward=0;
    $('jump').classList.remove('down');$('slide').classList.remove('down');
    this.resetStick();
  }
  resetStick(){
    $('stick').removeAttribute('style');$('knob').style.transform='';
    this.strafe=this.forward=0;
  }
  beginAim(e,{x,y}=viewport.point(e)){
    this.aimId=e.pointerId;this.px=x;this.py=y;
  }
  point(e) {
    if(!this.page.playable())return;
    const finger=e.pointerType==='touch';
    this.canvas.focus({preventScroll:true});
    if(finger||e.button!==0)e.preventDefault();
    if(finger&&!this.touch){this.touch=true;this.page.setTouch()}
    if(!finger){
      if(e.button===2){this.focus=true;return}
      if(document.pointerLockElement===this.canvas)return;
      if(!this.dragOnly)this.lock();
    }
    this.canvas.setPointerCapture(e.pointerId);
    const point=viewport.point(e);
    if(finger&&point.x<viewport.width*.46&&this.moveId===null){
      this.moveId=e.pointerId;this.ox=point.x;this.oy=point.y;
      const el=$('stick');this.radius=el.clientWidth*.401;
      el.style.left=this.ox+'px';el.style.top=this.oy+'px';el.style.transform='translate(-50%,-50%)';
    }else if(this.aimId===null)this.beginAim(e,point);
  }
  look(dx,dy,finger){
    const p=this.page.player,s=this.page.settings;
    if(p.mount)return;
    const rate=(finger?3.55/Math.max(460,viewport.width):.00214)*s.sens;
    p.yaw+=dx*rate;
    p.pitch=clamp(p.pitch-dy*rate*(s.invert?-1:1),-1.527,1.527);
    // A flick can cross the dead zone and return between physics steps.
    if(p.wall)checkWallLook(p.wall,p.yaw,p.pitch);
  }
  move(e){
    if(!this.page.playable())return;
    if(document.pointerLockElement===this.canvas){
      if(Math.abs(e.movementX)<700&&Math.abs(e.movementY)<700)this.look(e.movementX,e.movementY,false);
      return;
    }
    if(e.pointerId===this.moveId){
      const point=viewport.point(e),x=point.x-this.ox,y=point.y-this.oy;
      const r=Math.hypot(x,y),len=Math.max(this.radius,r);
      this.strafe=x/len;this.forward=-y/len;
      if(Math.abs(this.strafe)<.135)this.strafe=0;
      if(Math.abs(this.forward)<.1)this.forward=0;
      $('knob').style.transform=`translate(${x*this.radius/len}px,${y*this.radius/len}px)`;
    }else if(e.pointerId===this.aimId){
      const {x,y}=viewport.point(e);
      this.look(x-this.px,y-this.py,e.pointerType==='touch');
      this.px=x;this.py=y;
    }
  }
  up(e){
    if(e.button===2)this.focus=false;
    if(this.moveId===e.pointerId){this.moveId=null;this.resetStick()}
    if(this.aimId===e.pointerId)this.aimId=null;
    for(const k of ['jump','slide']){
      const ids=this.pointers[k];
      if(ids.delete(e.pointerId)&&!ids.size)$(k).classList.remove('down');
    }
  }
  read(){
    if(this.page.player.mount){
      this.jump=this.slide=false;
      return {};
    }
    const has=k=>this.keys.has(k);
    const turn=+has('ArrowRight') - +has('ArrowLeft');
    this.page.player.yaw+=turn*2.13*DT;
    const strafe=clamp(this.strafe+(+has('KeyD')- +has('KeyA')),-1,1);
    const forward=clamp(this.forward+(+(has('KeyW')||has('ArrowUp')) - +(has('KeyS')||has('ArrowDown'))),-1,1);
    const data={forward,strafe,walk:has('KeyQ'),focus:this.focus,align:this.page.settings.wallAlign,
      jump:this.jump,hold:this.pressed('jump'),slide:this.slide,
      // A tap that starts and ends between physics samples still gets one step.
      crouch:this.pressed('slide')||!!this.slide};
    this.jump=this.slide=false;
    return data;
  }
}
