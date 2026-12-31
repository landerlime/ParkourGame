import {hallLayout} from './summer-hall.js';
import {cellarLayout} from './summer-cellar.js';
// Each paper rotor has a distinct colour. Its y is the supporting floor.
export const pinwheels=[
  {x:0,y:3.8,z:-24.7,name:'攀爬台',color:0x09bfc9},
  {x:70,y:16.505,z:-26,name:'住宅天台',color:0xfa578d},
  {x:71,y:-7.2,z:-110,name:'地下室',color:0xf7860c},
  {x:128,y:4,z:-152,name:'乒乓室',color:0x8a69ff}
];
// Building 9 faces the shop and the flags. Its visible slab sits .225 m
// above the collision shell. Place the paws just outside the middle stairwell.
export const summerCat={x:14.65,y:16.505,z:-54.83,height:.64,turn:-.38,popAt:1.68,
  preview:{wide:{x:.86,z:-2.42},narrow:{x:.39,distance:4.4}}};
// The first pole is the example. The other four accept any head.
export const poles=[
  {x:4.06,y:1.84,z:-5.8},{x:2.55,y:1.59,z:-5.34},{x:.85,y:1.47,z:-5.18},
  {x:-1.62,y:1.47,z:-5.18},{x:-3.14,y:1.66,z:-5.56}
];
export const summerGoal=[0,0,-5.2,4.5];
// Seconds on the hand animation clock. The run clock stays put throughout.
export const fitting={click:.35,duration:.72,offset:.199,scale:.567};
export const climbingSteps=[
  [-1.05,1.84,-15.7,-13.1,.84],[-2.31,.63,-19,-16.65,1.76],
  [-.88,2.18,-22.24,-20.04,2.82],[-1.9,1.81,-26.5,-23.18,3.8],
  [2.45,3.76,-21.74,-18.1,1.47],[-3.74,-2.38,-24,-20.2,2.21]
];
// The nearest cicadas are anchored to the actual trees by the playgrounds.
const planeTrees=[
  [5.14,-4.2,12.9],[-8.61,-24,12],[8.9,-25,11.1],[7,-85.1,13],[-6,-130,13],
  [4.8,-141,12],[-5,4,12],[22,-157,10],[123,-5,11,7],[121,5,8,7],[15,-5.4,10]
];
export const cicadaTrees=[0,1,3,4].map(i=>planeTrees[i]);

export function summer(g){
  const {box,deck,ramp,prop}=g;
  const base=-6;
  // Keep the ground solid all the way to the perimeter. Only the garage
  // occupies a lower level, with continuous walls and its own floor.
  function surround(id,x0,x1,z0,z1,base,top,skin){
    box(id,x0,60,z0,z1,base,top,skin);
    box(id,82,x1,z0,z1,base,top,skin);
    box(id,60,82,z0,-127,base,top,skin);
    box(id,60,82,-100,z1,base,top,skin);
  }
  surround('estate',-26,154,-176,26,-7,-1.42,'yard');
  const lane=g.turn(0,0,2,'lane'),east=g.turn(0,-152,1,'sheds');
  const north=g.turn(128,-152,0,'roof'),west=g.turn(128,0,3,'home');
  const paved=(a,id,w,start,end,h=0,skin='paving')=>a.box(id,-w,w,start,end,base,h,skin);
  function gate(a,v,y,i,w=9){
    for(const s of [-1,1]){
      const x=s*w*.5;
      a.box('post-'+i,x-.34,x+.34,v-.48,v+.48,y,y+4.9,'oldTile');
    }
    a.box('beam-'+i,-w*.5-.52,w*.5+.52,v-.5,v+.5,y+4.18,y+4.96,'jade');
    a.prop('gate',0,y,v,i,w);
  }
  function hurdle(a,v,h,w){
    a.box('bench',-w,w,v-.28,v+.28,h,h+.79,'terracotta');
    a.prop('bench',0,h,v,w);
  }
  function alley(a,v,y,n,side){
    const ends=Array.from({length:n},(_,i)=>[v+15+i*12.5,side*(i%2?-1:1),.53]);
    const end=v+21.5+(n-1)*12.5;
    a.switches('courts',0,5.4,v,end,base,y+5.55,ends,'lime');
    for(const [p,s] of ends)a.prop('turn',s*1.27,y,p,s);
    for(const s of [-1,1])a.prop('coping',s*3.325,y+5.55,v,end-v);
    return end;
  }

  // The lane opens into the little square, with the grocery on one side
  // and the elephant slide on the other. Both are visible before takeoff.
  paved(lane,'square',11,-8,30,0,'yard');
  // The old estate entrance frames the rack when coming back home.
  const h=0,finish=8,w=4.45;
  box('finish-yard',-11,11,finish,25,base,h,'yard');
  for(const s of [-1,1])box('finish-post',5*s-.55,5*s+.55,finish-.7,finish+.7,h,h+7,'grille');
  box('finish-lintel',-w,w,finish-.7,finish+.7,h+5,h+7,'grille');
  box('finish-home',-9.5,9.5,finish+11,finish+18,h,h+13,'grille');
  box('grocer',-10.7,-6.35,-19,-11.6,base,3.65,'lime');
  box('freezer',-6.35,-5.39,-17.3,-15.1,0,1.03,'porcelain');
  // Custom silhouettes are drawn separately. Leave a child-sized crawl
  // space between the legs and a playable slope all the way down the trunk.
  box('slide-pier',5.75,7.15,-14.6,-12,1.14,2.68,'grille');
  for(const z of [-14.6,-12.72])box('elephant-foot',5.75,7.15,z,z+.72,0,1.14,'grille');
  ramp('elephant',5.96,6.94,-12,-7.8,2.68,.13,false,'grille',.20);
  box('ladder',6,6.9,-15.14,-14.6,0,.81,'grille');
  box('bench-seat',-8.8,-6.72,-10.9,-10.37,0,.477,'grille');
  box('backrest',-8.8,-6.72,-10.99,-10.85,.444,.97,'grille');
  box('hoop',-7.09,-6.91,-143.09,-142.91,0,3.34,'grille');
  for(const [x,z,h,y=0] of planeTrees){
    const w=h*.018;
    box('tree',x-w,x+w,z-w,z+w,y,y+h*.47,'grille');
    prop('tree',x,y,z,h);
  }
  for(const {x,y,z} of poles)box('socket',x-.055,x+.055,z-.092,z+.092,0,y+.075,'grille');
  for(const [l,r,a,d,h] of climbingSteps)box('climbing-step',l,r,a,d,0,h,'grille');
  // A long, low wall gives a second way up to the highest plinth.
  box('climbing-wall',2.92,3.82,-26.58,-21.74,0,4.58,'lime');
  roofAccess(g);
  alley(lane,30,0,3,-1);
  lane.ramp('gully',-3.55,3.55,76.5,80,-1.42,0,false,'paving');
  paved(lane,'first-gate',5.1,80,92);
  gate(lane,84,0,1,8.4);

  // A sheltered alternative to hopping across the concrete drying tables.
  paved(lane,'passage',6.3,92,124);
  for(const u of [-5.7,2.48])lane.box('passage-side',u,u+.69,92,124,base,5.46,'lime');
  lane.box('passage-roof',-5.8,3.37,92,124,5.45,5.98,'oldTile');
  lane.box('rolling-shutter',-5.01,2.48,102,104.6,1.22,5.45,'slats');
  for(let j=0;j<3;j++)lane.box('table',3.17,6.3,93+j*10,97+j*10,0,1.02,'jade');
  paved(lane,'playground',8.5,124,160,0,'yard');
  for(const v of [128,139])hurdle(lane,v,0,3.7);
  east.box('east-gate',-6.4,6.4,8.5,24,base,0,'paving');
  gate(east,13,0,2);

  // Bike-shed roofs or the low path. Stepping off a roof puts the player
  // on the road and the two paths converge at the entrance to the alley.
  paved(east,'bike-lane',6.4,24,67,0,'yard');
  east.ramp('ascent',-3.5,1.5,24,35,0,2.64,false,'paving');
  for(const [i,v] of [35,45.8,56.6].entries()){
    east.deck('awning',-3.5,1.5,v,v+6.15,2.64,.27,'tin');
    for(const u of [-3.29,1.29])for(const t of [.28,5.87])
      east.box('column',u-.09,u+.09,v+t-.09,v+t+.09,0,2.37,'jade');
    east.prop('shed',-1,0,v,i);
  }
  east.box('fence',1.5,6.45,49,49.45,0,.81,'jade');
  alley(east,67,0,2,1);
  east.ramp('climb',-3.3,3.3,101,118,-1.42,4,false,'paving');
  east.box('corner',-8,8,118,137,base,4,'paving');
  north.box('north-gate',-7.4,7.4,8,21,base,4,'paving');
  gate(north,12,4,3,9.4);

  // Raised galleries above the laundry court. The tiled parapet is only
  // waist high, so a wall launch can cut inside the descending flight.
  north.ramp('up',-4,4,21,35,4,7,false,'paving');
  paved(north,'washing',5.5,35,54,7);
  north.box('low-lintel',-5.5,1.9,42,45.5,8.23,11,'lime');
  north.box('sidepost',1.2,1.9,42,45.5,7,8.23,'jade');
  paved(north,'sunken',5.5,54,99,4.9,'yard');
  alley(north,54,7,3,-1);
  north.ramp('return',-3.9,3.9,99,106,4.9,7,false,'paving');
  paved(north,'washing-end',6.65,106,116,7);
  paved(north,'gap-floor',6.65,116,137,3.45,'yard');
  north.box('left-wall',-4.4,-2.66,112,137,3.45,12,'terracotta');
  north.box('right-wall',2.65,4.4,112,137,3.45,12,'oldTile');
  north.box('plinth',-1.35,1.35,121,125,3.45,7,'jade');
  north.ramp('outer',4.4,6.65,116,137,3.45,7,false,'paving');
  north.ramp('inside',-2.66,2.65,129,137,3.45,7,false,'paving');
  paved(north,'end',8.2,137,160,7);
  west.box('west-gate',-6.8,6.8,8.2,24,base,7,'paving');
  gate(west,13,7,4);
  // A quick slide through the water-tank supports, or vault across the
  // right-hand parapet and look down over the whole inner courtyard.
  paved(west,'tank-roof',6.7,24,57,7);
  for(const u of [-4.6,2.4])west.box('tank-wall',u,u+.6,28,50,7,10.45,'oldTile');
  west.box('tank-base',-4,2.4,34,37.3,8.2,10.45,'lime');
  west.box('skylight',3,6.7,39,40.22,7,8.08,'jade');
  west.ramp('bank',-5.7,5.7,57,81,7,0,false,'paving');
  paved(west,'lane',6,81,117,0,'yard');
  for(const u of [-4.3,3.07]){
    west.box('last-wall',u,u+1.23,83,u<0?94:108,0,4.25,'lime');
    if(u<0)west.box('garden-entry',u,u+1.23,100,108,0,4.25,'lime');
  }
  west.box('divider',-.71,.71,92,96,0,2.95,'terracotta');
  west.box('kiosk',.44,3.07,100,102,0,3.6,'jade');
  hurdle(west,109,0,2.91);
  gardenPaths(g);
  hallLayout(g);cellarLayout(g);

  // The low ring roads rejoin at sloping entrances. Solid foundations
  // keep the lawns, courts and buildings explorable without falling out.
  for(const [x0,x1,z0,z1] of [[-26,-25,-176,26],[153,154,-176,26],[-25,153,-176,-175],[-25,153,25,26]]){
    box('perimeter',x0,x1,z0,z1,-1.42,5.8,'brick');
    // The skyline is scenery. Even a kick from an apartment roof must
    // land inside the continuous ground plate.
    box('boundary',x0,x1,z0,z1,5.8,64,'grille');
  }
  lane.ramp('alley-return',4,6.7,70,80,-1.42,0,false,'paving');
  east.ramp('east-return',-7.9,-4.04,99,118,-1.42,4,false,'paving');
  north.ramp('yard-return',-10,-6.66,109,137,-1.42,7,false,'paving');
  west.ramp('back-road',6.78,10,100,117,-1.42,0,false,'paving');
  // Main lawn, the inner playground, and a pair of sunken planters.
  surround('inner-garden',15,111,-133,-19,-3,-1.27,'lawn');
  for(const [x,z,w,d] of [[8,-47,3.8,22],[17,-100.5,6,14],[52,-139,29,6],[117,-89,5,29],
      [62,-10,36,6],[-12,-67,5,40],[92,-161,28,5],[141,-103,6,29]]){
    box('flower-bed',x-w*.5,x+w*.5,z-d*.5,z+d*.5,-1.42,-.64,'lawn');
    prop('bed',x,-.64,z,w,d);
  }
  apartments(g);
}
function apartments(g){
  let i=0;
  function block(x,z,q,w,h,detail=true,cores){
    const a=g.turn(x,z,q,'flat');
    a.box('shell',-w/2,w/2,0,11.5,-1.42,h*2.95-1.42,'grille');
    g.prop('flats',x,-1.42,z,q,w,h,++i*373,detail,cores);
  }
  block(0,28,0,37,6,false);
  block(-14,-11,3,31,6);
  block(13.8,-20,1,24,5);
  block(-16,-59,3,44,6);
  block(14,-53,1,39,6);
  block(-14,-106,3,40,5,false);
  block(17,-123,1,32,6,false);
  block(6,-164,2,41,7);
  block(55,-166,2,40,6,false);
  block(110,-166,2,48,6);
  block(66,-130,0,39,5,false);
  block(145,-139,1,39,6);
  block(143,-86,1,47,7);
  block(111,-86,3,42,6,false);
  block(143,-25,1,43,6,false);
  block(86,13,0,49,6);
  block(125,13,0,23,5,false);
  block(70,-19,2,36,6,false,3);
  block(56,-65,2,40,6,false);
  block(70,-95,0,31,6,false);
}

// A winding walk through the inner gardens links all four sides of the
// estate. Every raised section has a ramp accessible from the street.
function gardenPaths(g){
  const {box,ramp}=g;
  const walk=(x0,x1,z0,z1,h=-1.12)=>box('park-path',x0,x1,z0,z1,-1.43,h,'paving');
  box('tree-planter',5.72,8.3,-86.19,-83.83,-1.42,0,'terracotta');
  ramp('garden-west',5.1,12,-91.8,-86.2,0,-1.12,true,'paving');
  walk(12,28,-91.8,-86.2);
  walk(28,34,-105,-13);
  walk(28,34,-113,-105);
  ramp('garden-north',28,34,-13,-6,-1.12,0,false,'paving');
  // Four approaches leave the pavilion open at body height.
  walk(39,49,-115,-105,1.8);
  ramp('park-west',34,39,-112.6,-107.4,-1.12,1.8,true,'paving');
  ramp('park-east',49,57,-112.6,-107.4,1.8,-1.12,true,'paving');
  ramp('park-north',41.3,46.7,-105,-96,1.8,-1.27,false,'paving');
  ramp('park-south',41.3,46.7,-124,-115,-1.27,1.8,false,'paving');
  for(const x of [40.4,47.6])for(const z of [-113.6,-106.4])
    box('pavilion-post',x-.185,x+.185,z-.185,z+.185,1.8,6.48,'grille');
  box('pavilion-roof',38.99,49.01,-115.01,-104.99,6.48,7.55,'grille');
  for(const [r,h] of [[3.52,7.78],[1.77,8.22],[.39,9.59]])
    box('pavilion-cap',44-r,44+r,-110-r,-110+r,7.55,h,'grille');
  walk(57,60,-113,-107);
  walk(82,87,-113,-107);
  walk(87,93,-113,-39);
  walk(93,96,-45,-39);
  ramp('garden-east',96,121.35,-45,-39,-1.12,7,true,'paving');
  // Ground-level shortcuts out of the garden and back onto the roofs.
  ramp('court-entry',29,33,-145.6,-135,0,-1.42,false,'paving');
  ramp('corner-stairs',114,120,-144,-129,4,-1.42,false,'paving');
  box('stair-turn',114,118,-148.65,-144,-6,4,'paving');
  ramp('tower-stairs',112,118,-29,-6.8,-1.42,7,false,'paving');
  for(const [x,z,w,d] of [[38,-88,3,12],[84,-59,3.8,14]]){
    box('flower-bed',x-w*.5,x+w*.5,z-d*.5,z+d*.5,-1.27,-.79,'lawn');
    g.prop('bed',x,-.79,z,w,d);
  }
}

// Two independent ways onto the actual sixth-floor roof: up the service
// flights from the garden, or across the high walkway beside the water tanks.
function roofAccess({box,ramp,deck,prop}){
  const y=pinwheels[1].y;
  box('roof-cap',51.8,88.2,-30.7,-18.8,16.28,y,'grille');
  for(const x of [58,70,82])
    box('stair-head',x-1.6,x+1.6,-23.48,-19.86,y,18.2,'grille');
  box('parapet',51.86,88.14,-30.63,-30.31,y,y+.417,'terracotta');
  for(const x of [56,80]){
    box('vent',x-.84,x+.84,-29.06,-27.94,y,y+1.04,'grille');
    prop('vent',x,y,-28.5);
  }
  ramp('access-south',36.5,41.5,-60,-29,-1.27,10,false,'paving');
  deck('access-landing',36.5,41.5,-29,-23,10,.5,'paving');
  ramp('access-west',41.5,51.8,-28.5,-23.5,10,y,true,'paving');
  deck('access-bridge',101,105,-16,-6.7,7,.57,'paving');
  ramp('access-east',69,101,-16,-11,y,7,true,'paving');
  deck('access-north',62,69,-18.8,-11,y,.58,'paving');
}
