// Unity and the game use the same metre grid. Only Three.js GPU buffers
// have reflected Z and reverse triangle winding.
import {createHash} from 'node:crypto';
import {Batch} from '../../src/geometry.js';
import {furnish} from '../../src/maps/scenery.js';
import {sourceLayout} from '../../src/maps/race-layout.js';
import {originalSplits} from '../../src/maps/catalog.js';
import {boards} from '../../src/maps/race.js';

export const source=sourceLayout();
export const stamp=createHash('sha256').update(JSON.stringify([source,originalSplits,boards])).digest('hex').slice(0,20);
const xyz=([x,y,z])=>({x,y,z});
const pad=i=>String(i).padStart(3,'0');
export const key=(kind,i)=>kind+pad(i);
export function corners(o){
  const {x0,x1,z0,z1,base,top,slope:s,cut}=o;
  const rim=cut?.points||[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
  return [...rim.map(([x,z])=>[x,base,z]),...rim.map(([x,z])=>
    [x,s?((s.side?x===x0:z===z0)?s.y0:s.y1):top,z])];
}

function structure(o,i){
  const {x0,x1,z0,z1,base,top}=o;
  const world=corners(o),n=world.length/2;
  const center=[(x0+x1)/2,(base+top)/2,(z0+z1)/2];
  const vertices=world.map(v=>v.map((val,k)=>val-center[k]));
  const avg=[0,1,2].map(k=>vertices.reduce((t,v)=>t+v[k],0)/vertices.length);
  const bottom=Array.from({length:n},(_,k)=>k);
  const faces=[bottom,bottom.map(k=>k+n),...bottom.map(k=>[k,(k+1)%n,(k+1)%n+n,k+n])];
  const polygons=faces.map(ids=>{
    const [a,b,c]=ids.map(k=>vertices[k]);
    const [x,y,z]=b.map((v,k)=>v-a[k]),[r,s,t]=c.map((v,k)=>v-a[k]);
    const normal=[y*t-z*s,z*r-x*t,x*s-y*r];
    if(normal.reduce((sum,v,k)=>sum+v*(a[k]-avg[k]),0)<0)ids.reverse();
    return {ids};
  });
  return {key:key('S',i),name:o.id,position:xyz(center),vertices:vertices.map(xyz),polygons,
    shade:o.skin==='lagoon'?'Lagoon':o.stop?'Baffle':o.slope?'Slope':'Tile'};
}

function fixture(o,i){
  const obj=new Batch();
  furnish(obj,obj,{lights:[]},()=>{},m=>{obj.p=m.p;obj.c=m.c;obj.idx=m.idx},[{...o,x:0,y:0,z:0,q:0}]);
  const groups=new Map(),vertices=[];
  for(let k=0;k<obj.p.length;k+=3)vertices.push({x:obj.p[k],y:obj.p[k+1],z:-obj.p[k+2]});
  for(let k=0;k<obj.idx.length;k+=3){
    const [a,b,c]=obj.idx.slice(k,k+3);
    const color=obj.c.slice(a*4,a*4+3).map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
    if(!groups.has(color))groups.set(color,[]);
    groups.get(color).push(a,c,b);
  }
  return {key:key('P',i),name:o.type,position:xyz([o.x,o.y,o.z]),quarter:o.q,
    number:o.type==='vault'?o.args[4]||0:0,vertices,submeshes:[...groups].map(([color,ids])=>({color,ids}))};
}

export const heads=source.solids.flatMap((o,i)=>o.id==='arcade-head'?[i]:[]);
export const arches=source.props.flatMap((o,i)=>o.type==='vault'?[i]:[]);
export function unityScene(){
  const props=source.props.map(fixture),blocks=[];
  for(const [i,o] of source.solids.entries()){
    if(o.type==='arch')continue;
    const b=structure(o,i);
    if(o.id==='arcade-head'){
      const prop=props[arches[heads.indexOf(i)]];
      b.parent=prop.key;
      prop.strips=source.solids.slice(i+1,i+17).map(strip=>{
        if(strip.type!=='arch')throw Error('Invalid arch geometry');
        const {x0,x1,z0,z1,base,top}=strip;
        return {center:xyz([(x0+x1)/2,(base+top)/2,(z0+z1)/2]),size:xyz([x1-x0,top-base,z1-z0])};
      });
    }
    blocks.push(b);
  }
  return {stamp,blocks,props};
}
