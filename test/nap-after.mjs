import {finishPoint} from '../src/maps/nap-after.js';

const lane=(x,z,...action)=>[...finishPoint(x,z),...action];

// Two sections per line, starting in the outdoor classroom and on the
// referee's platform. All the turns are made with normal Pilot inputs.
// Alternate left, right, then kick off the wall under the sill toward the left.
const highWindow=kickX=>[
  [120.35,61,'s',.375],[124.59,61.08,'j'],[125.12,63.27],[127.24,63.27,'k'],
  [129.68,59.33],[kickX,59.33,'k'],[134.7,61.88,'k']
];
export const afterSections=[
  [...highWindow(132.14),[133.8,61.74],[135.7,63.27],[138.2,63.27,'k'],[141.5,59.33],[144,59.33,'k'],
   [147.3,63.27],[149.8,63.27,'k'],[153.1,59.33],[155.6,59.33,'k'],[167,60.7],[168,60]],
  [[168,48],[168,43],[165,40],[145.4,40,'j'],[135.4,40,'s',.48],[128,40.4],
   lane(127.2,40,'j',2),lane(92.5,40,'j'),lane(78,40)]
];
const fiveTransfers=[
   [135.3,63.27],[136.9,63.27,'k'],[140.6,59.33],[142.2,59.33,'k'],
   [145.9,63.27],[147.5,63.27,'k'],[151.2,59.33],[152.8,59.33,'k'],[156.5,63.27],[158.1,63.27,'k'],
   [168,60],[168,59.35]
];
export const aroundBell=[
  [119.2,61],[121.45,63.4],[123.7,63.28,'j'],[126.5,63.27,'k'],[130,59.33],
  [131.35,59.33,'k'],[134.7,62,'k'],[134.4,63.35],...fiveTransfers
];
export const afterFast=[
  [...highWindow(132.08),[133.7,61.76],...fiveTransfers],
  [[168,50],[167.5,43],[164,42.4],[159,42.86,'j'],[145.9,43,'k'],[138.25,37.05],
   [127.25,37,'k'],lane(118.45,43.2),lane(110.22,43,'k'),lane(97,37.5),lane(96.4,37,'k'),lane(86,39),lane(78,40)]
];

// Cut inside the bend and run along the back of the first bank.
export const afterCut=[
  [...afterSections[0].slice(0,-2),[164.2,61.3],[164.2,59.4]],
  [[162.55,59,'j'],[150,47,'k'],[143.04,43.6],...afterFast[1].slice(6)]
];
