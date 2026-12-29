import {bevel} from '../facets.js';

// The pool uses metres. Keep the running surfaces continuous below windows.
// In each cross-section +u points right across the pool and +v follows the runner.
const bottom=-20;

function arcade(g,x,z,q,width,depth,spring,rise,cap,number){
  const a=g.turn(x,z,q,'arcade'),r=width*.5;
  a.box('head',-r,r,0,depth,spring+rise,cap);
  // Narrow collision strips follow the intrados. Its visible surface is
  // tessellated independently, so there are no facets on the front cornice.
  for(let i=0;i<8;i++){
    const h=spring+rise*Math.sqrt(1-((i+.5)/8)**2);
    for(const s of [-1,1])
      a.box('haunch',s*i*r/8,s*(i+1)*r/8,0,depth,h,spring+rise,'grille','arch');
  }
  a.prop('vault',0,spring,0,r,rise,depth,cap-spring,number);
}

export function race(g){
  const {box,deck,prop,ramp}=g;
  const pier=(id,a,b,c,d,h,skin)=>box(id,a,b,c,d,bottom,h,skin);
  const shoulder=(id,a,b,c,d,h,dir)=>{
    const o=box(id,a,b,c,d,bottom,h,'','baffle');
    o.stop=dir;return o;
  };
  // The basin is continuous, including every opening under the stepping stones.
  prop('water',-80,-2.35,84,284,288);
  box('basin',-222,62,-60,228,-8,-6,'lagoon');

  // Departure pavilion, also the final turn. The open west bay leads to the
  // practice court. Nothing on the launch line forces a particular first jump.
  pier('start',-10.66,9.68,-14.75,13.7,0);
  pier('south-wall',-13.6,9.68,-18.4,-14.75,16);
  pier('pool-edge',7.2,9.68,-14.75,6.6,13.8);
  pier('porch',-10.66,-4.8,-1.2,4.1,13.8);
  pier('porch',-10.66,-3.1,6.6,10.1,13.8);
  pier('porch',3.2,9.68,6.6,10.1,13.8);
  arcade(g,.05,6.6,0,6.3,3.5,5,3.15,13.8);
  pier('balcony',-4.4,-3.1,10.1,16,10.4);
  pier('balcony',3.2,4.5,10.1,15.5,10.4);
  deck('canopy',-10.66,9.68,-14.75,-10,13.8,1.6);
  deck('canopy',-4.8,7.2,-1.2,1,13.8,1.6);
  prop('touchline',-.2,0,.06,8.8);
  prop('ladder',9.68,0,12,1);
  deck('apron',-10.66,-4.4,13.7,17,0);
  deck('court-entry',-18.6,-10.66,10.1,17,0);
  deck('court-entry',-16,-10.66,4.1,10.1,0);
  pier('flank',-16,-13.6,-1.2,4.1,13.8);
  box('flank-cover',-16,-10.66,4.1,6.6,8,13.8);
  // Side light, deep tiled piers and the raised return bridges.
  for(const [a,b,c,d,h] of [
    [-9.8,-6.8,19,23,23],[-11.6,-8.4,28,47.6,23],
    [4.8,7.8,21,25,10.4],[3.1,5.6,32.1,41.2,17],
    [-10.2,-3.68,47.6,56,25],[5.01,10,47.6,56,25],
    [-10.4,-6.2,60,69,17.2],[2.7,5.1,61.78,107.5,8.2],
    [-4.7,-1.33,75,153,12.7],[4.04,7.3,107.5,154.2,8.2]
  ])pier('east-gallery',a,b,c,d,h);
  arcade(g,.665,47.6,0,8.69,8.4,10,4.35,25);
  arcade(g,-1.75,61.78,0,8.9,3,6.2,4.45,13.6,1);
  box('clerestory',2.7,5.1,61.78,64.78,8.2,13.6);
  deck('gallery',-8.4,3.1,32.1,35.1,16.9,2.5);
  // Ledges measured at foot level, not actor centres.
  for(const [a,b,c,d,h=0] of [
    [-2.54,2.17,13.7,18.25],[-2.4,2.2,24.62,29.25,-.05],
    [-2.4,3.1,34.78,41.2,-.02],[-3.68,5.01,47.6,54.02],
    [-2.43,2.7,61.78,68.73],[-.93,2.7,77.89,84.85],
    [-1.33,4.04,110.84,117.8],[-1.33,4.04,152.34,159.3]
  ])pier('takeoff',a,b,c,d,h);
  prop('ladder',-2.4,-.05,26.1,-1);
  prop('ladder',-2.43,0,64.35,-1);
  // Two long lanes. The upper windows are cut independently of the
  // continuous lower wall to avoid renewing the ascent at their seams.
  for(let j=0;j<12;j++){
    const z=70+7*j,x=z<107.5?2.7:4.04;
    box('window',x,x+2.4,z,z+1.6,8.2,18.6);
  }
  box('window-head',2.7,5.1,70,107.5,18.6,23);
  box('window-head',4.04,6.44,107.5,154,18.6,23);
  for(const [z,d,h] of [[78,6,10.2],[100,5,7.8],[110,8,10],[130,3,7.3],[136,12,9.2]])
    box('crosswalk',-1.33,z<107.5?2.7:4.04,z,z+d,h,h+1.7);
  pier('bend',-17.2,1.6,159.3,179.3,-.4);
  pier('bend-outer',1.6,6.4,159.3,179.3,13);
  pier('bend-back',-17.2,6.4,179.3,184.4,18);
  pier('bend-inner',-17.2,-13.88,153,170.9,18);
  bevel(pier('turn-cut',-13.88,-1.33,153,170.9,18),-1.33,153,-13.88,170.9,-13.88,153);
  box('corner',-10,1.6,162,166.8,10,13);
  arcade(g,-8.7,175.1,3,8.4,3.4,6.8,4.2,15.6,2);

  // North lane. The two changes of wall around the raised island are
  // deliberately compulsory if the runner stays low.
  pier('north-inner',-64,-17.2,166.8,170.9,11.4);
  pier('north-inner',-83.4,-64,166.8,170.55,11.4);
  pier('north-outer',-79.2,-17.2,177.85,180.7,9.2);
  for(const x of [-22,-43,-68]){
    pier('return-pier',x,x+4,176.2,177.85,9.2);
    box('tie',x,x+4,170.9,176.2,8.4,9.2);
    box('tower',x,x+4,177.85,180.7,9.2,18.6);
  }
  box('overlook',-68,-18,177.85,180.7,18.6,20);
  for(const [a,b,c,h,l] of [[-39.95,-36.2,-31.9,-.78,-1.15],[-57.5,-53,-47.82,-.91,-1.44],[-73.7,-69,-63.9,-.95,-1.4]]){
    pier('north-isle',b,c,170.9,177.85,h);
    ramp('north-dive',a,b,170.9,177.85,l,h,true,'',18);
  }
  box('north-balcony',-39.5,-36.25,170.9,177.85,3.94,6.05);
  pier('north-flat',-110,-83.4,166.8,170.55,14);
  pier('north-back',-110,-79.2,177.22,181,14);
  shoulder('north-out',-85,-79.2,173.65,177.22,14,1);
  shoulder('north-in',-101,-96,170.55,174.1,14,-1);
  pier('high-isle',-98,-88.4,170.55,176.95,1.4);
  pier('north-inner',-126,-110,166.8,173.25,17);
  pier('north-outer',-126,-110,178.35,181,17);
  shoulder('north-out',-118,-111,175.8,178.35,17,1);
  for(const [x,w,h] of [[-85,5.8,12.4],[-101,5,11],[-118,7,13.1]])
    box('tie',x,x+w,170.65,176.95,h,h+1.6);
  pier('north-back',-167,-126,179,183,18.6);
  pier('north-side',-155.4,-126,165,171.4,12.2);
  ramp('north-plinth',-140.4,-130.53,171.4,179,.61,1.48,true,'',18);
  box('roof',-145,-132,171.4,179,15.5,18.6);
  pier('west-turn',-167,-155.4,159.9,179,2.4);
  pier('west-buttress',-173.4,-167,138,179,19.2);
  pier('west-inner',-155.4,-149.2,138,165,19.2);
  arcade(g,-161.2,173.2,2,11.6,2.9,8.4,5.8,18.6,3);
  box('west-quoin',-155.4,-152.5,171.4,173.2,8.4,18.6);
  prop('ladder',-130.53,1.25,173.6,1);

  // West side. The line drifts east in three stages. A missed high
  // landing still leaves the continuous channel walls in reach.
  pier('west-step',-167,-161.65,143,150.8,2.5);
  pier('west-step',-167,-159.18,131.61,136.97,2.2);
  pier('west-back',-171,-167,124,138,14);
  pier('west-back',-169,-164,111,124,14);
  pier('west-inner',-153.7,-147.5,114,138,15.2);
  pier('west-inner',-151.5,-148.1,98,114,15.2);
  box('bridge',-167,-153.7,131,135,11.8,14);
  box('bridge',-164,-151.5,109,114,12.3,15.2);
  pier('mid-plinth',-159.74,-151.5,104.6,115.8,2.48);
  pier('west-outer',-164,-160.6,98,111,15.2);
  pier('west-flume',-159.7,-156.6,69,98,12.4);
  pier('west-flume',-159.7,-157.08,59,69,12.4);
  pier('west-flume',-152.1,-148.1,82,98,12.4);
  box('bridge',-156.6,-152.1,82.4,88,9.5,12.4);
  pier('middle-isle',-156.6,-150,67.47,78.7,4.59);
  pier('west-step',-148.26,-145.2,34,59,13.7);
  pier('west-step',-158.8,-154.3,20,50,13.7);
  pier('west-step',-147.9,-145.2,11,34,17.7);
  pier('west-step',-158.8,-154.3,0,20,16);
  pier('west-float',-154.3,-148.86,20.29,34.33,4.59);
  pier('west-float',-154.3,-147.82,-1.84,12.16,4.51);
  for(let j=0;j<6;j++){
    const z=34+j*4;
    box('sky-bay',-148.5,-145.2,z,z+.88,13.7,21.2);
  }
  box('sky-bay',-148.5,-145.2,34,59,21.2,24);
  arcade(g,-151.4,34.3,2,5.8,3,10.1,2.9,17.7,4);
  box('overpass',-154.3,-147.9,10,14,13.7,16);
  prop('ladder',-150,4.59,74,1);

  // South return. Switch at the inside lip, rise through the slot onto the
  // 7.9 m landing, then dive from the tenth metre back to the start.
  pier('southern-wall',-158.8,-110,-6.8,-1.84,16);
  pier('southern-wall',-110,-85.65,-8.8,-3.65,17.3);
  pier('southern-wall',-85.65,-68,-8.8,-3.65,19);
  shoulder('south-outer',-85.65,-68,-3.65,-1.15,19,-1);
  pier('southern-inside',-146,-119,11.9,15.4,16);
  pier('southern-inside',-113.5,-101,6.8,10.9,16);
  pier('southern-inside',-101,-66.67,6.8,10.9,23);
  bevel(pier('south-turn',-105.41,-99.25,1.68,6.8,16),-105.41,6.8,-99.25,1.68,-99.25,6.8);
  shoulder('south-inner',-99.25,-89,1.68,6.8,23,1);
  pier('southern-inside',-89,-66.67,2.11,6.8,23);
  pier('south-plinth',-138.8,-124.32,-1.38,5.5,4.5);
  pier('south-plinth',-118.6,-112.36,0,6.8,3.8);
  box('shed',-141,-135,-1.84,11.9,13.8,16);
  box('shed',-120,-112,-1.84,11.9,12.5,16);
  pier('south-high',-66.67,-59.71,-6.82,2.74,7.9);
  pier('inlet',-66.67,-59.71,2.74,10.9,17);
  pier('inlet',-59.71,-49,.72,6.8,17);
  pier('inlet',-68,-48,-11.4,-6.82,17);
  box('low-gallery',-66.67,-59.71,-6.82,2.74,12.3,17);
  pier('last-diving-board',-45.44,-38.48,-10.9,-1.54,9.96);
  pier('south-outside',-48,-32,-14,-10.9,19);
  pier('south-inside',-49,-32,-1.54,4.1,19);
  box('last-bridge',-45.44,-40,-10.9,-1.54,17,19);
  pier('touchdown',-26,-18,-9,-2.4,3.4);
  pier('touchdown',-13.8,-10.66,-10.9,-2.4,1);
  pier('finish-north',-32,-22.23,-2.4,4.1,13.8);
  pier('finish-north',-22.23,-10.77,-4.06,4.1,13.8);
  pier('finish-south',-32,-13.8,-14,-10.9,13.8);
  practice(g,pier);
  bathhouse(g,pier);
}

// Sight lines out of the course. Full-height eastern shafts, with apertures
// kept below their upper storeys so sun can still cross the first two jumps.
function bathhouse(g,pier){
  const {box,deck,ramp,prop}=g;
  pier('east-tower',11.6,24,8,16,71.6);
  pier('east-tower',12,24,27.8,31.6,73.4);
  pier('east-tower',12,24,39.8,43.4,73.4);
  arcade(g,11.98,21.9,1,11.8,12,9.1,5.9,19.8);
  arcade(g,12,35.7,1,8.2,12,9.1,4.1,19.8);
  box('high-shaft',12,24,16,27.8,19.8,71.6);
  box('high-shaft',12,24,31.6,39.8,19.8,73.4);
  for(const z of [19,23,36.4]){
    box('shaft-window',11.5,12,z,z+.8,18.2,61,'lagoon');
    box('shaft-sill',10.8,12,z-1.2,z+2,18.2,18.6);
  }
  deck('pool-side',12,24,16,27.8,-1.2,1.4);
  ramp('outer-step',7.8,12,16,21,0,-1.2,true);
  deck('outside',6.6,9.68,13.7,16,0);
  deck('gallery',5.6,12,32.1,35.1,16.9,1.6);
  for(let i=0;i<5;i++)pier('sun-screen',6.35+i*1.24,6.53+i*1.24,34,34.4,15.3);
  pier('intake',6.1,9.2,57,61.6,22);
  pier('buttress',13,18,43.4,65,30);
  deck('arc-roof',9.2,13,58,61.6,21.9);
  for(let i=0;i<8;i++){
    const z=67.2+12*i;
    pier('west-court',16,21,z,z+3.2,33);
    if(i<7)arcade(g,16,z+7.6,1,8.8,5,12.4,4.4,33);
  }
  // The quiet water outside the lane opens up at the bends. A lower
  // colonnade masks the seam between the reflecting pool and the distant sea.
  const colonnade=(x,z,q,n,h)=>{
    const a=g.turn(x,z,q,'portico');
    for(let i=0;i<=n;i++)a.box('pier',0,4.4,i*13,i*13+2.4,bottom,h);
    a.deck('cornice',-.4,4.8,-.4,n*13+2.8,h+1.2,1.2);
    a.deck('pool-edge',-1.2,6,0,n*13+2.4,-.8,2.8);
  };
  colonnade(33,-25,0,17,12);
  colonnade(-188,195,1,17,19);
  colonnade(-194,194,2,17,15);
  colonnade(31,-28,3,17,10);
  // Stainless pool ladders, overflow drains and a set of starting blocks.
  for(const [x,z,dir,h] of [[-16,7,-1,0],[2.17,16,1,0],
    [-31.9,175,1,-.78],[-161.65,145,1,2.5],[-148.86,26,1,4.59],[-38.48,-8.6,1,9.96]])
    prop('ladder',x,h,z,dir);
  for(const [x,z,q,w,h] of [[0,13.5,0,5.7,0],[.1,18,0,4,0],[-.1,29,0,4,-.05],
    [.3,40.87,0,4.85,-.02],[0,53.75,0,6.8,0],[.2,68.46,0,4.6,0],[.95,84.6,0,3.1,0],
    [1.5,117.52,0,4.37,0],[-16.9,175,3,7,-.4],[-164,160.3,2,5,2.4],
    [-153,67.76,2,5.7,4.59],[-152,20.61,2,4.8,4.59],[-38.74,-5.8,1,7,9.96]])
    g.turn(x,z,q,'rim').prop('drain',0,h,0,w);
  for(const x of [-7.7,-5.6,5.75,7.85]){
    pier('start-block',x-.35,x+.35,12.47,13.28,.54,'lagoon');
    deck('start-cap',x-.48,x+.48,12.32,13.42,.64,.1);
  }
}

// Optional interior. Each board describes a dry footprint and a launch
// height above it. The extra height is tuned to the surrounding receivers.
export const boards=[
  [-40.24,86.84,24,14],[-136.66,92.04,35.5,14],[-16.95,58.77,8.9,27],
  [-108,82.21,4.9,36],[-56.85,34.07,4.9,30],[-21.74,71.35,-.15,36],
  [-41.99,20.85,30,16],[-19.99,15.97,-.1,36],[-83.13,20.85,31.5,14],
  [-97.01,47.89,31.6,15],[-28.61,87.93,31.6,14],[-92.33,78.58,35.3,16],
  [-112.63,133.68,31.7,16]
];
export const jets=[
  [-60.38,131.82,21.7],[-26.02,147.26,4.9],[-79.17,77.98,10.15],
  [-79.24,39.71,10.15],[-51.1,123.37,29.9],[-46.95,115.64,29.9],
  [-44.53,94.4,31.5],[-45.61,106.35,30.3],[-57.84,126.97,29.7],
  [-90.34,127.15,4.9],[-115.09,104.26,38.8],[-47.68,127.53,21.5],
  [-42.29,118.27,21.3],[-40.04,94.73,22.3],[-40.41,106.59,21.2],
  [-112.66,130.01,31.7],[-135.56,71.09,31.6],[-79.21,56.52,10.15]
];
export const marbles=[[-126.37,31.92,13.98],[-131.99,162.26,31.68],[-96.67,129.71,36.29]];

function practice(g,pier){
  const {deck,ramp,box,prop}=g;
  // Entry gallery and its covered channel. Follow the water north for the
  // low line or spring across the roof of the first open-air court.
  pier('boardwalk',-27.7,-18.6,10.4,28.4,-.1);
  pier('boardwalk',-27.7,-14.6,28.4,55,-.15);
  pier('boardwalk',-28.8,-11,55,76,-.15);
  pier('service',-10.8,-6.3,17.1,37.8,9);
  pier('service',-16,-10.4,40,55,9);
  deck('watch',-21.7,-10.8,49,64.5,8.9);
  ramp('steps',-21.7,-17,27,49,-.15,8.9);
  pier('tower',-30,-26,30,48,25);
  deck('square-roof',-31,-14,29,49,25);
  pier('medal-stand',-45,-37,25.5,34,30);
  deck('board-terrace',-45,-32,18,25.5,30);
  pier('quay',-65,-44.5,31.5,51.4,4.9);
  ramp('quay-stair',-44.5,-27.7,34,41,4.9,-.15,true);
  pier('quay',-65,-45.5,56,68,4.9);
  deck('high-approach',-66,-55,16,30,27.8);
  pier('abutment',-60,-56,20,24,27.08);
  pier('promenade',-86,-73.8,33,84.8,10.15);
  ramp('promenade',-73.8,-65,38,46,10.15,4.9,true);
  deck('sun-terrace',-87,-73,14,27.4,31.5);
  box('high-landing',-73,-70.8,16,25,27,31.5);
  pier('sun-stand',-78,-74,19,23,30.78);
  deck('sun-terrace',-84,-81,27.4,37,31.5);
  deck('sun-terrace',-111,-89.6,36,59.5,31.6);
  pier('sun-support',-108,-103,36,59.5,30.88);
  deck('sun-terrace',-111,-88,36,59.5,4.9);
  deck('sun-link',-108,-100,58.2,68,4.9);
  pier('pool-pier',-129.5,-103,63,84.8,4.9);
  ramp('pool-stair',-103,-86,66,72,4.9,10.15,true);
  // The elevated spine has two separate racing decks only a few metres
  // apart in plan. Both can be entered from the lower promenade.
  pier('inner-bath',-49,-10,76,97,4.9);
  pier('inner-bath',-37,-18.5,97,162,4.9);
  ramp('inner-step',-40,-30,57,76,-.15,4.9);
  deck('inlet-stair',-41,-28.8,54,57,-.15);
  pier('tower-east',-24,-20,77,97,31.6);
  deck('tower-cap',-34,-24,80,92.7,31.6);
  deck('board-perch',-43,-37.6,80,89,24);
  pier('board-stand',-42,-39,80,83,23.28);
  deck('race-low',-42.2,-37.6,89,98,22.3);
  ramp('race-low',-42.2,-37.6,98,103,22.3,21.2);
  deck('race-low',-42.8,-38.1,103,113,21.2);
  deck('race-low',-44.9,-39,113,123,21.3);
  deck('race-low',-51,-42,123,131.1,21.5);
  deck('race-low',-66,-51,129.4,134.7,21.7);
  deck('race-high',-46.8,-42.3,89,98,31.5);
  ramp('race-high',-46.8,-42.3,98,103,31.5,30.3);
  deck('race-high',-48.1,-43.4,103,111,30.3);
  deck('race-high',-50,-44.9,111,120,29.9);
  deck('race-high',-54.9,-47,120,125.6,29.9);
  deck('race-high',-63,-53.4,125.6,129.3,29.7);
  for(const [x,z,h] of [[-40.5,108,20.48],[-44.4,123.9,20.78],[-64,131.6,20.98],[-60,127,28.98]])
    pier('siphon',x-.75,x+.75,z-.75,z+.75,h,'lagoon');
  // Enormous central diving tower with open portals on the ground level.
  for(const [x,z] of [[-86,85],[-69,85],[-86,101],[-69,101]])
    pier('diving-pier',x,x+4,z,z+6,76.5);
  box('high-cross',-86,-65,85,107,29,33.4);
  box('high-cross',-86,-65,85,107,76.5,80);
  pier('shaft',-82,-69,99,108,85.35);
  deck('wing',-96.4,-86,73.4,85,35.3);
  pier('spring-tower',-90,-86,82,107,35.3);
  deck('upper-wing',-101,-85.4,87,97,46.5);
  deck('upper-wing',-68,-50,87,97,58.5);
  deck('footway',-86,-65,84.8,110,10.15);
  ramp('tower-rise',-75,-67,110,125,10.15,4.9);
  pier('footway',-101,-66,125,137,4.9);
  deck('archway',-99,-88,124.5,136,14,1.2);
  pier('return-tower',-103,-99,123,140,34.8);
  deck('return-crown',-99,-91.3,123,138,34.8);
  // Stepped set of diving roofs along the inside western façade.
  for(const [a,b,c,d,h] of [
    [-144,-124,65,77,31.6],[-145,-130,83,99,35.5],
    [-124,-108,86.5,108.8,38.8],[-125,-110,120,137,31.7],
    [-149,-128,153.2,166.8,30.7],[-144,-121,116,137,17],
    [-139,-123,25,40,12.4],[-119,-101,21,33,12.4]
  ]){
    deck('pavilion',a,b,c,d,h);
    pier('tower-pier',a+1.4,a+4.4,c,d,h-.72);
    pier('tower-pier',b-4.4,b-1.4,c,d,h-.72);
  }
  deck('recovery',-145,-125,101,115,26.5);
  pier('recovery-pier',-139,-135,105,110,25.78);
  deck('north-walk',-137,-120,139,153.2,29.4);
  ramp('low-rise',-129,-120,40,63,12.4,4.9);
  pier('north-basin',-111,-48,146,161,4.9);
  deck('north-link',-91,-86,137,146,4.9);
  deck('north-link',-48,-37,149,155,4.9);
  ramp('north-bank',-38,-32,155,166.8,4.9,11.4);
  // The same data drives the physical footprints and the ceramic inserts.
  for(const [x,z,y] of boards)prop('springboard',x,y,z);
  for(const [x,z,y] of jets)prop('jet',x,y,z);
  for(const [i,[x,z,y]] of marbles.entries())prop('marble',x,y,z,i);
}
