import {clamp} from './level.js';
import {DT,tune} from './physics.js';
import {checkWallLook} from './motion.js';
import {viewport} from './viewport.js';
import {TouchMovement} from './touch-movement.js';
import {TouchLook} from './touch-look.js';
const $=id=>document.getElementById(id);
const coarse=()=>matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>1&&matchMedia('(hover: none)').matches;
const crouchKeys=['KeyC','ControlLeft','ControlRight'];
const pads=['jump','slide','leftJump'];
const bindings=['KeyW','KeyA','KeyS','KeyD',...crouchKeys,'Space','KeyP','KeyM','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyQ'];
export class Controls {
  constructor(page){
    this.page=page;
    this.canvas=$('world');
    this.keys=new Set();
    this.pointers={jump:new Set(),slide:new Set(),leftJump:new Set()};
    this.stick=new TouchMovement();
    this.touchLook=new TouchLook();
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
    $('stick').addEventListener('pointerdown',e=>this.point(e));
    document.addEventListener('pointermove',e=>this.move(e));
    for(const name of ['pointerup','pointercancel','lostpointercapture'])
      document.addEventListener(name,e=>this.up(e));
    for(const id of pads){
      $(id).addEventListener('pointerdown',e=>{
        if(!this.page.playable())return;
        e.preventDefault();e.stopPropagation();
        $(id).setPointerCapture(e.pointerId);
        this.pressPad(id,e);
      });
      $(id).addEventListener('contextmenu',e=>e.preventDefault());
    }
    window.addEventListener('blur',()=>this.sleep());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.sleep()});
  }
  pressPad(id,e){
    const action=id==='leftJump'?'jump':id;
    if(!this.pressed(action))this[action]=true;
    this.pointers[id].add(e.pointerId);
    $(id).classList.add('down');
    if(e.pointerType!=='touch'||id==='leftJump')return;
    const point=viewport.point(e);
    if(this.aimId===null)this.beginAim(e,point,true);
    if(id==='slide'){
      const r=$('jump').getBoundingClientRect();
      const target=viewport.point({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
      this.swipe={id:e.pointerId,start:point,last:point,target,radius:r.width/2};
    }
  }
  releasePad(id,pointer){
    const ids=this.pointers[id];
    if(ids.delete(pointer)&&!ids.size)$(id).classList.remove('down');
  }
  // Keep a slide-to-jump sweep out of camera motion. Pointer capture stays
  // with the original button even after the action switches to jump.
  slideToJump(e,point){
    const {start,target,last,radius}=this.swipe;
    const dx=target.x-start.x,dy=target.y-start.y;
    const x=point.x-start.x,y=point.y-start.y;
    const length=Math.hypot(dx,dy);
    const along=(dx*x+dy*y)/length,across=Math.abs(dx*y-dy*x)/length;
    // Low-rate touch events can skip right across the jump circle.
    const sx=point.x-last.x,sy=point.y-last.y;
    const nearest=clamp(((target.x-last.x)*sx+(target.y-last.y)*sy)/(sx*sx+sy*sy||1));
    this.swipe.last=point;
    if(Math.hypot(last.x+nearest*sx-target.x,last.y+nearest*sy-target.y)<=radius){
      this.swipe=null;
      this.releasePad('slide',e.pointerId);
      this.slideJump=!this.pressed('jump');
      this.pressPad('jump',e);
      if(this.aimId===e.pointerId)this.beginAim(e,point,true);
      return true;
    }
    if(along>=0&&across<=Math.max(6,along*.65)&&along<length){
      if(this.aimId===e.pointerId){this.px=point.x;this.py=point.y}
      return true;
    }
    if(Math.hypot(x,y)>10)this.swipe=null;
    return false;
  }
  // Keyboard aliases and fingers share one press edge until the last release.
  pressed(id){
    if(this.pointers[id].size||id==='jump'&&this.pointers.leftJump?.size)return true;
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
      const buttons=[...document.querySelectorAll('.choices button:not([hidden]),#characterBtn')];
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
    for(const id of pads){this.pointers[id].clear();$(id).classList.remove('down')}
    this.jump=this.slide=this.slideJump=this.focus=false;
    this.swipe=null;
    this.aimId=this.moveId=null;
    this.strafe=this.forward=0;
    this.stick.clear();
    this.renderLock();
    this.resetStick();
  }
  resetStick(){
    $('stick').style.left=$('stick').style.top='';$('knob').style.transform='';
    this.strafe=this.forward=0;
  }
  renderLock(){
    const {locked,progress}=this.stick;
    if(locked!==this.locked){
      this.locked=locked;
      $('runLock').hidden=!locked;
      $('stick').classList.toggle('locked',locked);
    }
    if(progress!==this.progress){
      this.progress=progress;
      $('stick').style.setProperty('--progress',progress+'turn');
    }
  }
  moveStick(x,y,begin){
    const stick=this.stick,el=$('stick');
    if(begin)stick.begin(x,y,el.clientWidth*.401);
    else stick.move(x,y);
    this.strafe=stick.strafe;this.forward=stick.forward;
    el.style.left=stick.ox-this.padLeft+'px';el.style.top=stick.oy-this.padTop+'px';
    $('knob').style.transform=`translate(${stick.dx}px,${stick.dy}px)`;
  }
  beginAim(e,{x,y}=viewport.point(e),fromButton=false){
    this.aimId=e.pointerId;this.px=x;this.py=y;
    if(e.pointerType==='touch')this.touchLook.begin(e.timeStamp,fromButton);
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
    if(finger&&(point.x<viewport.width*.46||e.currentTarget===$('stick'))&&this.moveId===null){
      this.moveId=e.pointerId;
      this.padLeft=$('touch').offsetLeft;this.padTop=$('touch').offsetTop;
      this.moveStick(point.x,point.y,true);
    }else if(this.aimId===null)this.beginAim(e,point);
  }
  look(dx,dy){
    const p=this.page.player,s=this.page.settings;
    if(p.mount)return;
    const rate=.00214*s.sens;
    p.yaw+=dx*rate;
    p.pitch=clamp(p.pitch-dy*rate*(s.invert?-1:1),-1.527,1.527);
    // A flick can cross the dead zone and return between physics steps.
    if(p.wall)checkWallLook(p.wall,p.yaw,p.pitch);
  }
  move(e){
    if(!this.page.playable())return;
    if(document.pointerLockElement===this.canvas){
      if(Math.abs(e.movementX)<700&&Math.abs(e.movementY)<700)this.look(e.movementX,e.movementY);
      return;
    }
    if(e.pointerId===this.swipe?.id&&this.slideToJump(e,viewport.point(e)))return;
    if(e.pointerId===this.moveId){
      const {x,y}=viewport.point(e);
      this.moveStick(x,y,false);
    }else if(e.pointerId===this.aimId){
      const {x,y}=viewport.point(e);
      if(e.pointerType==='touch')this.touchLook.move(x-this.px,y-this.py,e.timeStamp,viewport.width,this.page.player,this.page.settings);
      else this.look(x-this.px,y-this.py);
      this.px=x;this.py=y;
    }
  }
  up(e){
    if(e.button===2)this.focus=false;
    if(e.pointerId===this.swipe?.id){
      if(e.type==='pointerup')this.slideToJump(e,viewport.point(e));
      this.swipe=null;
    }
    if(this.moveId===e.pointerId){
      if(e.type==='pointerup')this.stick.end();else this.stick.clear();
      this.moveId=null;this.resetStick();this.renderLock();
    }
    if(this.aimId===e.pointerId)this.aimId=null;
    for(const id of pads)this.releasePad(id,e.pointerId);
  }
  read(){
    if(this.page.player.mount){
      this.jump=this.slide=this.slideJump=false;
      if(this.touch){this.stick.stop();this.renderLock()}
      return {};
    }
    const has=k=>this.keys.has(k);
    const turn=+has('ArrowRight') - +has('ArrowLeft');
    this.page.player.yaw+=turn*2.13*DT;
    const lateral=+has('KeyD')- +has('KeyA');
    const strafe=clamp(this.strafe+lateral,-1,1);
    const ahead=has('KeyW')||has('ArrowUp');
    const back=has('KeyS')||has('ArrowDown');
    // Hold the final slide step through takeoff so slide-jump physics apply.
    const p=this.page.player;
    const crouch=this.pressed('slide')||!!this.slide||!!(this.slideJump&&p.slide);
    // A keyboard on a touch-capable device still uses the desktop rules.
    const smartWall=this.touch&&!lateral&&!ahead&&!back&&this.page.settings.touchWallMode!=='classic';
    const f=this.touch?this.stick.step(DT,p,this.page.settings.autoRun,crouch,back,smartWall):this.forward;
    if(this.touch)this.renderLock();
    const forward=clamp(f+(+ahead- +back),-1,1);
    // If the entire sweep arrived between ticks, give a valid ground slide
    // its own step. Separate jump and crouch fingers still use normal priority.
    const slideFirst=!!(this.slideJump&&this.slide&&!p.slide&&p.ground&&forward>0&&p.speed>=tune.ground-1e-6);
    const data={forward,strafe,walk:has('KeyQ'),focus:this.focus,align:this.page.settings.wallAlign,
      jump:this.jump&&!slideFirst,hold:this.pressed('jump'),slide:this.slide,
      // A tap that starts and ends between physics samples still gets one step.
      crouch};
    if(smartWall)data.wallRun=this.stick.wallRun;
    this.slide=false;
    this.jump=this.slideJump=slideFirst;
    return data;
  }
}
