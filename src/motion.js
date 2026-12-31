import {clamp,smooth} from './level.js';

const wallA=1.28835177,wallB=wallA-1;

// Front climbs and side runs use the same contact clock, in seconds.
export function wallVelocity(seconds, lift, sink, duration){
  const x=clamp(seconds/duration);
  // Cubic Hermite, flat at entry and with a steep tangent at release.
  // Clamp the small overshoot near the start to keep lift bounded.
  const fall=clamp(x*x*(wallA*x-wallB));
  return lift-(lift+sink)*fall;
}

// Solve once at startup. The same contact clock has a different zero
// crossing for each grip, so a late turn may already be descending.
export function wallCrest(lift,sink,duration){
  let lo=0,hi=duration;
  for(let i=0;i<36;i++){
    const t=(lo+hi)*.5;
    if(wallVelocity(t,lift,sink,duration)>0)lo=t;
    else hi=t;
  }
  return (lo+hi)*.5;
}

// Anchor at contact and move the anchor only by the assisted part of yaw.
// Net displacement tolerates hand tremor but detects a slow deliberate turn.
const lookRadius=.62*Math.PI/180;
export function checkWallLook(w,yaw,pitch){
  if(w.alignYaw===undefined||w.manual)return;
  const dx=yaw-w.alignYaw;
  // Allow for roundoff at the boundary when subtracting nonzero headings.
  if(Math.hypot(Math.atan2(Math.sin(dx),Math.cos(dx)),pitch-w.alignPitch)>lookRadius+1e-12)w.manual=true;
}
export function wallTurnStep(w,yaw,pitch,enabled,dt){
  if(!enabled){w.alignYaw=undefined;return 0}
  if(w.alignYaw===undefined){
    w.alignYaw=yaw;w.alignPitch=pitch;w.alignTime=0;w.manual=false;
  }
  checkWallLook(w,yaw,pitch);
  if(w.manual)return 0;
  const d=Math.atan2(w.tx,w.tz)-yaw;
  const delta=Math.atan2(Math.sin(d),Math.cos(d));
  if(delta*w.side>=-1e-8){
    w.alignTime=0;
    return 0;
  }
  const last=w.alignTime,t=w.alignTime=last+dt;
  // Interpolate the shortest signed error. Start gently, keep the fast
  // response on shallow entries, and limit peak rate on very steep catches.
  const rate=Math.max(3,Math.round(8-6*t));
  const ramp=smooth(0,.04,t);
  const finish=t>=.42?0:(1-smooth(.17,.42,t))/(1-smooth(.17,.42,last));
  const step=delta*(1-(1-rate*ramp*dt)*finish);
  const limit=300*Math.PI/180*dt*ramp;
  const correction=clamp(step,-limit,limit);
  w.alignYaw+=correction;
  return correction;
}

// Judge a buffered press at ground contact. Time spent waiting for the
// next physics step to consume the press must not count against the player.
export function hopGrade(early,buffer,perfect){
  return 1-clamp((early-perfect)/(buffer-perfect))**.6;
}

// Evaluate the two unweighted cubic spans of the turn response in degrees.
function cubic(t,a,b,left,right){
  const u=1-t;
  return (a*(1+2*t)+left*t)*u*u+(b*(1+2*u)-right*u)*t*t;
}
export function turnRoll(input,speedRatio){
  const x=Math.min(Math.abs(input),2.9),mid=.41782,y=.95808,slope=6.67597;
  const degrees=x<mid ? cubic(x/mid,0,y,-.01667*mid,slope*mid)
    : cubic((x-mid)/(2.9-mid),y,7.5,slope*(2.9-mid),0);
  return Math.sign(input)*Math.max(0,degrees)*clamp(speedRatio,.3,1)*Math.PI/180;
}

// Time, pitch, roll, vertical amplitude for a standing and a crouched landing.
// Amplitudes are in degrees and centimetres, before the camera's gain.
const impacts=[
  [.25,-50,0,0,0],
  [.30,-20,10,-800,-150],
  [.35,-35,-20,-1000,-250],
  [.30,-35,40,-1000,-300],
];
export const landingBand=speed=>speed<8?0:speed<15?1:speed<21?2:3;
export function landingMotion(out,band,duck,time,gain=1){
  const [duration,pitch,roll,stand,low]=impacts[band];
  // Start and end at rest. A short cross-fade keeps a chain jump continuous.
  const fade=Math.min(1,time/.10,Math.max(0,duration-time)/(band===2?.2:.15));
  const strength=.30*Math.sin(time)*fade*gain;
  out.landingPitch=pitch*strength*Math.PI/180;
  out.landingRoll=roll*strength*Math.PI/180;
  out.landingY=(duck?low:stand)*.01*strength;
  return time<duration;
}

// Keep sampled camera motion in the same frame as live play. A spectator
// can reduce the movement independently of the recorded look direction.
export function cameraMotion(p){
  return {
    lift:p.cameraLift-p.lean*.145,
    nod:(p.landing?p.landingPitch:p.impact*.166)-.037*p.lean,
    tilt:p.roll+p.kick-p.bank+p.landingRoll-.3*Math.PI/180*Math.sin(8*p.gait)*p.running
  };
}
