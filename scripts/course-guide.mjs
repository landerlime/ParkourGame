// Offline field guide for the circuit and the four chapters. Generate it from the
// active collision sets, not a separate sketch or a scripted animation.
import {writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {selectLevel,solids,pass,chapter,district} from '../src/level.js';
import {runs} from '../src/maps/runs.js';
import {raceLine} from '../src/maps/race-line.js';
import {raceSplits} from '../src/maps/catalog.js';
import {boards,jets,marbles} from '../src/maps/race.js';
import {landingLine,practiceLine} from '../test/race-lines.mjs';
import {options} from '../test/map-lines.mjs';
import {DT,Runner,tune} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';

const titles={
  race:['外圈连续换墙','外圈落台再起','内场收集三颗瓷球'],
  pool:['分水墙与东堤','西看台与高台','浅池与中央水槽','切过水塔'],
  backrooms:['北厅与分拣带','档案架与外廊','下沉库房与内廊','柜顶换墙'],
  dream:['天桥与校舍外廊','东坡与教学楼底层','西侧屋脊','穿过旧校舍'],
  loop:['顺时针换墙','逆时针绕行']
};
const lessons={
  race:'从出发台向北，过四座计时拱后回到原点。北岸隔墙交错，末段要借斜墙转向，提前蹬向对岸。内场可从起点左侧进入，圆纹跳板送你上楼，条纹加速带帮你跨过屋顶。收集瓷球是独立的练习。',
  pool:'在第一道挡墙前蹬向右墙。等中墩从左侧视野退出，再蹬向左墙。失手会落进水槽，沿水底就能走出来。',
  backrooms:'起点和终点相隔一层楼。穿过东厅的投递口，在分拣带两侧连续换墙，或者沿内廊切过弯角。门前的格栅能看见楼下。',
  dream:'草坡把速度送进第一条夹道。红色高架的墙脚开着侧门，掉下去可以沿草坡返回。末段可以穿校舍，也可以上屋顶。',
  loop:'同一座方形回廊，每一圈都改变侧墙和通道的组合。沿时间轴切换圈次，可以看到障碍换位。正着、反着跑都行。'
};
const actions=['stand','run','max','wall','climb','slip','vault','mantle','slide','air','low','walk','jump','duck','crouch','fall'];
const cm=v=>Math.round(v*100);
function viewPlan(o){
  if(chapter.id==='race'){
    if(o.id==='basin'||o.type==='arch'||o.id.startsWith('portico-')||
       o.base>=8&&o.top-o.base>3||o.base>=7&&o.top<19&&o.type!=='slab')return -1;
    if(o.cut||o.stop)return 4;
    if(o.base<0&&o.top>11)return 3;
  }
  if(o.id.endsWith('ceiling')||o.skin==='coffers')return -1;
  if(o.divider||o.stop)return 4;
  if(o.type==='sill')return 5;
  if(o.type==='slot')return 6;
  if(o.slope)return 2;
  if(o.skin==='grille')return 7;
  if(chapter.id==='pool'){
    if(o.base>=7||/canopy|roof|lintel|cloister|head|rib|last-sky/.test(o.id))return -1;
    if(o.top>6&&o.type!=='slab')return 3;
  }
  if(chapter.id==='backrooms'){
    if(o.base>=6)return -1;
    if(o.top>7&&o.type!=='slab'||o.top-o.base>2&&o.skin==='paper')return 3;
  }
  if(chapter.id==='dream'&&(/ting-|skywalk-|jamb|pole|dwelling|classroom|gable/.test(o.id)||o.top>16))return 3;
  if(chapter.id==='loop'&&o.type==='stone')return 3;
  return o.top<0?0:1;
}
function layout(id,phase){
  selectLevel(id,phase);
  return solids.map(o=>[cm(o.z0),cm(o.x0),cm(o.depth),cm(o.width),viewPlan(o),cm(o.top),
    ...(o.cut?[o.cut.points.map(([x,z])=>[cm(z),cm(x)])]:[])])
    .filter(v=>v[4]!==-1).sort((a,b)=>a[4]-b[4]||a[5]-b[5]);
}
function record(id,plan,trial=false){
  selectLevel(id);
  const trace=[],events=[],bot=new Pilot(plan),practice=plan===practiceLine;
  let n=0,low=Infinity,action=-1,lastZone='',zone=-1;
  const zones=[],take=(key)=>events.push([n,key]);
  const p=new Runner(key=>{
    if(['wall','kick','slide','vault','climb','jump','bump','lap','marble','jet'].includes(key))take(key);
  });
  function sample(){
    const here=district(p.x,p.y,p.z);
    if(here!==lastZone){
      lastZone=here;zone=zones.indexOf(here);if(zone===-1)zone=zones.push(here)-1;
    }
    action=actions.indexOf(p.action);
    if(action===-1)throw Error('动作未定义 '+p.action);
    trace.push([n,cm(p.z),cm(p.x),cm(p.y),cm(p.speed),action,pass,zone]);
  }
  sample();
  const max=trial?12:130;
  for(n=1;n<=max/DT;n++){
    p.tick(bot.drive(p));
    if(p.falls)throw Error(id+' 路线掉落');
    if(trial&&p.z>=46)low=Math.min(low,p.speed);
    const done=p.complete||trial&&p.z>=74||practice&&p.marbles===7;
    if(done||n%(trial?3:8)===0||events.at(-1)?.[0]===n||actions[action]!==p.action)sample();
    if(done)break;
  }
  if(practice?p.marbles!==7:!trial&&!p.complete||trial&&p.z<74)throw Error(id+' 未完成');
  return {trace,zones,events,time:n,peak:cm(p.peak),metres:cm(p.travelled),practice:practice||undefined,low:trial?cm(low):undefined};
}
export function measure(){
  const courses=[];
  for(const id of ['race',...Object.keys(runs)]){
    const plans=Array.from({length:id==='loop'?5:1},(_,i)=>layout(id,i));
    const paths=id==='race'?[raceLine,landingLine,practiceLine]:[runs[id],...options[id]];
    const lines=paths.map((p,i)=>({title:titles[id][i],...record(id,p)}));
    const marks=id==='race'?[raceSplits,boards,jets,marbles].map(pts=>pts.map(([x,z])=>[cm(z),cm(x)])):undefined;
    courses.push({id,title:chapter.title,theme:chapter.theme,lesson:lessons[id],plans,lines,marks});
  }
  const tests=Array.from({length:33},(_,i)=>{
    const at=46.5+i*.25;
    const plan=runs.pool.map(i=>i.slice());
    plan[5][1]=at;
    const r=record('pool',plan,true);
    const kick=r.events.filter(e=>e[1]==='kick')[1][0];
    return {at,kick,...r};
  });
  return {courses,actions,tests};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const data=measure();
  const html=readFileSync(new URL('./guide.html',import.meta.url),'utf8')
    .replace('/*SPEEDS*/',JSON.stringify([0,cm(tune.ground),cm(tune.wallBase)]))
    .replace('/*GUIDE*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'));
  writeFileSync(new URL('../CourseGuide.html',import.meta.url),html);
  console.log('CourseGuide.html',data.courses.flatMap(c=>c.lines).length,'条路线',data.tests.length,'次换墙试验');
}
