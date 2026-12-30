import {smooth} from './level.js';
import {viewport} from './viewport.js';

// DeviceMotion rotationRate uses device X and Y in degrees per second.
// Rotate into the game's axes, including the CSS quarter turn in a locked WebView.
function screenAngle(host){
  const native=host.screen?.orientation?.angle??host.orientation??0;
  return (native+(viewport.sideways?90:0)+360)%360;
}

export class GyroLook {
  constructor(host,onStatus,turn,enabled=false){
    this.host=host;
    this.onStatus=onStatus;
    this.turn=turn;
    this.status=enabled?'ready':'off';
    this.active=false;
    this.request=0;
    this.motion=e=>this.sample(e);
  }
  async enable(){
    const id=++this.request;
    const Motion=this.host.DeviceMotionEvent;
    if(this.host.isSecureContext===false)return this.change('insecure');
    if(!Motion)return this.change('unavailable');
    // Some WebViews require this call in the original checkbox gesture.
    if(typeof Motion.requestPermission==='function'){
      this.change('requesting');
      let granted=false;
      try{granted=await Motion.requestPermission()==='granted'}catch{}
      if(id!==this.request)return;
      if(!granted)return this.change('denied');
    }
    this.change('checking');
  }
  disable(){
    this.request++;
    this.change('off');
  }
  change(status){
    this.status=status;
    this.connect();
    this.onStatus(status);
  }
  sync(active){
    if(this.active===active)return;
    this.active=active;
    this.connect();
  }
  reset(){
    this.last=null;
  }
  connect(){
    const host=this.host;
    host.removeEventListener('devicemotion',this.motion);
    if(this.timer!==undefined)host.clearTimeout(this.timer);
    this.reset();
    this.moving=0;
    this.received=false;
    if(this.status!=='checking'&&!(this.active&&this.status==='ready'))return;
    host.addEventListener('devicemotion',this.motion);
    // A grant alone doesn't guarantee that the embedding app forwards data.
    // Once playing, stationary (zero) readings are valid heartbeats.
    const check=()=>{
      if(this.status==='checking'||!this.received)return this.change('silent');
      this.received=false;
      this.timer=host.setTimeout(check,5000);
    };
    this.timer=host.setTimeout(check,5000);
  }
  sample({rotationRate,timeStamp}){
    const {alpha:x,beta:y}=rotationRate??{};
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(timeStamp)||
       Math.abs(x)>1080||Math.abs(y)>1080||this.host.document?.hidden){
      this.reset();
      return;
    }
    this.received=true;
    const speed=Math.hypot(x,y);
    if(this.status==='checking'){
      if(speed>1&&++this.moving>=2)this.change('ready');
      return;
    }
    const angle=screenAngle(this.host);
    const dt=(timeStamp-this.last)/1000;
    const fresh=this.last===null||angle!==this.angle;
    this.angle=angle;
    this.last=timeStamp;
    if(fresh||dt<=0||dt>.1||speed<=1)return;
    // Taper small rates to suppress sensor bias without delaying fast turns.
    const scale=dt*Math.PI/180*smooth(1,4,speed);
    let yaw=-y,pitch=x;
    if(angle===90){yaw=-x;pitch=-y}
    else if(angle===270){yaw=x;pitch=y}
    else if(angle===180){yaw=y;pitch=-x}
    this.turn(yaw*scale,pitch*scale);
  }
}
