import {heightAt,nearby} from './level.js';
import {DT,tune} from './physics.js';

export const tagCooldown=Object.freeze({shock:10,pounce:7,super:6});
const ghostGround=970/100; // HUD cm/s to simulation m/s
export const tagConfig=Object.freeze({
  hide:8,hunt:40,ghostScale:ghostGround/tune.ground,shockRadius:8,stun:.2,pounceTime:.48
});

// Scale locomotion only. Both teams fit through the same openings and use
// the same input windows, gravity, camera and fixed-step collision sweeps.
const ghostMotion={...tune,ground:ghostGround};
for(const key of [
  'walk','acceleration','brake','stopDecel','overspeedDrag',
  'airAdjustSpeed','airAdjustThreshold','airAdjustDistance','airAdjustAccel','airAdjustBrake',
  'jumpHeight','wallJumpHeight','reboundSpeed','reboundHeight','chainBoost','boostLimit',
  'slideBoost','slideBrake','slideDrag','wallBase','wallBoost','wallLift','wallSink','climbBase','climbReach'
])ghostMotion[key]*=tagConfig.ghostScale;
Object.freeze(ghostMotion);

const idle={},locked={focus:true};
const countDown=(t,dt)=>t<=dt+1e-8?0:t-dt;

// Both navigation and close-range hits use the pool's solid rectangles.
export function crosses(o,a,b,r=0){
  const dx=b.x-a.x,dz=b.z-a.z;
  if(!dx&&(a.x<o.x0-r||a.x>o.x1+r)||!dz&&(a.z<o.z0-r||a.z>o.z1+r))return false;
  const x0=dx?(o.x0-r-a.x)/dx:0,x1=dx?(o.x1+r-a.x)/dx:1;
  const z0=dz?(o.z0-r-a.z)/dz:0,z1=dz?(o.z1+r-a.z)/dz:1;
  return Math.max(0,Math.min(x0,x1),Math.min(z0,z1))<=Math.min(1,Math.max(x0,x1),Math.max(z0,z1));
}

// Contact includes a short arm's reach. Test the shared vertical span,
// including slides, then clip the line between bodies against pool walls.
const reach=2*tune.radius+.28;
function touches(a,b){
  const dx=b.x-a.x,dz=b.z-a.z;
  if(dx*dx+dz*dz>reach*reach)return false;
  const lo=Math.max(a.y,b.y),hi=Math.min(a.y+a.h,b.y+b.h);
  if(hi-lo<.04)return false;
  const y=(lo+hi)*.5;
  for(const o of nearby(a.x,a.z)){
    if(y<=o.base||y>=o.top||!crosses(o,a,b))continue;
    // The upper end of a ramp must not block tags on its lower half.
    if(o.slope&&y>=Math.max(heightAt(o,a.x,a.z),heightAt(o,b.x,b.z)))continue;
    return false;
  }
  return true;
}

// A forced release consumes any buffered wall kick. A vault normally
// carries the feet through a lip, so return to its clear side if needed.
function interrupt(p){
  if(p.wall||p.scramble||p.vault){
    if(p.vault&&!p.hasClearance(p.x,p.z,p.y,p.h)){
      p.x=p.vault.x;p.z=p.vault.z;
    }
    p.vy=Math.min(0,p.vy);
    p.wallLock=tune.wallCancel;
    p.blockedSide=0;
  }
  p.wall=p.lostWall=p.scramble=p.dropWall=p.vault=p.vaultTop=null;
  p.lean=p.wallGrace=p.buffer=p.coyote=p.takeoff=p.carry=p.rebound=0;
  p.boost=p.slide=p.queuedSlide=p.landed=p.contactBoost=p.contactSpeed=0;
  p.chainReady=p.jumped=false;
  p.airAdjustLeft=p.hopRetention=null;
  p.airLimit=p.ground?0:p.motion.ground;
  p.vx=p.vz=0;
}

export function pounceSpeed(speed){
  // Full +90% at running pace, taper linearly to zero at twice that
  // pace. A runner carrying more speed can still redirect it.
  speed=Math.max(speed,ghostGround);
  return speed*(1+.9*Math.max(0,2-speed/ghostGround));
}
function pounce(p,a){
  const speed=Math.max(p.speed,ghostGround),launch=pounceSpeed(speed);
  const flat=launch*Math.cos(p.pitch);
  interrupt(p);
  p.vx=flat*Math.sin(p.yaw);p.vz=flat*Math.cos(p.yaw);
  p.vy=launch*Math.sin(p.pitch);
  if(p.vy>0)p.ground=false;
  a.lunging=tagConfig.pounceTime;
  a.entrySpeed=speed;
}
function stopPounce(p,a){
  a.lunging=0;
  p.vx=p.vy=p.vz=0;
  p.limitAfterContact();
}

export class TagRound {
  constructor(players,{random=Math.random,emit=()=>{}}={}){
    this.players=players;
    this.actors=players.map(p=>{
      p.motion=tune;
      return {ghost:false,dead:false,skill:null,stun:0,cooldown:0,lunging:0,
        superSlide:false,infectedAt:null,catches:0,kills:0};
    });
    this.random=random;
    this.emit=emit;
    this.humans=players.length;
    this.ghosts=0;
    this.phase='hide';
    this.first=this.winner=null;
    this.time=0;
    this.remaining=tagConfig.hide;
  }
  infect(i,source){
    const a=this.actors[i];
    a.ghost=true;
    a.infectedAt=this.time;
    a.superSlide=false;
    a.cooldown=a.stun=0;
    this.players[i].motion=ghostMotion;
    this.humans--;this.ghosts++;
    if(source===undefined){
      this.first=i;
      a.skill=this.random()<.5?'shock':'pounce';
      this.emit('first',i);
    }else{
      this.actors[source].catches++;
      a.skill=null;
      this.emit('infect',i,source);
    }
    if(this.humans===1){
      const last=this.actors.findIndex(b=>!b.ghost);
      this.actors[last].skill='super';
      this.emit('last',last);
    }
  }
  cast(i){
    const a=this.actors[i];
    a.cooldown=tagCooldown[a.skill];
    this.emit('skill',i,a.skill);
    if(a.skill==='pounce')pounce(this.players[i],a);
    if(a.skill!=='shock')return;
    const origin=this.players[i];
    for(let j=0;j<this.actors.length;j++){
      const b=this.actors[j],q=this.players[j];
      if(b.ghost||b.dead||q.respawning)continue;
      const dy=origin.y+origin.h*.5-q.y-q.h*.5;
      if((origin.x-q.x)**2+dy*dy+(origin.z-q.z)**2>tagConfig.shockRadius**2)continue;
      interrupt(q);
      b.superSlide=false;
      b.stun=tagConfig.stun;
      this.emit('stun',j,i);
    }
  }
  move(i,input){
    const a=this.actors[i],p=this.players[i];
    if(a.dead)return;
    if(a.stun)return p.tick(locked);
    if(a.lunging){
      const speed=p.speed;
      p.tick(locked,true);
      if(p.speed<speed-1e-6)stopPounce(p,a);
      return;
    }
    // A tap supplies the crouch hold for this slide only. Jumping or
    // leaving the edge still cancels it through the ordinary controller.
    const start=input.skill&&a.skill==='super'&&!a.cooldown&&p.ground&&!p.slide&&
      p.speed>=tune.ground-1e-6;
    if(start||a.superSlide)input={...input,crouch:true,slide:!!start,forward:input.forward||1};
    p.tick(input);
    if(start&&p.slide){
      a.superSlide=true;
      this.cast(i);
    }
    if(!p.slide)a.superSlide=false;
  }
  contacts(){
    const {players,actors}=this;
    for(let i=0;i<actors.length;i++){
      const ghost=actors[i],p=players[i];
      // A newly infected runner cannot propagate a second hit in the
      // same physics sample just because their index is higher.
      if(!ghost.ghost||ghost.dead||p.respawning||ghost.infectedAt===this.time)continue;
      let target=-1,nearest=Infinity;
      for(let j=0;j<actors.length;j++){
        const q=players[j];
        if(actors[j].ghost||q.respawning||!touches(p,q))continue;
        const d=(q.x-p.x)**2+(q.z-p.z)**2;
        if(d<nearest){nearest=d;target=j}
      }
      if(target<0)continue;
      if(ghost.lunging)stopPounce(p,ghost);
      const human=actors[target];
      if(human.superSlide&&players[target].speed>.01){
        ghost.dead=true;
        this.ghosts--;
        human.kills++;
        this.emit('kill',i,target);
      }else this.infect(target,i);
    }
  }
  // One step per Runner simulation tick, including when everyone hides
  // without moving. Resolve instant skills before moving either side.
  step(inputs,dt=DT){
    if(this.phase==='over')return;
    this.time+=dt;
    this.remaining=countDown(this.remaining,dt);
    if(this.phase==='hide'){
      for(let i=0;i<this.players.length;i++)this.players[i].tick(inputs[i]||idle);
      if(!this.remaining){
        this.phase='hunt';
        this.remaining=tagConfig.hunt;
        this.infect(Math.floor(this.random()*this.actors.length));
      }
      return;
    }
    for(let i=0;i<this.actors.length;i++){
      const a=this.actors[i];
      if(a.dead)continue;
      a.stun=countDown(a.stun,dt);
      a.cooldown=countDown(a.cooldown,dt);
      if(a.lunging){
        a.lunging=countDown(a.lunging,dt);
        if(!a.lunging){
          const p=this.players[i],k=a.entrySpeed/p.speed;
          if(k<1){p.vx*=k;p.vz*=k}
        }
      }
    }
    const first=this.actors[this.first];
    if(inputs[this.first]?.skill&&!first.dead&&!first.cooldown&&!this.players[this.first].respawning)this.cast(this.first);
    for(let i=0;i<this.players.length;i++)this.move(i,inputs[i]||idle);
    this.contacts();
    if(!this.humans||!this.ghosts||!this.remaining){
      this.winner=this.humans?'human':'ghost';
      this.phase='over';
      this.emit('over',this.winner);
    }
  }
}
