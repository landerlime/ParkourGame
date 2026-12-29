import {veranda} from './nap-veranda.js';
import {fixtures} from './nap-fixtures.js';
import {afterClass,afterStages,afterGoal} from './nap-after.js';
import {horizon} from './nap-horizon.js';
import {garden} from './nap-garden.js';
import {stand} from './nap-stand.js';
import {flight} from './nap-flight.js';
import {prism} from '../facets.js';

const right=Math.PI*.5,back=Math.PI,left=-right;
const stage=(x,y,z,yaw,name)=>({x,y,z,yaw,name});
// All stages share the same cloud floor, including the high jump above the field.
export const napStages=[
  stage(0,0,0,0,'操场三跳'),
  stage(0,0,52,0,'悬空长廊'),
  {...stage(35,0,113,right,'花坛换墙'),ids:['north-deck','garden-start']},
  {...stage(108,0,113,right,'半扇校门'),ids:['gate-square','garden-terrace','garden-gate']},
  stage(152,4,113,right,'悬空窗台'),
  stage(192,8,99,back,'倒悬看台'),
  stage(212,18,54,back,'八跳飞渡'),
  {...stage(47,4.5,10,left,'无墙教室'),ids:['home-stretch','landing-strip','class-deck']},
  ...afterStages
].map(s=>({...s,kill:-25}));
export const napGoal=afterGoal;
export const napBell=napStages.length-afterStages.length;

export function nap(g){
  const {deck,box,ramp}=g;
  const court=(id,x0,x1,z0,z1,y,skin='school')=>deck(id,x0,x1,z0,z1,y,1.1,skin);
  const block=(id,x0,x1,z0,z1,h,skin='school')=>box(id,x0,x1,z0,z1,-24,h,skin);
  const gate=(id,x0,x1,z0,z1,y,skin='chalk')=>box(id,x0,x1,z0,z1,y+1.19,y+4.65,skin);
  // 1. The last drainage cut is wider than an unboosted jump.
  block('schoolyard',-7,7,-6,7,0,'grass');
  court('start-lane',-3.1,3.1,7,20.1,0,'track');
  court('first-isle',-2.8,2.8,26,27.8,0,'track');
  court('second-isle',-2.6,2.6,34.1,35.1,0,'track');
  court('recess',-3.1,3.1,42.86,58,0,'track');
  for(const [z,width] of [[19.1,5.8],[26.9,5],[34.6,4.4],[44,5.8]]){
    block('rib',-width/2,width/2,z-.46,z+.46,-1.1,'sand');
  }
  // Leave the first stretch open. A single wall on the left leads to
  // the pair on the right, then one last return above the drainage cut.
  for(const [i,[side,z0,z1,h]] of [
    [-1,15.45,20.9,3.86],[1,23.6,27.8,6.1],
    [1,29.2,34.8,7.2],[-1,40.1,44.2,5.8]
  ].entries()){
    const x=side*3.31;
    const [x0,x1]=side>0?[x,x+1.1]:[x-1.1,x];
    block('screen-lane-'+i,x0,x1,z0,z1,h,i%3?'school':'schoolTile');
    deck('screen-cap',x0,x1,z0,z1,h+.19,.19,'chalk');
  }
  block('screen-stop-left',-4.41,-1.82,21,22.2,5.22,'chalk');
  block('screen-stop-right',1.67,4.41,35.1,36.2,7.42,'chalk');
  g.prop('relic',-2.56,2.28,21,'plaque',0,.8,'一班');
  g.prop('relic',2.47,3.06,35.1,'plaque',0,.8,'二班');

  // 2. Lose height between the balloons. Only the narrow walkway is
  // solid, with a separate high line above the empty space on each side.
  court('underpass',-1.65,1.65,66.2,76,-6.4,'schoolTile');
  box('canopy',-1.65,1.65,70.8,72,-5.21,-3.6,'wood');
  for(const x of [-1.65,1.43])box('canopy-post',x,x+.22,70.8,72,-6.4,-5.21,'wood');
  for(const x of [-5.65,3.8]){
    for(let i=0;i<4;i++)box('gallery-post',x,x+1.85,78+6*i,79+6*i,-22,4.3,'schoolTile');
    box('balustrade',x,x+1.85,76,99,4.3,5.15,'sand');
  }
  ramp('gallery-slope',-2.7,2.7,76,100,-6.4,0,false,'school');
  court('corner-west',-4,6,100,117,0,'schoolTile');
  court('north-bridge',6,19,109,117,0);
  court('north-deck',25,44,109,117,0,'schoolTile');
  // The upper edge of the cloister crosses back over the ramp. A late
  // kick off the last pier lines up a separate cut to the north bridge.
  for(const [i,[side,z0,z1,h]] of [
    [-1,54.2,59.6,5.9],[-1,61,64.9,7.2],[-1,66.32,71.4,7.8],
    [1,71.9,76.7,8.3],[1,78.18,82.2,9.4],[1,83.7,88.7,10.2],
    [-1,87.4,92,9.8],[-1,93.35,97.7,9.4],[-1,99.05,103.3,10.1]
  ].entries()){
    const [x0,x1]=side>0?[3.54,5]:[-5,-3.54];
    box('cloister-'+i,x0,x1,z0,z1,z0<76?-2.96:1.05,h,i%3===0?'schoolTile':'school');
  }
  box('cloister-end',-5,-1.33,72.6,73.67,-2.9,8.4,'chalk');
  box('cloister-end',1.48,5,89.2,90.6,1.15,9.4,'chalk');
  g.prop('relic',-2.49,3.25,72.6,'plaque',0,.9,'三班');
  g.prop('relic',2.54,4.2,89.2,'plaque',0,.9,'四班');

  // 3. Staggered flower beds trap an early change of side.
  const span=g.turn(0,113,1,'garden');
  span.switches('planter',0,5,39,96,-22,15,[[58,-1,.57],[72,1,.56],[86,-1,.55]],'school');
  span.divide(0,61.2,1.34,2.2,-22,13,'chalk');
  span.divide(.2,76.25,1.3,1.45,-22,15,'chalk');
  court('gate-square',97,121.8,109.8,116.2,0,'schoolTile');
  for(const z of [109.25,115.5])deck('flowerbed',39,96,z,z+1.25,15.24,.24,'grass');

  // 4. Two halves of the school gate, one above the running surface.
  box('north-door',114,116,112.6,118,0,7,'chalk');
  box('south-door',114,116,108,110.2,0,7,'chalk');
  gate('lintel',114,116,110.2,112.6,0);
  court('gate-landing',128.6,132,110,114,0,'school');
  ramp('gallery-bank',132,149,109.5,114.8,0,4,true,'schoolTile');
  box('overhang',131.5,132.1,109.5,114.8,2.16,3.4,'wood');
  box('lintel-beam',112.6,117.4,107.6,118.4,7,7.36,'sand');
  for(const z of [108.4,117.1])block('gate-post',113.6,116.4,z,z+.5,6.98,'schoolTile');
  for(const z of [109,114.8])block('gate-jamb',131.4,132.2,z,z+.5,4,'schoolTile');
  court('window-seat',149,158,109.5,116.5,4);

  // 5. The first jamb feeds a shallow jump to the opposite reveal.
  block('south-jamb',156,169,108,110.5,18);
  block('north-jamb',166,180,115.5,118,22);
  block('transom',170,171,108,111.8,19,'chalk');
  court('west-sill',182,187.3,109.5,112.5,6,'wood');
  court('east-sill',191,196,108,113,6,'wood');
  ramp('grandstand-entry',190,196,102,108,8,6,false,'schoolTile');
  court('grandstand',188.8,197,92,102,8);

  // 6. Cut behind the grandstand through the throat of the stadium.
  ramp('stand-rise',190,195,75,92,13,8,false,'school');
  block('support',193.2,195.5,70,72,23,'chalk');
  block('gallery-post',195,209,79.1,81.8,28,'school');
  court('stand-landing',200.92,213,71,77,14,'schoolTile');
  ramp('stand-rise-2',209,215,59,71,18,14,false,'school');
  court('upper-balcony',208,216,29,59,18,'track');
  gate('shutter',209,215,60,61,17.9,'chalk');
  for(const x of [208,215])block('shutter-post',x,x+1,59,62,22.55,'schoolTile');
  deck('shutter-visor',207.25,216.75,58.5,62.8,23,.45,'sand');

  // 7. A four-piece wall feeds the red track, then eight rising intervals
  // bring the player to the narrow tongue of the classroom corridor.
  court('takeoff',204,216,6,29,18,'schoolTile');
  for(let i=0;i<4;i++)block('screen-'+i,199.8-i*5.5,204-i*5.5,8,9.67,27,'school');
  court('long-track',78.15,181,7,13,18,'track');
  const strip=court('landing-strip',49.22,52.42,9.25,10.75,4.5,'schoolTile');
  // Allow a diagonal landing from the high wall line to run out onto
  // the widening deck. Its drawn silhouette is also its collision hull.
  const apron=court('home-stretch',40.72,strip.x0,6.35,11.5,strip.top,'schoolTile');
  prism(apron,[[strip.x0,strip.z0],[strip.x0,strip.z1],[apron.x0,apron.z1],[apron.x0,apron.z0]]);
  court('class-deck',33,40.72,6,14,4.5,'schoolTile');
  block('class-wall',33,40.72,5.1,6,7.65);
  block('class-end',32.35,33,5.1,14,8);
  box('blackboard',33,33.07,6.7,12,5.4,7.1,'chalk');
  for(let i=0;i<6;i++){
    const x=80+19.5*i;
    block('viaduct',x,x+1.3,8.4,11.6,15.95,'sand');
    box('viaduct-arm',x-1.45,x+2.75,7.15,12.85,15.95,16.9,'schoolTile');
  }
  block('tower-turn',205,219,2,5,31,'concrete');
  block('tower-edge',217,222,5,30,31,'concrete');

  // 8. Emerge into the garden behind the school; the last row of desks
  // floats by itself directly in front of the now wall-less classroom.
  court('hall',33,39,14,32,4.5,'schoolTile');
  veranda(g);
  // Continuous west elevation across the gap from the exam building.
  // Step the inner face back at the end of the wall run, flush with the
  // piano landing. The upper floors also close the diagonal rooftop cut.
  block('west-hall',29.5,33.5,26,46,32,'veranda');
  block('piano-wing',29.5,32,46,82,32,'school');
  block('east-hall',38.5,40,36,54,16,'school');
  court('turn',32,48,55,65,6,'schoolTile');
  gate('piano',43,45.4,55,65,6);
  court('corridor',48,57,58,64,6,'school');
  block('door-frame',53,73,57,58.6,18);
  court('lecture-desk',73,84,58,64,8,'wood');
  gate('desk',79.5,81.1,58,64,8);
  court('seat',91.85,93.35,59.9,62.1,8,'wood');
  block('classroom',101,135,47,75,8,'grass');
  for(const z of [58,63.7]){
    block('table-leg',79.4,81.25,z,z+.3,6.9,'wood');
    box('table-end',79.4,81.25,z,z+.3,8,9.19,'wood');
  }
  for(const z of [60.1,61.75])block('seat-leg',92.1,93.1,z,z+.18,6.9,'metal');
  for(const z of [55.25,64.3])block('proscenium',42.8,45.6,z,z+.45,7.19,'wood');

  // Take the diagonal cut through the music rooms. Each fin is a real
  // four-sided collider, including the narrow return at its far end.
  const blade=(i,x,z,u,v,side,top)=>{
    const w=side*1.25/Math.hypot(u-x,v-z),a=(v-z)*w,b=(x-u)*w;
    const pts=[[x,z],[u,v],[u+a,v+b],[x+a,z+b]];
    const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
    const slab=block('music-'+i,Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),
      top,i%3?'concrete':'schoolTile');
    prism(slab,pts);
  };
  blade(0,40,23,43.8,26.8,1,13.4);
  blade(1,44.9,27.9,49.1,32.1,1,15.3);
  blade(2,45,35.5,48.8,39.3,-1,16.8);
  blade(3,49.8,40.3,54.3,44.8,-1,18.6);
  blade(4,56,39,60,43,1,18.6);
  blade(5,61,44,65.4,48.4,1,20.1);
  block('music-stop',54.6,55.9,43.9,46.3,17,'chalk');
  g.prop('relic',54.6,10,44.54,'plaque',right,.78,'琴房');
  block('music-high',63,73,53.5,55,18,'schoolTile');
  block('music-low',74,81,47.9,49.2,19.5,'school');
  block('music-low-2',82.5,88,47.9,49.2,20,'schoolTile');

  // Classroom wings stand across the deep lightwells to the north. The
  // repetition is deliberately broken by stairwells and missing bays.
  for(const [x,z,n,levels] of [[-7,126,6,4],[37,133,6,7],[95,126,6,5],[150,129,5,8]]){
    const width=n*5.4+3,top=4*levels;
    block('wing',x,x+width,z,z+13.4,top);
    block('stairwell',x+width,x+width+5,z-2.4,z+13.4,top+5.4,'schoolTile');
    deck('eaves',x-.5,x+width,z-1.05,z+14,top+.34,.34,'sand');
    for(let j=-1;j<levels;j++){
      box('class-windows',x+1,x+width-1,z-.2,z,j*4+1.03,j*4+3.3,'glass');
      box('sill',x+.64,x+width-.64,z-.6,z,j*4+.82,j*4+1.03,'schoolTile');
      box('transom',x+1,x+width-1,z-.29,z-.2,j*4+2.66,j*4+2.76,'paint');
    }
    for(let j=1;j<n*2;j++){
      const u=x+1.5+j*2.7;
      if(j%2)box('mullion',u-.06,u+.06,z-.37,z-.29,-4,top,'sand');
      else box('column',u-.38,u+.38,z-.86,z-.28,-24,top,'concrete');
    }
  }

  // Open-air bleachers face the playing field.
  for(let n=0;n<9;n++){
    const x=179.4+n;
    block('bleacher',x,x+1,37.5,93,4+n*.775,'schoolTile');
    for(const z of [38,58,78])box('seat-row',x+.13,x+.83,z,z+14,4+n*.775,4.13+n*.775,n%4?'paint':'chalk');
  }
  for(let i=0;i<10;i++)block('east-step',218+i,219+i,51,114,17+i*.695,'schoolTile');
  for(const z of [51.5,71,91,112])box('east-column',227,228,z,z+.8,17+9*.695,31.08,'school');
  ramp('east-canopy',216,229,50,115,33,32,true,'fence',1);
  block('scoreboard-host',202,211,106,109,30,'schoolTile');
  box('scoreboard',202.55,210.45,105.87,106,23.5,29,'chalk');

  // The lower yards are part of the campus. Each has a way back up.
  block('west-yard',10,26,24,89,-3,'grass');
  block('north-yard',61,180,83,98,-3,'grass');
  block('football-field',136,175,34,85,4,'grass');
  ramp('west-path',12,16,89,109,-3,0,false,'schoolTile');
  ramp('north-path',148,152,85,95.4,4,-3,false,'schoolTile');
  ramp('garden-path',104,108,98,109.8,-3,0,false,'schoolTile');
  garden(g);
  stand(g);
  flight(g);
  afterClass(g);
  fixtures(g);
  horizon(g);
}
