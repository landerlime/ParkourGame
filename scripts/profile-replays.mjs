// Read the local replay directory passed as argv[2] without modifying it.
import {scanReplays,median,dt} from './replay-data.mjs';
import {wallVelocity,wallTurnStep} from '../src/motion.js';
import {tune,DT} from '../src/physics.js';

const maps=new Set(),starts=[[],[],[]],ground=[],wall=[],slide=[],loss=[],heights=[],times=[];
const wallZ=new Map(Array.from({length:30},(_,i)=>[i+1,[]]));
const wallRise=Array.from({length:34},()=>[]);
const climbZ=[];
let toClimb=0,toRun=0,fallingTurns=0,turnExample;
let runs=0,frames=0,contacts=0,withKeys=0,front=0,descending=0;
const entries={side:0,front:0,forward:0};
const returns=[];

// Inferred states, not source enum definitions. Avoid pad launches and
// extreme outliers when measuring normal running and takeoff speeds.
const floor=s=>s?.mode===0&&s.motion===1;
const air=s=>s?.mode===0&&s.motion===3;
const side=s=>s?.mode===1||s?.mode===2;
const takeoff=s=>s.motion===3&&s.up>600&&s.up<900;
// No wall IDs are recorded. Keep only airborne arcs with a clear kick,
// a lateral excursion and a nearly parallel, co-planar same-side return.
function checkArc(map,f,i,last){
  const a=f[last],b=f[i+2],steps=i-last-1;
  if(!a||steps<1||steps>27||a.h<1||a.mode!==f[i].mode||b?.mode!==a.mode||
     !(f[last+1].up>450)||!f.slice(last+1,i).every(air))return;
  const dot=(a.vx*b.vx+a.vy*b.vy)/(a.h*b.h);
  const offset=s=>Math.abs((s.x-a.x)*a.vy-(s.y-a.y)*a.vx)/a.h;
  const excursion=Math.max(...f.slice(last+1,i).map(offset));
  if(dot>Math.cos(7*Math.PI/180)&&offset(b)<46&&excursion>60){
    returns.push({map,frame:i,steps,excursion:Math.round(excursion)});
  }
}
function profile({map,samples:f}){
  maps.add(map);runs++;frames+=f.length;
  let last=-1;
  const recorded=f.some(s=>s.keys);
  if(recorded)withKeys++;
  if(f[0].h<1)starts.forEach((arr,k)=>arr.push(f[k+1].h));
  for(let i=0;i<f.length;i++){
    const s=f[i],p=f[i-1];
    // The first wall sample can be partway through the initial 50 ms.
    // Compare only uninterrupted contacts of at least 1.5 seconds. A
    // climb-to-run turn has a different initial phase and is excluded.
    if(i&&side(s)&&!side(p)&&p.mode!==3){
      let end=i+1;
      while(f[end]?.mode===s.mode)end++;
      if(end-i>=31)for(let j=1;j<=wallRise.length&&i+j<end;j++){
        wallRise[j-1].push(f[i+j].z-s.z);
      }
    }
    if(i&&s.mode!==p.mode&&(side(s)||s.mode===3)){
      if(recorded){
        entries[side(s)?'side':'front']++;
        if((s.keys&3)===1)entries.forward++;
      }
      if(s.mode===3){
        front++;
        if(p.up<0)descending++;
        let end=i+1;
        while(f[end]?.mode===3)end++;
        if(side(p)){
          toClimb++;
          if(p.up<0)fallingTurns++;
          // Pick the longest uninterrupted climb after a side run. Skip
          // the switch frame, which can still contain the previous speed.
          if(end-i>1&&(!turnExample||end-i>turnExample.length)){
            let start=i-1;
            while(side(f[start-1]))start--;
            turnExample={map,frame:i,length:end-i,elapsed:(i-start)*dt,up:f[i+1].up};
          }
        }else{
          for(let j=i;j<end;j++)(climbZ[j-i]??=[]).push(f[j].up);
        }
      }
      if(p.mode===3&&side(s))toRun++;
    }
    if(floor(s)&&s.h<4000)ground.push(s.h);
    if(s.slide&&s.h<4000)slide.push(s.h);
    if(p?.slide&&takeoff(s)&&p.h<4000&&s.h<4000)loss.push(p.h-s.h);
    if(i&&side(s)&&!side(p)){
      let end=i+1;
      while(side(f[end]))end++;
      if(end===f.length)continue;
      contacts++;
      checkArc(map,f,i,last);
      last=end-1;
      for(let j=i;j<end;j++){
        if(f[j].motion!==3||f[j].h>=4000)continue;
        wall.push(f[j].h);
        wallZ.get(j-i)?.push(f[j].up);
      }
    }
    if(floor(p)&&air(s)&&takeoff(s)){
      let j=i,peak=s.z;
      while(air(f[j])&&(j===i||f[j].up<=f[j-1].up)){
        peak=Math.max(peak,f[j].z);j++;
      }
      if(floor(f[j])&&f[j-1].up<0&&Math.abs(f[j].z-p.z)<5){
        heights.push(peak-p.z);times.push((j-i)*dt);
      }
    }
  }
}

function report(label,values,unit='cm/s'){
  const med=median(values);
  console.log(label,med===null?'—':Number(med.toFixed(2)),unit,'样本数',values.length);
}
function compareWall(){
  // First contact precedes the first wall sample by up to one 20 Hz frame.
  // Fit a single phase for the whole series, without changing the game clock.
  const rows=[...wallZ].filter(([,v])=>v.length).map(([i,v])=>[i*dt,median(v)]);
  if(rows.length<2)return;
  const model=time=>100*wallVelocity(time,tune.wallLift,tune.wallSink,tune.wallSettle);
  const errors=Array.from({length:50},(_,ms)=>rows.reduce((total,[t,v])=>
    total+Math.abs(v-model(t+ms/1000)),0)/rows.length);
  const min=Math.min(...errors),ms=errors.indexOf(min);
  console.log('跑墙竖速对照，共',rows.length,'个时点。触墙与首次采样的估计时差',ms,'ms');
  console.log('未校正的平均绝对误差',errors[0].toFixed(3),'cm/s，统一校正后',min.toFixed(3),'cm/s');
  return ms/1000;
}
function compareTravel(){
  const errors=[0,tune.wallPlant].map(offset=>{
    let y=0;
    const differences=[];
    for(let i=1;i<=Math.round(wallRise.length*dt/DT);i++){
      y+=100*DT*wallVelocity(i*DT+offset,tune.wallLift,tune.wallSink,tune.wallSettle);
      if(i%Math.round(dt/DT))continue;
      const heights=wallRise[Math.round(i*DT/dt)-1];
      if(heights.length)differences.push(Math.abs(y-median(heights)));
    }
    if(!differences.length)return '—';
    const mean=differences.reduce((a,b)=>a+b,0)/differences.length;
    return mean.toFixed(3)+' cm，最大 '+Math.max(...differences).toFixed(3)+' cm';
  });
  console.log('直接侧跑的相对高度中位数，1.50 s 和 1.70 s 样本数',wallRise[29].length,wallRise[33].length);
  console.log('按固定步长积分，平均绝对误差，零偏移',errors[0],'当前偏移',errors[1]);
  const w={tx:0,tz:1,side:1,alignTime:0},angles=[];
  let yaw=Math.PI/6;
  for(let i=1;i<=Math.round(.4/DT);i++){
    yaw+=wallTurnStep(w,yaw,0,true,DT);
    if(!(i%Math.round(.1/DT)))angles.push((yaw*180/Math.PI).toFixed(2));
  }
  console.log('本作向墙内偏 30°，无手动输入，每 0.1 s 测得的剩余偏角',angles.join('°，')+'°');
}
function compareClimb(offset=0){
  console.log('直接爬墙',front-toClimb,'侧跑转爬墙',toClimb,'其中前一帧正在下落',fallingTurns,'爬墙转侧跑',toRun);
  for(const i of [0,8,12,16])if(climbZ[i])report(`直接爬墙 ${(i*dt).toFixed(2)} s 竖直速度`,climbZ[i]);
  const model=t=>100*wallVelocity(t,tune.climbBase,tune.wallSink,tune.wallSettle);
  // Reuse the offset inferred from side runs. Do not refit it to climbs.
  const rows=climbZ.flatMap((v,i)=>i>0&&v.length>=5?[[i*dt,median(v)]]:[]);
  const error=delay=>(rows.reduce((sum,[t,v])=>sum+Math.abs(v-model(t+delay)),0)/rows.length).toFixed(3);
  if(rows.length)console.log('直接爬墙竖速中位数对照，首帧后每点至少 5 段，共',rows.length,
    '个时点。平均绝对误差',error(0),'cm/s，沿用侧跑时差后',error(offset),'cm/s');
  if(turnExample){
    const {map,frame,elapsed,up}=turnExample;
    console.log(map,'第',frame,'帧，侧跑',elapsed.toFixed(2),'s 转爬墙，下一帧竖速',Math.round(up),
      'cm/s，共用计时预测',Math.round(model(elapsed+dt+offset)),'cm/s，重置计时预测',Math.round(model(dt+offset)),'cm/s');
  }
}
try{
  if(!process.argv[2])throw Error();
  const skipped=scanReplays(process.argv[2],profile);
  if(!runs)throw Error();
  console.log('有效回放',runs,'跳过',skipped,'地图',maps.size,'帧数',frames,'采样率',1/dt,'Hz');
  console.log('下列数值均为中位数，动作类别根据回放字段推断。');
  starts.forEach((values,i)=>report(`起跑 ${((i+1)*dt).toFixed(2)} s 水平速度`,values));
  report('地面水平速度',ground);
  console.log('候选跑墙段数',contacts);
  console.log('候选正面攀墙',front,'前一采样竖速为负',descending);
  console.log('有方向输入的回放',withKeys,'进入侧跑',entries.side,'进入攀墙',entries.front,
    '其中带向前分量',entries.forward,'次');
  console.log('同侧近似共面回接候选，回放无墙体编号',returns);
  report('跑墙水平速度',wall);
  for(const i of [1,6,16,22,30])report(`贴墙 ${(i*dt).toFixed(2)} s 竖直速度`,wallZ.get(i));
  const sampleOffset=compareWall();
  compareTravel();
  compareClimb(sampleOffset);
  report('滑铲水平速度',slide);
  report('滑铲接跳的水平速度损失',loss);
  report('普通等高跳的最高点相对高度',heights,'cm');
  report('普通等高跳的腾空时长',times,'s');
}catch{
  console.error('请传入包含完整 20 Hz v2 回放的目录。');
  process.exitCode=1;
}
