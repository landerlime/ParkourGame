import {chapter,clamp} from './level.js';
import {inStageGoal} from './maps/catalog.js';
import {DT} from './physics.js';
import {cameraMotion} from './motion.js';
import {capturePose,applyPose,POSE_WIDTH} from './replay-body.js';
import {encodeReplay,decodeReplay,MAX_TICKS} from './replay-codec.js';

// Keep existing recordings when the geometry and previous routes still match.
export function courseKey(map=chapter){
  return ({strand:'best-strand-scenery-5',nap:'best-nap-diagonal-gate',
    summer:'best-summer-windmills',shift:'best-shift-office'})[map.id]??'best-'+map.id;
}

// SRP v1 channels in wire order. Scales are integer units per metre,
// radian, second, etc. No script, inputs, identities or audio in a track.
const scale={
  x:1000,y:1000,z:1000,yaw:10000,pitch:10000,eye:1000,raise:1000,
  lift:1000,nod:10000,tilt:10000,slideView:1000,
  vx:100,vy:100,vz:100,floor:100,stepPhase:100,steps:1000,running:100,
  travelled:100,respawning:120,time:120,mountAge:120,
  fov:10,motion:100
};
const continuous=Object.keys(scale);
const discrete=['flags','cp','heldCode','installedCode','slot','carryTick','plungeTick','events','impactSpeed'];
const fields=[...continuous,...discrete];
const col=Object.fromEntries(fields.map((k,i)=>[k,i]));
const width=fields.length+POSE_WIDTH;
const sounds=['step','jump','land','kick','slide','wall','climb','vault','mantle','fall','respawn',
  'split','pinwheel','mount','install','splash','lastLeap','finish'];
const sampleSteps=4;
const pack=list=>list?.reduce((bits,id,i)=>bits|((id+1)<<(3*i)),0)??0;
const tickOf=t=>Math.round(t/DT);

export class ReplayRecorder {
  constructor(){
    this.course=courseKey();
    this.ticks=this.length=this.events=this.impactSpeed=0;
    this.frames=new Int32Array(width*1024);
  }
  event(name,amount){
    const i=sounds.indexOf(name);
    if(i>=0)this.events|=1<<i;
    if(name==='land'||name==='splash')this.impactSpeed=Math.round(Math.abs(amount)*10);
  }
  // Called after physics, including the step that emits finish. Waiting
  // before the start and opening the pause menu don't create any samples.
  tick(p,settings){
    if(!p.started||!this.frames)return;
    if(++this.ticks>MAX_TICKS){this.frames=null;return}
    if(this.ticks===1)this.append(p,settings,true);
    if(this.ticks%sampleSteps===0||p.complete)this.append(p,settings,false);
  }
  append(p,settings,first){
    if(this.length===this.frames.length){
      const larger=new Int32Array(this.length*2);
      larger.set(this.frames);
      this.frames=larger;
    }
    const other={
      ...cameraMotion(p),steps:p.foot+p.stride,travelled:Math.min(4,p.travelled),
      mountAge:p.mount?.age??0,time:first?0:p.time,fov:settings?.fov??72,motion:settings?.motion??.75
    };
    for(const k of continuous)this.frames[this.length++]=Math.round((other[k]??p[k])*scale[k]);
    const flags=(p.ground?1:0)|(p.low?2:0)|(p.slide>0?4:0)|
      (p.action==='run'||p.action==='max'?8:0)|(p.pinwheels<<4);
    this.frames.set([flags,p.cp,pack(p.held),pack(p.installed),p.mount?.slot??-1,
      tickOf(p.carryAt),p.plungeAt==null?-1:tickOf(p.plungeAt),first?0:this.events,first?0:this.impactSpeed],this.length);
    this.length+=discrete.length;
    this.frames.set(capturePose(p),this.length);
    this.length+=POSE_WIDTH;
    if(!first)this.events=this.impactSpeed=0;
  }
  finish(p){
    if(!this.frames||!this.ticks||!p.complete)return null;
    return encodeReplay({course:this.course,ticks:this.ticks,scoreTicks:tickOf(p.time),width,
      frames:this.frames.subarray(0,this.length)});
  }
}

function check(ok){
  if(!ok)throw Error('回放数据与当前关卡或成绩不符');
}
function unpack(code){
  return Array.from({length:4},(_,i)=>((code>>>(i*3))&7)-1);
}

// Validate data from other devices before letting it select an object,
// stage or camera. This checks renderability, not leaderboard eligibility.
function validate({frames,ticks,scoreTicks},map){
  let last=0;
  for(let i=0;i<frames.length;i+=width){
    const value=k=>frames[i+col[k]];
    const t=value('time'),slot=value('slot'),flags=value('flags');
    check(t>=last&&t-last<=sampleSteps&&t<=scoreTicks);
    check(value('cp')>=0&&value('cp')<=(map.stages?.length??map.pinwheels?.length??1));
    check(flags>=0&&flags<=255&&value('fov')>=500&&value('fov')<=1000&&value('motion')>=0&&value('motion')<=100);
    check(Math.abs(value('pitch'))<=16000&&Math.abs(value('yaw'))<=1e9);
    check(Math.abs(value('lift'))<=5000&&Math.abs(value('tilt'))<=35000&&Math.abs(value('nod'))<=15000);
    check(value('eye')>0&&value('eye')<5000&&Math.abs(value('raise'))<10000);
    for(const key of ['x','y','z'])check(Math.abs(value(key))<2000000);
    for(const key of ['vx','vy','vz'])check(Math.abs(value(key))<50000);
    check(value('respawning')>=0&&value('respawning')<=120&&value('impactSpeed')>=0&&value('impactSpeed')<5000);
    check(value('steps')>=0&&value('steps')<=1e7&&value('running')>=0&&value('running')<=201);
    check(value('slideView')>=0&&value('slideView')<=1000&&value('travelled')>=0&&value('travelled')<=400);
    check(Math.abs(value('floor'))<200000&&value('events')>=0&&value('events')<(1<<sounds.length));
    if(map.pinwheels){
      check(slot>=-1&&slot<4&&value('mountAge')>=0&&value('mountAge')<=120);
      for(const key of ['heldCode','installedCode'])check(unpack(value(key)).every(v=>v<4));
    }else check(slot===-1&&flags<16&&!(value('events')&(7<<sounds.indexOf('pinwheel'))));
    last=t;
  }
  check(last===scoreTicks&&frames[col.time]===0&&(map.pinwheels||ticks===scoreTicks));
}

// Upload validation must not switch the simulation's active map.
export function validateFinish(bytes,map,options){
  const data=decodeReplay(bytes,courseKey(map),width,options);
  validate(data,map);
  const {frames}=data,last=frames.length-width,finish=1<<sounds.indexOf('finish');
  let cp=0;
  for(let i=0;i<=last;i+=width){
    const next=frames[i+col.cp];
    if(map.openFinish&&next===map.stages.length){
      // Open finishes can be reached from any checkpoint.
      // Coordinates are rounded to millimetres in the recording.
      check(i===last&&inStageGoal(map,frames[i+col.x]/scale.x,
        frames[i+col.y]/scale.y,frames[i+col.z]/scale.z,.001));
    }else if(map.stages&&next>cp+1&&next<map.stages.length){
      // A shortcut records one split at the landing, with no intermediate frames.
      check(frames[i+col.events]&(1<<sounds.indexOf('split')));
    }else check(next===cp||next===cp+1);
    cp=next;
    check(!!(frames[i+col.events]&finish)===(i===last));
  }
  check(cp===(map.stages?.length??map.pinwheels?.length??1));
}

export function openReplay(bytes,course,score){
  check(course===courseKey());
  const data=decodeReplay(bytes,course,width);
  const {ticks,frames,scoreTicks}=data;
  check(Number.isFinite(score)&&Math.abs(score/DT-scoreTicks)<.001);
  validate(data,chapter);
  const duration=ticks*DT,last=frames.length/width-1;
  const rowAt=t=>t>=duration?last:Math.min(last-1,Math.floor(t/(DT*sampleSteps)+1e-8));
  function at(t){
    t=clamp(t,0,duration);
    const row=rowAt(t),a=row*width,b=Math.min(a+width,frames.length-width);
    const span=Math.min(sampleSteps,ticks-row*sampleSteps);
    // Never interpolate through a fall/teleport back to the checkpoint.
    const cut=frames[a+col.respawning]>0&&frames[b+col.respawning]===0;
    const u=a===b||cut?0:clamp((t/DT-row*sampleSteps)/span);
    const read=(i,blend=false)=>{
      const x=frames[a+i];
      return blend?x+(frames[b+i]-x)*u:x;
    };
    const p={complete:row===last};
    for(const k of continuous)p[k]=read(col[k],true)/scale[k];
    const turn=(frames[b+col.yaw]-frames[a+col.yaw])/scale.yaw;
    p.yaw=read(col.yaw)/scale.yaw+u*Math.atan2(Math.sin(turn),Math.cos(turn));
    p.cameraMotion={lift:p.lift,nod:p.nod,tilt:p.tilt};
    p.speed=Math.hypot(p.vx,p.vz);
    p.foot=Math.floor(p.steps);p.stride=p.steps-p.foot;
    const flags=read(col.flags);
    p.ground=!!(flags&1);p.low=!!(flags&2);p.slide=flags&4?1:0;
    p.action=p.slide?'slide':flags&8?'run':'stand';
    p.cp=read(col.cp);
    p.plungeAt=read(col.plungeTick)<0?null:read(col.plungeTick)*DT;
    if(chapter.pinwheels){
      p.pinwheels=flags>>4;
      p.held=unpack(read(col.heldCode)).filter(id=>id>=0);
      p.installed=unpack(read(col.installedCode));
      const slot=read(col.slot);
      p.mount=slot<0?null:{slot,age:read(col.mountAge,slot===frames[b+col.slot])*DT};
      p.carryAt=read(col.carryTick)*DT;
    }
    applyPose(p,(i,blend)=>read(fields.length+i,blend));
    return p;
  }
  function events(from,to,emit){
    for(let row=rowAt(from)+1;row<=rowAt(to);row++){
      const offset=row*width,bits=frames[offset+col.events];
      if(!bits)continue;
      const p=at(Math.min(duration,row*sampleSteps*DT));
      sounds.forEach((name,i)=>{
        if(!(bits&(1<<i))||name==='vault'&&!p.vault)return;
        emit(name,name==='step'?p.speed:frames[offset+col.impactSpeed]/10,p);
      });
    }
  }
  return {duration,scoreTicks,at,events};
}
