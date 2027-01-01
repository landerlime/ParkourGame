import {TouchMovement} from './touch-movement.js';

// Standard Gamepad button indices. UI navigation stays fixed when a run binding changes.
export const padActions={
  jump:'跳跃',slide:'下蹲 / 滑铲',focus:'按住不抓墙',
  checkpoint:'回到检查点',restart:'长按重开',pause:'暂停 / 继续',mute:'切换静音'
};
const buttons={jump:5,slide:4,focus:6,checkpoint:2,restart:3,pause:9,mute:8};
const names=['A','B','X','Y','LB','RB','LT','RT','View','Menu','L3','R3','↑','↓','←','→'];
const sony=['×','○','□','△','L1','R1','L2','R2','Share','Options'];
const slots=Object.keys(buttons);
const valid=i=>Number.isInteger(i)&&i>=0&&i<32&&i!==16;
export const padRanges={
  moveDead:['移动死区',15,0,45,1],lookDead:['视角死区',12,0,45,1],
  sensX:['水平灵敏度',100,10,300,5],sensY:['垂直灵敏度',80,10,300,5],
  trigger:['扳机阈值',30,5,95,5]
};
export function padSettings(saved){
  const options={bindings:{...buttons}};
  for(const [key,[,value,min,max,step]] of Object.entries(padRanges)){
    const n=saved?.[key];
    options[key]=Number.isInteger(n)&&n>=min&&n<=max&&(n-min)%step===0?n:value;
  }
  for(const key of ['invert','swap'])options[key]=saved?.[key]===true;
  for(const key of slots){
    const n=saved?.bindings?.[key];
    if(valid(n))options.bindings[key]=n;
  }
  if(new Set(Object.values(options.bindings)).size!==slots.length)options.bindings={...buttons};
  // Old profiles stored the entire layout even after a sensitivity change.
  // Move only untouched face buttons, never displacing a custom shoulder binding.
  if(saved?.bindings?.sprint!==undefined||saved?.autoSprint!==undefined){
    for(const [key,old] of [['jump',0],['slide',1]]){
      if(options.bindings[key]===old&&!Object.values(options.bindings).includes(buttons[key])){
        options.bindings[key]=buttons[key];
      }
    }
  }
  return options;
}
export function bindPad(bindings,slot,index){
  if(!slots.includes(slot)||!valid(index))return null;
  const other=slots.find(id=>bindings[id]===index&&id!==slot);
  if(other)bindings[other]=bindings[slot];
  bindings[slot]=index;
  return other||'';
}

// Rescale the whole annulus, not each axis: diagonals keep their angle.
// Reach full travel just before the gate so a worn stick can still slide.
function stick(out,axes,offset,dead,curve){
  const x=axes[offset]||0,y=axes[offset+1]||0;
  const r=Math.hypot(x,y),inner=dead/100;
  out.rawX=x;out.rawY=y;
  const t=r<=inner?0:Math.min(1,(r-inner)/(.95-inner));
  const k=t?(curve?t*(.4+.6*t):t)/r:0;
  out.x=x*k;out.y=y*k;
}
export class GamepadInput{
  constructor(saved){
    this.settings=padSettings(saved);
    this.index=-1;
    this.status='waiting';
    this.move={};this.look={};
    this.stick=new TouchMovement();
    this.down=new Uint8Array(32);
    this.edges=new Uint8Array(32);
    this.nextScan=0;
    this.direction='';
    this.clear();
  }
  label(index){
    if(this.raw)return '键 '+index;
    return (this.ps&&sony[index])||names[index]||'键 '+index;
  }
  key(action){return this.label(this.settings.bindings[action])}
  clear(){
    this.jump=this.slide=this.focus=false;
    this.restartAt=null;
    this.stick.clear();
    this.yaw=this.pitch=0;
    this.waitForCenter=this.index>=0&&!!this.directionHeld();
  }
  disconnect(status){
    this.index=-1;this.id='';
    this.status=status;
    this.direction='';this.edge=-1;
    this.down.fill(0);this.edges.fill(0);
    this.clear();
  }
  poll(now,host){
    if(this.index<0&&now<this.nextScan)return false;
    if(typeof host?.getGamepads!=='function'){
      this.nextScan=now+3000;
      if(this.status!=='missing')this.disconnect('missing');
      return false;
    }
    let devices;
    try{devices=host.getGamepads()}catch{
      this.nextScan=now+3000;
      if(this.status!=='blocked')this.disconnect('blocked');
      return false;
    }
    // Keep one controller for the entire session. Do not pass held keys from
    // another device through a disconnect on this same frame.
    let pad=this.index>=0?devices[this.index]:null;
    if(this.index<0)for(const device of devices)if(device&&device.connected!==false){pad=device;break}
    if(!pad||pad.connected===false||this.index>=0&&pad.id!==this.id){
      this.nextScan=now+250;
      if(this.status!=='waiting')this.disconnect('waiting');
      return false;
    }
    if(this.index<0){
      this.index=pad.index;this.id=pad.id;this.status='connected';
      this.raw=pad.mapping!=='standard';
      this.ps=/dualshock|dualsense|playstation|054c|^wireless controller/i.test(pad.id);
    }
    const s=this.settings;
    stick(this.move,pad.axes,s.swap?2:0,s.moveDead,false);
    stick(this.look,pad.axes,s.swap?0:2,s.lookDead,true);
    this.edge=-1;
    for(let i=0;i<this.down.length;i++){
      const b=pad.buttons[i];
      const trigger=(i===6||i===7)&&!this.raw;
      const held=!!b&&(trigger&&b.value!=null?b.value>=s.trigger/100:b.pressed||b.value>=.5);
      this.edges[i]=held&&!this.down[i]?1:0;
      this.down[i]=held?1:0;
      if(this.edges[i]&&this.edge===-1)this.edge=i;
    }
    return true;
  }
  // Snapshot once per animation frame. Edges are consumed by Controls.read
  // on the next physics step, including frames with no simulation tick.
  run(now){
    const {bindings:b,sensX,sensY,invert}=this.settings;
    this.stick.setAnalog(this.move.x,-this.move.y||0,true);
    const speed=Math.PI/100;
    this.yaw=this.look.x*speed*sensX;
    this.pitch=this.look.y*speed*sensY*(invert?1:-1);
    // Ignore buttons carried over from a menu until the next press.
    this.jump=!!(this.down[b.jump]&&(this.jump||this.edges[b.jump]));
    this.slide=!!(this.down[b.slide]&&(this.slide||this.edges[b.slide]));
    this.focus=!!(this.down[b.focus]&&(this.focus||this.edges[b.focus]));
    if(!this.down[b.restart])this.restartAt=null;
    else if(this.edges[b.restart])this.restartAt=now;
    if(this.edges[b.pause])return 'pause';
    if(this.edges[b.checkpoint])return 'returnToCheckpoint';
    if(this.edges[b.mute])return 'mute';
    if(this.restartAt!==null&&now-this.restartAt>=800){
      this.restartAt=null;
      return 'start';
    }
  }
  directionHeld(stick=true){
    const {x,y}=this.move,d=this.down;
    return d[12]?'up':d[13]?'down':d[14]?'left':d[15]?'right':
      !stick||Math.max(Math.abs(x),Math.abs(y))<.55?'':
      Math.abs(y)>=Math.abs(x)?(y<0?'up':'down'):(x<0?'left':'right');
  }
  navigation(now,stick=true){
    const direction=this.directionHeld(stick);
    if(this.waitForCenter&&direction)return;
    this.waitForCenter=false;
    const changed=direction!==this.direction;
    this.direction=direction;
    if(direction&&(changed||now>=this.repeatAt)){
      this.repeatAt=now+(changed?420:110);
      return direction;
    }
  }
}
