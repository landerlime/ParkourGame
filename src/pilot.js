// The demonstration is only a player of movement inputs. It has no access to
// collision resolution, the clock or the finish test. Points are aiming cues
// in the XZ plane. They are not loaded into the world as route markers.
import {DT} from './physics.js';
import {clamp,chapter} from './level.js';
import {runs} from './maps/runs.js';
import {raceLine} from './maps/race-line.js';
export const example=[
  [0,0],[0,13,'j'],[-.84,29],[-.8,37,'s',1.8],[.18,43],[.55,55,'j',1],
  [.66,64],[3.7,69.7],[17,70],[23,70],[24.98,73],[24.98,87.6,'j'],
  [24.4,100.5,'k'],[28.3,109],[28.6,116],[26,120],[11,120],[4.5,121.5],
  [1.16,126],[-.5,133,'j'],[-2.5,141],[-2.5,148.6,'j'],[-2.6,160.7,'k'],
  [.53,169],[.42,173,'k'],[-3,181],[-9.6,186],[-13.6,191],[-13.4,198,'s',1.32],
  [-15.9,211],[-16.5,217.4],[-20.2,221.96],[-19.2,225],[-18.9,231,'j'],[-18.6,245],
  [-19.4,253],[-16.3,257.5],[-6.3,257.5],[.65,258.6],[1.65,263,'j',1],[1.94,282.7,'s'],
  [1.35,295],[-4.45,301],[-6.81,306],[-6.81,314.5,'j'],[-6.81,327,'j'],[-6.81,331.86,'j'],
  [-6.82,341],[-3.4,347],[-.36,356],[-.9,360,'s'],[-1.38,373,'j'],
  [-1.5,386],[-.18,397],[0,424]
];
export class Pilot{
  constructor(plan=chapter.id==='race'?raceLine:runs[chapter.id]||example){this.plan=plan;this.i=1;this.duck=0;this.hops=0}
  drive(p){
    const path=this.plan,wasDucking=this.duck>0;
    let action='',targetX,targetZ;
    while(true){
      const a=path[this.i-1],b=path[this.i];
      const x=b[0]-a[0],z=b[1]-a[1],length=Math.hypot(x,z);
      const distance=((b[0]-p.x)*x+(b[1]-p.z)*z)/length;
      if((distance<.04||Math.hypot(b[0]-p.x,b[1]-p.z)<.18)&&this.i+1<path.length){
        if(b[2]){
          action=b[2];
          // Optional fourth value: slide hold time, or follow-up hops.
          this.hops=action==='j'?b[3]||0:0;
          if(action==='s')this.duck=b[3]||.82;
        }
        this.i++;continue;
      }
      let advance=clamp(p.speed*.35,2.5,4.7);
      if(advance<distance||this.i+1===path.length){
        targetX=b[0]-x*(distance-advance)/length;
        targetZ=b[1]-z*(distance-advance)/length;
      }else{
        advance-=distance;
        const c=path[this.i+1],d=clamp(advance/Math.hypot(c[0]-b[0],c[1]-b[1]));
        targetX=b[0]+(c[0]-b[0])*d;targetZ=b[1]+(c[1]-b[1])*d;
      }
      break;
    }
    const a=Math.atan2(targetX-p.x,targetZ-p.z);
    const delta=Math.atan2(Math.sin(a-p.yaw),Math.cos(a-p.yaw));
    p.yaw+=clamp(delta*DT*14,-3.95*DT,3.95*DT);
    // The airborne runner has momentum. Aim across the turn by the current
    // heading error, just as a player would steer with a lateral key.
    const error=a-Math.atan2(p.vx,p.vz);
    const lead=p.ground||p.wall||p.speed<.5?0:
      clamp(Math.atan2(Math.sin(error),Math.cos(error)),-.8,.8);
    const diff=a+lead-p.yaw;
    const next=path[this.i];
    let pitch=p.vault?.tall?.16:(p.ground?-.123:-.174);
    if(next[2]==='s'||p.low)pitch=-.16;
    if(chapter.id==='city'){
      if(p.z>129&&p.z<141||p.z>327&&p.z<336)pitch=.12;
      if(p.z>394)pitch=.025;
    }else if(p.wall)pitch=-.045;
    else if(!p.low&&next[2]!=='s')pitch=p.vault?.tall?.1:p.ground?-.064:-.145;
    p.pitch+=(pitch-p.pitch)*DT*6;
    // Aim for a toe-height contact by jumping about 0.10 s before the rail.
    const face=p.ground&&!p.low?p.frontObstacle(2):null;
    const vault=face?.short&&face.distance<=(p.vx*face.ix+p.vz*face.iz)*.105;
    if(action!=='s')this.duck=Math.max(0,this.duck-DT);
    if(!action&&this.hops&&p.ground&&p.landed>0){
      action='j';this.hops--;
    }
    const jump=action==='j'||action==='k'||vault,crouch=this.duck>0;
    // Keep crouch through takeoff, then free the next wall contact.
    if(jump)this.duck=0;
    // Stay on the face until the kick. A lateral counter-steer here
    // would explicitly tell the controller to let go of the wall.
    const lineUp=p.wall||!p.ground&&next[2]==='k';
    return {forward:lineUp?1:Math.cos(diff),strafe:lineUp?0:Math.sin(diff),
      jump,slide:crouch&&!wasDucking,crouch};
  }
}
