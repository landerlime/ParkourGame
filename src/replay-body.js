import {clamp,floorAt,heightAt} from './level.js';

// Signed action (side or held), inward normal angle, plane offset, height,
// start time, action parameter, climb phase and vault duration. Store a
// fixed world plane so interpolating the player doesn't move a planted hand.
export const POSE_WIDTH=8;
const WALL=1,CLIMB=2,MANTLE=3,PERFECT=4,NORMAL=5,MISS=6,SLIDE_JUMP=7;
const milli=x=>Math.round(x*1000);

export function capturePose(p){
  const w=p.wall,a=p.scramble,v=p.vault;
  if(!w&&!a&&!v)return [p.slideJump?SLIDE_JUMP:0,0,0,0,p.slideJump?milli(p.time-p.jumpAge):0,0,0,0];
  const front=a||v;
  const b=w?w.body:a?a.o:v.body;
  const ix=w?w.ix:front.dx,iz=w?w.iz:front.dz;
  const plane=b.cut?.face??(ix?ix*b[ix>0?'x0':'x1']:iz*b[iz>0?'z0':'z1']);
  const gap=plane-p.x*ix-p.z*iz;
  const top=heightAt(b,p.x+gap*ix,p.z+gap*iz);
  let type,parameter;
  if(w){
    type=w.side*WALL;
    parameter=milli(w.at);
  }else if(a){
    type=a.held?CLIMB:-CLIMB;
    parameter=a.slip==null?-1:milli(a.slip);
  }else{
    type=v.side*(!v.short?MANTLE:v.grade==='perfect'?PERFECT:v.grade==='normal'?NORMAL:MISS);
    parameter=milli(v.rising);
  }
  return [type,Math.round(Math.atan2(ix,iz)*1e6),milli(plane),milli(top),
    milli(p.time-(v?v.time:p.wallTime)),parameter,milli(p.climbPhase),v?milli(v.dur):0];
}

// Decode only kinematic constraints. No replay value indexes a scene object
// or writes to the active collision world. A foot can overhang a ledge by
// the capsule radius, or briefly move past it between two samples.
export function applyPose(p,read){
  p.support=p.ground?(floorAt(p.x,p.y,p.z,.31,p.cp)??{top:p.y}):null;
  p.wall=p.scramble=p.vault=null;
  p.wallTime=p.climbPhase=0;
  const action=read(0),kind=Math.abs(action);
  p.slideJump=kind===SLIDE_JUMP;
  p.jumpAge=p.slideJump?clamp(p.time-read(4)/1000,0,10):2;
  if(!Number.isInteger(kind)||kind<WALL||kind>MISS)return;
  const side=Math.sign(action),angle=read(1)/1e6;
  const ix=Math.sin(angle),iz=Math.cos(angle);
  const replayContact={
    gap:clamp(read(2)/1000-ix*p.x-iz*p.z,-2,2),
    top:clamp(read(3)/1000-p.y-p.eye,-4,4)
  };
  const age=clamp(p.time-read(4)/1000,0,3600),param=read(5)/1000;
  if(kind===WALL){
    p.wallTime=age;
    p.wall={side,at:clamp(param,0,p.time),ix,iz,tx:-iz*side,tz:ix*side,replayContact};
    return;
  }
  // Phase grows monotonically during a climb. Don't blend back toward
  // zero on the last sample before release.
  const phase=read(6);
  p.climbPhase=clamp(Math.max(phase,read(6,true))/1000,0,100);
  if(kind===CLIMB){
    p.wallTime=age;
    p.scramble={dx:ix,dz:iz,held:side>0,slip:param<0?null:clamp(param),replayContact};
  }else{
    const dur=clamp(read(7)/1000,.01,3);
    const grade=kind===MANTLE?null:kind===PERFECT?'perfect':kind===NORMAL?'normal':'miss';
    p.vault={dx:ix,dz:iz,side,short:kind!==MANTLE,grade,time:Math.min(dur,age),
      dur,rising:clamp(param,0,dur-.001),replayContact};
  }
}
