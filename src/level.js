// World-space metres. +Z is geographic north. No paths or triggers are stored
// in the collision world. A roof, a sill and the end of a bridge are all solid.
import {chapters,offlineMaps,defaultMap,roomDistance,raceDistrict} from './maps/catalog.js';
import {gallery} from './maps/kit.js';
import {faceGap} from './facets.js';
export const BASE=-128;
const levels={...chapters,...Object.fromEntries(offlineMaps.map(m=>[m.id,m]))};
export let chapter=chapters[defaultMap],pass=0,FINISH=416;
const cityStations=[
  [0,'风廊'],[47,'双层街'],[84,'天井'],[137,'风琴峡'],[194,'汇流厅'],
  [242,'悬坞'],[300,'镜庭'],[356,'日晷'],[FINISH,'终点']
].map(([z,name])=>({z,name}));
export let stations=cityStations;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
export const smooth=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)};
export const pad=v=>String(v).padStart(2,'0');
export function timeText(t){
  if(!Number.isFinite(t))return '--:--.--';
  const d=Math.floor(t*100+1e-6);
  return pad(Math.floor(d/6000))+':'+pad(Math.floor(d/100)%60)+'.'+pad(d%100);
}
export const rainAmount=(z,x=0)=>chapter.id==='monument'?.88:chapter.id==='city'?smooth(119,188,z)*(1-smooth(260,335,z))*(1-smooth(40,128,Math.abs(x))):0;
export const courseDistance=(x,z,y)=>chapter.id==='backrooms'?roomDistance(x,z,y):z;
export function district(x,y,z){
  if(chapter.id==='strand'){
    if(z< -26)return '斜柱';
    if(z>150)return '北岸';
    return x< -135?'西侧水道':x< -16?'内池':z<17?'出发台':'长池';
  }
  if(chapter.id==='race')return raceDistrict(x,z);
  if(chapter.id==='loop')return pass>=3?'门厅':
    Math.abs(x-32)>Math.abs(z)?(x<32?'西廊':'东廊'):(z>0?'北廊':'南廊');
  if(chapter.id!=='city'){
    let i=stations.length-1;
    while(i&&stations[i].z>courseDistance(x,z,y))i--;
    return stations[i].name;
  }
  if(x<-52)return z<132?'西苑':z<288?'百柱厅':'层台';
  if(x>52)return z<112?'朝雾坊':z<260?'外坞':'天台群';
  return stations.findLast?.(a=>a.z<=z)?.name||stations.slice().reverse().find(a=>a.z<=z)?.name||'风廊';
}

export let solids=[],lamps=[],arches=[],decor=[];
let wide=new Map();
const hash=(x,z)=>Math.floor(z/10)*256+Math.floor(x/10);
function block(id,x0,x1,z0,z1,base,top,type='stone',slope=null){
  if(!(x0<x1&&z0<z1&&base<top))throw Error('Inverted solid '+id);
  const o={id,x0,x1,z0,z1,base,top,type,slope,x:(x0+x1)*.5,z:(z0+z1)*.5,width:x1-x0,depth:z1-z0};
  solids.push(o);
  // Enough overlap for ledge reach and directed probes.
  for(let u=Math.floor((x0-3)/10);u<=Math.floor((x1+3)/10);++u)
    for(let v=Math.floor((z0-3)/10);v<=Math.floor((z1+3)/10);++v){
      const key=v*256+u;
      if(!wide.has(key))wide.set(key,[]);
      wide.get(key).push(o);
    }
  return o;
}
const none=[];
// Unqualified map queries see the open classroom gate.
export function nearby(x,z,cp){
  const cell=wide.get(hash(x,z))||none;
  return cell.beforeBell&&cp<chapter.bellAt?cell.beforeBell:cell;
}
export function heightAt(o,x,z){
  const s=o.slope;
  if(!s)return o.top;
  return s.y0+(s.y1-s.y0)*clamp(s.side?(x-o.x0)/o.width:(z-o.z0)/o.depth);
}
export function floorAt(x,y,z,ext=0,cp){
  let floor=null,level=-Infinity;
  for(const b of nearby(x,z,cp))if(x>=b.x0-ext&&x<=b.x1+ext&&z>=b.z0-ext&&z<=b.z1+ext){
    if(b.cut&&faceGap(b.cut,x,z)>ext)continue;
    const h=heightAt(b,x,z);
    if(h<=y+.08&&h>level){floor=b;level=h}
  }
  return floor;
}
export let spawnFloor;

// A single active collision world is shared by physics, the map mesher,
// animation and ground probes. Cache the ring layouts to change laps during
// a fixed step without rebuilding the broad phase or warping the runner.
const worlds=new Map();
const snapshot=()=>({solids,lamps,arches,wide,decor,stations,spawnFloor});

export function selectLevel(id,phase=0){
  if(!Object.prototype.hasOwnProperty.call(levels,id))throw Error('Unknown map '+id);
  if(id!=='loop')phase=0;
  if(!levels[id].build)throw Error('Map not loaded '+id);
  if(chapter.id===id&&pass===phase&&worlds.has(id+'-'+phase))return;
  const key=id+'-'+phase;
  chapter=levels[id];pass=phase;FINISH=chapter.gate[2]*(phase===4?-1:1);
  if(worlds.has(key)){
    ({solids,lamps,arches,wide,decor,stations,spawnFloor}=worlds.get(key));
    return;
  }
  solids=[];lamps=[];arches=[];decor=[];wide=new Map();
  if(id==='city'){
    stations=cityStations;
    spawnFloor=chapter.build({block,lamps,arches,BASE});
    worlds.set(key,snapshot());
    return;
  }
  stations=chapter.marks.map(([z,name])=>({z,name}));
  chapter.build(gallery(block,decor),phase);
  if(chapter.bellAt!=null)for(const [key,cell] of wide){
    if(!cell.some(b=>b.beforeBell))continue;
    const open=cell.filter(b=>!b.beforeBell);
    open.beforeBell=cell;
    wide.set(key,open);
  }
  spawnFloor=floorAt(0,0,0);
  if(!spawnFloor||heightAt(spawnFloor,0,0)!==0)throw Error('Missing starting floor '+key);
  worlds.set(key,snapshot());
}

// The simulation and offline tools use the original synchronous city fixture.
if(typeof __DEV__==='undefined')selectLevel('city');

// Send the mesher a snapshot, never the chapter's executable callbacks.
// Structured cloning preserves references between a floor and its grid cells.
export function sceneInput(id){
  const layouts=[];
  for(let i=0;i<(id==='loop'?5:1);i++){
    selectLevel(id,i);
    layouts.push(snapshot());
  }
  selectLevel(id);
  const {style,gate,stages,bellAt,pinwheels}=chapter;
  return {map:{id,style,gate,stages,bellAt,pinwheels},layouts};
}

// Only the worker changes its own copy of the active collision world.
export function useSceneInput(map,layout){
  chapter=map;
  ({solids,lamps,arches,decor,wide}=layout);
}
