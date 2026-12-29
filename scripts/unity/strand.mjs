// Standalone course capture. This scene has its own finish and no circuit
// checkpoints. Keep both the original generator and its edit patch intact.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {decodeBlock,mm} from './geometry.mjs';
import {source,stamp} from './scene.mjs';

const point=([x,y,z])=>({x,y,z});
const unique=v=>[...new Set(v)];
const size=v=>Math.hypot(...v);
function rotatedPier(item,original){
  const points=item.points.map(v=>v.map(mm));
  const ys=unique(points.map(v=>v[1]));
  const corners=unique(points.map(([x,,z])=>x+','+z)).map(s=>s.split(',').map(Number));
  const xs=corners.map(v=>v[0]),zs=corners.map(v=>v[1]);
  if(ys.length!==2||corners.length!==4||unique(points.map(v=>v.join(','))).length!==8||
      unique(xs).length!==4||unique(zs).length!==4||item.triangles.length!==36)return;
  const x=xs.reduce((a,b)=>a+b)/4,z=zs.reduce((a,b)=>a+b)/4;
  const angle=p=>Math.atan2(p[1]-z,p[0]-x);
  corners.sort((a,b)=>angle(a)-angle(b));
  for(let i=0;i<4;i++){
    const [a,b]=corners[i],[c,d]=corners[(i+1)%4],[e,f]=corners[(i+2)%4];
    if(Math.abs((a-c)*(e-c)+(b-d)*(f-d))>.002*Math.hypot(a-c,b-d)*Math.hypot(e-c,f-d))return;
  }
  return {id:original?.id||item.name,type:'stone',skin:original?.skin||'',base:Math.min(...ys),top:Math.max(...ys),
    x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs),corners};
}

export function createStrand(nodes,links){
  if(links.stamp!==stamp)throw Error('Unity 原图标识不匹配');
  const lookup=new Map(links.items.map(o=>[o.gid,o.key]));
  const blocks=[],props=[];
  let goal;
  for(const item of nodes){
    if(item.kind==='Sphere'&&item.name==='Sphere'){
      if(goal)throw Error('存在多个终点球');
      goal=item.origin.map(mm);
      continue;
    }
    const key=lookup.get(item.gid)||item.name.match(/^[SP]\d{3}/)?.[0];
    const index=Number(key?.slice(1));
    if(item.kind==='PB'){
      const origin=source.solids[index];
      let bodies;
      try{bodies=decodeBlock({...item,points:item.points.map(point)},origin,item.name)}
      catch(error){
        const pillar=rotatedPier(item,origin);
        if(!pillar)throw Error(item.name+' · '+error.message);
        bodies=[pillar];
      }
      for(const b of bodies){
        const {cut,...rest}=b;
        if(cut)rest.corners=cut.points;
        blocks.push(rest);
      }
      continue;
    }
    const orig=source.props[index];
    if(!orig||!['touchline','ladder','drain','water'].includes(orig.type))throw Error('未支持的设施 '+item.name);
    const [x,y,z]=item.origin.map(mm);
    const args=orig.args.slice();
    if(orig.type==='water'||orig.type==='drain')args[0]=mm(args[0]*size(item.right));
    if(orig.type==='water')args[1]=mm(args[1]*size(item.forward));
    const q=(Math.round(Math.atan2(item.forward[0],item.forward[2])*2/Math.PI)+4)%4;
    props.push({type:orig.type,x,y,z,q,args});
  }
  if(!goal||!blocks.length||!props.some(p=>p.type==='touchline'))throw Error('缺少起跑线、建筑或终点球');
  // In this course the marker's position defines the water surface.
  // Store the floor too, so physics and the red pool use the same volume.
  const [x,y,z]=goal;
  const pier=blocks.find(b=>!b.slope&&!b.corners&&x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&b.top<y&&b.top>y-1);
  if(!pier)throw Error('请把 Sphere 放在终点平台上方一米内');
  if(!props.some(p=>p.type==='water'))throw Error('缺少海面');
  return {goal:[x,y,z,1.5,pier.top],blocks,props};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [file,unity]=process.argv.slice(2);
  const result=JSON.parse(readFileSync(file)).data.result;
  const links=JSON.parse(readFileSync(join(unity,'Assets/ParkourRace/Editor/links.json')));
  const {goal,blocks,props}=createStrand(result,links);
  const rows=a=>a.map(o=>'    '+JSON.stringify(o)).join(',\n');
  writeFileSync(new URL('../../src/maps/strand.json',import.meta.url),
    '{\n  "goal": '+JSON.stringify(goal)+',\n  "blocks": [\n'+rows(blocks)+'\n  ],\n  "props": [\n'+rows(props)+'\n  ]\n}\n');
  console.log('离岸',goal,blocks.length,props.length);
}
