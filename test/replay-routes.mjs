import {selectLevel} from '../src/level.js';
import {maps} from '../src/maps/catalog.js';
import {DT,Runner} from '../src/physics.js';
import {Pilot} from '../src/pilot.js';
import {ReplayRecorder} from '../src/replay.js';
import {strandLine} from './strand-line.mjs';
import {MallPilot} from './mall-line.mjs';
import {summerLine} from './summer-line.mjs';
import {napSections} from './nap-line.mjs';
import {afterSections} from './nap-after.mjs';
import {lines} from './years-lines.mjs';

const routes={
  strand:strandLine,mall:null,summer:summerLine.flat(),
  nap:[[0,0],...napSections.flat(),...afterSections.flat()],...lines
};
export const replayMaps=maps.map(m=>m.id);

export function recordRoute(id,sample){
  selectLevel(id);
  const route=routes[id],bot=route?new Pilot(route):new MallPilot();
  const rec=new ReplayRecorder(),runner=new Runner((name,n)=>rec.event(name,n));
  // Waiting on the start pad must not introduce a silent lead-in.
  for(let i=0;i<90;i++){runner.tick({});rec.tick(runner)}
  let ticks=0,mountTicks=0;
  while(!runner.complete&&ticks<120/DT){
    if(runner.mount)mountTicks++;
    runner.tick(runner.mount?{}:bot.drive(runner));
    rec.tick(runner);
    ticks++;
    if(ticks%4===0)sample?.(runner,ticks);
  }
  if(!runner.complete)throw Error('未能跑完 '+id);
  return {runner,ticks,mountTicks,bytes:rec.finish(runner)};
}
