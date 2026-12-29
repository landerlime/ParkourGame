import {landingBand} from './motion.js';

const jump={priority:1,pattern:6};
const wall={priority:2,pattern:11};
const kick={priority:3,pattern:17};
const perfect={priority:3,pattern:[8,24,11]};
const landings=[5,9,15,22].map(pattern=>({priority:1,pattern}));

function contact(name,speed,p){
  if(name==='wall')return wall;
  if(name==='kick')return kick;
  if(name==='land'&&speed>0)return landings[landingBand(speed)];
  if(name==='jump'){
    const b=p?.bonus;
    return b?.kind==='chain'&&b.action==='jump'&&b.grade===1&&b.at===p.time?perfect:jump;
  }
}

export class TouchHaptics {
  constructor(device=globalThis.navigator,now=()=>performance.now()){
    this.device=device;
    this.now=now;
    this.supported=typeof device?.vibrate==='function';
    this.until=this.next=this.priority=0;
    this.pending=null;
  }
  event(name,speed,p){
    if(!this.supported)return;
    if(name==='fall'||name==='respawn')return this.stop();
    const pulse=contact(name,speed,p);
    if(!pulse||this.pending?.priority>=pulse.priority)return;
    // A frame can consume multiple physics steps. Give a buffered kick or
    // perfect hop precedence over its contact without waiting another frame.
    if(!this.pending)queueMicrotask(()=>this.flush());
    this.pending=pulse;
  }
  flush(){
    const pulse=this.pending;
    this.pending=null;
    if(!pulse)return;
    const now=this.now(),{pattern,priority}=pulse;
    if(now<this.next&&priority<=this.priority)return;
    this.next=now+75;
    this.priority=priority;
    if(this.vibrate(pattern))this.until=now+(Array.isArray(pattern)?pattern.reduce((a,b)=>a+b):pattern);
  }
  vibrate(pattern){
    try{return this.device.vibrate(pattern)!==false}
    catch{this.supported=false}
  }
  stop(){
    this.pending=null;
    if(this.supported&&this.until>this.now())this.vibrate(0);
    this.until=this.next=this.priority=0;
  }
}
