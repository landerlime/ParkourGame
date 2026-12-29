import {clamp,smooth} from './level.js';
import {checkWallLook} from './motion.js';

// A thumb can roll a few CSS pixels when pressing an action or catching
// a wall. Keep this allowance in screen space, independent of sensitivity.
const slop=5;

export class TouchLook {
  begin(time,fromButton=false){
    this.time=time;
    this.speed=null;
    this.button=fromButton;
    this.wall=null;
    this.restX=this.restY=0;
  }
  move(dx,dy,time,width,player,settings){
    if(player.mount)return;
    const span=Math.max(460,width);
    const dt=time-this.time;
    this.time=time;
    let gain=1;
    // Speeds are screen widths per second. Filter the gain only, never the
    // displacement, so releasing a finger stops the camera immediately.
    if(settings.touchAccel!==false&&dt>=1&&dt<=80){
      const speed=Math.min(2,1000*Math.hypot(dx,dy)/(span*dt));
      this.speed=this.speed===null?speed:this.speed+(speed-this.speed)*(1-Math.exp(-dt/18));
      gain=.8+1.1*smooth(.25,1.65,this.speed);
    }else this.speed=null;

    const wall=settings.wallAlign!==false&&!player.wall?.manual?player.wall:null;
    if(this.wall!==wall){
      this.wall=wall;
      this.restX=this.restY=0;
    }
    if(this.button||wall){
      const x=this.restX+dx,y=this.restY+dy;
      const radius=Math.hypot(x,y);
      if(radius<=slop){
        this.restX=x;this.restY=y;
        return;
      }
      // Consume only the excess. While wall assist is active the retained
      // offset absorbs a return to centre without a spurious reverse turn.
      this.restX=x*slop/radius;this.restY=y*slop/radius;
      dx=x-this.restX;dy=y-this.restY;
      this.button=false;
    }
    const rate=3.55*gain/span;
    player.yaw+=dx*rate*(settings.touchSensX??1);
    const pitch=dy*rate*(settings.touchSensY??.75)*(settings.invert?-1:1);
    player.pitch=clamp(player.pitch-pitch,-1.527,1.527);
    if(player.wall)checkWallLook(player.wall,player.yaw,player.pitch);
  }
}
