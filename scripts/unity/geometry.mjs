// Convert edited ProBuilder surface triangles, including the parent transform.
// Never turn a rotated or hollow object into its bounding box.
import {bevel} from '../../src/facets.js';
import {corners} from './scene.mjs';

export const mm=v=>Math.round(v*1000)/1000;
const signature=v=>v.map(p=>p.map(mm).join(',')).sort().join('|');
const unique=a=>[...new Set(a)].sort((x,y)=>x-y);
const invalid=()=>{throw Error('不能用现有碰撞体表示，请拆成轴对齐的方块、单轴坡道或直角三棱柱')};
const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function readMesh(row){
  const {triangles:idx,points}=row;
  if(!idx?.length||idx.length%3||!points?.length)invalid();
  const pos=[],lookup=new Map(),edges=new Map(),tri=[];
  const ids=points.map(({x,y,z})=>{
    if(![x,y,z].every(v=>Number.isFinite(v)&&Math.abs(v)<4096))invalid();
    const pt=[mm(x),mm(y),mm(z)],k=pt.join(',');
    if(!lookup.has(k)){lookup.set(k,pos.length);pos.push(pt)}
    return lookup.get(k);
  });
  let volume=0;
  for(let i=0;i<idx.length;i+=3){
    const ring=idx.slice(i,i+3).map(j=>ids[j]);
    if(ring.includes(undefined)||new Set(ring).size!==3)invalid();
    const [a,b,c]=ring.map(j=>pos[j]),n=cross(diff(b,a),diff(c,a));
    if(Math.hypot(...n)<1e-9)invalid();
    volume+=dot(diff(a,pos[0]),n)/6;
    tri.push([a,b,c]);
    for(let j=0;j<3;j++){
      const x=ring[j],y=ring[(j+1)%3],k=Math.min(x,y)+':'+Math.max(x,y);
      const edge=edges.get(k)||[0,0];edge[0]++;edge[1]+=Math.sign(x-y);edges.set(k,edge);
    }
  }
  if([...edges.values()].some(([count,balance])=>count!==2||balance!==0))
    throw Error('网格不封闭或面朝向不统一，请补面后再导出');
  const axes=[0,1,2].map(k=>unique(pos.map(v=>v[k])));
  if(axes.some(a=>a.length<2))invalid();
  return {pos,tri,axes,volume:Math.abs(volume)};
}

function single(pos,[x,y,z],base){
  if(x.length!==2||z.length!==2)return null;
  const pairs=[];
  for(const u of x)for(const v of z){
    const heights=pos.filter(p=>p[0]===u&&p[2]===v).map(p=>p[1]);
    if(!heights.length)continue;
    if(heights.length!==2||Math.min(...heights)!==y[0])return null;
    pairs.push([u,v,Math.max(...heights)]);
  }
  const o={...base,x0:x[0],x1:x[1],z0:z[0],z1:z[1],base:y[0],top:y.at(-1)};
  if(pairs.length===3&&y.length===2){
    const corner=pairs.find(a=>pairs.some(b=>b!==a&&b[0]===a[0])&&pairs.some(b=>b!==a&&b[1]===a[1]));
    const [a,b]=pairs.filter(p=>p!==corner);
    return bevel(o,a[0],a[1],b[0],b[1],corner[0],corner[1]);
  }
  if(pairs.length!==4)return null;
  const [a,b,c,d]=pairs.map(p=>p[2]);
  if(y.length===2)return o;
  if(a===b&&c===d)o.slope={y0:a,y1:c,side:true};
  else if(a===c&&b===d)o.slope={y0:a,y1:b,side:false};
  else return null;
  o.type='ramp';return o;
}

// A face extrusion can leave a step or an opening. Intersect each XZ cell
// with the horizontal faces, then merge adjacent spans without filling holes.
function orthogonal(tri,[xs,ys,zs],base){
  if(xs.length*ys.length*zs.length>60000)throw Error('网格过于复杂，请拆分');
  const floors=[];
  for(const [a,b,c] of tri){
    const axis=a.findIndex((v,i)=>b[i]===v&&c[i]===v);
    if(axis<0)invalid();
    if(axis===1)floors.push([a,b,c]);
  }
  const blocks=[];
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
    const x0=xs[i-1],x1=xs[i],z0=zs[j-1],z1=zs[j];
    const x=x0+(x1-x0)*.39613,z=z0+(z1-z0)*.56981;
    const side=(a,b)=>(b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]);
    const hits=unique(floors.filter(([a,b,c])=>{
      const v=[side(a,b),side(b,c),side(c,a)];
      return Math.min(...v)>=0||Math.max(...v)<=0;
    }).map(t=>t[0][1]));
    if(hits.length%2)invalid();
    for(let k=0;k<hits.length;k+=2)blocks.push({...base,x0,x1,z0,z1,base:hits[k],top:hits[k+1]});
  }
  for(const [u,v] of [['x','z'],['z','x']]){
    const ends=new Map();
    for(let i=0;i<blocks.length;i++){
      const b=blocks[i],prefix=[b.base,b.top,b[v+'0'],b[v+'1']].join(',')+',';
      const prev=ends.get(prefix+b[u+'0']);
      if(prev){prev[u+'1']=b[u+'1'];blocks[i]=null}
      ends.set(prefix+b[u+'1'],prev||b);
    }
    for(let i=blocks.length-1;i>=0;i--)if(!blocks[i])blocks.splice(i,1);
  }
  return blocks;
}

export function decodeBlock(row,original,id){
  const {pos,tri,axes,volume}=readMesh(row);
  const base={id:original?.id??id,skin:original?.skin??'',type:original?.type==='ramp'?'stone':original?.type??'stone',slope:null};
  if(original?.stop)base.stop=original.stop;
  const shape=single(pos,axes,base);
  const pieces=shape?[shape]:orthogonal(tri,axes,base);
  const size=pieces.reduce((v,o)=>v+(o.x1-o.x0)*(o.z1-o.z0)*(o.slope?
    (o.slope.y0+o.slope.y1)/2-o.base:(o.top-o.base)*(o.cut?.5:1)),0);
  if(!pieces.length||Math.abs(size-volume)>Math.max(1e-7,size*1e-6))invalid();
  if(original&&pieces.length===1&&signature(corners(original))===signature(corners(pieces[0])))
    return [original]; // Keep exact author values, including slope and bevel ordering.
  return pieces;
}
