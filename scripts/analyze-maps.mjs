// Offline, analysis only. The browser game never imports recordings or this atlas.
import {scanReplays,median,dt} from './replay-data.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {readings} from './readings.mjs';
import {section} from './wall-sections.mjs';
const side=s=>s?.mode===1||s?.mode===2;
const kind=s=>side(s)?2:s.mode===3?3:s.slide?4:s.motion===3?1:0;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/100;
const seconds=f=>+(f*dt).toFixed(2);
const pc=q=>Math.round(q*100);
export function profile(samples){
  const a=samples[0],last=samples.at(-1),len=samples.length;
  let metres=0,lo=Infinity,hi=-Infinity,wall=0,climb=0,slide=0,air=0;
  let turn=0,prevTurn=-Infinity,lastLoc=a,angle,entry=-1,chain=0,prevWall=null,peak=0;
  const trace=[],runs=[],crossings=[];
  for(let i=0;i<len;i++){
    const s=samples[i],p=samples[i-1],k=kind(s);
    if(p)metres+=distance(p,s);
    lo=Math.min(lo,s.z);hi=Math.max(hi,s.z);peak=Math.max(peak,s.h);
    if(side(s)&&!side(p)){
      if(prevWall&&i-prevWall.i<=24&&s.mode!==prevWall.mode){
        chain++;
        const a=samples[prevWall.i],dx=s.x-a.x,dy=s.y-a.y;
        const dot=(s.vx*a.vx+s.vy*a.vy)/(a.h*s.h);
        const across=Math.abs(dx*a.vy-dy*a.vx)/a.h/100,along=(dx*a.vx+dy*a.vy)/a.h/100;
        if(i-prevWall.i>1&&dot>.94&&across>.6&&across<13&&along>1)
          crossings.push([i,seconds(i-prevWall.i),+across.toFixed(2),+along.toFixed(2)]);
      }
      wall++;entry=i;
    }
    if(side(s))prevWall={i,mode:s.mode};
    if(entry>=0&&(!side(s)||i===len-1)){
      runs.push(seconds(i-entry+(side(s)?1:0)));entry=-1;
    }
    if(k===3&&p?.mode!==3)climb++;
    if(k===4&&!p?.slide)slide++;
    if(k===1)air++;
    // Measure bends from displacements instead of the direction of the camera.
    if(distance(lastLoc,s)>=8){
      const dir=Math.atan2(s.y-lastLoc.y,s.x-lastLoc.x);
      if(angle!==undefined&&Math.cos(dir-angle)<Math.SQRT1_2&&metres-prevTurn>12){
        turn++;prevTurn=metres;
      }
      angle=dir;lastLoc=s;
    }
    if(i%4===0||i===len-1||(p&&kind(p)!==k)){
      trace.push([i,s.x,s.y,s.z,k,s.h].map((v,j)=>Math.round(j>0&&j<4?v/10:v)));
    }
  }
  return {time:seconds(len-1),m:Math.round(metres),net:Math.round(distance(a,last)),height:Math.round((hi-lo)/100),
    dz:Math.round((last.z-a.z)/100),wall,chain,climb,slide,turn,peak:Math.round(peak),air:pc(air/len),trace,runs,crossings};
}
// Compare positions, independent of speed. A one-way distance would hide a
// detour taken by only one runner. Sample both traces every 0.20 seconds.
function far(a,b){
  let apart=0,n=0;
  for(let i=0;i<a.length;i+=4){
    const p=a[i];n++;
    if(!b.some(s=>(s.x-p.x)**2+(s.y-p.y)**2+(s.z-p.z)**2<=400**2))apart++;
  }
  return apart/n;
}
export function analyze(dir){
  const records=new Map();
  let frames=0;
  const skipped=scanReplays(dir,({map,samples})=>{
    if(!records.has(map))records.set(map,[]);
    frames+=samples.length;records.get(map).push(samples);
  });
  const maps=[...records].sort(([a],[b])=>a.localeCompare(b,'en')).map(([name,all])=>{
    all.sort((a,b)=>a.length-b.length);
    const fast=all[0],slow=all.at(-1);
    const routes=all.map(samples=>{
      const r=profile(samples);
      r.sections=r.crossings.map(c=>section(samples,c,kind));
      return r;
    });
    return {name,div:pc((far(fast,slow)+far(slow,fast))/2),routes};
  });
  return {maps,frames,skipped};
}
// Keep source names out of the standalone page, including its inline data.
export function renderAtlas(maps){
  const groups=maps.map(({routes,div},i)=>({name:'路线组 '+String(i+1).padStart(2,'0'),div,routes}));
  const template=readFileSync(new URL('./atlas.html',import.meta.url),'utf8');
  const embed=value=>JSON.stringify(value).replaceAll('<','\\u003c');
  return template.replace('/*ATLAS*/',()=>embed(groups)).replace('/*NOTES*/',()=>embed(readings(groups)));
}
function report(dir,output){
  const {maps,frames,skipped}=analyze(dir);
  if(!maps.length)throw Error('未读到完整回放');
  const all=maps.flatMap(m=>m.routes),top=maps.map(m=>m.routes[0]);
  const cross=all.flatMap(r=>r.crossings);
  const measured=all.flatMap(r=>r.sections).filter(s=>s.survey);
  console.log('geometry samples, centreline clear, forward hit before reception, tangent hit before reception',
    measured.length,measured.filter(s=>s.survey.clear).length,
    measured.filter(s=>s.survey.rays[0]<s.path.at(-1)[1]/100).length,
    measured.filter(s=>s.survey.tangent<s.survey.progress).length);
  console.log('aligned switches, time, across, along',cross.length,...[1,2,3].map(i=>median(cross.map(r=>r[i]))));
  console.log('maps, runs, frames, skipped',maps.length,all.length,frames,skipped);
  console.log('medians (fastest)',Object.fromEntries(['time','m','net','height','wall','turn','slide','chain','air'].map(k=>[k,median(top.map(g=>g[k]))])));
  console.log('all wall segments, duration median, alternating, divergent median',all.reduce((t,g)=>t+g.wall,0),
    median(all.flatMap(g=>g.runs)),all.reduce((t,g)=>t+g.chain,0),median(maps.map(m=>m.div)));
  console.log('id | times | metres | net | height | dz | wall | chain | climb | slide | turn | air% | div%');
  for(const {name,div,routes} of maps){
    const g=routes[0];
    console.log([name,routes.map(q=>q.time).join('/'),g.m,g.net,g.height,g.dz,g.wall,g.chain,g.climb,g.slide,g.turn,g.air,div].join(' | '));
  }
  if(output)writeFileSync(output,renderAtlas(maps));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(!process.argv[2])throw Error('请提供回放目录，可选第二项为独立分析页的输出地址');
  report(process.argv[2],process.argv[3]);
}
