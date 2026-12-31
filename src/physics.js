import {clamp,smooth,nearby,heightAt,floorAt,spawnFloor,stations,FINISH,chapter,courseDistance,selectLevel} from './level.js';
import {laps,ringAngle,wrap,inStageGoal} from './maps/catalog.js';
import {contactFace,faceGap,onFace,faceDepth,probeFace} from './facets.js';
import {wallVelocity,wallCrest,wallTurnStep,hopGrade,turnRoll,landingBand,landingMotion} from './motion.js';
import {brakeToRest,integrateInput,projectInput} from './steering.js';

export const DT = 1/120;
export const respawnDelay=.36;
const climbBase=4,wallSink=4,wallSettle=1.5;
const transferDegrees=21.7;
export const tune = Object.freeze({
  radius: 0.31, height: 1.8, low: 0.93, step: 0.28,
  acceleration: 75, brake: 55, ground: 9.5, walk: 4.1, overspeedDrag: 5.2,
  turnFriction: 8, stopDecel: 15.36, backBrake: .8, airControl: .35, slideStrafe: .3,
  airAdjustThreshold: 1.8, airAdjustSpeed: 2, airAdjustAccel: 6, airAdjustBrake: 9, airAdjustDistance: 1,
  gravity: 25.9, jumpHeight: 1.8, wallJumpHeight: 1.8, coyote: .12, buffer: .16,
  chainWindow: .10, chainBoost: .85,
  rewardBuffer: .1, perfectPress: .034, boostRetention: .2, boostLimit: 10,
  dropSlideHeight: 4, dropSlideBuffer: .25,
  groundDecay: .8, hopDecay: .16, missedHopDecay: 1, wallDecayDelay: .35, wallDecay: .22,
  wallReach: 1.48, sideTrace: .75, frontTrace: .8, faceClimb: .85, wallOutward: Math.sin(Math.PI/3),
  wallSpan: 1.6, footReach: .25, wallHeight: 1.36, frontFacing: .76, climbHeight: 1.55,
  vaultHeight: 1.18, vaultDepth: 1.30,
  groundWallAngle: 8, groundWallDelay: .20,
  transferClimb: Math.cos(transferDegrees*Math.PI/180),
  reboundSpeed: 9, reboundHeight: 1.54, reboundLock: .35, wallRegrip: .20, wallLost: .2, wallCancel: .8,
  wallBuffer: .1, wallJumpGrace: .12,
  wallBase: 12, wallBoost: 1, climbRunTime: .60, wallReverse: Math.sin(2*Math.PI/180),
  wallLift: 2, wallSink, wallSettle, wallPlant: .012,
  kickCarry: .19, minKickAngle: 18.25, maxKickAngle: 21, maxKickAngleSpeed: 23,
  kickStrafeTime: .2, kickStrafe: .5,
  climbReach: 3.35, climbBase, climbTime: wallCrest(climbBase,wallSink,wallSettle),
  gripHeight: 1.74, climbSlipDrop: 18, slipTime: .5,
  vaultWindow: .29, perfectGap: .30, normalGap: .61, vaultLoss: 1.05,
  slideTime: 0.94, slideBoost: 2.2, slideHold: .35, slideCooldown: 1.03, slideDrag: 4.05, slideBrake: 14,
});
const R=tune.radius,plantClearance=.12,frontLipHeight=1.33;
const boostRetentionPerStep=Math.exp(-tune.groundDecay*DT);
const hopRetentionPerStep=Math.exp(-tune.hopDecay*DT);
const missedHopRetentionPerStep=Math.exp(-tune.missedHopDecay*DT);
const launchNormal=Math.sin(tune.groundWallAngle*Math.PI/180);
// When the climb cone shrinks, keep the side trace at least as long
// as it was at the old boundary. Otherwise it can end inside the player.
const sideReachAtClimb=tune.sideTrace*Math.sqrt(1-tune.faceClimb**2);
// Degrees from the tangent. Only the minimum changes with horizontal
// speed, so a steeper reflected shot keeps its full angle.
export function kickAngleFloor(speed){
  const u=smooth(tune.wallBase+tune.wallBoost,tune.maxKickAngleSpeed,speed);
  return tune.minKickAngle+(tune.maxKickAngle-tune.minKickAngle)*u;
}
// Use the climb-to-run cone for steering onto a perpendicular face too.
const aimedAlongWall=(along,into)=>along>=.72&&into>=-.48;
// Include both boundary angles even on bevels, where the dot can round up.
const acrossWall=dot=>Math.abs(dot)>launchNormal+1e-9;
export const minClimbAngle=5,maxClimbAngle=55;
export const climbAngleDefaults=Object.freeze({
  transferClimbAngle:transferDegrees,
  climbAngle:Math.round(Math.acos(tune.faceClimb)*1800/Math.PI)/10,
  runToClimbAngle:18.5
});
export function normalizeClimbAngle(key,value){
  return Number.isFinite(value)?Math.round(clamp(value,minClimbAngle,maxClimbAngle)*10)/10:climbAngleDefaults[key];
}
// The standing and movement tests must agree down to the edge of a lintel.
const contactRadius=R-.00001;
const ease=(a,b,k)=>a+(b-a)*(1-Math.exp(-k*DT));
const inside=(v,a,b,ext=0)=>v>a-ext && v<b+ext;
// Sample the leading edge of the capsule on slopes. Both the swept horizontal
// and vertical contact tests refer to this identical surface.
const surface=(o,x,z)=>{
  if(!o.slope)return o.top;
  const {side,y0,y1}=o.slope;
  const d=R*Math.sign(y1-y0);
  return heightAt(o,x+(side?d:0),z+(side?0:d));
};
const overlaps=(o,y,h,x,z)=>y<surface(o,x,z)-.0001&&y+h>o.base+.0001;
const footprint=(x,z,o,r=R)=>inside(x,o.x0,o.x1,r) && inside(z,o.z0,o.z1,r) &&
  (!o.cut||faceGap(o.cut,x,z)<r);
// Several boxes may form one flush wall. Match its plane, not just its
// side on screen (which swaps when the player turns around).
const facePosition=(body,axis,sign)=>body.cut?.face??body[axis+(sign>0?'0':'1')];
const sameFace=(w,body,ix,iz)=>w&&w.ix===ix&&w.iz===iz&&
  Math.abs(w.face-facePosition(body,w.axis,w.sign))<.08;

export class Runner {
  constructor(emit=()=>{}) {
    this.emit=emit;
    // Discoveries survive restarts and map changes. Only the flight is per run.
    this.foundCats=new Set();
    this.setClimbAngles();
    this.newRun();
  }
  setClimbAngles(settings=climbAngleDefaults){
    const normal=normalizeClimbAngle('climbAngle',settings.climbAngle);
    const transfer=normalizeClimbAngle('transferClimbAngle',settings.transferClimbAngle);
    // Keep the original, unrounded dot at the displayed 31.8° default.
    this.faceClimb=normal===climbAngleDefaults.climbAngle?tune.faceClimb:Math.cos(normal*Math.PI/180);
    this.transferClimb=Math.cos(transfer*Math.PI/180);
    this.runToClimb=Math.cos(normalizeClimbAngle('runToClimbAngle',settings.runToClimbAngle)*Math.PI/180);
  }
  facesForClimb(into,transfer){
    // Share one decision between the side and front probes, including bevels.
    if(!transfer&&this.faceClimb===tune.faceClimb)return into>tune.faceClimb;
    return into>=(transfer?this.transferClimb:this.faceClimb)-1e-9;
  }
  holdsClimb(into,grip){
    return grip.fromRun?into>=this.runToClimb-1e-9:this.facesForClimb(into,grip.transfer);
  }
  climbTransfer(o,dx,dz){
    return !!this.lostWall?.kicked&&!sameFace(this.lostWall,o,dx,dz);
  }
  newRun() {
    if(chapter.id==='loop'||chapter.id==='strand')selectLevel(chapter.id);
    this.lap=this.winding=0;this.circuitSign=1;
    this.cp=0;
    this.pinwheels=0;
    this.catAt=null;
    this.unranked=false;
    this.installed=chapter.pinwheels?.map(()=>-1);
    this.held=[];
    this.mount=null;
    this.carryAt=0;
    this.safe={x:0,y:0,z:0,yaw:chapter.startYaw??chapter.stages?.[0].yaw??0,body:spawnFloor};
    // Resolve the landing surfaces once, including platforms above another route.
    this.stageFloors=chapter.stages?.map(({x,y,z})=>floorAt(x,y,z));
    // Branches can be visited in any order. Each deck unlocks once per run.
    this.lockedCheckpoints=null;
    if(chapter.checkpoints){
      this.lockedCheckpoints=new Map();
      for(const {x,z,height,yaw} of Object.values(chapter.checkpoints)){
        const body=floorAt(x,height,z);
        if(!body||body===spawnFloor)continue;
        const y=surface(body,x,z);
        if(y>chapter.waterline&&this.hasClearance(x,z,y,tune.height))
          this.lockedCheckpoints.set(body,{x,y,z,yaw,body});
      }
    }
    this.time=this.falls=this.peak=this.travelled=0;
    this.plungeAt=null;
    this.started=this.complete=false;
    this.splits=[0];
    this.spawn();
  }
  spawn() {
    const s=this.safe;
    this.winding=s.winding||0;
    this.support=s.body;this.stableTime=0;
    this.x=s.x; this.y=s.y; this.z=s.z;
    this.vx=this.vy=this.vz=0; this.yaw=s.yaw;
    this.pitch=s.pitch??-.021;this.caught=null;this.rebound=0;this.scramble=this.dropWall=null;this.landed=0;this.jumpAge=2;
    this.ground=true; this.floor=s.y; this.low=false;
    this.bump=this.strike=0;this.fallPeak=s.y;
    this.bonus=null;this.jumped=this.chainReady=false;
    this.coyote=tune.coyote; this.buffer=this.assist=0;this.bufferedTouchJump=false;
    this.slide=this.cool=this.queuedSlide=0;this.slidDown=this.slideJump=false;
    this.crouchHeld=this.slideUsed=false;
    this.wall=this.lostWall=this.releasedClimb=null;
    this.wallTime=this.climbSpent=this.wallGrace=this.wallLock=this.blockedSide=0;
    this.vault=this.lastVault=this.vaultTop=null; this.carry=0; this.takeoff=0; this.blockGrab=false;
    this.stride=0; this.foot=0; this.stepPhase=this.climbPhase=0;
    this.roll=this.impact=this.impactV=this.kick=this.raise=this.lean=0;
    this.lastYaw=this.yaw;this.bank=this.turnRate=this.gait=this.running=this.slideView=0;
    this.landing=null;this.landingY=this.landingPitch=this.landingRoll=0;
    this.pressGrade=this.boost=this.contactSpeed=this.contactBoost=0;
    this.aimX=this.aimZ=this.airLimit=this.slideLimit=0;
    this.airAdjustLeft=null;
    this.eye=1.61;
    this.action='stand';
    this.respawning=0;
    this.approachingPool=false;
    this.airTime=0;this.groundLaunch=false;this.hopRetention=null;
  }
  get speed(){return Math.hypot(this.vx,this.vz)}
  get fromCatPier(){return this.unranked&&this.support===this.safe.body}
  get h(){return this.low ? tune.low:tune.height}
  get cameraLift(){
    // Use the deeper downward offset instead of adding two full impacts.
    const hit=this.landingY<0?Math.min(this.landingY,this.impact)+Math.max(0,this.impact):this.impact;
    return hit+Math.sin(this.gait*15)*.08*this.running;
  }
  // Give the view a velocity impulse, never a position discontinuity.
  // A takeoff immediately following a landing adds to the same spring.
  pulse(amplitude){
    this.impactV+=amplitude*Math.E*22;
  }
  updateView(align=true){
    const omega=22;
    const decay=Math.exp(-omega*DT),k=this.impactV+omega*this.impact;
    this.impact=(this.impact+k*DT)*decay;
    this.impactV=(this.impactV-omega*k*DT)*decay;
    const hit=this.landing;
    if(hit){
      hit.age+=DT;
      if(!this.ground)hit.gain*=Math.exp(-12*DT);
      if(!landingMotion(this,hit.band,hit.duck,hit.age,hit.gain))this.landing=null;
    }
    this.raise=ease(this.raise,0,18);
    const eyeTarget=this.slide>0?.65:this.low?.79:1.61;
    this.eye=this.slideJump?this.takeoffEye+(1.61-this.takeoffEye)*smooth(0,.15,this.jumpAge):
      ease(this.eye,eyeTarget,this.low?17.5:39);
    const running=(this.ground||this.wall)&&!this.low&&!this.vault;
    // The full ground stride was introducing a second apparent apex.
    // Preserve the lean and foot rhythm but let the wall arc drive height.
    const strength=this.wall ? .12*clamp(Math.abs(this.vy)/tune.wallLift) :
      running?Math.min(2,Math.hypot(this.speed,this.vy)/10):0;
    this.running=ease(this.running,strength,strength>this.running?14:20);
    this.gait=this.running>.001?this.gait+DT:0;
    this.slideView=ease(this.slideView,this.slide>0?1:0,10);
    // A late crouch at a lintel changes the capsule before the eyes finish
    // lowering. Keep the near plane, including head bob, below the lintel.
    if(this.low){
      for(const b of nearby(this.x,this.z,this.cp)){
        if(b.base>=this.y+this.h-.0001&&footprint(this.x,this.z,b)){
          this.eye=Math.min(this.eye,b.base-this.y-.12-Math.max(0,this.raise)-Math.max(0,this.cameraLift));
        }
      }
    }
    const dy=this.yaw-this.lastYaw;
    const yawStep=Math.atan2(Math.sin(dy),Math.cos(dy));
    if(this.wall)this.yaw+=wallTurnStep(this.wall,this.yaw,this.pitch,align,DT);
    this.lastYaw=this.yaw;
    this.turnRate=ease(this.turnRate,yawStep/DT,32);
    const look=turnRoll(this.turnRate*180/Math.PI/120,Math.hypot(this.speed,this.vy)/tune.ground);
    const tilt=this.wall?this.wall.side*Math.PI/12:0;
    this.bank=ease(this.bank,this.wall||this.scramble||this.vault?0:look*(this.slide?.8:1),7);
    this.roll=ease(this.roll,tilt,7);
    this.kick=ease(this.kick,0,9);
  }
  // Use the same fade and replay cut for a manual return and a fall.
  // Only a fall counts against the run's drop total.
  beginRespawn(plunge=false){
    if(this.complete||this.respawning>0||this.mount)return false;
    this.plungeAt=plunge?this.time:null;
    this.respawning=respawnDelay;
    return true;
  }
  returnToCheckpoint(){
    if(this.beginRespawn()&&!this.started){
      // Looking around at the start must not start the race clock.
      this.spawn();
      this.emit('respawn');
    }
  }
  recover(plunge=false) {
    if(!this.beginRespawn(plunge))return;
    ++this.falls;
    this.emit('fall');
  }
  hasClearance(x,z,y,h) {
    return !nearby(x,z,this.cp).some(o=>overlaps(o,y,h,x,z)&&footprint(x,z,o,contactRadius));
  }
  // Fixed-height launch. The half step compensates for semi-implicit gravity.
  launch(height=tune.jumpHeight,fromGround=false){
    this.groundLaunch=fromGround;
    this.jumpAge=0;this.jumped=true;this.chainReady=false;this.landed=this.queuedSlide=0;
    // Decide at takeoff, never after a collision or a midair reversal.
    const speed=this.speed;
    const adjust=fromGround&&this.ground&&!this.slideJump&&speed<tune.airAdjustThreshold;
    this.airAdjustLeft=adjust?tune.airAdjustDistance:null;
    this.airLimit=adjust?tune.airAdjustSpeed:Math.min(speed,tune.ground);
    this.vy=Math.sqrt(2*tune.gravity*height)+tune.gravity*DT*.5;
  }
  updateContact(){
    if(this.strike>0){
      this.strike-=DT;
      if(this.vault||this.scramble||this.wall||this.carry>0)this.strike=0;
      else if(this.strike<=0){
        this.bump=.38;this.emit('bump');
      }
    }
    this.bump=Math.max(0,this.bump-DT);
  }
  // Surface speed (a slide, slope or wall) is temporary. Only the part
  // earned by chaining can raise the next surface's base speed.
  addBoost(amount){
    this.boost=Math.min(tune.boostLimit,this.boost+amount);
  }
  decayBoost(speed,keep){
    this.boost=Math.min(Math.max(0,speed-tune.ground),this.boost*keep);
    if(this.boost<.001)this.boost=0;
  }
  decayAirSpeed(){
    // Only a side run leaves a lostWall. Touchdown clears it even when
    // the next jump is already buffered. Pay the full launch frame first.
    if(this.lostWall||this.jumpAge===0||this.fromCatPier&&this.jumped)return;
    const speed=this.speed;
    if(speed<=tune.ground){this.boost=0;return}
    // Both horizontal speed and the transferable bonus follow the same
    // curve. No late-flight penalty while a perfect hop is in progress.
    const keep=this.hopRetention??boostRetentionPerStep;
    const next=tune.ground+(speed-tune.ground)*keep;
    const k=next/speed;
    this.vx*=k;this.vz*=k;
    this.decayBoost(next,keep);
  }
  canRewardLanding(grade){
    return this.ground&&this.chainReady&&this.landed>0&&grade>1e-6&&
      this.contactSpeed>=tune.ground-1e-6&&this.speed>1e-6&&
      (grade===1||this.speed>=tune.ground-1e-6);
  }
  rewardLanding(action,grade){
    if(!this.canRewardLanding(grade))return false;
    // Both actions spend the same landing. Preserve the collision-limited
    // contact speed and earned boost through a brief turn or release of W.
    const speed=this.speed,peak=Math.max(speed,this.contactSpeed);
    const excess=clamp(peak-tune.ground,0,tune.boostLimit);
    const amount=grade*Math.max(tune.chainBoost,tune.boostRetention*excess);
    if(grade===1)this.boost=Math.max(this.boost,this.contactBoost);
    this.addBoost(amount);
    const k=((grade===1?peak:speed)+amount)/speed;
    this.vx*=k;this.vz*=k;
    this.chainReady=false;this.landed=0;
    this.bonus={kind:'chain',action,at:this.time,grade,amount};
    return true;
  }
  jump() {
    const wallKick=!!this.wall;
    if(this.wall){
      const w=this.wall;
      // Use the same near-parallel cone as a ground launch. Leaning
      // into the wall with a strafe must not cancel the push-off.
      const x=Math.sin(this.yaw),z=Math.cos(this.yaw);
      const into=x*w.ix+z*w.iz;
      const braced=into>=0||!acrossWall(into)||this.aimX*w.ix+this.aimZ*w.iz>0;
      const angle=kickAngleFloor(w.entry)*Math.PI/180;
      const kickNormal=Math.sin(angle);
      if(braced&&Math.abs(into)<kickNormal){
        const along=Math.sign(x*w.tx+z*w.tz)*Math.cos(angle);
        this.vx=w.entry*(along*w.tx-kickNormal*w.ix);
        this.vz=w.entry*(along*w.tz-kickNormal*w.iz);
      }else{
        const reflect=2*Math.max(0,into);
        this.vx=w.entry*(x-reflect*w.ix);
        this.vz=w.entry*(z-reflect*w.iz);
      }
      w.kicked=true;
      this.kick=-w.side*.045;
      this.detach(0);
      this.wallGrace=0;
      this.emit('kick');
    }else{
      const rewarded=this.rewardLanding('jump',this.pressGrade);
      // A late or partial hop keeps the faster decay through takeoff.
      if(rewarded||this.hopRetention)
        this.hopRetention=rewarded&&this.pressGrade===1?hopRetentionPerStep:missedHopRetentionPerStep;
      this.emit('jump');
    }
    this.slideJump=this.slide>0;
    this.takeoffEye=this.eye;
    if(this.fromCatPier&&this.ground&&!wallKick){
      // Use the ordinary jump arc. Aim its horizontal travel at the water
      // from wherever the player pressed jump, even with no run-up.
      const [x,y,z]=chapter.gate;
      const flight=Math.sqrt(2*tune.jumpHeight/tune.gravity)+Math.sqrt(2*(tune.jumpHeight+this.y-y)/tune.gravity);
      this.vx=(x-this.x)/flight;
      this.vz=(z-this.z)/flight;
    }
    this.launch(wallKick?tune.wallJumpHeight:tune.jumpHeight,!wallKick);this.takeoff=.89;this.slide=0;this.low=false;
    this.buffer=this.coyote=this.pressGrade=0;this.ground=false;
    this.pulse(this.slideJump?.012:.027);
  }
  wallHeight(b,axis,sign,needed){
    const top=surface(b,this.x,this.z);
    if(this.y+needed<=top)return true;
    if(this.y>=top||b.cut)return false;
    // Windows and decks split some continuous facades into stacked boxes.
    const edge=axis+(sign>0?'0':'1'),other=axis==='x'?'z':'x';
    return nearby(this.x,this.z,this.cp).some(c=>!c.cut&&
      Math.abs(c[edge]-b[edge])<.08&&inside(this[other],c[other+'0'],c[other+'1'])&&
      c.base<=top+.01&&surface(c,this.x,this.z)>=this.y+needed);
  }
  // A release belongs to the physical plane, including flush seams.
  // Turning around or tapping W in midair cannot move the deadline.
  waitingForRegrip(){
    return this.time-this.lostWall.releasedAt+1e-8<tune.wallRegrip;
  }
  // A front grip has no side-run speed or reward to resume, only its clock.
  releasedClimbTime(body,ix,iz){
    const grip=this.releasedClimb;
    return sameFace(grip,body,ix,iz)?this.time-grip.startedAt:0;
  }
  // A kick starts inside the side trace. Only the next physical contact
  // can plant on the launch plane again, even across a flush seam.
  touchesThisStep({gap,ix,iz}){
    const toward=this.vx*ix+this.vz*iz;
    return toward>=0&&gap<=R+toward*DT+1e-6;
  }
  findWall(strafe,climb=null){
    const fx=Math.sin(this.yaw),fz=Math.cos(this.yaw);
    let best=null,score=-Infinity;
    for(const body of nearby(this.x,this.z,this.cp)){
      const b=contactFace(body,this.x,this.z);
      if(b.loose)continue;
      if(this.y<b.base-tune.footReach||this.y>=surface(b,this.x,this.z))continue;
      if(climb&&b!==(climb.o||climb.body))continue;
      for(const axis of b.cut?['cut']:['x','z']){
        const hit=probeFace(b,axis,this,fx,fz,R-.002,tune.wallReach);
        if(!hit||hit.span<tune.wallSpan||hit.remaining<plantClearance)continue;
        const {other,face,sign,gap,ix,iz,tx,tz,side,along,into}=hit;
        if(climb&&(climb.dx!==ix||climb.dz!==iz))continue;
        const from=this.lostWall,same=sameFace(from,b,ix,iz);
        if(same&&from.kicked&&!this.touchesThisStep(hit))continue;
        const resume=!climb&&same&&!from.kicked&&from.releasedAt!=null;
        if(resume&&this.waitingForRegrip())continue;
        if(!this.wallHeight(b,axis,sign,resume ? .26 : climb ? .3 : tune.wallHeight))continue;
        // Trace from the view, not W+A / W+D. Pressing into a side wall
        // must not aim the runner up it or choose the opposite tangent.
        if(strafe*side<-.2||this.wallLock>0&&(!this.blockedSide||this.blockedSide===side))continue;
        let transfer=false;
        if(climb){
          // Wide climb angles overlap the normal turn-to-run threshold.
          if(!aimedAlongWall(along,into)||this.holdsClimb(into,climb))continue;
        }else{
          // Test the horizontal sightline against each wall's own normal.
          // Looking across a wall or jumping away should leave the jump intact.
          if(this.groundLaunch&&acrossWall(into))continue;
          // A side plant is a view and proximity test. Neither the previous
          // travel direction nor a large vertical velocity can veto it.
          transfer=!!from?.kicked&&!same;
          if(into < -tune.wallOutward||this.facesForClimb(into,transfer))continue;
          // The wide launch assist keeps the existing gaps jumpable. For
          // ordinary air contacts and same-side returns use a short side ray.
          const opposite=from&&from.side!==side&&this.vx*ix+this.vz*iz>0;
          const takeoff=!from&&this.jumpAge<.12&&into>=-.55;
          const reach=transfer?Math.max(tune.sideTrace,tune.frontTrace*into):
            into>tune.faceClimb?sideReachAtClimb:tune.sideTrace*along;
          const assisted=resume||this.jumped&&(transfer||along>.4)&&(takeoff||opposite);
          if(!assisted&&gap>reach)continue;
        }
        const rank=along-gap;
        if(rank<=score)continue;
        // At an inside corner each wall can be long enough yet the other
        // one blocks the first step. Reject that direction before attach()
        // can reset the arc, pay a bonus or kick the camera.
        if(!this.hasClearance(this.x+tx*plantClearance,this.z+tz*plantClearance,this.y,this.h))continue;
        score=rank;
        best={body:b,axis,other,sign,ix,iz,tx,tz,face,side,transfer,resume};
      }
    }
    return best;
  }
  attach(w){
    this.groundLaunch=false;
    // Turning sideways on a climb changes the lift, not the contact clock.
    const climbSpeed=this.scramble?Math.max(0,this.vy):
      this.vault?Math.min(this.speed,tune.wallBase):null;
    // Apply the initial side-run phase once. Turns and seams keep the clock.
    const resume=w.resume&&this.lostWall;
    if(resume)this.wallTime+=this.time-resume.releasedAt;
    else if(this.vault?.run)this.wallTime+=this.vault.time;
    else if(!this.scramble)this.wallTime=this.vault?.time??Math.max(tune.wallPlant,this.releasedClimbTime(w.body,w.ix,w.iz));
    const continued=this.scramble?.run||this.vault?.run;
    this.wall=w;this.wallGrace=this.coyote=this.carry=0;
    this.lostWall=null;this.wallLock=this.blockedSide=0;
    this.vault=this.scramble=this.dropWall=null;this.lean=0;
    this.caught=null;this.jumped=true;this.chainReady=false;
    const previous=resume||continued;
    w.at=previous?.at??this.time;
    if(climbSpeed!==null){
      // Carry the climb reading into motion along the face. A slip starts
      // at zero, so falling cannot become a horizontal speed bonus.
      w.entry=climbSpeed;
      w.climbRunLeft=tune.climbRunTime;
    }else if(resume){
      // Re-gripping shares the original delay and decay clock.
      w.entry=Math.min(this.speed,resume.entry);
      w.climbRunLeft=resume.climbRunLeft;
      w.decayFrom=resume.decayFrom;
      return;
    }else{
      w.entry=Math.max(tune.wallBase+this.boost,this.speed)+tune.wallBoost;
    }
    // The first tick past the delay only decays its unprotected fraction.
    w.decayFrom=this.time+tune.wallDecayDelay;
    this.vx=w.tx*w.entry;this.vz=w.tz*w.entry;
    // Returning through a climb keeps the original contact and reward.
    if(continued)return;
    this.addBoost(tune.wallBoost);
    if(climbSpeed===null){
      this.vy=clamp(this.vy,0,tune.wallLift);
      this.fallPeak=this.y;
      this.pulse(-.034);
    }
    this.bonus={kind:'wall',at:this.time,amount:tune.wallBoost};
    this.emit('wall');
  }
  detach(delay=tune.wallLost){
    this.blockedSide=delay?this.wall.side:0;this.wallLock=delay;
    this.lostWall=this.wall;
    this.wallGrace=tune.wallJumpGrace;this.wall=null;
  }
  // A concrete facade can consist of many boxes. Crossing a flush joint is
  // still the same run, with the same speed and vertical velocity.
  followFace(w){
    if(w.body.cut)return this.y>=w.body.base-tune.footReach&&this.y+.26<=w.body.top&&
      onFace(w.body.cut,this.x,this.z,.002);
    const edge=w.axis+(w.sign>0?'0':'1'),pos=this[w.other];
    const valid=(b,ext=.002)=>this.y>=b.base-tune.footReach&&inside(pos,b[w.other+'0'],b[w.other+'1'],ext)&&
      this.wallHeight(b,w.axis,w.sign,.26);
    if(valid(w.body)){w.wrapping=false;return true}
    if(w.wrapping&&valid(w.body,tune.sideTrace))return true;
    const next=nearby(this.x,this.z,this.cp).find(b=>!b.cut&&
      Math.abs(b[edge]-w.face)<.08&&valid(b));
    if(!next)return false;
    w.body=next;w.face=next[edge];w.wrapping=false;return true;
  }
  // Rotate the existing contact. Keep the plant clock, speed decay, lean,
  // look input and reward exactly as they were on the incoming face.
  turnFace(w,body,sign){
    const axis=w.other,other=w.axis;
    const ix=axis==='x'?sign:0,iz=axis==='z'?sign:0;
    Object.assign(w,{body,axis,other,sign,face:body[axis+(sign>0?'0':'1')],
      ix,iz,tx:-iz*w.side,tz:ix*w.side,transfer:false});
  }
  insideCorner(w){
    // Probe along the run, even when the view has already turned past 90°.
    const hit=this.frontObstacle(tune.wallReach-R,w.tx,w.tz);
    if(!hit||hit.axis!==w.other)return false;
    const {wall:b,axis,sign,distance}=hit;
    const a=w.axis,end=axis+(sign>0?'1':'0');
    const face=b[axis+(sign>0?'0':'1')];
    // The faces must really meet, and the new tangent must lead OUT of
    // the joint. A separate wall across a gap still needs a jump.
    if(hit.span<tune.wallSpan||this.y<b.base-tune.footReach||
       (face-w.body[end])*sign>.08||!inside(w.face,b[a+'0'],b[a+'1'],.08)||
       !this.hasClearance(this.x-w.ix*plantClearance,this.z-w.iz*plantClearance,this.y,this.h))return false;
    // Anticipate a small over-turn, but wait until within reach to turn.
    if(distance<=Math.max(tune.sideTrace-R,w.entry*DT))this.turnFace(w,b,sign);
    return true;
  }
  outsideCorner(w){
    const b=w.body,a=w.axis,axis=w.other,dir=w.tx||w.tz;
    const end=b[axis+(dir>0?'1':'0')],past=(this[axis]-end)*dir;
    if(past < -tune.wallReach||past>tune.sideTrace||
       b[a+'1']-b[a+'0']<tune.wallSpan||(w.face-this[a])*w.sign>tune.sideTrace)return false;
    // An exposed end has room for a step around the back. A flush seam
    // fails this test, so an uninterrupted facade keeps its usual controls.
    const out=end+dir*(R+.012),step=w.face+w.sign*plantClearance;
    const x=a==='x'?step:out,z=a==='x'?out:step;
    if(surface(b,x,z)<this.y+.26||!this.hasClearance(x,z,this.y,this.h))return false;
    // Clear the whole capsule before rotating. Bridge only the few steps
    // across the vertex; the ordinary axis sweeps still run on every step.
    if(past>=0)w.wrapping=true;
    if(past>=R)this.turnFace(w,b,-dir);
    return true;
  }
  // Touch can request a side run without adding forward motion or climbing.
  wallStep(forward,strafe,run=forward>0){
    // Check the last eligible tick before counting down. Restore the face
    // only for the kick, including its usual turn and push-off rules.
    if(this.wallGrace>0){
      if(!this.wall&&this.buffer>0&&!this.blockGrab&&this.carry<=0)this.wall=this.lostWall;
      this.wallGrace-=DT;
      // A partial step left over must not extend 120 ms to 125 ms.
      if(this.wallGrace<DT-1e-8)this.wallGrace=0;
    }
    if(this.wall&&run){
      const w=this.wall,fx=Math.sin(this.yaw),fz=Math.cos(this.yaw);
      const along=fx*w.tx+fz*w.tz,into=fx*w.ix+fz*w.iz;
      const turning=!this.blockGrab&&!this.buffer&&!w.body.cut&&
        aimedAlongWall(Math.abs(into),along)&&(into<0?this.insideCorner(w):this.outsideCorner(w));
      // A wide turn setting may already contain the initial side plant.
      // Wait for an inward look, keeping it through the approach to the face.
      if(turning||forward<=0||into<this.runToClimb-1e-9)w.turnIn=false;
      else if(!w.turnIn){
        const previous=Math.sin(this.lastYaw)*w.ix+Math.cos(this.lastYaw)*w.iz;
        w.turnIn=into>previous+1e-9;
      }
      // Away from corners, keep the last heading within two degrees of
      // either normal so a small mouse movement cannot flicker the side.
      if(!turning&&along < -tune.wallReverse){
        w.tx=-w.tx;w.tz=-w.tz;w.side=-w.side;
      }
    }
    if(this.wall&&this.buffer>0&&!this.blockGrab){this.jump();return}
    if(this.blockGrab||this.ground||this.low||this.carry>0&&this.rebound>0||this.scramble||
       !run){
      if(this.wall){
        if(!run&&forward>=0&&!this.blockGrab){
          this.wall.releasedAt=this.time;
          this.detach(0);
        }else this.detach(tune.wallCancel);
      }
      return;
    }
    if(!this.wall){
      if(this.dropWall)return;
      const face=this.findWall(strafe);
      if(forward>0&&!this.groundLaunch&&this.catchClimb())return;
      if(!face)return;
      this.attach(face);
      if(this.buffer>0&&this.buffer>=tune.buffer-tune.wallBuffer-1e-8){this.jump();return}
      this.buffer=0;
    }else if(forward>0&&this.catchClimb()){
      // A blocking wall ahead can stop the run. Keep the vertical clock.
      if(this.scramble.run)this.scrambleStep(forward);
      return;
    }
    const w=this.wall;
    const gap=w.body.cut?faceGap(w.body.cut,this.x,this.z):(w.face-this[w.axis])*w.sign;
    if(gap>1.74||!this.followFace(w)){
      // Running off an edge leaves the next same-side wall available.
      this.detach(0);return;
    }
    // A lip already within hand reach has no vertical section left to climb.
    // Leave the side run available for a kick instead of forcing a pull-over.
    if(w.turnIn&&!w.wrapping&&gap<=tune.frontTrace&&surface(w.body,this.x,this.z)-this.y>tune.gripHeight){
      // Change the grip on the supporting face, spending exactly one tick
      // of the same ascent curve. The run's contact bonus stays spent.
      this.beginAscent(w.body,w.ix,w.iz,w.transfer,true);
      this.scrambleStep(forward);
      return;
    }
    this.wallTime+=DT;
    // First plant lifts the runner, then grip fades. Wall time carries
    // across joints, so an uninterrupted wall can't reset the lift.
    this.vy=wallVelocity(this.wallTime,tune.wallLift,tune.wallSink,tune.wallSettle);
    const dt=this.time-w.decayFrom;
    if(w.climbRunLeft>0){
      // Quadratic ease-out in active wall-running time. W release pauses
      // the ramp; a turn or a flush seam keeps its remaining duration.
      const left=w.climbRunLeft;
      w.climbRunLeft=left<=DT+1e-8?0:left-DT;
      w.entry=tune.wallBase-(tune.wallBase-w.entry)*(w.climbRunLeft/left)**2;
      // The 0.6 s climb transition already spans the initial hold.
      w.decayFrom=this.time;
    }else if(dt>0){
      w.entry-=Math.max(0,w.entry-tune.ground)*(1-Math.exp(-tune.wallDecay*dt));
      w.decayFrom=this.time;
      this.boost=Math.min(this.boost,Math.max(0,w.entry-tune.wallBase));
    }
    this.vx=w.tx*w.entry;this.vz=w.tz*w.entry;
    // Lateral adhesion is a contact correction, never part of the speed prize.
    w.pull=clamp((gap-R-.012)*16,-4,7)*w.sign;
  }
  // All maps need the current support for slopes and slides. Maps with
  // authored restart areas don't record arbitrary landings as safe spots.
  remember(floor){
    if(floor!==this.support){
      this.support=floor;
      this.stableTime=0;
    }
    if(this.lockedCheckpoints){
      const point=this.lockedCheckpoints.get(floor);
      if(point){
        this.lockedCheckpoints.delete(floor);
        this.safe=point;
        this.emit('save');
      }
      return;
    }
    if(chapter.stages||chapter.pinwheels||this.low||floor.width<1.5||floor.depth<1.9)return;
    this.stableTime+=DT;
    if(this.stableTime<.09 || (this.safe.body===floor&&Math.hypot(this.x-this.safe.x,this.z-this.safe.z)<16))return;
    const x=clamp(this.x,floor.x0+.72,floor.x1-.72);
    const z=clamp(this.z,floor.z0+.95,floor.z1-.95);
    // Moving away from the square edges can cross a mitre's open edge.
    if(floor.cut&&faceGap(floor.cut,x,z)>-R)return;
    const y=surface(floor,x,z);
    if(!this.hasClearance(x,z,y,tune.height))return;
    this.safe={x,z,y,yaw:this.yaw,body:floor};
    if(chapter.id==='loop')this.safe.winding=this.winding+wrap(ringAngle(x,z)-ringAngle(this.x,this.z));
    this.emit('save');
  }

  // A front kick is available even on a wall that has no reachable lip.
  pushOff(dx,dz,amount=tune.reboundSpeed) {
    this.vault=this.scramble=this.wall=this.dropWall=null;
    this.wallLock=tune.reboundLock;this.blockedSide=0;
    this.buffer=this.wallGrace=this.coyote=0;this.takeoff=.63;
    const along=(this.vz*dx-this.vx*dz)*.74;
    this.vx=-dx*amount-dz*along;this.vz=-dz*amount+dx*along;
    this.launch(tune.reboundHeight);this.carry=tune.kickCarry;this.lean=0;
    this.rebound=.38;this.jumpAge=0;this.emit('kick');
  }
  // A vault needs a low lip, a narrow section AND room beyond the lip.
  // The next riser of a staircase occupies that space, unlike a rail.
  isVaultLip(o,ix,iz,height,distance=0){
    if(height<=0||height>=tune.vaultHeight)return false;
    const depth=faceDepth(o,o.cut?'cut':ix?'x':'z');
    if(depth>tune.vaultDepth)return false;
    const end=distance+Math.min(2.04,depth+.86);
    // An adjoining slab at the same height makes this a wide ledge too.
    const drop=Math.min(height,tune.step);
    return this.hasClearance(this.x+ix*end,this.z+iz*end,this.y+height-drop,tune.height+.09+drop);
  }
  frontObstacle(reach=.24,fx=Math.sin(this.yaw),fz=Math.cos(this.yaw),climbMinHeight=null,lowGrab=false){
    const minHeight=lowGrab?tune.step:Math.min(frontLipHeight,climbMinHeight??frontLipHeight);
    let best=null;
    for(const body of nearby(this.x,this.z,this.cp)){
      const o=contactFace(body,this.x,this.z);
      if(o.loose||o.base>this.y+1.25)continue;
      // Beyond 45° the wall normal need not be the dominant view axis.
      // probeFace also checks that the player projects onto the face itself.
      const axis=o.cut?'cut':this.x<o.x0||this.x>o.x1?'x':'z';
      const hit=probeFace(o,axis,this,fx,fz,R-.001,R+reach);
      if(!hit)continue;
      const oblique=hit.into<tune.frontFacing;
      if(oblique&&(climbMinHeight===null||!this.facesForClimb(hit.into,this.climbTransfer(o,hit.ix,hit.iz))))continue;
      if(this.lostWall?.kicked&&sameFace(this.lostWall,o,hit.ix,hit.iz)&&!this.touchesThisStep(hit))continue;
      const height=surface(o,this.x,this.z)-this.y;
      // Use the same handhold window on a fast descent, without widening vaults.
      if(height<=(this.ground?tune.step:.001)||oblique&&height<=climbMinHeight)continue;
      const short=this.isVaultLip(o,hit.ix,hit.iz,height,hit.gap-R);
      if(short?oblique:height<minHeight)continue;
      reach=hit.gap-R;
      best={...hit,wall:o,distance:reach,height,short};
    }
    return best;
  }
  // A fresh press can plant both hands even from a standstill.
  grabFront(forward){
    if(this.low||this.blockGrab||this.wall||this.wallGrace>0||this.wallLock>0||this.carry>0||this.rebound>0||this.vy< -7.9)return false;
    const fx=Math.sin(this.yaw),fz=Math.cos(this.yaw);
    if(this.aimX*fx+this.aimZ*fz<-.2)return false;
    const face=this.frontObstacle(.24,fx,fz,tune.climbHeight,this.ground&&forward>0);
    if(!face)return false;
    const {wall,axis,sign,distance,ix,iz}=face;
    if(wall===this.caught)return false;
    if(face.height>tune.gripHeight&&(this.climbSpent>0||this.releasedClimbTime(wall,ix,iz)>0))return false;
    // A front trace is always outside the launch cone. Give W + jump
    // priority over a standing climb, but keep reachable ledges and rails.
    if(this.ground&&forward>0&&face.height>tune.climbReach)return false;
    const fromX=this.x,fromZ=this.z;
    this.x+=ix*distance;this.z+=iz*distance;
    if(this.hasClearance(this.x,this.z,this.y,tune.height)&&this.startClimb(wall,axis,sign,true))return true;
    this.x=fromX;this.z=fromZ;
    return false;
  }
  // Automatic contact is for a tall face in mid-air. Rails and low lips
  // still require a jump. A player can steer into a climb even on descent.
  catchClimb(){
    if(this.wallLock>0||this.carry>0||this.rebound>0||this.dropWall)return false;
    // A fast descent can cross the entire handhold window in one tick.
    // Catch at the current height if the next step would put the lip out of reach.
    const fall=Math.max(0,tune.gravity*DT-this.vy)*DT;
    const minHeight=Math.min(tune.climbHeight,tune.gripHeight-fall);
    const face=this.frontObstacle(tune.frontTrace-R,Math.sin(this.yaw),Math.cos(this.yaw),minHeight);
    if(!face||face.short)return false;
    const {wall:o,ix:dx,iz:dz,into:facing,height:dy}=face;
    const transfer=this.climbTransfer(o,dx,dz);
    if(!this.facesForClimb(facing,transfer)||face.distance>tune.frontTrace*facing-R)return false;
    // This probe handles a blocking wall ahead. Turning into the supporting
    // face uses its own angle and the active contact in wallStep.
    if(this.wall&&this.wall.tx*dx+this.wall.tz*dz<.99)return false;
    if(this.caught===o||dy<=minHeight||o.base>this.y+tune.height*.5)return false;
    if(!this.wall&&this.takeoff>0&&dy<=tune.climbReach)return false;
    return this.beginAscent(o,dx,dz,transfer,true);
  }
  beginAscent(o,dx,dz,transfer,automatic=false){
    // Turning in while W is briefly released must not restore the lift
    // or pay another contact bonus when the player turns sideways again.
    const prev=this.lostWall;
    const resumed=prev?.releasedAt!=null&&!prev.kicked&&sameFace(prev,o,dx,dz);
    if(resumed&&this.waitingForRegrip())return false;
    this.groundLaunch=false;
    const run=this.wall||(resumed?prev:null);
    if(resumed)this.wallTime+=this.time-prev.releasedAt;
    else if(!run){
      // A normal jump keeps the full arc. Longer falls start further along
      // that same curve, right up to the crest where only a pull-over remains.
      const drop=this.fallPeak-this.y;
      if(automatic&&drop>tune.jumpHeight+1e-8){
        const spent=clamp((drop-tune.jumpHeight)/(tune.climbSlipDrop-tune.jumpHeight));
        this.climbSpent=Math.max(this.climbSpent,spent*tune.climbTime);
      }
      this.wallTime=Math.max(this.climbSpent,this.releasedClimbTime(o,dx,dz));
    }
    this.caught=o;
    this.wall=this.lostWall=this.dropWall=null;
    this.ground=false;this.buffer=this.coyote=this.wallGrace=this.takeoff=0;
    this.vy=this.wallTime===tune.climbTime?0:wallVelocity(this.wallTime,tune.climbBase,tune.wallSink,tune.wallSettle);
    const fromRun=!!run&&sameFace(run,o,dx,dz);
    this.scramble={dx,dz,o,slip:this.vy<=0?0:null,held:false,run,fromRun,automatic,transfer};
    this.vx=this.vz=0;
    this.fallPeak=this.y;
    if(!run&&this.vy<=0&&this.pullOver(this.scramble))return true;
    this.emit('climb');
    return true;
  }
  pullOver(a){
    return surface(a.o,this.x,this.z)-this.y<=tune.gripHeight+1e-8&&
      this.startClimb(a.o,a.dx?'x':'z',a.dx||a.dz,true);
  }
  startClimb(o,axis,sign,grab=false) {
    const dx=o.cut?.ix??(axis==='x'?sign:0),dz=o.cut?.iz??(axis==='z'?sign:0);
    const speed=this.vx*dx+this.vz*dz;
    const dy=surface(o,this.x,this.z)-this.y;
    if(o.loose||this.blockGrab||dy<=.001||this.low||this.wall||this.carry>0)return false;
    const short=this.isVaultLip(o,dx,dz,dy);
    const toward=this.aimX*dx+this.aimZ*dz;
    // A direct press or a recent takeoff is required. A descending foot
    // grazing the lip may still catch it later in the same jump.
    if(!grab){
      if(this.ground||this.takeoff<=0||toward<.21)return false;
      if(this.vy< -10.9)return false;
      if(short ? this.jumpAge>tune.vaultWindow&&dy>tune.normalGap : this.assist<=0)return false;
      // The first axis of a diagonal jump may already be uphill. Finish
      // the foot sweep before planting hands if the slope is still in the way.
      if(!this.hasClearance(this.x,this.z,this.y,this.h))return false;
    }
    const tall=dy>tune.climbHeight;
    if(!grab&&(speed<.06||tall&&(this.wallLock>0||this.vy< -7.9||toward<.49)))return false;
    if(!grab&&!short&&this.buffer>0&&!(tall&&this.bufferedTouchJump)&&
       this.jumpAge>.08&&this.rebound<=0&&this.caught!==o){
      this.caught=o;this.pushOff(dx,dz);return true;
    }
    // Plant on the near half of a narrow top, leaving room for the next step.
    const depth=faceDepth(o,o.cut?'cut':axis);
    const narrow=!tall&&depth<=tune.vaultDepth;
    const m=narrow?R+depth*.4:.99;
    const x=this.x+dx*m,z=this.z+dz*m,h=surface(o,x,z);
    if(dy>tune.climbReach || h-this.y>tune.climbReach || !this.hasClearance(x,z,h,tune.height+.09)){
      if(this.scramble||o===this.caught||!tall||(!grab&&(this.vy<=1.8||toward<.73))||this.rebound>0)return false;
      // A close frontal Space press can still plant both hands. A diagonal
      // jump rejected by the side trace must not auto-climb on collision.
      const facing=Math.sin(this.yaw)*dx+Math.cos(this.yaw)*dz;
      const transfer=this.climbTransfer(o,dx,dz);
      const adjusted=transfer?this.transferClimb!==tune.transferClimb:this.faceClimb!==tune.faceClimb;
      if((this.ground||adjusted)&&!this.facesForClimb(facing,transfer))return false;
      if(this.groundLaunch&&!grab&&acrossWall(facing))return false;
      return this.beginAscent(o,dx,dz,transfer);
    }
    // Check headroom on the approach as well as at the landing point.
    if(!this.hasClearance(this.x,this.z,this.y,h-this.y+tune.height+.14))return false;
    for(const b of nearby(x,z,this.cp)){
      if(b===o)continue;
      for(const t of [.33,.67,1]){
        const px=this.x+dx*m*t,pz=this.z+dz*m*t;
        if(footprint(px,pz,b,R-.003)&&overlaps(b,h+.001,tune.height+.14,px,pz))return false;
      }
    }
    const rise=tall?Math.max(0,h-this.y-1.29):0,rising=rise/5.65;
    let grade=null,stall=0,quick=0,dur=rising+.208+Math.max(0,Math.min(1.29,dy)-.4)*.079;
    if(short){
      // dy is the vertical shortfall of the feet at the leading edge.
      grade=dy<=tune.perfectGap?'perfect':dy<=tune.normalGap?'normal':'miss';
      this.lastVault={grade,at:this.time};
      if(grade==='miss'){
        const keep=1-Math.min(.25,tune.vaultLoss/Math.max(this.speed,.01));
        this.vx*=keep;this.vz*=keep;
        stall=.14;this.pulse(-.145);
      }else if(grade==='normal'){
        stall=.075;this.pulse(-.082);
      }
      const transit=m/Math.max(speed,8);
      dur=stall+Math.max(stall?.172:.09,transit);
      this.takeoff=0;
    }else if(!tall&&speed>0){
      // When a running jump already clears most of the lip, roll across
      // in one stride. A full pull-up still needs both arms and more time.
      quick=smooth(3,7,speed)*(1-smooth(.75,1.45,dy));
      const stride=Math.max(.095,dy*.13,m/Math.max(7,speed));
      dur+=(stride-dur)*quick;
    }
    if(!short)this.pulse(-.058+.036*quick);
    this.groundLaunch=false;
    this.vault={time:0,dur,grade,stall,short,narrow,tall,rising,quick,
      // A turn on the same plane keeps the plant until the pull finishes.
      // A different wall across the path remains a new contact.
      run:this.scramble?.fromRun?this.scramble.run:null,fromRun:this.scramble?.fromRun,
      transfer:this.scramble?.transfer??this.climbTransfer(o,dx,dz),
      dx,dz,m,x:this.x,y:this.y,z:this.z,dy:h-this.y,rise,side:(this.foot%2)*2-1,body:o};
    this.wall=this.scramble=this.dropWall=null;this.ground=false;this.coyote=this.buffer=this.wallGrace=0;
    this.vy=0;
    this.emit(short?'vault':tall?'climb':'mantle');
    return true;
  }
  releaseWall(){
    // Letting go and pressing forward again during the same fall cannot
    // turn a reduced climb or a slip into a fresh full-height ascent.
    if(this.climbSpent>0)this.climbSpent=this.wallTime;
    if(!this.ground&&this.scramble.fromRun){
      this.lostWall=this.scramble.run;
      this.lostWall.releasedAt=this.time;
    }else if(!this.ground){
      const {o,dx:ix,dz:iz}=this.scramble;
      const axis=ix?'x':'z',sign=ix||iz;
      const face=facePosition(o,axis,sign);
      this.releasedClimb={axis,sign,ix,iz,face,startedAt:this.time-this.wallTime};
    }
    this.dropWall=this.ground?null:this.scramble;
    this.scramble=null;this.lean=0;
    this.vx=this.vz=0;
    // A deliberate turn away can clear the face after a stationary climb.
    this.airLimit=this.ground?0:tune.walk;
    this.vy=Math.min(0,this.vy);
  }
  followGrip(a,axis,edge){
    // Switch storeys at shoe height so a turn immediately finds the lower
    // wall. At an opening the palms keep contact until they clear the edge.
    if(this.y>=a.o.base)return true;
    const other=axis==='x'?'z':'x';
    const next=nearby(this.x,this.z,this.cp).find(b=>!b.cut&&
      Math.abs(b[edge]-a.o[edge])<.08&&inside(this[other],b[other+'0'],b[other+'1'])&&
      b.base<=this.y&&surface(b,this.x,this.z)>=a.o.base-.01);
    if(!next)return this.y+1.35>=a.o.base;
    a.o=this.caught=next;
    return true;
  }
  scrambleStep(forward){
    const a=this.scramble;
    if(this.buffer>0 && this.rebound<=0){this.pushOff(a.dx,a.dz);return}
    if((a.automatic||a.held)&&forward<=0){
      this.releaseWall();
      this.dropWall=null;
      this.wallLock=tune.wallLost;this.blockedSide=0;
      return;
    }
    const facing=Math.sin(this.yaw)*a.dx+Math.cos(this.yaw)*a.dz;
    if(this.blockGrab||this.aimX*a.dx+this.aimZ*a.dz<-.2||
       forward>0&&facing<.65&&!this.holdsClimb(facing,a)){
      this.releaseWall();return;
    }
    // Close the front trace at 100 cm/s. Never teleport through the
    // last half metre of an airborne catch or add it to ground speed.
    const axis=a.dx?'x':'z',sign=a.dx||a.dz;
    const edge=axis+(sign>0?'0':'1');
    const gap=(a.o.cut?faceGap(a.o.cut,this.x,this.z):(a.o[edge]-this[axis])*sign)-R;
    if(gap>0){
      const step=Math.min(gap,DT);
      const x=this.x+a.dx*step,z=this.z+a.dz*step;
      if(this.hasClearance(x,z,this.y,this.h)){this.x=x;this.z=z}
    }
    this.wallTime+=DT;
    const up=wallVelocity(this.wallTime,tune.climbBase,tune.wallSink,tune.wallSettle);
    if(a.slip!==null){
      a.slip=Math.min(1,a.slip+DT/tune.slipTime);
      this.vy=up;
      this.verticalStep();
      if(this.ground||(forward<=0&&a.slip>=1)||!this.followGrip(a,axis,edge))this.releaseWall();
      return;
    }
    // Sweep the mean of the two velocities up to the precise crest.
    // A projecting slab can also stop the climb before the natural apex.
    const fraction=clamp(1+(tune.climbTime-this.wallTime)/DT);
    this.vy=(this.vy+Math.max(0,up))*.5*fraction;
    this.verticalStep();
    if(this.pullOver(a))return;
    if(this.ground){this.releaseWall();return}
    if(this.vy<=0||up<=0){
      this.wallTime=Math.max(this.wallTime,tune.climbTime);
      a.slip=0;this.lean=0;
      this.vx=this.vz=this.vy=0;
    }else{
      this.vy=up;
      this.lean=Math.sin(Math.PI*2*this.climbPhase)*.14*up/tune.climbBase;
    }
  }
  climbStep(forward){
    const v=this.vault;
    v.time+=DT;
    // Wall steps and the pull-over are two phases. While ascending, feet
    // stay in front of the wall and an extra jump can push away from it.
    if(v.time<v.rising){
      if(this.buffer>0 || this.blockGrab) {
        if(this.buffer>0){this.caught=v.body;this.pushOff(v.dx,v.dz);return}
        this.vault=null;this.buffer=this.takeoff=0;
        this.vx=-v.dx*1.1;this.vz=-v.dz*1.1;
        this.vy=1.8;this.carry=tune.kickCarry;
        this.lean=0;
        this.takeoff=0;
        return;
      }
      const u=v.time/v.rising;
      this.y=v.y+v.rise*(u*(1.42-.42*u));
      this.lean=.18*Math.sin(v.time/v.rising*Math.PI*2);
      return;
    }
    const u=clamp((v.time-v.rising)/(v.dur-v.rising));
    const perfect=v.grade==='perfect';
    const a=perfect?1-(1-u)**3:smooth(0,.76,u);
    // The foot catches first. The body lifts before forward travel resumes.
    const pull=u*u*(1.75-.75*u);
    this.y=v.y+v.rise+(v.dy-v.rise)*a+Math.sin(Math.PI*u)*(perfect?.065:v.short?.13:.085);
    this.lean=Math.sin(Math.PI*u)*(perfect?.23:1-.66*v.quick);
    // When a slide is released against a ledge, the eye may still be
    // below its rim. Lead with the upward pull before moving across it.
    const above=this.y+this.eye+this.raise+Math.min(0,this.cameraLift-this.lean*.145)-(v.y+v.dy);
    const b=v.short?clamp((v.time-v.stall)/(v.dur-v.stall)):
      (pull+(u-pull)*v.quick)*smooth(.03,.16,above);
    this.x=v.x+v.dx*b*v.m;
    this.z=v.z+v.dz*b*v.m;
    if (u<1)return;
    this.vault=null;
    if(!v.short){
      const keep=.86+.14*v.quick;
      this.vx*=keep;this.vz*=keep;
    }
    this.vy=this.airLimit=this.lean=this.airTime=0;
    this.floor=this.y;
    this.ground=true;this.coyote=tune.coyote;this.caught=this.lostWall=null;this.takeoff=0;
    this.wallLock=this.blockedSide=0;
    this.jumped=this.chainReady=false;this.landed=0;
    if(!v.tall){
      const top=floorAt(this.x,this.y,this.z,contactRadius);
      if(top)this.remember(top);
      this.vaultTop=v.narrow?top:null;
      if(forward<=0)this.stopOnTop();
    }
  }
  stopOnTop(){
    this.vaultTop=null;
    this.vx=this.vz=this.boost=0;
  }
  blockAxis(axis){
    const vel=axis==='x'?'vx':'vz';
    if(this.wall?.axis==='cut'||this.wall?.other===axis)this.detach();
    if(!this.wall&&!this.carry&&!this.strike&&Math.abs(this[vel])>Math.max(4.7,this.speed*.61))this.strike=.115;
    this[vel]=0;
    this.limitAfterContact();
  }
  limitAfterContact(){
    // Collision losses cannot be restored by holding the same input.
    const speed=this.speed;
    this.airLimit=Math.min(this.airLimit,speed);
    this.slideLimit=Math.min(this.slideLimit,speed);
    this.contactSpeed=Math.min(this.contactSpeed,speed);
    this.contactBoost=Math.min(this.contactBoost,Math.max(0,speed-tune.ground));
    this.boost=Math.min(this.boost,Math.max(0,speed-tune.ground));
  }
  axisStep(axis,dt=DT) {
    const vel=axis==='x'?'vx':'vz';
    const w=this.wall;
    const pull=w?.axis==='cut'?w.pull*(axis==='x'?w.ix:w.iz):w?.axis===axis?w.pull:0;
    const delta=(this[vel]+pull)*dt;
    if(!delta) return;
    const sign=Math.sign(delta);
    const previous=this[axis];
    this[axis]+=delta;
    for (const o of nearby(this.x,this.z,this.cp)) {
      // The exposed face of a mitre is resolved in both axes together.
      if(o.faces||o.cut&&(axis==='x'?o.cut.ix:o.cut.iz)*sign>0)continue;
      if(!footprint(this.x,this.z,o,contactRadius)||this.y+this.h<=o.base+.0001)continue;
      const floor=surface(o,this.x,this.z);
      // Even a sub-millimetre rise matters when already flush with a beam.
      if(floor<=this.y+(o.slope?1e-8:.0001))continue;
      if (this.ground && floor-this.y<=tune.step && this.hasClearance(this.x,this.z,floor,this.h)) {
        if(!o.slope)this.raise-=floor-this.y;
        this.y=floor;
        continue;
      }
      const edge=sign>0?o[axis+'0']-R:o[axis+'1']+R;
      if((previous-edge)*sign>0.0005){
        // On a rising ramp a jump may hit the ceiling in the same step.
        // Reject the uphill component if the capsule can't fit at the new
        // floor height. The old position is still valid for the head sweep.
        if(o.slope&&(o.slope.side?'x':'z')===axis&&
          !this.hasClearance(this.x,this.z,floor,this.h)){
          this[axis]=previous;this.blockAxis(axis);return;
        }
        continue;
      }
      this[axis]=edge;
      if (this.startClimb(o,axis,sign))return;
      this.blockAxis(axis);
    }
  }
  bevelStep(x,z){
    for(const body of nearby(this.x,this.z,this.cp)){
      if(!body.cut||this.y>=body.top-.0001||this.y+this.h<=body.base+.0001||
         !footprint(this.x,this.z,body,contactRadius))continue;
      const o=contactFace(body,this.x,this.z),c=o.cut;
      const {ix,iz}=c;
      const depth=R-faceGap(c,this.x,this.z);
      const px=this.x-depth*ix,pz=this.z-depth*iz;
      if(!this.hasClearance(px,pz,this.y,this.h)){
        this.x=x;this.z=z;
        if(this.wall)this.detach();
        this.vx=this.vz=0;this.limitAfterContact();return;
      }
      this.x=px;this.z=pz;
      const inward=this.vx*ix+this.vz*iz;
      if(inward<=1e-8)continue;
      const w=this.wall;
      if(w&&w.body!==o){
        // A shallow bend continues the same foot plant. Do not grant an
        // extra boost or a fresh upward impulse at the change of tangent.
        if(w.ix*ix+w.iz*iz>.7&&onFace(c,px,pz,.05)){
          const tx=-iz*w.side,tz=ix*w.side;
          Object.assign(w,{axis:'cut',other:null,sign:1,ix,iz,tx,tz,body:o,
            face:c.face,pull:0,transfer:false,alignTime:0});
          this.vx=tx*w.entry;this.vz=tz*w.entry;
          continue;
        }
        this.detach();
      }
      if(this.startClimb(o,'cut',1))return;
      if(!this.carry&&!this.strike&&inward>Math.max(4.7,this.speed*.61))this.strike=.115;
      this.vx-=ix*inward;this.vz-=iz*inward;
      this.limitAfterContact();
    }
  }
  verticalStep(previousX=this.x,previousZ=this.z,crouch=false) {
    const pre=this.y;
    this.y+=this.vy*DT;
    let floor=null,elev=-Infinity;
    for(const o of nearby(this.x,this.z,this.cp)) {
      if(!footprint(this.x,this.z,o,contactRadius))continue;
      const h=surface(o,this.x,this.z);
      // Sweep against the surface at BOTH horizontal positions. At a
      // shallow landing angle the ramp may rise faster than the feet fall.
      // A diagonal step can enter from the side, then move uphill in the
      // same tick. Keep that rise but never project a higher floor outside.
      let oldH=h;
      if(o.slope){
        const start=surface(o,previousX,previousZ);
        oldH=footprint(previousX,previousZ,o,contactRadius)?start:Math.min(start,h);
      }
      // Stay on a steep ramp even when one fast slide step drops more
      // than the normal ledge tolerance. Never snap across a gap.
      const snap=this.ground&&this.vy<=0?Math.max(.215,o===this.support?oldH-h+.0001:0):.0001;
      if (pre>=oldH-.0001&&this.y<=h+snap&&h>elev&&((this.ground&&this.vy<=0)||this.vy*DT<=h-oldH+.0001)){floor=o;elev=h}
      if (this.vy>0 && pre+this.h<=o.base+0.0001 && this.y+this.h>=o.base){
        this.y=o.base-this.h;
        this.vy=0;
      }
    }
    if (floor) {
      if(!this.ground){
        if(crouch)this.low=true;
        // All heights use the same contact rules. Impact speed only
        // changes audiovisual feedback, never horizontal momentum or input.
        if(this.vy< -2.2){
          const speed=-this.vy,duck=this.low;
          this.landing={band:landingBand(speed),duck,age:0,gain:1};
          const drop=.028+.096*smooth(2,8,speed);
          this.pulse(-drop*(duck?.54:1));
          this.emit('land',speed);
          this.stride=0;
        }
        // A single clipped physics step at a sill isn't a new landing.
        const realContact=this.airTime>=.1||this.vy<=-2;
        this.chainReady=this.jumped&&realContact;
        this.jumped=this.groundLaunch=false;
        this.landed=this.chainReady?tune.chainWindow:0;
        this.contactSpeed=this.speed;
        this.contactBoost=this.boost;
        if(this.chainReady&&this.buffer>0){
          this.pressGrade=hopGrade(tune.buffer-this.buffer,tune.rewardBuffer,tune.perfectPress);
          // A press exactly on the edge of the buffer survives to takeoff.
          this.buffer=Math.max(this.buffer,DT*1.5);
        }
      }
      this.ground=true;this.y=this.floor=elev;this.vy=this.takeoff=this.wallGrace=this.airLimit=0;
      this.caught=this.dropWall=null;
      this.coyote=tune.coyote;this.wall=this.lostWall=null;this.airTime=this.carry=0;
      this.wallLock=this.blockedSide=0;
      this.remember(floor);
    } else {
      if(this.ground||this.wall)this.airLimit=Math.min(this.speed,tune.ground);
      // Keep the velocity at the lip, but a slide ends with floor contact.
      if(this.ground)this.slide=this.queuedSlide=0;
      this.ground=false;
      this.coyote=Math.max(0,this.coyote-DT);
      this.airTime+=DT;
    }
  }
  beginSlide(timed){
    // The cooldown limits the push, never the player's ability to slide.
    // An early hold carries landing speed without outpaying a timed press.
    const rewarded=timed&&this.rewardLanding('slide',1);
    const push=timed&&!rewarded&&this.cool<=0&&this.speed>=tune.ground-1e-6;
    this.slideLimit=this.speed;
    if(push){
      const target=tune.ground+tune.slideBoost+this.boost;
      const k=Math.max(1,target/this.speed);
      this.vx*=k;this.vz*=k;
      this.slideLimit=target;
    }
    if(rewarded||push)this.cool=tune.slideCooldown;
    this.slide=tune.slideTime;this.queuedSlide=0;this.slideUsed=true;
    this.chainReady=false;this.landed=0;
    this.slidDown=false;this.low=true;
    this.emit('slide');
  }
  slideStep(previousX,previousZ){
    const speed=this.speed;
    if(!speed)return;
    // Use actual travel on the contact surface, so coasting without input,
    // sliding diagonally and crossing a crest all follow the same rule.
    let rate=0;
    if(this.ground){
      const floor=this.support,ds=Math.hypot(this.x-previousX,this.z-previousZ);
      const grade=floor.slope&&ds>1e-7?(this.y-surface(floor,previousX,previousZ))/ds:0;
      const gravity=-tune.gravity*grade/(1+grade*grade);
      if(grade<-.0001){
        this.slidDown=true;
        rate=gravity;
        // A long descent can outlast a normal slide. Allow enough slide
        // time to brake on the runout before reverting to crouch walking.
        this.slide=Math.max(this.slide,.32,(speed+rate*DT-tune.ground)/tune.slideBrake);
      }else{
        const top=tune.ground+tune.slideBoost+this.boost;
        const braking=this.slide<=tune.slideTime-tune.slideHold;
        // Steeper uphill surfaces spend the slide's remaining time faster.
        const slope=grade/Math.hypot(1,grade);
        this.slide=Math.max(DT,this.slide-DT*(slope>=.5?5:slope>=.25?1:0));
        if(this.slidDown||grade>.0001||braking||speed>Math.max(top,this.slideLimit)+1e-6){
          const threshold=this.slidDown?tune.ground:top;
          rate=gravity-(speed>threshold+1e-6?tune.slideBrake:tune.slideDrag);
        }
      }
    }
    const k=Math.max(0,speed+rate*DT)/speed;
    this.vx*=k;this.vz*=k;
    // Only the initial slide can be redirected. Incline momentum is
    // earned by actual downhill travel and cannot be banked for a U-turn.
    if(rate<0)this.slideLimit=Math.max(0,this.slideLimit+rate*DT);
  }
  steer(x,z,walk,backward=false) {
    if(this.wall||this.rebound>0&&this.carry>0)return;
    const t=tune, speed=this.speed, mag=clamp(Math.hypot(x,z));
    const brakeScale=backward?t.backBrake:1;
    if(!this.ground){
      if(this.fromCatPier&&this.jumped)return;
      if(this.airAdjustLeft!==null){
        // Ease to a stop within the remaining travel, even on a long drop.
        const left=this.airAdjustLeft;
        const limit=Math.min(this.airLimit,left/DT,Math.sqrt(2*t.airAdjustBrake*left));
        if(mag<1e-6)brakeToRest(this,0,Math.max(t.airAdjustBrake,(speed-limit)/DT),DT);
        else integrateInput(this,x,z,t.airAdjustAccel,0,limit,DT,brakeScale);
        return;
      }
      // A brake or reversal can redirect the takeoff budget. The air never
      // grants new overspeed and releasing the keys preserves the trajectory.
      const ceiling=Math.max(speed,this.airLimit);
      integrateInput(this,x,z,t.acceleration*t.airControl,0,ceiling,DT,brakeScale);
      return;
    }
    if(this.slide){
      // Slope forces are integrated after the swept contact in slideStep.
      // A reversing input must be able to pass through zero.
      integrateInput(this,x,z,t.acceleration,t.turnFriction,Math.max(speed,this.slideLimit),DT,brakeScale);
      return;
    }
    // Keep the shallow slope right through the last legal landing step.
    // Waiting beyond it puts the entire excess back on the steep slope.
    if(this.hopRetention&&this.landed<=0)this.hopRetention=missedHopRetentionPerStep;
    const keep=this.hopRetention??boostRetentionPerStep;
    this.decayBoost(speed,keep);
    if(mag<1e-6){
      brakeToRest(this,t.turnFriction,t.stopDecel,DT);
      return;
    }
    const target=(walk?t.walk:t.ground+this.boost)*(this.low?.36:1)*mag;
    const over=target>=t.ground-.001&&speed>t.ground;
    const drag=over?t.overspeedDrag:t.brake;
    const ceiling=over&&this.hopRetention?t.ground+(speed-t.ground)*keep:Math.max(target,speed-drag*DT);
    integrateInput(this,x,z,t.acceleration,t.turnFriction,ceiling,DT,brakeScale);
  }
  advanceTime(){
    const before=this.time;
    this.time+=DT;
    // Use game time so a pause delays the pop and a restart cancels it.
    if(this.catAt!=null){
      const pop=this.catAt+chapter.roofCat.popAt;
      if(before<pop&&this.time>=pop)this.emit('catPop');
    }
  }
  tick(input) {
    if(this.complete)return;
    if(this.mount)return this.fitWindmill();
    if(this.respawning>0){
      this.advanceTime();
      // Below the mall's last playable floor, carry the existing trajectory
      // through the fade without accepting new movement or ledge grabs.
      if(this.plungeAt!=null){
        this.vy-=tune.gravity*DT;
        this.y+=this.vy*DT;
        this.x+=this.vx*DT;
        this.z+=this.vz*DT;
      }
      this.respawning-=DT;
      if(this.respawning<=0){this.spawn();this.emit('respawn')}
      return;
    }
    const f=input.forward||0, s=input.strafe||0;
    // A release just after the pull must also stop on a narrow rail.
    if(this.vaultTop){
      if(!this.ground||this.support!==this.vaultTop||this.slide)this.vaultTop=null;
      else if(f<=0)this.stopOnTop();
    }
    if(!this.started && (Math.abs(f)+Math.abs(s)>.04||input.jump))this.started=true;
    if(this.started)this.advanceTime();
    this.buffer=input.jump?tune.buffer:Math.max(0,this.buffer-DT);
    if(input.jump){
      this.pressGrade=this.ground?1:0;
      this.bufferedTouchJump=!!input.touchJump;
    }
    // Holding controls the slide. Only the reward needs a recent press.
    const pressed=input.crouch&&(input.slide||!this.crouchHeld);
    this.crouchHeld=!!input.crouch;
    if(!input.crouch||!this.ground||pressed&&!this.slide)this.slideUsed=false;
    if(!input.crouch||this.ground)this.queuedSlide=0;
    else if(pressed)this.queuedSlide=tune.dropSlideBuffer;
    else this.queuedSlide=this.queuedSlide<=DT+1e-8?0:this.queuedSlide-DT;
    this.jumpAge+=DT;this.landed=Math.max(0,this.landed-DT);this.rebound=Math.max(0,this.rebound-DT);
    if(this.jumpAge+1e-8>=tune.groundWallDelay)this.groundLaunch=false;
    if(this.wallLock>0){
      this.wallLock=this.wallLock<=DT+1e-8?0:this.wallLock-DT;
      if(!this.wallLock){this.blockedSide=0;this.caught=null}
    }
    this.assist=(input.jump||f>.15) ? .32 : Math.max(0,this.assist-DT);
    this.blockGrab=!!(input.focus||input.crouch&&!this.ground);
    this.takeoff=Math.max(0,this.takeoff-DT);
    this.carry=Math.max(0,this.carry-DT);
    this.slide=input.crouch?Math.max(0,this.slide-DT):0;
    this.cool=Math.max(0,this.cool-DT);
    const wantsSlide=input.crouch&&f>0&&!this.slide&&!this.slideUsed;
    const perfectSlide=this.ground&&wantsSlide&&pressed&&this.canRewardLanding(1);
    const startSlide=this.ground&&wantsSlide&&(perfectSlide||this.speed>=tune.ground-1e-6);
    const kickWall=this.lostWall?.kicked&&this.jumpAge+1e-8<tune.kickStrafeTime?this.lostWall:null;
    projectInput(this,this.yaw,f,s,this.slide||startSlide?tune.slideStrafe:1,kickWall,tune.kickStrafe);
    const preX=this.x,preY=this.y,preZ=this.z;
    const priorVault=this.vault;
    const x=this.aimX,z=this.aimZ;
    const climbing=this.scramble||(this.vault?.time<this.vault?.rising?this.vault:null);
    // Consume a pad tap on the front grip before it can trigger a rebound
    // or carry into a side run. Space keeps the regular push-off.
    if(climbing&&this.bufferedTouchJump)this.buffer=0;
    if(climbing&&f>0&&!this.blockGrab&&!this.buffer){
      const wall=this.findWall(s,climbing);
      if(wall)this.attach(wall);
    }
    if(this.vault)this.climbStep(f);
    else if(this.scramble)this.scrambleStep(f);
    else if(!(input.jump&&!input.crouch&&this.grabFront(f))){
      const canJump=this.buffer>0&&this.coyote>0&&this.hasClearance(this.x,this.z,this.y,tune.height);
      if(startSlide&&!perfectSlide&&!canJump)this.beginSlide(pressed);
      this.low=!!(this.slide>0 || (input.crouch&&this.ground&&!canJump&&!perfectSlide) ||
        this.low&&!this.hasClearance(this.x,this.z,this.y,tune.height));
      // Pushing forward into a wall at a slight angle must not turn into
      // sideways acceleration after slipping. Deliberate steering still works.
      const d=this.dropWall;
      if(d&&(s||f<0||x*d.dx+z*d.dz<f*.65))this.dropWall=null;
      if(!this.dropWall)this.steer(x,z,input.walk,f<0);
      // A simultaneous jump takes priority if there is standing room.
      if(perfectSlide&&!canJump)this.beginSlide(true);
      if(canJump){
        if(this.ground&&this.speed<tune.walk&&Math.hypot(x,z)>.1){
          this.vx=x*tune.walk;this.vz=z*tune.walk;
        }
        this.jump();
      }
      this.wallStep(f,s,input.wallRun);
      if(!this.wall&&!this.scramble&&!this.vault)this.vy-=tune.gravity*DT;
      // Chaining has no hard speed cap. Keep each sweep smaller than the
      // capsule radius so even a very fast approach cannot skip thin rails.
      const steps=Math.max(1,Math.ceil(this.speed*DT/R));
      for(let n=0;n<steps&&!this.vault&&!this.scramble;n++){
        const sx=this.x,sz=this.z;
        this.axisStep('x',DT/steps);
        if(!this.vault&&!this.scramble)this.axisStep('z',DT/steps);
        if((chapter.waterline!=null||chapter.stages||chapter.pinwheels)&&!this.vault&&!this.scramble)this.bevelStep(sx,sz);
      }
      if(!this.vault&&!this.scramble){
        // On this one assisted platform the player can hold forward and
        // take as long as needed to find the jump button.
        if(this.fromCatPier&&this.ground&&faceGap(this.support.cut,this.x,this.z)>-R){
          this.x=preX;this.z=preZ;this.stopOnTop();
        }
        const onGround=this.ground;
        this.verticalStep(preX,preZ,input.crouch);
        if(!onGround&&!this.ground&&!this.wall)this.decayAirSpeed();
        if(!onGround&&this.ground){
          const highDrop=this.fallPeak-this.y>=tune.dropSlideHeight;
          const age=tune.dropSlideBuffer-this.queuedSlide;
          const timed=this.queuedSlide>0&&(highDrop||age<tune.rewardBuffer-1e-8);
          this.queuedSlide=0;
          if(wantsSlide&&this.speed>=tune.ground-1e-6&&
             !(this.buffer>0&&this.hasClearance(this.x,this.z,this.y,tune.height))){
            this.beginSlide(timed);
          }
        }
        // Only distance covered on the slope contributes to slide speed.
        if(onGround&&this.ground&&this.slide>0)this.slideStep(preX,preZ);
      }
    }
    if(this.scramble)this.scramble.held=f>0;
    const ds=Math.hypot(this.x-preX,this.z-preZ);
    this.travelled+=ds;
    if(this.hopRetention&&(this.wall||this.scramble||this.vault||this.slide||
       !this.ground&&!this.jumped||this.speed<=tune.ground+.001))this.hopRetention=null;
    if(this.ground||this.wall||this.vault||this.jumpAge===0)this.climbSpent=0;
    if(this.ground||this.wall||this.scramble||this.vault||this.jumpAge===0)this.releasedClimb=null;
    if(this.ground||this.wall||this.scramble||this.vault){
      this.fallPeak=this.y;this.slideJump=false;this.airAdjustLeft=null;
    }else{
      this.fallPeak=Math.max(this.fallPeak,preY,this.y);
      if(this.airAdjustLeft!==null)this.airAdjustLeft=Math.max(0,this.airAdjustLeft-ds);
    }
    this.updateContact();
    if(priorVault?.grade==='perfect'&&this.speed>0&&this.speed<tune.ground){
      const k=Math.min(tune.ground,this.speed+tune.acceleration*DT)/this.speed;
      this.vx*=k;this.vz*=k;
    }
    this.peak=Math.max(this.peak,this.speed);
    if((this.ground||this.wall) && !this.low && !this.vault){
      const stepLen=Math.max(1.05,.96+this.speed*.112,this.speed/5.35);
      this.stride+=ds/stepLen;
      this.stepPhase+=ds/stepLen*Math.PI;
      if(this.stride>=1){this.foot++; this.stride-=1;this.emit('step',this.speed)}
    }
    this.action=this.scramble?.slip!=null?'slip':this.scramble?'climb':this.vault?(this.vault.short?'vault':this.vault.time<this.vault.rising?'climb':'mantle'):this.wall?'wall':this.slide>0?'slide':
      this.low?'crouch':!this.ground?'air':this.speed<.4?'stand':input.walk?'walk':this.speed>tune.ground+.01?'max':'run';
    if(this.action==='climb'){
      const rise=Math.max(0,this.y-preY);
      this.climbPhase+=this.scramble?rise/1.76:rise/2.08+DT*.65;
    }else if(this.action!=='slip')this.climbPhase=0;
    this.updateView(input.align);
    // Strand's last piers extend beyond the basin floor. A valid transfer
    // drops over 15 m in open air, so only the sea can end it.
    if(chapter.stages){
      const stage=chapter.stages[this.cp];
      const limit=this.ground&&stage?.minLanding!=null ? stage.minLanding : (stage?.kill??-15);
      if(this.y<limit||this.ground&&this.support?.id.startsWith(chapter.id+'-out-'))
        this.recover(chapter.id==='mall'&&!this.ground);
    }else if(!chapter.pinwheels&&chapter.id!=='strand'&&!this.wall&&!this.scramble&&(this.y< -19 || (this.y<this.floor-12&&this.vy<0&&
      !nearby(this.x,this.z,this.cp).some(b=>b.top<this.y&&b.top>-14&&footprint(this.x,this.z,b,2.5)))))this.recover();
    // Strand's feet hit the surface before the deeper respawn threshold.
    if(chapter.id==='strand'&&preY>chapter.waterline&&this.y<=chapter.waterline)
      this.emit('splash',-this.vy);
    if(chapter.waterline!=null&&this.y<chapter.waterline-1.15)this.recover();
    this.progress(preX,preZ);
  }
  collectWindmills(){
    const {pinwheels,poles}=chapter;
    for(const [i,w] of pinwheels.entries()){
      if(this.pinwheels&(1<<i))continue;
      // A jump through the blades counts. Passing beneath a platform,
      // above the garage or through the other side of a wall does not.
      if(this.y>w.y+2.39||this.y+this.h<w.y+.73)continue;
      if((this.x-w.x)**2+(this.z-w.z)**2>1.52**2)continue;
      this.pinwheels|=1<<i;
      if(!this.held.length)this.carryAt=this.time;
      this.held.push(i);
      this.splits.push(this.time);
      this.emit('pinwheel',i);
    }
    if(!this.held.length||this.y>2.35||this.y<-.3)return;
    // Neighbouring contact circles overlap. Standing still should never
    // fill two sockets, even along the edge of an already occupied one.
    let nearest=-1,distance=.926**2;
    for(let i=0;i<poles.length;i++){
      const d=(this.x-poles[i].x)**2+(this.z-poles[i].z)**2;
      if(d<distance){nearest=i;distance=d}
    }
    const slot=nearest-1; // Pole zero is the permanent example.
    if(slot<0||this.installed[slot]!==-1)return;
    this.mount={slot,age:0};
    this.emit('mount',slot);
  }
  // Pause movement and the race clock, but not the fixed simulation step.
  // The inventory, click, peg and hand change on the very same tick.
  fitWindmill(){
    const m=this.mount;
    m.age+=DT;
    if(m.age>=chapter.fitting.click&&this.installed[m.slot]<0){
      this.installed[m.slot]=this.held.shift();
      this.cp++;
      this.emit('install',m.slot);
    }
    if(m.age<chapter.fitting.duration)return;
    this.mount=null;
    this.carryAt=this.time;
    if(this.cp===chapter.pinwheels.length){
      this.splits.push(this.time);
      this.complete=true;
      this.emit('finish');
    }
  }
  reachStage(index){
    // Preserve the stage indices without awarding times for skipped landings.
    while(this.splits.length<index)this.splits.push(null);
    this.splits.push(this.time);
    this.cp=index;
  }
  progress(preX,preZ){
    if(this.respawning||this.complete||this.mount)return;
    const cat=chapter.roofCat;
    if(cat&&!this.foundCats.has(chapter.id)&&this.y<=cat.y+cat.height&&this.y+this.h>cat.y){
      // Sweep the runner's footprint through this tick, including fast slides.
      const vx=this.x-preX,vz=this.z-preZ;
      const t=clamp(((cat.x-preX)*vx+(cat.z-preZ)*vz)/(vx*vx+vz*vz||1));
      if((preX+t*vx-cat.x)**2+(preZ+t*vz-cat.z)**2<=(R+cat.height*.42)**2){
        this.foundCats.add(chapter.id);
        this.catAt=this.time;
        if(cat.shortcut){
          // A retry stays on the low pier. A fresh run restores the scored course.
          const {x,y,z}=cat.shortcut;
          selectLevel(chapter.id,'cat');
          this.lockedCheckpoints.clear();
          this.unranked=true;
          this.safe={...cat.shortcut,body:floorAt(x,y,z)};
          this.spawn();
        }
        this.emit('catMeow');
      }
    }
    if(chapter.pinwheels)return this.collectWindmills();
    if(chapter.stages){
      const end=chapter.stages.length;
      const landed=this.ground&&!this.vault&&this.support;
      // The school gate and cinema accept any route, including a jump.
      const canFinish=chapter.openFinish||(this.cp===end-1&&landed&&(!chapter.finale||this.support.id==='grave-floor'));
      if(canFinish&&inStageGoal(chapter,this.x,this.y,this.z)){
        this.reachStage(end);
        this.complete=true;this.emit('finish');
        return;
      }
      // Save only the furthest qualifying landing. Backtracking never regresses it.
      if(!landed)return;
      for(let i=end-1;i>this.cp;i--){
        const body=this.stageFloors[i];
        if(!body)continue;
        const {x,y,z,yaw,ids}=chapter.stages[i];
        if(chapter.finale){
          if(this.z<body.z0||this.y<y-.25)continue;
        }else if(!(ids?ids.includes(this.support.id):body===this.support))continue;
        this.safe={x,y:surface(body,x,z),z,yaw,body};
        this.reachStage(i);
        this.emit('split',i);
        break;
      }
      return;
    }
    if(chapter.id==='loop'&&this.lap<laps){
      // Signed winding around an unbroken, floor-to-ceiling core. Backtracking
      // cancels progress, so crossing the threshold repeatedly never counts.
      this.winding+=wrap(ringAngle(this.x,this.z)-ringAngle(preX,preZ));
      if(this.safe.body===this.support&&this.stableTime>=.09)
        this.safe.winding=this.winding+wrap(ringAngle(this.safe.x,this.safe.z)-ringAngle(this.x,this.z));
      if(Math.abs(this.winding)<2*Math.PI-1e-8||this.x>8.1||Math.abs(this.z)>1)return;
      this.circuitSign=Math.sign(this.winding);
      this.winding-=this.circuitSign*2*Math.PI;
      this.lap++;this.cp=this.lap;this.splits.push(this.time);
      selectLevel('loop',this.lap===laps&&this.circuitSign<0?laps+1:this.lap);
      this.safe={x:0,y:0,z:0,yaw:this.circuitSign>0?0:Math.PI,body:spawnFloor,winding:0};
      this.support=this.ground?spawnFloor:null;this.stableTime=0;
      this.emit('lap',this.lap);
      return;
    }
    if(chapter.id==='strand'){
      // The player's feet must reach the water inside the four coping
      // blocks. Running along the rim or jumping over it does not count.
      const [x,y,z,half,bottom]=chapter.gate;
      // Cue the approach in the air, before the splash. Reject ordinary
      // dives, wall contacts and overflights heading away from the water.
      const dx=x-this.x,dz=z-this.z,d=Math.hypot(dx,dz);
      if(!this.unranked&&!this.approachingPool&&!this.ground&&!this.wall&&d<9.5&&this.y>y&&
          this.y<y+6&&this.vx*dx+this.vz*dz>Math.max(2,.84*this.speed)*d){
        this.approachingPool=true;
        this.emit('lastLeap');
      }
      if(Math.abs(this.x-x)<half&&Math.abs(this.z-z)<half&&this.y<=y&&this.y>=bottom-.001){
        // The result freezes the scene, even if the player jumps immediately.
        if(this.unranked&&this.time<this.catAt+cat.popAt)this.emit('catPop');
        this.emit('splash',Math.max(0,-this.vy));
        this.cp=1;
        if(!this.unranked)this.splits.push(this.time);
        this.complete=true;this.emit('finish');
      }
      return;
    }
    // Splits compare times only. All elevations and branches share one door.
    const progress=courseDistance(this.x,this.z,this.y);
    while(this.cp<stations.length-2 && progress>=stations[this.cp+1].z && this.y> -13){
      ++this.cp;this.splits.push(this.time);
      this.emit('split',this.cp);
    }
    const [gx,gy,,radius,height,sign=1]=chapter.gate;
    const depth=(this.z-FINISH)*sign*this.circuitSign;
    if(depth>=-.12&&depth<=1.8&&Math.abs(this.x-gx)<radius&&this.y>=gy-.03&&this.y<gy+height){
      this.cp=stations.length-1;this.splits.push(this.time);
      this.complete=true;this.emit('finish');
    }
  }
}
