// Run outside the game. Predict the next horizontal heading from one
// measured velocity, two view angles and a stable input bit mask.
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {scanReplays,median,dt} from './replay-data.mjs';
import {projectInput,integrateInput,brakeToRest} from '../src/steering.js';
import {DT,tune} from '../src/physics.js';

const degrees=180/Math.PI;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const error=(a,b)=>Math.abs(wrap(a-b))*degrees;
const kind=s=>s.slide?'slide':s.mode===0?(s.motion===1?'ground':s.motion===3?'air':null):null;
const axes=b=>[Number(!!(b&1))-Number(!!(b&2)),Number(!!(b&4))-Number(!!(b&8))];
const heading=s=>Math.atan2(s.vy,s.vx);
const inputHeading=s=>{
  const [f,r]=axes(s.keys);
  return s.yaw+Math.atan2(r,f);
};

// Throw away mode boundaries and key transitions as 20 Hz samples don't
// tell us when, within a frame, those events happened.
export function collectTurns(samples,groups){
  if(!samples.some(s=>s.keys))return false;
  for(let i=2;i<samples.length-1;i++){
    const a=samples[i-2],x=samples[i-1],y=samples[i],z=samples[i+1],mode=kind(x);
    if(!mode||[a,y,z].some(s=>s.keys!==x.keys||kind(s)!==mode))continue;
    if(!x.keys){
      if(mode==='ground'&&x.h>0&&y.h>3&&Math.max(x.h,y.h)<1800&&error(heading(x),heading(y))<1)
        groups.stop.push([x,y]);
      continue;
    }
    if(![1,2,4,5,6,8,9,10].includes(x.keys)||x.h<=800||x.h>=3000||error(x.yaw,y.yaw)>28)continue;
    const turn=error(heading(x),inputHeading(x)),ds=Math.abs(x.h-y.h);
    if(mode==='air'){
      if(x.up-y.up<=50||x.up-y.up>=175||turn<6||turn>88||ds>3)continue;
    }else if(Math.max(Math.abs(a.h-x.h),ds,Math.abs(y.h-z.h))>1||turn<2.5||turn>55)continue;
    groups[mode].push([x,y]);
  }
  return true;
}

// The input uses X forward and Y right. Runner uses Z forward and X right.
// Start from the measured velocity in metres per second and evaluate
// only the game's current steering over one fixed recording interval.
export function predictHeading(x,y,mode){
  const air=mode==='air',slide=mode==='slide';
  const body={vx:x.vy/100,vz:x.vx/100};
  const [f,r]=axes(x.keys);
  const n=Math.round(dt/DT),yawDelta=wrap(y.yaw-x.yaw);
  const accel=tune.acceleration*(air?tune.airControl:1),friction=air?0:tune.turnFriction;
  for(let j=0;j<n;j++){
    body.yaw=x.yaw+yawDelta*j/n;
    projectInput(body,body.yaw,f,r,slide?tune.slideStrafe:1);
    integrateInput(body,body.aimX,body.aimZ,accel,friction,x.h/100,DT,f<0?tune.backBrake:1);
  }
  return Math.atan2(body.vx,body.vz);
}

function report(directory){
  let runs=0,withKeys=0;
  const groups={ground:[],air:[],slide:[],stop:[]};
  const skipped=scanReplays(directory,({samples})=>{
    runs++;
    if(collectTurns(samples,groups))withKeys++;
  });
  if(!withKeys)throw Error('未找到含方向键记录的回放');
  console.log('有效回放',runs,'有方向输入',withKeys,'跳过',skipped);
  console.log('连续输入片段的方向误差中位数，单位为度。沿用回放的实测初速，采样间隔 50 毫秒。');
  for(const [mode,label] of [['ground','平地'],['air','空中'],['slide','滑铲']]){
    const rows=groups[mode];
    if(!rows.length)continue;
    const score=fn=>median(rows.map(([x,y])=>error(fn(x,y),heading(y)))).toFixed(3);
    console.log(label,rows.length,'立即转向',score((x,y)=>inputHeading(y)),
      'Run Your Way',score((x,y)=>predictHeading(x,y,mode)));
  }
  if(groups.stop.length){
    const differences=groups.stop.map(([x,y])=>{
      const b={vx:0,vz:x.h/100};
      for(let i=0;i<Math.round(dt/DT);i++)brakeToRest(b,tune.turnFriction,tune.stopDecel,DT);
      return Math.abs(b.vz*100-y.h);
    });
    console.log('松键制动',differences.length,'Run Your Way 速度绝对误差中位数',median(differences).toFixed(2),'cm/s');
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(!process.argv[2])throw Error('请指定本地回放目录');
  report(process.argv[2]);
}
