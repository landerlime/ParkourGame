import {prism} from '../facets.js';
import {flightEndX} from './nap-flight.js';

// The airborne line and return leg keep their original height reference.
export const sillHeight=14;
export const classroomSill=sillHeight-.15;
export const bellX=121.8;
export const afterStages=[
  {name:'午后铃声',x:104,y:8,z:61,yaw:Math.PI/2,
    ids:['classroom','classroom-desk','classroom-chair','classroom-backrest']},
  {name:'裁判席',x:168,y:9+sillHeight,z:61,yaw:Math.PI}
];
// The sightline from the bench crosses its takeoff edge at (126.7, 41.56).
// Keep the original longitudinal gaps and widths in lane coordinates.
const turn=42.6*Math.PI/180,cos=Math.cos(turn),sin=Math.sin(turn);
export const finishYaw=-Math.PI/2+turn;
export function finishPoint(x,z){
  return [126.7+(x-126.7)*cos+(z-40)*sin,41.56-(x-126.7)*sin+(z-40)*cos];
}
const [gateX,gateZ]=finishPoint(79,40);
export const afterGoal=[gateX,14+sillHeight,gateZ,1.38,4];

function finishBox(box,id,a,b,c,d,base,top,skin,type){
  const points=[finishPoint(a,c),finishPoint(b,c),finishPoint(b,d),finishPoint(a,d)];
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  const o=box(id,Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),base,top,skin,type);
  o.finishLane=true;
  return prism(o,points);
}

// Both the return lane and the high classroom window are always open.
function pitchWall({box}){
  const section=(a,b,base=-24,top=64)=>
    box('pitch-wall',135,136,a,b,base,top,'concrete');
  const corner=section(30,33.5);
  section(33.5,45.8,-24,7+sillHeight);
  section(33.5,45.8,28+sillHeight);
  section(45.8,54.5);
  section(54.5,64.6,-24,classroomSill);
  section(54.5,64.6,sillHeight+13);
  section(64.6,87);
  return corner;
}

// The pitch wall separates the two wings along the broken galleries.
function trackWing({box},corner){
  // Recess the base beyond wall-run reach from the grass at z=34.
  const base=box('track-base',136,192.4,31.45,32.4,-24,12,'concrete');
  const rooms=(a,b,top)=>box('track-wing',a,b,base.z0,33.5,base.top,top,'schoolTile');
  const stairs=(a,b,top)=>box('track-stairwell',a,b,30.8,33.94,base.top,top,'chalk');
  const first=rooms(136,149.2,60);
  stairs(149.2,153.2,68);
  rooms(153.2,175.2,64);
  stairs(175.2,179.2,64);
  rooms(179.2,192.4,56);
  // Stop level with the 向上 sign, leaving the side gap open.
  box('track-base',flightEndX,corner.x0,base.z0,base.z1,base.base,base.top,'concrete');
  rooms(flightEndX,corner.x0,first.top);
  return first.z1;
}

export function afterClass(g){
  const {box,deck,ramp}=g;
  box('bell-frame',bellX,bellX+1.2,59.6,62.25,9.19,11.73,'wood');
  for(const z of [59.3,62.25])box('bell-post',bellX,bellX+1.2,z,z+.3,8,11.73,'wood');
  const corner=pitchWall(g);
  const wingFace=trackWing(g,corner);

  // Two low classroom walls lead to the elevated opening.
  box('board-bank',123,130.5,63.6,64.6,8,15,'schoolTile');
  box('board-bank',127.1,135,58,59,8,16.65,'school');

  // Alternating freestanding walls rise clear of the grass. Overlap
  // opposite faces for takeoff, leave a gap on the same side.
  for(let i=0;i<5;i++){
    const x=131+5.7*i,z=i%2?58:63.6,y=sillHeight+1.65*i;
    box('board-bank',x,x+8.2,z,z+1,y,y+7,i%2?'school':'schoolTile');
  }

  // Keep the bend, the desks and the exit in the same vertical frame.
  const slab=(id,a,b,c,d,y,skin='schoolTile')=>deck(id,a,b,c,d,y+sillHeight,.72,skin);
  const panel=(id,a,b,c,d,y,h,skin='school')=>box(id,a,b,c,d,y+sillHeight,h+sillHeight,skin);
  slab('referee',162,174,56,65,9,'track');

  // A long bank rounds the southern corner. Cut across the inside of
  // the bend using two slanted balustrades above the touchline.
  ramp('bank-return',162.5,171,43,56,13+sillHeight,9+sillHeight,false,'track');
  slab('bank-turn',145,171,38,43,13,'track');
  for(const x of [157,152.4]){
    const z=x-102;
    const pts=[[x,z],[x-3.65,z-3.65],[x-4.42,z-2.88],[x-.77,z+.77]];
    prism(panel('corner-screen',x-4.42,x,z-3.65,z+.77,7.6,15.6,'schoolTile'),pts);
  }

  // The low line ducks under the second lintel. On the upper line
  // the projecting ends force a transfer before the line of desks.
  slab('bench',126.7,139,38,42,13);
  panel('bench-beam',133,134.2,37.5,42.45,14.19,16.25,'wood');
  for(const z of [37.5,42.06])panel('bench-post',133,134.2,z,z+.39,12.28,14.19,'wood');
  const lanePanel=(id,a,b,c,d,y,h,skin='school')=>finishBox(box,id,a,b,c,d,y+sillHeight,h+sillHeight,skin);
  const laneDeck=(id,a,b,c,d,y,thick,skin)=>finishBox(box,id,a,b,c,d,y+sillHeight-thick,y+sillHeight,skin,'slab');
  // Giant school desks. The metal feet and the top are separate so that
  // a late jump can brush the frame without hitting a solid column.
  for(const [a,b] of [[118.5,120.7],[110.7,112.8]]){
    laneDeck('tread',a,b,38.82,41.18,13,.16,'wood');
    lanePanel('drawer',a+.1,b-.1,38.9,41.1,12.28,12.84,'chalk');
    for(const z of [39.06,40.94]){
      lanePanel('tread-leg',(a+b)/2-.08,(a+b)/2+.08,z-.068,z+.068,10.51,12.28,'metal');
      lanePanel('tread-foot',a+.12,b-.12,z-.09,z+.09,10.36,10.51,'chalk');
    }
  }
  laneDeck('last-gallery',92,105.1,37.45,42.55,13.4,.72,'schoolTile');
  laneDeck('home-door',76,86,37,43,14,.72,'grass');
  // Randomized once between window rows so runs and replays share the same beams.
  const beamTops=[24.75,32.64,28.38],beamHalfWidth=1.615/2;
  for(const [j,[x,z,n]] of [[159,43.36,3],[140,36.64,3],[122,43.36,3],[103,36.64,2]].entries()){
    const wall=j<2?panel:lanePanel;
    for(let i=0;i<n;i++){
      const u=x-5.45*i;
      // The wall by the June 29 calendar ends just past the first desk.
      const [far,near]=j===3&&i===0?[117.8,126]:[u-4.1,u];
      const strip=wall('parapet',far,near,z>40?z:z-1.3,z>40?z+1.3:z,7,19.5+j*.7,i===n-1?'schoolTile':'school');
      if(j===1){
        const top=beamTops[i];
        box('parapet-beam',strip.x-beamHalfWidth,strip.x+beamHalfWidth,wingFace,strip.z0,top-1.02,top,'blueConcrete');
      }
    }
    const u=x-(n-1)*5.45-6.95;
    // Widen the June 29 backing equally on both sides, up to the diagonal wall's height.
    const [left,right]=z>40?[z-1.57,z+1.3]:[z-1.3,z+1.57];
    const margin=j===1?.2:0,top=j===1?21.6:20+j*.7;
    wall('parapet-stop',u-1.1,u,left-margin,right+margin,7,top,'chalk');
    const v=z>40?z-.15:z+.15;
    const [px,pz]=j<2?[u,v]:finishPoint(u,v);
    g.prop('relic',px,15.87+sillHeight,pz,'last-week',j<2?-Math.PI/2:finishYaw,1,j);
  }
}
