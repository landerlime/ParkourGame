import {clamp} from './level.js';
import {DT,tune} from './physics.js';
import {checkWallLook} from './motion.js';
import {viewport} from './viewport.js';
import {TouchMovement} from './touch-movement.js';
import {TouchLook} from './touch-look.js';
import {GyroLook} from './gyro-look.js';
import {defaultBindings} from './key-bindings.js';
import {GamepadInput} from './gamepad.js';
import {padMenu} from './gamepad-menu.js';
const $=id=>document.getElementById(id);
const coarse=()=>matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>1&&matchMedia('(hover: none)').matches;
const pads=['jump','slide','leftJump'];
function capturePointer(element,id){
  // Document-level listeners still work inside WebViews without capture.
  try{element.setPointerCapture?.(id)}catch{}
}
const withinMouseLimit=e=>Math.abs(e.movementX)<700&&Math.abs(e.movementY)<700;
function validLockedMove(e){
  if(withinMouseLimit(e))return true;
  // A fast flick can arrive as one large pointermove. Keep the spike
  // guard on each sample and apply the verified total only once.
  if(e.pointerType!=='mouse')return false;
  const samples=e.getCoalescedEvents?.();
  if(!samples||samples.length<2)return false;
  let dx=0,dy=0;
  for(const sample of samples){
    if(!withinMouseLimit(sample))return false;
    dx+=sample.movementX;
    dy+=sample.movementY;
  }
  return dx===e.movementX&&dy===e.movementY;
}

export class Controls {
  constructor(page,padSettings){
    this.page=page;
    this.canvas=$('world');
    this.keys=new Set();
    this.pointers={jump:new Set(),slide:new Set(),leftJump:new Set()};
    this.stick=new TouchMovement();
    this.pad=new GamepadInput(padSettings);
    this.usingPad=false;
    this.touchLook=new TouchLook();
    this.gyro=new GyroLook(window,status=>page.gyroChanged(status),
      (yaw,pitch)=>this.gyroTurn(yaw,pitch),page.settings.gyro);
    this.touch=coarse();
    this.clear();
    document.addEventListener('keydown',e=>{
      if(this.usingPad&&!e.repeat)this.usePad(false);
      this.down(e);
    });
    document.addEventListener('keyup',e=>this.keys.delete(e.code));
    // A desktop WebView may advertise a coarse pointer. Use the actual
    // mouse press before the start/resume click tries to lock the canvas.
    document.addEventListener('pointerdown',e=>{
      if(this.usingPad)this.usePad(false);
      if(this.touch&&e.pointerType==='mouse'&&e.button===0&&
         (e.target===this.canvas||!this.page.playable())&&this.aimId===null&&this.moveId===null){
        this.touch=false;
        this.page.setTouch();
      }
    },true);
    document.addEventListener('pointerlockchange',()=>{
      const held=document.pointerLockElement===this.canvas;
      if(held){
        if(!this.page.playable()){document.exitPointerLock?.();return}
        this.endLockAttempt();
        this.aimId=null;
        if(this.lockHinted)this.page.mouseLockHint(false);
        this.lockHinted=false;
      }else if(this.held&&this.page.playable())this.page.pause();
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
        capturePointer($(id),e.pointerId);
        this.pressPad(id,e);
      });
      $(id).addEventListener('contextmenu',e=>e.preventDefault());
    }
    window.addEventListener('blur',()=>{this.blurred=true;this.sleep()});
    window.addEventListener('focus',()=>{this.blurred=false;this.pad.nextScan=0});
    window.addEventListener('gamepadconnected',()=>{this.pad.nextScan=0});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.sleep()});
  }
  pressPad(id,e){
    const action=id==='leftJump'?'jump':id;
    if(!this.pressed(action))this[action]=true;
    this.pointers[id].add(e.pointerId);
    $(id).classList.add('down');
    if(e.pointerType!=='touch'||id==='leftJump')return;
    const point=viewport.point(e);
    this.trackAimTouch(e,point,true);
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
  get bindings(){return this.page.bindings??defaultBindings}
  // Keyboard and fingers share one press edge until the last release.
  pressed(id){
    if(this.pointers[id].size||id==='jump'&&this.pointers.leftJump?.size)return true;
    return this.keys.has(this.bindings[id])||!!this.pad?.[id];
  }
  usePad(active){
    if(this.usingPad===active)return;
    this.usingPad=active;
    if(active){
      this.endLockAttempt();
      if(this.lockHinted)this.page.mouseLockHint(false);
      this.lockHinted=false;
      if(this.touch){
        this.stick.clear();this.resetStick();this.renderLock();
        this.moveId=null;
      }
    }
    this.page.setTouch();
    if(active&&this.page.playable())this.page.padHint();
  }
  pollPad(now,host=navigator){
    if(document.hidden||this.blurred)return;
    const {pad,page}=this,connected=pad.index>=0;
    if(!pad.poll(now,host)){
      this.padMoving=false;
      if(connected&&this.usingPad){
        this.usePad(false);
        if(page.playable()||page.replay)page.pause();
      }
      page.padEditor?.update(now);
      return;
    }
    const moving=!!(pad.move.x||pad.move.y||pad.look.x||pad.look.y);
    if(pad.edge>=0||moving&&!this.padMoving)this.usePad(true);
    this.padMoving=moving;
    if(page.padEditor?.update(now)){
      pad.waitForCenter=true;
      return;
    }
    if(!page.playable()){
      // Let players test both dead zones without moving the focused setting.
      const dir=pad.navigation(now,!page.padEditor);
      if(pad.edge>=0||dir)padMenu(page,pad,dir);
      return;
    }
    if(page.frozen)return;
    const jump=this.pressed('jump'),slide=this.pressed('slide');
    const action=pad.run(now);
    if(!jump&&pad.jump)this.jump=true;
    if(!slide&&pad.slide)this.slide=true;
    if(action)page[action]();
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
    const b=this.bindings;
    if(k===b.checkpoint&&(this.page.playable()||this.page.modal==='pause')){
      e.preventDefault();
      if(!e.repeat)this.page.returnToCheckpoint();
      return;
    }
    if(k===b.restart&&(this.page.playable()||this.page.modal==='pause'||this.page.modal==='result')){
      e.preventDefault();
      if(!e.repeat)this.page.start();
      return;
    }
    if(this.page.modal){
      if(this.page.modal==='pause'&&k===b.pause){
        e.preventDefault();
        if(!e.repeat)this.page.resume();
      }
      return;
    }
    if(!this.page.playable())return;
    if(!Object.values(b).includes(k))return;
    e.preventDefault();
    if(e.repeat)return;
    if(k===b.pause){this.page.pause();return}
    if(k===b.mute){this.page.mute();return}
    if(k===b.jump&&!this.pressed('jump'))this.jump=true;
    if(k===b.slide&&!this.pressed('slide'))this.slide=true;
    this.keys.add(k);
  }
  lock() {
    this.canvas.focus({preventScroll:true});
    if(this.touch||this.usingPad||document.pointerLockElement===this.canvas)return;
    this.endLockAttempt();
    if(!this.canvas.requestPointerLock){this.fallback();return}
    // Some embedded clients silently ignore the request. Never retry
    // from a timer: a new lock needs a fresh user gesture.
    const attempt=this.lockTimer=setTimeout(()=>this.fallback(),1500);
    try {
      const req=this.canvas.requestPointerLock();
      req?.catch(()=>{if(this.lockTimer===attempt)this.fallback()});
    }catch{this.fallback()}
  }
  endLockAttempt(){
    clearTimeout(this.lockTimer);
    this.lockTimer=null;
  }
  unlock(){
    this.endLockAttempt();
    this.lockHinted=false;
    this.held=false;
    if(document.pointerLockElement===this.canvas)document.exitPointerLock?.();
    this.clear();
  }
  fallback(){
    this.endLockAttempt();
    if(this.lockHinted||this.touch||this.usingPad||!this.page.playable()||document.pointerLockElement===this.canvas)return;
    this.lockHinted=true;
    this.page.mouseLockHint(true);
  }
  clear(){
    this.pad?.clear();
    this.gyro.reset();
    this.keys.clear();
    for(const id of pads){this.pointers[id].clear();$(id).classList.remove('down')}
    this.jump=this.slide=this.slideJump=this.focus=false;
    this.swipe=null;
    this.aimId=this.moveId=null;
    this.aimTouches?.clear();
    this.strafe=this.forward=0;
    this.stick.clear();
    this.renderLock();
    this.resetStick();
  }
  resetStick(){
    $('stick').style.left=$('stick').style.top='';$('knob').style.transform='';
    if(this.stick.mode==='dpad')this.renderKeys();
    this.strafe=this.forward=0;
  }
  renderKeys(){
    const {forward,strafe,locked}=this.stick;
    const row=locked||forward>0?'u':forward<0?'d':'';
    const col=strafe<0?'l':strafe>0?'r':'';
    const el=$('stick');
    if(el.dataset.dir!==row+col)el.dataset.dir=row+col;
  }
  renderLock(){
    const {locked,progress}=this.stick;
    if(locked!==this.locked){
      this.locked=locked;
      $('runLock').hidden=!locked;
      $('stick').classList.toggle('locked',locked);
      if(this.stick.mode==='dpad')this.renderKeys();
    }
    if(progress!==this.progress){
      this.progress=progress;
      $('stick').style.setProperty('--progress',progress+'turn');
    }
  }
  moveStick(x,y,begin){
    const stick=this.stick,el=$('stick');
    if(begin){
      const mode=this.page.settings.touchMoveMode;
      if(mode==='floating'){
        this.padLeft=$('touch').offsetLeft;this.padTop=$('touch').offsetTop;
        stick.begin(x,y,el.clientWidth*.401,mode);
      }else{
        // Use the laid-out centre, including custom position, safe areas
        // and the optional quarter-turn in a vertical WebView.
        const rect=el.getBoundingClientRect();
        const center=viewport.point({clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});
        stick.begin(center.x,center.y,mode==='dpad'?rect.width/3:rect.width*.401,mode);
      }
    }
    stick.move(x,y);
    this.strafe=stick.strafe;this.forward=stick.forward;
    if(stick.mode==='dpad')return this.renderKeys();
    if(stick.mode==='floating'){
      el.style.left=stick.ox-this.padLeft+'px';el.style.top=stick.oy-this.padTop+'px';
    }
    $('knob').style.transform=`translate(${stick.dx}px,${stick.dy}px)`;
  }
  beginAim(e,{x,y}=viewport.point(e),fromButton=false){
    this.aimId=e.pointerId;this.px=x;this.py=y;
    if(e.pointerType==='touch')this.touchLook.begin(e.timeStamp,fromButton);
  }
  trackAimTouch(e,point,button=false){
    this.aimTouches??=new Map();
    this.aimTouches.set(e.pointerId,{point,button});
    this.pickAimTouch(e.timeStamp);
  }
  pickAimTouch(time){
    // Prefer the first dedicated swipe. Jump and slide can aim on their
    // own, but must not block a swipe that starts while a button is held.
    let next=null;
    for(const [id,touch] of this.aimTouches){
      if(next===null||!touch.button)next=id;
      if(!touch.button)break;
    }
    if(next===this.aimId)return;
    if(next===null){this.aimId=null;return}
    const {point,button}=this.aimTouches.get(next);
    this.beginAim({pointerId:next,pointerType:'touch',timeStamp:time},point,button);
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
      if(e.pointerType==='mouse'&&e.button===0)this.lock();
      if(document.pointerLockElement===this.canvas)return;
    }
    capturePointer(this.canvas,e.pointerId);
    const point=viewport.point(e);
    const onStick=e.currentTarget===$('stick');
    const floating=this.page.settings.touchMoveMode==='floating';
    if(finger&&onStick&&this.moveId!==null)return;
    if(finger&&(onStick||floating&&point.x<viewport.width*.46)&&this.moveId===null){
      this.moveId=e.pointerId;
      this.moveStick(point.x,point.y,true);
    }else if(finger)this.trackAimTouch(e,point);
    else if(this.aimId===null)this.beginAim(e,point);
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
  gyroTurn(yaw,pitch){
    const {player:p,settings:s}=this.page;
    if(!this.touch||!s.gyro||!this.page.playable()||this.page.frozen||p.mount||p.complete||p.respawning)return;
    p.yaw+=yaw*s.gyroSensX;
    p.pitch=clamp(p.pitch+pitch*s.gyroSensY*(s.invert?-1:1),-1.527,1.527);
    if(p.wall)checkWallLook(p.wall,p.yaw,p.pitch);
  }
  move(e){
    if(!this.page.playable())return;
    if(document.pointerLockElement===this.canvas){
      if(validLockedMove(e))this.look(e.movementX,e.movementY);
      return;
    }
    const point=viewport.point(e);
    const touch=this.aimTouches?.get(e.pointerId);
    // Track inactive fingers too. A handoff must never replay the distance
    // travelled by another finger, including a slide-to-jump sweep.
    if(touch)touch.point=point;
    if(e.pointerId===this.swipe?.id&&this.slideToJump(e,point))return;
    if(e.pointerId===this.moveId){
      this.moveStick(point.x,point.y,false);
    }else if(e.pointerId===this.aimId){
      if(e.pointerType==='mouse'&&e.buttons===0){this.aimId=null;return}
      const {x,y}=point;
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
    if(this.aimTouches?.delete(e.pointerId))this.pickAimTouch(e.timeStamp);
    else if(this.aimId===e.pointerId)this.aimId=null;
    for(const id of pads)this.releasePad(id,e.pointerId);
  }
  read(){
    if(this.page.player.mount){
      this.jump=this.slide=this.slideJump=false;
      if(this.touch){this.stick.stop();this.renderLock()}
      return {};
    }
    const has=k=>this.keys.has(k);
    const b=this.bindings;
    const pad=this.pad,p=this.page.player;
    const turn=+has(b.turnRight) - +has(b.turnLeft);
    p.yaw+=(turn*2.13+(pad?.yaw||0))*DT;
    if(pad?.yaw||pad?.pitch){
      p.pitch=clamp(p.pitch+pad.pitch*DT,-1.527,1.527);
      if(p.wall)checkWallLook(p.wall,p.yaw,p.pitch);
    }
    const lateral=+has(b.right)- +has(b.left);
    const strafe=clamp(this.strafe+lateral+(pad?.strafe||0),-1,1);
    const ahead=has(b.forward)||has(b.forwardAlt);
    const back=has(b.back)||has(b.backAlt);
    // Hold the final slide step through takeoff so slide-jump physics apply.
    const crouch=this.pressed('slide')||!!this.slide||!!(this.slideJump&&p.slide);
    // Physical inputs use the same wall rules on phones and desktops.
    const analog=!!(pad?.forward||pad?.strafe);
    const smartWall=this.touch&&!analog&&!lateral&&!ahead&&!back&&this.page.settings.touchWallMode!=='classic';
    const f=this.touch?this.stick.step(DT,p,this.page.settings.autoRun,crouch,back,smartWall):this.forward;
    if(this.touch)this.renderLock();
    const forward=clamp(f+(+ahead- +back)+(pad?.forward||0),-1,1);
    // If the entire sweep arrived between ticks, give a valid ground slide
    // its own step. Separate jump and crouch fingers still use normal priority.
    const slideFirst=!!(this.slideJump&&this.slide&&!p.slide&&p.ground&&forward>0&&p.speed>=tune.ground-1e-6);
    const walk=has(b.walk)||analog&&pad.walk&&!ahead&&!back&&!lateral&&!f&&!this.strafe;
    const data={forward,strafe,walk,focus:this.focus||!!pad?.focus,
      align:this.page.settings.wallAlign,disableClimbJump:this.page.settings.disableClimbJump,
      jump:this.jump&&!slideFirst,hold:this.pressed('jump'),slide:this.slide,
      // A tap that starts and ends between physics samples still gets one step.
      crouch};
    if(smartWall)data.wallRun=this.stick.wallRun;
    this.slide=false;
    this.jump=this.slideJump=slideFirst;
    return data;
  }
}
