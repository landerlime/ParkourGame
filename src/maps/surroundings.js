import {chapter} from '../level.js';

export const details={};
export async function prepareDetails(id){
  if(id==='station')details.station=await import('./station-details.js');
  if(id==='shift')details.shift=await import('./shift-details.js');
  if(id==='dusk')details.dusk=await import('./dusk-details.js');
  if(id==='monument')details.monument=await import('./monument-details.js');
  if(id==='nap')details.nap=await import('./nap-details.js');
  if(id==='mall')details.mall=await import('./mall-details.js');
  if(id==='summer')details.summer=await import('./summer-details.js');
}
if(typeof __DEV__==='undefined')await Promise.all(['nap','mall','summer'].map(prepareDetails));

export function surroundings(b,atlas,glare){
  details[chapter.id]?.surroundings?.(b,atlas,glare);
}
