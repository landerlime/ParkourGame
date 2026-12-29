// Read 20 Hz v2 movement recordings offline.
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

export const dt=.05;
const advance=(last,absolute,delta)=>absolute??(delta?last.map((v,k)=>v+(delta[k]??0)):last);
export function decodeReplay(raw){
  const bytes=gunzipSync(raw.subarray(4),{maxOutputLength:16*1024*1024});
  if(raw.readUInt32LE(0)!==bytes.length)throw Error('回放长度不符');
  const {version,metadata:m,frames:f}=JSON.parse(bytes);
  if(version!=='v2'||!m?.completed||!m.map||f.length<4||
    !(Math.abs(m.sampleInterval-dt)<.0001&&Math.abs(f.at(-1).t-m.duration)<.001))throw Error('回放格式不符');
  const state={};
  let v=[0,0,0],pos=[0,0,0],rot=[0,0,0],keys=0;
  const samples=f.map((e,i)=>{
    Object.assign(state,e.anim);
    v=advance(v,e.vel,e.dvel);
    pos=advance(pos,e.loc,e.dloc);
    rot=advance(rot,e.rot,e.drot);
    keys=e.inp??keys;
    const h=Math.hypot(v[0],v[1]),up=v[2];
    // The recorded animation speed independently checks delta reconstruction.
    if(!(Math.abs(e.t-i*dt)<.001&&Number.isFinite(pos[2])&&
      Math.abs(Math.hypot(h,up)-state.speed)<2))throw Error('回放采样不一致');
    return {mode:state.mode,motion:state.movementMode,slide:state.slide,h,up,
      x:pos[0],y:pos[1],z:pos[2],vx:v[0],vy:v[1],yaw:rot[1]*Math.PI/180,keys:keys&15};
  });
  return {map:m.map,samples};
}

export function scanReplays(dir,visit){
  let skipped=0;
  for(const e of readdirSync(dir,{withFileTypes:true})){
    const file=join(dir,e.name);
    if(e.isDirectory())skipped+=scanReplays(file,visit);
    else if(e.isFile()&&e.name.endsWith('.gz')&&!e.name.startsWith('._')){
      let replay;
      try{replay=decodeReplay(readFileSync(file))}catch{skipped++;continue}
      visit(replay);
    }
  }
  return skipped;
}

export function median(values){
  values.sort((a,b)=>a-b);
  const n=values.length,k=Math.floor(n/2);
  return n?(values[k]+values[n-1-k])/2:null;
}
