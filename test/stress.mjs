// Extra coverage for input transitions. No renderer or reference files.
// Start at real route contacts, then deviate from the demonstration.
import {Runner,tune} from '../src/physics.js';
import {selectLevel,chapter,pass,floorAt} from '../src/level.js';
import {runs} from '../src/maps/runs.js';
import {raceLine} from '../src/maps/race-line.js';
import {boards,jets} from '../src/maps/race.js';
import {landingLine} from './race-lines.mjs';
import {paths,travel} from './routes.mjs';
import {options} from './map-lines.mjs';

import {lines} from './years-lines.mjs';
import {strandLine} from './strand-line.mjs';
import {Pilot} from '../src/pilot.js';
import {napSections} from './nap-line.mjs';
import {campusAir} from './nap-air.mjs';
import {afterSections,afterFast} from './nap-after.mjs';
import {MallPilot} from './mall-line.mjs';
import {summerLine} from './summer-line.mjs';

const starts=[];
for(const id of ['city',...Object.keys(runs),'race','strand']){
  selectLevel(id);
  const plans=id==='strand'?[strandLine]:id==='city'?Object.values(paths):id==='race'?[raceLine,landingLine]:[runs[id],...options[id]];
  for(const path of plans){
    const {p}=travel(path,false,(p,i)=>{
      if(i%101||!p.ground||!p.hasClearance(p.x,p.z,p.y,tune.height))return;
      const {x,y,z,support,yaw,vx,vz,winding,circuitSign,lap,cp}=p;
      const pose={x,y,z,support,yaw,vx,vz,winding,circuitSign,lap,cp,lastYaw:yaw,floor:y,fallPeak:y};
      starts.push({id:chapter.id,phase:pass,pose});
    });
    if(!p.complete)throw Error('无法完成路线 '+id+' '+plans.indexOf(path));
  }
}
const fullAir=[...campusAir,...afterFast.flat()];
for(const [id,line] of [['nap',[...napSections,...afterSections].flat()],['nap',fullAir],['mall'],['summer',summerLine.flat().slice(1)],
    ...Object.entries(lines).map(([id,line])=>[id,line.slice(1)])]){
  selectLevel(id);
  const p=new Runner(),bot=line?new Pilot([[0,0],...line]):new MallPilot();
  for(let i=0;i<12000&&!p.complete;i++){
    if(i%57===0&&p.ground&&p.hasClearance(p.x,p.z,p.y,tune.height)){
      const {x,y,z,yaw,vx,vz,support,cp,safe}=p;
      starts.push({id,phase:0,pose:{x,y,z,yaw,vx,vz,support,cp,safe,lastYaw:yaw,floor:y,fallPeak:y}});
    }
    if(line===fullAir&&p.wall&&i%41===0){
      const {x,y,z,yaw,vx,vy,vz,ground,cp,safe,wall,wallTime,boost,airTime,fallPeak,floor}=p;
      const pose={x,y,z,yaw,vx,vy,vz,ground,cp,safe,wall:{...wall},wallTime,boost,airTime,fallPeak,floor,
        started:true,time:p.time,jumped:true,lastYaw:yaw,support:null};
      starts.push({id,phase:0,pose});
    }
    p.tick(bot.drive(p));
  }
  if(!p.complete||p.falls)throw Error('无法完成路线 '+id);
}
// Probe both tiers of the court instead of only testing the circuit.
selectLevel('race');
for(const [x,z,y] of [...boards,...jets]){
  starts.push({id:'race',phase:0,pose:{x,y,z,floor:y,fallPeak:y,support:floorAt(x,y,z),vz:tune.ground}});
}
const seeds=[10,123,436,553,842,910,1231,4444,10001,13312,97321,986260];
const forwards=[1,1,1,1,-1,0],sides=[1,-1,0,0,0];
let steps=0,turns=0,walls=0,landings=0;
function count(event){
  if(event==='wall')walls++;
  if(event==='land')landings++;
}
for(const seed of seeds){
  let state=seed;
  const next=()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return state/4294967296;
  };
  const take=array=>array[Math.floor(next()*array.length)];
  for(const [start,{id,phase,pose}] of starts.entries()){
    selectLevel(id);
    const p=Object.assign(new Runner(count),pose);
    if(pose.wall)p.wall={...pose.wall};
    if(phase)selectLevel(id,phase);
    let forward=1,strafe=0,crouch=false,yaw=p.yaw;
    for(let i=0;i<420&&!p.respawning&&!p.complete;i++){
      const change=i%18===0;
      if(change){
        forward=take(forwards);strafe=take(sides);
        yaw+=next()*2-1;
        turns++;
      }
      const jump=change&&next()<.27,slide=!crouch&&change&&next()<.15;
      crouch=slide||crouch&&(!change||next()<.62);
      p.yaw+=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw))*.17;
      p.tick({forward,strafe,jump,slide,crouch});
      steps++;
      const base=p.y+p.eye+p.raise,lift=p.cameraLift-.145*p.lean;
      const fail=reason=>{throw Error(JSON.stringify({reason,id,phase,seed,start,i,
        action:p.action,x:p.x,y:p.y,z:p.z}))};
      if(!Number.isFinite(p.x+p.z+base+lift+p.speed+p.vy+p.roll+p.bank))fail('非有限值');
      if(!(p.boost>=0&&p.boost<=tune.boostLimit))fail('奖励越界');
      // While climbing over an edge the controller uses a hand-led sweep.
      if(!p.vault&&!p.scramble&&!p.hasClearance(p.x,p.z,p.y,p.h))fail('角色碰撞');
      for(const gain of [0,.75,1]){
        if(!p.hasClearance(p.x,p.z,base+gain*lift,.016))fail('视角碰撞 '+gain);
      }
    }
  }
}
console.log({starts:starts.length,seeds:seeds.length,steps,turns,walls,landings});
