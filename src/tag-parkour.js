// Choose a takeoff using the same face projection and clearance as Runner.
// A line is a steering hint only. Contacts, takeoff and rewards belong to physics.
import {nearby,clamp} from './level.js';
import {probeFace} from './facets.js';
import {tune} from './physics.js';
import {distance} from './tag-nav.js';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const flight=2*Math.sqrt(2*tune.jumpHeight/tune.gravity);

// A gap in the walking graph can still have a runnable wall beside it.
// Require a continuous face and a clear landing on the far side before
// committing. Keep the line through the gap even if the prey turns away.
export function wallBridge(p,q,nav){
  const d=distance(p,q);
  if(!p.ground||p.low||p.wallLock||d<9||d>34||Math.abs(q.y-p.y)>2)return;
  const dx=(q.x-p.x)/d,dz=(q.z-p.z)/d;
  const start={x:p.x+dx*2,z:p.z+dz*2};
  for(const o of nearby(start.x,start.z)){
    if(o.loose||o.slope||o.base>p.y||o.top<p.y+4)continue;
    const axis=Math.abs(dx)>Math.abs(dz)?'z':'x';
    const w=probeFace(o,axis,start,dx,dz,tune.radius-.001,tune.wallReach);
    if(!w||w.along<.97||w.remaining<8)continue;
    let gap=false;
    for(let i=0;i<=Math.min(20,w.remaining,d);i++){
      const x=start.x+i*w.tx,z=start.z+i*w.tz;
      if(!p.hasClearance(x,z,p.y,tune.height+2))break;
      if(!nav.supported(x,z,p.y)){
        if(i<2)break;
        gap=true;
      }else if(gap&&nav.supported(x+w.tx,z+w.tz,p.y)){
        return {x:x+w.tx,y:q.y,z:z+w.tz,bridgeFace:{...w,body:o},until:p.time+2.4};
      }
    }
  }
}

function wallLine(p,q,nav){
  const d=distance(p,q);
  if(d<6||q.y>p.y+1.8||p.wallLock>0)return;
  const x=(q.x-p.x)/d,z=(q.z-p.z)/d;
  let best,score=0;
  for(const o of nearby(p.x,p.z)){
    if(o.loose||o.slope||o.base>p.y+tune.footReach||o.top<p.y+2.1)continue;
    for(const axis of ['x','z']){
      const w=probeFace(o,axis,p,x,z,tune.radius-.001,3.7);
      if(!w||w.along<.84||w.into<-.43||w.remaining<3.2)continue;
      const approach=Math.max(0,w.gap-1.1)*1.6;
      const length=Math.min(w.remaining-.3,d*w.along,10);
      if(length<approach+2.8)continue;
      const value=length*.33+w.along*8-w.gap*1.25;
      if(value<=score)continue;
      // Project against the wall, including its first protruding shoulder.
      // A floor under the exit lets a missed plant become an ordinary jump.
      let clear=0;
      for(let t=1;t<=length;t++){
        const side=(w.gap-.4)*Math.min(1,t/Math.max(1,approach));
        const u=p.x+w.tx*t+w.ix*side,v=p.z+w.tz*t+w.iz*side;
        if(!nav.supported(u,v,p.y)||!p.hasClearance(u,v,p.y+.55,tune.height))break;
        clear=t;
      }
      if(clear<approach+2.65)continue;
      score=value;best=w;
    }
  }
  return best;
}

function turn(p,angle,dt,rate=8){
  const delta=wrap(angle-p.yaw);
  p.yaw+=clamp(delta*dt*26,-rate*dt,rate*dt);
  return wrap(angle-p.yaw);
}

function followWall(p,q,nav,dt,urgent){
  const w=p.wall,forward=(q.x-p.x)*w.tx+(q.z-p.z)*w.tz;
  const side=(p.x-q.x)*w.ix+(p.z-q.z)*w.iz;
  const bend=Math.atan2(side,forward);
  const tangent=Math.atan2(w.tx,w.tz);
  const look=Math.max(2,p.speed*.26),x=p.x+w.tx*look,z=p.z+w.tz*look;
  const blocked=!p.hasClearance(x,z,p.y+.25,tune.height)||!q.bridgeFace&&!nav.supported(x,z,p.y);
  if(q.bridgeFace&&forward<6.5&&!blocked){
    // Release above the lip so the runner comes down on the landing
    // rather than kicking a second time over the head of the target.
    turn(p,tangent,dt);
    return {forward:1,focus:true};
  }
  if(urgent&&nav.supported(x,z,q.y)){
    turn(p,heading(p,q),dt);
    return {forward:1,focus:true};
  }
  // Jump into the turn before a shoulder. On a straight, exploit the
  // full-speed grip, then turn back in the air to earn another contact.
  const exit=blocked||forward<look||bend>.55||p.wallTime>.32&&forward>12;
  const angle=exit?tangent-w.side*clamp(bend,.17,1.38):tangent;
  const error=turn(p,angle,dt,10);
  const kick=exit&&p.wallTime>.075&&(Math.abs(error)<.2||blocked||forward<1);
  return {forward:1,jump:kick};
}

// In a switchback, leave enough time for a full lateral transfer. The
// player keeps looking along the corridor and holds the opposite key.
function transfer(p,q){
  const w=p.wall;
  if(p.wallTime<.12||w.body.cut||(q.x-p.x)*w.tx+(q.z-p.z)*w.tz<4)return false;
  const lead=p.speed*.53;
  const face=p.frontObstacle(lead,w.tx,w.tz);
  if(!face?.wall.stop||face.distance<3)return false;
  const edge=face.wall[w.axis+(w.sign>0?'0':'1')];
  const side=Math.abs(edge-p[w.axis])+tune.radius+.35;
  const x=p.x+lead*w.tx-side*w.ix,z=p.z+lead*w.tz-side*w.iz;
  return side<lead*.65&&p.hasClearance(x,z,p.y+1.3,tune.height);
}

// The heading and the direction keys are independent. Look along the
// face before jumping while strafing towards it to close the last metre.
export class Parkour {
  constructor(){
    this.slide=0;
    this.hop=0;
  }
  plan(p,q,nav,enabled){
    this.line=enabled&&q&&!p.wall&&!p.scramble&&(q.bridgeFace||wallLine(p,q,nav));
    this.lowAhead=q&&nav.duck(p,q,Math.max(11,p.speed*flight+2));
    if(!enabled)this.hop=this.slide=0;
  }
  move(p,q,nav,dt,{attack,skill,urgent}){
    this.slide=Math.max(0,this.slide-dt);
    this.hop=Math.max(0,this.hop-dt);
    const d=distance(p,q);
    const ready=p.ground&&p.jumpAge>.18;
    let angle=heading(p,q),view=angle;
    const speed=p.speed;
    if(p.wall&&!skill){
      this.crossTo=null;
      if(!urgent&&transfer(p,q)){
        this.crossTo=p.wall;
        turn(p,Math.atan2(p.wall.tx,p.wall.tz),dt);
        return {forward:1,jump:true};
      }
      return followWall(p,q,nav,dt,urgent||this.lowAhead);
    }
    const duck=nav.duck(p,q);
    let jump=false;
    const line=this.line;
    let approach=false;
    const away=p.lostWall;
    if(away&&away===this.crossTo&&p.jumpAge<.63&&!urgent&&!skill){
      turn(p,Math.atan2(away.tx,away.tz),dt);
      return {forward:1,strafe:-away.side};
    }
    if(away?.kicked&&!p.ground&&!urgent&&!skill&&d>7&&!this.lowAhead){
      const x=q.x-p.x,z=q.z-p.z,along=away.tx*x+away.tz*z;
      const offset=(away.face-q[away.axis])*away.sign;
      if(along>.85*d&&offset>=0&&offset<1.9){
        turn(p,Math.atan2(away.tx,away.tz),dt);
        return {forward:1,strafe:away.side};
      }
    }
    if(line&&!urgent&&!this.lowAhead&&!skill&&d>4.5&&!p.wallLock){
      const gap=(line.face-p[line.axis])*line.sign;
      const along=(q.x-p.x)*line.tx+(q.z-p.z)*line.tz;
      if(gap>=tune.radius-.002&&gap<4&&along>4){
        approach=true;
        this.slide=this.hop=0;
        view=Math.atan2(line.tx,line.tz);
        angle=view+line.side*clamp((gap-.37)*.46,0,.64);
        jump=ready&&speed>=p.motion.ground-.01&&gap<tune.wallReach-.035&&Math.abs(wrap(view-p.yaw))<.137&&
          (!line.body||probeFace(line.body,line.axis,p,line.tx,line.tz,tune.radius-.001,tune.wallReach)!=null);
      }
    }
    const error=turn(p,view,dt,attack?11:8);
    if(duck){this.slide=.14;this.hop=0}
    else if(urgent||skill||Math.abs(error)>.62)this.slide=this.hop=0;
    if(ready&&!skill&&!duck&&!p.low&&!approach&&Math.abs(error)<.56){
      const front=p.frontObstacle(Math.max(2.3,speed*.23),Math.sin(angle),Math.cos(angle),tune.step,true);
      if(front&&front.height<=p.motion.climbReach){
        jump=front.distance<Math.max(.2,speed*(front.short?.103:.205));
      }else if(!front&&q.y>p.y+tune.step&&speed>3&&
          !p.hasClearance(p.x+Math.sin(angle)*1.6,p.z+Math.cos(angle)*1.6,p.y+tune.step,tune.height)){
        // A diagonal approach to a raised walkway may miss the forward
        // handhold probe. Start the jump while there is still run-up.
        jump=true;
      }else if(!urgent&&!front&&!this.slide&&speed>=p.motion.ground-1e-6&&
          Math.abs(error)<.22&&p.vx*Math.sin(angle)+p.vz*Math.cos(angle)>.94*speed){
        const runout=Math.max(6.5,speed*flight);
        const straight=!this.lowAhead&&d>runout+1&&Math.abs(q.y-p.y)<2.2&&
          nav.supported(p.x+p.vx*flight,p.z+p.vz*flight,p.y)&&
          p.hasClearance(p.x+p.vx*.32,p.z+p.vz*.32,p.y+1.4,tune.height);
        if(straight&&p.canRewardLanding(1))jump=true;
        else if(!p.cool&&d>5.8){
          this.slide=straight?.18:.28;
          this.hop=straight?.1:0;
        }else if(straight)jump=true;
      }
    }
    if(this.hop>0&&p.slide&&this.hop<.025){
      jump=true;this.hop=this.slide=0;
    }
    // Correct for momentum in the air. Turning to face the destination
    // alone leaves a fast kick drifting past a corner or landing.
    if(!p.ground&&speed>1&&!approach){
      angle+=clamp(wrap(angle-Math.atan2(p.vx,p.vz))*1.35,-1.18,1.18);
    }
    const diff=wrap(angle-p.yaw),crouch=this.slide>0&&!jump;
    return {forward:Math.cos(diff),strafe:Math.sin(diff),jump,crouch,slide:crouch&&!p.crouchHeld,
      focus:!p.ground&&(urgent||this.lowAhead)};
  }
}
