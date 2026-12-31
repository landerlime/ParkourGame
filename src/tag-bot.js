import {clamp} from './level.js';
import {DT,tune} from './physics.js';
import {tagNav,distance} from './tag-nav.js';
import {pounceSpeed,tagConfig} from './tag-round.js';
import {Parkour,wallBridge} from './tag-parkour.js';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const predict=(p,t)=>({x:p.x+p.vx*t,z:p.z+p.vz*t,y:p.y});
const assigned=new WeakMap();
const separation=(q,team,cap)=>{
  for(const a of team)if(a)cap=Math.min(cap,distance(q,a));
  return cap;
};

// Solve for the time the pounce and a moving runner reach the same point.
// A target moving away at the launch speed cannot be intercepted.
function intercept(p,e){
  const x=e.x-p.x,z=e.z-p.z;
  const speed=pounceSpeed(p.speed);
  const a=speed*speed-e.vx*e.vx-e.vz*e.vz,b=x*e.vx+z*e.vz,c=x*x+z*z;
  const closing=Math.sqrt(b*b+a*c)-b;
  if(!(closing>0))return;
  const t=c/closing;
  if(t<tagConfig.pounceTime-.03)return predict(e,t);
}

// Project two runners onto their current lines and make space before
// they meet. Check the new line, especially beside an exposed platform.
function separate(nav,p,q,team){
  const d=distance(p,q);
  if(d<3)return q;
  const x=(q.x-p.x)/d,z=(q.z-p.z)/d,speed=Math.max(p.speed,p.motion.ground);
  let steer=0;
  for(const a of team){
    if(Math.abs(a.y-p.y)>2||distance(p,a)>12)continue;
    const dx=a.x-p.x,dz=a.z-p.z,rx=a.vx-speed*x,rz=a.vz-speed*z;
    const t=clamp(-(dx*rx+dz*rz)/(rx*rx+rz*rz+.01),0,.52);
    const u=dx+rx*t,v=dz+rz*t;
    const miss=Math.hypot(u,v);
    if(miss<3.6&&dx*x+dz*z>-.5)steer+=Math.sign(v*x-u*z||1)*(3.6-miss);
  }
  if(!steer)return q;
  const forward=Math.min(d,4.5),side=clamp(steer*1.5,-4,4);
  const turn={x:p.x+x*forward+z*side,z:p.z+z*forward-x*side,y:p.y};
  return nav.clear(p,turn)?turn:q;
}

export class TagBot {
  constructor(index,random=Math.random){
    this.index=index;
    this.random=random;
    this.think=this.memory=this.recover=this.slow=0;
    this.lead=.34+random()*.49;
    this.turn=index%2?1:-1;
    this.moves=new Parkour();
  }
  // Keep moving between cover, leaving room for a fast approach and
  // another exit. Spread out without running off to opposite ends of a map.
  roam(nav,p,allies,round){
    let goals=assigned.get(round);
    if(!goals)assigned.set(round,goals=[]);
    goals[this.index]=null;
    let best=-Infinity,goal;
    for(const q of nav.nodes){
      const d=distance(p,q);
      if(d<7||d>27||q.depth>16||q.edges.length<3)continue;
      const momentum=(p.vx*(q.x-p.x)+p.vz*(q.z-p.z))/d;
      const space=separation(q,goals,13)+separation(q,allies,10)*.6;
      let score=space+.58*momentum-Math.abs(d-19)*.65-Math.abs(q.y-p.y)*.7+
        this.random()*4-Math.max(0,Math.hypot(q.x,q.z)-29)*1.1-
        .8*Math.max(0,7-q.edges.length);
      if(score+5<=best)continue;
      if(nav.clear(p,q))score+=5;
      if(score>best){best=score;goal=q}
    }
    goals[this.index]=goal;
    return goal;
  }
  search(nav,p,zone){
    if(this.trail&&this.memory>0&&distance(p,this.trail)>2)return this.trail;
    // The pack knows the approximate district of a distant runner.
    // Sweep the room if the last sighting was already checked.
    if(distance(p,zone)>10)return zone;
    let score=-Infinity;
    this.memory=1.25;
    for(const n of nav.nodes){
      const d=distance(p,n);
      if(d<10||d>24||n.edges.length<4)continue;
      const value=this.random()*10+.55*(p.vx*(n.x-p.x)+p.vz*(n.z-p.z))/d-
        distance(n,zone)-Math.abs(n.y-p.y);
      if(value>score){score=value;this.trail=n}
    }
    return this.trail;
  }
  escape(nav,p,enemies,allies){
    let best=-Infinity,goal;
    // Score the closest crossing as well as the end of the escape line.
    for(const q of nav.nodes){
      const d=distance(p,q);
      if(d<5||d>24||q.edges.length<4)continue;
      const x=(q.x-p.x)/d,z=(q.z-p.z)/d;
      let safety=28;
      for(const e of enemies){
        const ahead=(e.x-p.x)*x+(e.z-p.z)*z;
        const t=clamp(ahead,0,d);
        const near=Math.hypot(e.x-p.x-t*x,e.z-p.z-t*z);
        safety=Math.min(safety,distance(q,e)+Math.min(near,6)-Math.max(0,5-near)*clamp(ahead*.5)*3);
      }
      const score=safety+separation(q,allies,6)*.6+.5*(x*p.vx+z*p.vz)-.48*Math.abs(d-16)-
        Math.max(0,8-q.edges.length)+this.random()*1.5+(q===this.goal?3:0);
      if(score>best&&nav.clear(p,q)){best=score;goal=q}
    }
    return goal;
  }
  plan(players,round,actor,p){
    const nav=tagNav(),enemies=[],allies=[];
    nav.prepare(p);
    let best=Infinity,target,zone=p,nearest=Infinity;
    for(const [i,a] of round.actors.entries()){
      if(a.dead||i===this.index)continue;
      const q=players[i];
      if(q.respawning)continue;
      if(a.ghost===actor.ghost){allies.push(q);continue}
      const d=distance(p,q);
      if(d<nearest){nearest=d;zone={x:Math.round(q.x/16)*16,z:Math.round(q.z/16)*16,y:p.y}}
      const audible=d<11&&q.speed>3;
      if(d>=(actor.ghost?38:16))continue;
      const clear=nav.clear(p,q);
      if(!audible&&!clear&&!nav.visible(p,q))continue;
      enemies.push(q);
      let cost=d+(q===this.target?-3:0)+(clear?0:3);
      if(actor.ghost&&d>5)for(let j=0;j<players.length;j++){
        const other=round.actors[j];
        if(other.ghost&&!other.dead&&j!==this.index&&distance(players[j],q)<d)cost+=3;
      }
      if(cost<best){target=q;best=cost}
    }
    this.target=target;
    this.think=(target?.12:.18)+this.random()*.06;
    this.attack=false;
    if(this.recover>0&&this.next&&distance(p,this.next)>1)return;
    this.recover=0;
    if(!target){
      if(actor.ghost)this.goal=this.search(nav,p,zone);
      else if(!this.goal||distance(p,this.goal)<Math.max(3,p.speed*.35))
        this.goal=this.roam(nav,p,allies,round);
    }else if(actor.ghost){
      const d=distance(p,target);
      const flank=allies.some(a=>distance(a,target)+1<d);
      const lead=flank?Math.min(1.25,d*.11):Math.min(.72,d*.08)*this.lead;
      const cut=predict(target,lead);
      if(flank&&d>5){
        const offset=(this.index%3-1)*Math.min(4,(d-5)*.5)/d;
        cut.x+=(target.z-p.z)*offset;
        cut.z-=(target.x-p.x)*offset;
      }
      this.goal=nav.clear(target,cut)?cut:target;
      this.trail=predict(target,.28);this.memory=1.35;
    }else if(actor.skill==='super'&&!actor.cooldown&&distance(p,target)<9&&Math.abs(target.y-p.y)<1&&
        nav.clear(p,target,true)){
      this.attack=true;
      this.goal=predict(target,.11);
    }else this.goal=this.escape(nav,p,enemies,allies)??this.roam(nav,p,allies,round);
    const crossing=actor.ghost&&this.goal&&p.ground&&!nav.clear(p,this.goal)&&wallBridge(p,this.goal,nav);
    this.next=crossing||this.goal&&nav.waypoint(p,this.goal);
    if(crossing)this.crossing=crossing;
    if(this.next&&!actor.ghost&&!target)this.next=separate(nav,p,this.next,allies);
    if(!this.next||distance(p,this.next)<.65&&(!actor.ghost||!target||distance(p,target)>2)){
      this.next=nav.sidestep(p,this.next,this.turn)??this.goal;
    }
    this.moves.plan(p,this.next,nav,!this.attack);
  }
  // Check displacement rather than the speedometer: shuffling back and
  // forth against a column can show a full-speed reading every frame.
  progress(p,nav,dt){
    this.slow=p.ground&&p.speed<1.4?this.slow+dt:0;
    if(!this.anchor||distance(this.anchor,p)>2.6||Math.abs(this.anchor.y-p.y)>1.7){
      this.anchor=predict(p,0);this.elapsed=0;
    }
    this.elapsed+=dt;
    if(this.slow<.32&&this.elapsed<.86)return;
    this.anchor=null;this.slow=0;
    const avoid=this.next;
    this.turn=-this.turn;
    const exit=nav.sidestep(p,avoid,this.turn);
    if(exit){
      this.recover=.64;
      this.next=exit;
      this.moves.plan(p,exit,nav,false);
    }
    this.think=.1;
    this.goal=this.trail=null;
  }
  drive(players,round,dt=DT){
    const actor=round.actors[this.index],p=players[this.index];
    if(actor.dead||round.phase==='over'||actor.stun>0||actor.lunging>0||p.respawning){
      this.think=this.recover=0;this.anchor=this.crossing=null;
      return {};
    }
    if(actor.superSlide)return {forward:1,crouch:true};
    if(p.vault||p.scramble){
      this.think=0;
      if(p.scramble&&(p.scramble.slip!=null||p.scramble.o.top-p.y>p.motion.climbReach)){
        this.goal=this.trail=this.crossing=null;
        return {jump:true};
      }
      return {forward:1};
    }
    this.think-=dt;this.memory=Math.max(0,this.memory-dt);
    this.recover=Math.max(0,this.recover-dt);
    const change=this.phase!==round.phase||this.ghost!==actor.ghost||this.skill!==actor.skill;
    if(change){
      this.phase=round.phase;this.ghost=actor.ghost;this.skill=actor.skill;
      this.recover=this.slow=0;
      this.goal=this.trail=this.anchor=null;
    }
    if(this.crossing&&(distance(p,this.crossing)<1.5||p.time>=this.crossing.until)){
      this.crossing=null;this.think=0;
    }
    if(!this.crossing&&(this.think<=0||change))this.plan(players,round,actor,p);
    const nav=tagNav();
    if(!this.crossing)this.progress(p,nav,dt);
    let q=this.next;
    const e=this.target;
    if(!q)return {forward:1};
    const d=distance(p,q);
    if(d<Math.max(1.35,p.speed*.19))this.think=Math.min(this.think,.04);
    // Steer back onto the deck instead of waiting at a drop for an input
    // that can never become safe while stationary.
    const brake=p.ground?Math.max(.13,p.speed/p.motion.acceleration):Math.min(.48,.12+p.speed*.025);
    if(!this.crossing&&!this.recover&&p.speed>4&&nav.exposed(p,brake)){
      const exit=nav.sidestep(p,predict(p,brake),this.turn);
      if(exit){
        this.goal=this.trail=null;
        this.next=q=exit;this.recover=.65;this.think=.12;
        this.turn=-this.turn;
        this.moves.plan(p,q,nav,false);
      }
    }
    const range=e?distance(p,e):Infinity;
    const pursuit=actor.ghost||this.attack;
    const pitch=pursuit&&range<11?Math.atan2(e.y-p.y,range)+.025:-.045;
    p.pitch+=(pitch-p.pitch)*dt*15;
    let skill=false;
    if(e&&!actor.cooldown&&round.phase==='hunt'){
      const error=wrap(Math.atan2(q.x-p.x,q.z-p.z)-p.yaw);
      if(actor.skill==='shock')skill=Math.hypot(range,p.y-e.y)<(e.wall?tagConfig.shockRadius:5.6);
      if(actor.skill==='pounce'&&q===this.goal&&Math.abs(p.y-e.y)<1.4&&
          range>2&&range<9&&p.speed>7){
        const hit=intercept(p,e);
        if(hit&&nav.clear(p,hit,true)){
          q=hit;
          const reach=pounceSpeed(p.speed)*tagConfig.pounceTime;
          skill=Math.abs(wrap(Math.atan2(hit.x-p.x,hit.z-p.z)-p.yaw))<.095&&
            nav.supported(p.x+Math.sin(p.yaw)*reach,p.z+Math.cos(p.yaw)*reach,p.y);
        }
      }
      if(this.attack&&p.ground&&p.speed>=tune.ground-1e-6)
        skill=range<2.2||range<6&&Math.abs(error)<.3;
    }
    // Drop out of the run in time to tag a lower target at ground level.
    const descent=actor.ghost&&e&&q===this.goal&&p.y-e.y>3&&
      range<p.speed*(.21+Math.sqrt(2*(p.y-e.y)/tune.gravity));
    const urgent=!this.crossing&&(this.attack||this.recover>0||actor.ghost&&range<7||descent);
    const input=this.moves.move(p,q,nav,dt,{attack:this.attack,skill,urgent});
    input.skill=skill;
    return input;
  }
}
