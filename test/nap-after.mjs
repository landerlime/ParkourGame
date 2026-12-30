// Two sections per line, starting in the outdoor classroom and on the
// referee's platform. All the turns are made with normal Pilot inputs.
// Alternate left, right, then kick off the wall under the sill toward the left.
const highWindow=[
  [120.35,61,'s',.375],[123.93,61.21,'j'],[125.12,63.27],[126.89,63.27,'k'],
  [129.68,59.33],[131.87,59.33,'k'],[134.7,62.09,'k']
];
export const afterSections=[
  [...highWindow,[133.8,61.74],[135.7,63.27],[138.2,63.27,'k'],[141.5,59.33],[144,59.33,'k'],
   [147.3,63.27],[149.8,63.27,'k'],[153.1,59.33],[155.6,59.33,'k'],[167,60.7],[168,60]],
  [[168,48],[168,43],[165,40],[145.4,40,'j'],[135.4,40,'s',.48],[127.2,40,'j',2],[92.5,40,'j'],[78,40]]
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
  [...highWindow,[133.7,61.76],...fiveTransfers],
  [[168,50],[167.5,43],[164,42.4],[159,42.86,'j'],[145.9,43,'k'],[138.25,37.05],
   [126.25,37,'k'],[118.45,43],[110.22,43,'k'],[101.01,37],[100.4,37,'k'],[86,38.6],[78,40]]
];

// Cut inside the bend and run along the back of the first bank.
export const afterCut=[
  [...afterSections[0].slice(0,-2),[164.2,61.3],[164.2,59.4]],
  [[162.55,59,'j'],[150,47,'k'],[143.04,43.6],...afterFast[1].slice(6)]
];
