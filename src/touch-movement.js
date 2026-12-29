// Geometry is in game-space CSS pixels. Only step() advances timers, so the
// behaviour is the same at different touch sampling and display rates.
const lockTime=.45,wallHold=.08;
const wallStart=.55,wallKeep=.30,smartHold=.10;

export class TouchMovement {
  constructor(){this.clear()}
  stop(){
    this.locked=this.tapToStop=false;
    this.wallRun=undefined;
    this.progress=this.grace=this.lastForward=0;
  }
  clear(){
    this.stop();
    this.ox=this.oy=0;
    this.end();
  }
  begin(x,y,radius){
    this.ox=x;this.oy=y;
    this.radius=radius;
    this.dx=this.dy=this.strafe=this.forward=0;
    this.tapToStop=this.locked;
  }
  move(x,y){
    const r=this.radius;
    if(!r)return;
    const dx=x-this.ox,dy=y-this.oy,distance=Math.hypot(dx,dy);
    // Leave a little travel beyond the rim before moving the base. Even
    // after a long swipe the thumb can reverse without retracing its path.
    if(distance>r*1.3){
      const trail=r*1.3/distance;
      this.ox=x-dx*trail;this.oy=y-dy*trail;
    }
    const scale=Math.max(r,distance),side=dx/scale,ahead=-dy/scale;
    this.dx=side*r;this.dy=-ahead*r;
    // Ease out of a narrow straight-ahead cone. Preserve diagonal angles
    // and full travel for pure sideways and backwards corrections.
    const dead=Math.max(.135,ahead*.22);
    const lateral=Math.abs(side)<=dead?0:side*Math.min(1,(Math.abs(side)-dead)/.12);
    const forward=Math.abs(ahead)<.1?0:ahead;
    const divisor=Math.max(Math.hypot(lateral,forward),1-.3*Math.min(1,Math.max(0,forward/.7)));
    this.forward=forward/divisor;
    this.strafe=lateral/divisor;
    if(this.forward||this.strafe)this.tapToStop=false;
    if(this.forward<0)this.stop();
  }
  end(){
    if(this.tapToStop)this.stop();
    this.radius=this.dx=this.dy=this.strafe=this.forward=0;
    if(!this.locked)this.progress=0;
  }
  step(dt,player,autoRun,crouch,back,smartWall=false){
    this.wallRun=undefined;
    if(back||player.respawning||player.mount||player.wall&&crouch){
      this.stop();
      return this.forward;
    }
    if(!autoRun&&this.locked)this.stop();
    if(!this.locked){
      const pushed=autoRun&&this.radius>0&&-this.dy>=.9*this.radius&&Math.abs(this.dx)<=.25*this.radius;
      this.progress=pushed?Math.min(1,this.progress+dt/lockTime):0;
      this.locked=this.progress>=1-1e-9;
      if(this.locked)this.progress=1;
    }
    const forward=this.locked?1:this.forward;
    if(smartWall){
      // Before contact the side trace checks which wall the thumb points at.
      // After contact use a lighter hold, but never buffer a push away.
      const side=player.wall?this.strafe*player.wall.side:Math.abs(this.strafe);
      if(crouch||forward<0||side<=-wallKeep){
        this.wallRun=false;
        this.grace=0;
      }else if(forward>0||side>=(player.wall?wallKeep:wallStart)){
        this.wallRun=true;
        this.grace=smartHold;
      }else if(player.wall&&this.grace>1e-8){
        this.wallRun=true;
        this.grace-=dt;
      }else this.grace=0;
      return forward;
    }
    // Only bridge a brief loss of touch input on an existing wall run.
    // A release off the wall must never start a new grab or delay braking.
    if(forward>0&&!crouch){
      this.lastForward=forward;
      this.grace=wallHold;
    }else if(!forward&&player.wall&&!crouch&&this.grace>0){
      this.grace-=dt;
      return this.lastForward;
    }else this.grace=0;
    return forward;
  }
}
