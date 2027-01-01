// Geometry is in game-space CSS pixels. Only step() advances timers, so the
// behaviour is the same at different touch sampling and display rates.
const lockTime=.45,wallHold=.08;
const wallStart=.55,wallKeep=.30,smartHold=.10;
const wallDiagonalLimit=Math.tan(70*Math.PI/180);
export const moveModes={fixed:'固定摇杆',floating:'浮动摇杆',dpad:'四向键'};

// Measure in key widths. Leave a small overlap at each boundary so a
// resting thumb doesn't switch between two directions on successive samples.
function keyAxis(value,previous){
  const threshold=previous*value>0?.40:.5;
  return Math.abs(value)>=threshold?Math.sign(value):0;
}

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
  begin(x,y,radius,mode='fixed'){
    this.mode=mode;
    this.ox=x;this.oy=y;
    this.radius=radius;
    this.dx=this.dy=this.strafe=this.forward=0;
    this.tapToStop=this.locked;
  }
  move(x,y){
    const r=this.radius;
    if(!r)return;
    const dx=x-this.ox,dy=y-this.oy;
    if(this.mode==='dpad'){
      // Only the row opened by a forward/back press has diagonal keys.
      // Use keyboard-sized axes. projectInput normalises the combined speed.
      let forward=keyAxis(-dy/r,this.forward),side=keyAxis(dx/r,this.strafe);
      const openRow=this.locked?1:this.forward;
      if(forward&&side&&forward!==openRow){
        if(this.strafe)forward=0;
        else forward=side=0;
      }
      this.dx=side*r;this.dy=-forward*r;
      this.setAxes(forward,side);
      return;
    }
    const distance=Math.hypot(dx,dy);
    // Leave a little travel beyond the rim before moving the base. Even
    // after a long swipe the thumb can reverse without retracing its path.
    if(this.mode==='floating'&&distance>r*1.3){
      const trail=r*1.3/distance;
      this.ox=x-dx*trail;this.oy=y-dy*trail;
    }
    const scale=Math.max(r,distance),side=dx/scale,ahead=-dy/scale;
    this.dx=side*r;this.dy=-ahead*r;
    this.setAnalog(side,ahead);
  }
  // Physical sticks already have a calibrated radial dead zone. Share the
  // forward response and straight-line assist without adding another one.
  setAnalog(side,ahead,filtered=false){
    // Ease out of a narrow straight-ahead cone. Preserve diagonal angles
    // and full travel for pure sideways and backwards corrections.
    const dead=Math.max(filtered?0:.135,ahead*.22);
    const lateral=Math.abs(side)<=dead?0:side*Math.min(1,(Math.abs(side)-dead)/.12);
    const forward=!filtered&&Math.abs(ahead)<.1?0:ahead;
    const divisor=Math.max(Math.hypot(lateral,forward),1-.3*Math.min(1,Math.max(0,forward/.7)));
    this.setAxes(forward/divisor,lateral/divisor);
  }
  setAxes(forward,strafe){
    this.forward=forward;
    this.strafe=strafe;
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
      const side=player.wall?this.strafe*player.wall.side:Math.abs(this.strafe);
      // Keep forward diagonals through 70° from straight ahead. Measure the
      // thumb itself so auto-run cannot mask an intentional outward release.
      const outward=side<=-wallKeep&&-side>this.forward*wallDiagonalLimit+1e-6;
      if(crouch||forward<0||outward){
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
