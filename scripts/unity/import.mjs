import {fileURLToPath} from 'node:url';
import {resolve,join,dirname} from 'node:path';
import {readFileSync,writeFileSync,renameSync,copyFileSync,mkdirSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {boards,jets,marbles} from '../../src/maps/race.js';
import {originalSplits} from '../../src/maps/catalog.js';
import {placeLayout} from '../../src/maps/race-layout.js';
import {gallery} from '../../src/maps/kit.js';
import {faceGap} from '../../src/facets.js';
import {source,stamp,heads,arches,key} from './scene.mjs';
import {decodeBlock,mm} from './geometry.mjs';

const length=v=>Math.hypot(v.x,v.y,v.z);
const cardinal=q=>[[1,0],[0,1],[-1,0],[0,-1]][q];
function moveProp(row,i,patch){
  const old=source.props[i],{right,up,forward,origin}=row;
  const x=mm(origin.x),y=mm(origin.y),z=mm(origin.z);
  const sx=mm(length(right)),sy=mm(length(up)),sz=mm(length(forward));
  const q=(Math.round(Math.atan2(forward.x,forward.z)*2/Math.PI)+4)%4;
  const [c,s]=cardinal(q);
  const valid=(v,a,b,d)=>Math.hypot(v.x-a,v.y-b,v.z-d)<.00085;
  if(![x,y,z,sx,sy,sz].every(Number.isFinite)||Math.min(sx,sy,sz)<=0||
    !valid(right,c*sx,0,-s*sx)||!valid(forward,s*sz,0,c*sz)||!valid(up,0,sy,0))
    throw Error('设施仅支持绕 Y 轴按 90° 转向，不能镜像或倾斜');
  const scaled=sx!==1||sy!==1||sz!==1;
  if(!scaled&&q===old.q&&x===mm(old.x)&&y===mm(old.y)&&z===mm(old.z))return;
  if(['touchline','water'].includes(old.type))throw Error('水位和起终点为固定基准，不能移动');
  if(scaled&&old.type!=='vault')throw Error('该设施支持移动，尺寸固定');
  const o=patch.props[i]={...old,x,y,z,q};
  if(old.type!=='vault')return;
  const [r,h,d,cap,num]=old.args;
  o.args=[r*sx,h*sy,d*sz,cap*sy,num];
  const [C,S]=cardinal(old.q);
  function map(X,Z){
    const u=((X-old.x)*C-(Z-old.z)*S)*sx,v=((X-old.x)*S+(Z-old.z)*C)*sz;
    return [x+u*c+v*s,z-u*s+v*c].map(v=>Math.round(v*1e7)/1e7);
  }
  const head=heads[arches.indexOf(i)];
  for(let j=head+1;j<=head+16;j++){
    const a=source.solids[j];
    const [x0,z0]=map(a.x0,a.z0),[x1,z1]=map(a.x1,a.z1);
    patch.solids[j]={...a,x0:Math.min(x0,x1),x1:Math.max(x0,x1),z0:Math.min(z0,z1),z1:Math.max(z0,z1),
      base:y+(a.base-old.y)*sy,top:y+h*sy};
  }
  if(!num)return;
  const [X,Z,w,dz,rx,rz,yaw]=originalSplits[num-1];
  const [a,b]=map(X-w,Z-dz),[e,f]=map(X+w,Z+dz);
  patch.splits??=structuredClone(originalSplits);
  patch.splits[num-1]=[...map(X,Z),Math.abs(a-e)/2,Math.abs(b-f)/2,...map(rx,rz),yaw+(q-old.q)*Math.PI/2];
}

export function snapshot(patch){
  const solids=[],props=[];
  placeLayout(gallery((id,x0,x1,z0,z1,base,top,type,slope)=>{
    const o={id,x0,x1,z0,z1,base,top,type,slope};solids.push(o);return o;
  },props),patch);
  return {solids,props};
}
function verify(patch){
  const {solids}=snapshot(patch);
  const floor=(x,y,z)=>{
    let level=-Infinity;
    for(const b of solids){
      if(x<b.x0||x>b.x1||z<b.z0||z>b.z1||b.cut&&faceGap(b.cut,x,z)>0)continue;
      const s=b.slope;
      const t=s?.side?(x-b.x0)/(b.x1-b.x0):(z-b.z0)/(b.z1-b.z0);
      const h=s?s.y0+(s.y1-s.y0)*t:b.top;
      if(h<=y+.08)level=Math.max(level,h);
    }
    return level;
  };
  if(floor(0,0,0)!==0)throw Error('起点 (0,0,0) 缺少地面');
  for(const [j,split] of (patch.splits??originalSplits).entries()){
    if(floor(split[4],6,split[5])< -2.35)throw Error('计时拱 '+(j+1)+' 的复活点下方没有可用平台');
  }
  const warnings=[];
  for(const [x,z,y] of [...(patch.boards??boards),...(patch.jets??jets)])
    if(Math.abs(floor(x,y,z)-y)>.09)warnings.push('机关未贴地 ('+[x,y,z].join(', ')+')');
  return warnings;
}

export function convert(doc){
  if(doc.stamp!==stamp||!Array.isArray(doc.items))throw Error('交换文件与原始环池版本不符');
  const patch={version:1,solids:{},props:{},add:[]};
  const seen=new Set(),errors=[];
  for(const item of doc.items){
    const k=item.key||'',i=Number(k.slice(1));
    try{
      if(k&&(!/^[SP]\d{3}$/.test(k)||seen.has(k)))throw Error('无效或重复的对象标识');
      if(k)seen.add(k);
      if(k.startsWith('P')){moveProp(item,i,patch);continue}
      const o=k?source.solids[i]:null;
      if(k&&(!o||o.type==='arch'))throw Error('建筑编号无效');
      const [first,...more]=decodeBlock(item,o,'unity-'+patch.add.length);
      if(o){if(first!==o)patch.solids[i]=first}
      else patch.add.push(first);
      patch.add.push(...more);
    }catch(e){errors.push(item.name+' · '+e.message)}
  }
  if(!seen.size)throw Error('原始场景标识丢失，请在原环池场景编辑');
  for(const [i,b] of source.solids.entries()){
    if(b.type!=='arch'&&!seen.has(key('S',i)))patch.solids[i]=null;
  }
  for(const [i,o] of source.props.entries()){
    if(seen.has(key('P',i)))continue;
    if(['water','touchline','marble'].includes(o.type)||o.type==='vault'&&o.args[4]){
      errors.push(key('P',i)+' · 请保留水面、起终点、三颗瓷球及四座计时拱');continue;
    }
    patch.props[i]=null;
    if(o.type==='vault'){
      const head=heads[arches.indexOf(i)];
      for(let k=head+1;k<=head+16;k++)patch.solids[k]=null;
    }
  }
  if(errors.length)throw Error(errors.join('\n'));
  for(const [type,field,list] of [['springboard','boards',boards],['jet','jets',jets],['marble','marbles',marbles]]){
    const items=[];
    let j=0;
    for(const [i,prop] of source.props.entries())if(prop.type===type){
      const old=list[j++],o=patch.props[i];
      if(o!==null)items.push(o?[o.x,o.z,o.y,...old.slice(3)]:old);
    }
    if(!isDeepStrictEqual(items,list))patch[field]=items;
  }
  const warnings=verify(patch);
  const summary={changed:Object.values(patch.solids).filter(Boolean).length,
    deleted:Object.values(patch.solids).filter(b=>!b).length,added:patch.add.length,
    fixtures:Object.keys(patch.props).length};
  const empty=!Object.values(summary).some(Boolean);
  if(empty&&!isDeepStrictEqual(snapshot(patch),source))throw Error('原始数据回读不一致');
  return {patch:empty?{}:patch,summary,warnings};
}

function main(){
  const args=process.argv.slice(2);
  const flag=args.includes('--apply');
  const files=args.filter(a=>a!=='--apply');
  const input=files[0]||readFileSync(new URL('../../.cache/unity-race/exchange-path.txt',import.meta.url),'utf8').trim();
  if(!input||files.length>1)throw Error('node scripts/unity/import.mjs <race.edited.json> [--apply]');
  const {patch,summary,warnings}=convert(JSON.parse(readFileSync(input,'utf8')));
  console.log('碰撞体修改 %d，删除 %d，新增 %d，设施变化 %d',summary.changed,summary.deleted,summary.added,summary.fixtures);
  for(const w of warnings)console.warn(w);
  if(!flag){console.log('预检完成，未修改网页地图');return}
  const file=fileURLToPath(new URL('../../src/maps/race-edits.json',import.meta.url));
  if(isDeepStrictEqual(JSON.parse(readFileSync(file)),patch)){console.log('地图数据一致');return}
  const folder=join(dirname(file),'../../.cache/unity-race/backups',String(Date.now()));
  mkdirSync(folder,{recursive:true});
  copyFileSync(file,join(folder,'race-edits.json'));
  writeFileSync(file+'.tmp',JSON.stringify(patch,null,2)+'\n');
  renameSync(file+'.tmp',file);
  console.log('已导入，原数据备份于 '+folder);
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  try{main()}catch(e){console.error(e.message);process.exitCode=1}
}
