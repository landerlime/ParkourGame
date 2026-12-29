import {prism} from '../facets.js';

// Keep the airborne line and the whole return leg relative to the sill.
export const sillHeight=14;
export const bellX=121.8;
export const afterStages=[
  {name:'午后铃声',x:104,y:8,z:61,yaw:Math.PI/2,
    ids:['classroom','classroom-desk','classroom-chair','classroom-backrest']},
  {name:'裁判席',x:168,y:9+sillHeight,z:61,yaw:Math.PI}
];
export const afterGoal=[79,14+sillHeight,40,1.38];

// The return lane crosses the west wall above the grass. Leave a
// permanent opening for it, including headroom for the high wall kicks.
function pitchWall({box}){
  const section=(a,b,base=-24,top=64)=>
    box('pitch-wall',135,136,a,b,base,top,'concrete');
  section(30,33.5);
  section(33.5,45.8,-24,7+sillHeight);
  section(33.5,45.8,28+sillHeight);
  section(45.8,54.5);
  section(54.5,64.6,-24,sillHeight);
  section(54.5,64.6,sillHeight+13);
  section(64.6,87);

  // Only the classroom gate moves. The bars are actual solids with gaps
  // narrower than the runner, so the first transfer is visible at all times.
  section(63.6,64.6,sillHeight+7,sillHeight+13).beforeBell=true;
  const gate=(a,b,c,d,y,h)=>{box('bell-gate',a,b,c,d,y,h,'metal').beforeBell=true};
  for(let i=1;i<17;i++){
    const z=54.5+9.1*i/17;
    gate(135.4,135.48,z-.04,z+.04,sillHeight,sillHeight+13);
  }
  for(const h of [.1,1.05,4.8,8.9,12.8])gate(135.48,135.56,54.5,63.6,sillHeight+h,sillHeight+h+.1);
}

// Join the pitch wall at x=136. The wing runs beyond the last approach
// from the broken gallery, in the gap between its backs and the touchline.
function trackWing({box}){
  // Recess the base beyond wall-run reach from the grass at z=34.
  const base=box('track-base',136,192.4,31.45,32.4,-24,12,'concrete');
  const rooms=(a,b,top)=>box('track-wing',a,b,base.z0,33.5,base.top,top,'schoolTile');
  const stairs=(a,b,top)=>box('track-stairwell',a,b,30.8,33.94,base.top,top,'chalk');
  rooms(136,149.2,60);
  stairs(149.2,153.2,68);
  rooms(153.2,175.2,64);
  stairs(175.2,179.2,64);
  rooms(179.2,192.4,56);
}

export function afterClass(g){
  const {box,deck,ramp}=g;
  box('bell-frame',bellX,bellX+1.2,59.6,62.25,9.19,11.73,'wood');
  for(const z of [59.3,62.25])box('bell-post',bellX,bellX+1.2,z,z+.3,8,11.73,'wood');
  pitchWall(g);
  trackWing(g);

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
  // Giant school desks. The metal feet and the top are separate so that
  // a late jump can brush the frame without hitting a solid column.
  for(const [a,b] of [[118.5,120.7],[110.7,112.8]]){
    deck('tread',a,b,38.82,41.18,13+sillHeight,.16,'wood');
    panel('drawer',a+.1,b-.1,38.9,41.1,12.28,12.84,'chalk');
    for(const z of [39.06,40.94]){
      panel('tread-leg',(a+b)/2-.08,(a+b)/2+.08,z-.068,z+.068,10.51,12.28,'metal');
      panel('tread-foot',a+.12,b-.12,z-.09,z+.09,10.36,10.51,'chalk');
    }
  }
  slab('last-gallery',92,105.1,37.45,42.55,13.4,'schoolTile');
  slab('home-door',76,86,37,43,14,'grass');
  for(const [j,[x,z,n]] of [[159,43.36,3],[140,36.64,3],[122,43.36,3],[103,36.64,2]].entries()){
    for(let i=0;i<n;i++){
      const u=x-5.45*i;
      panel('parapet',u-4.1,u,z>40?z:z-1.3,z>40?z+1.3:z,7,19.5+j*.7,i===n-1?'schoolTile':'school');
    }
    const u=x-(n-1)*5.45-6.95;
    panel('parapet-stop',u-1.1,u,z>40?z-1.57:z-1.3,z>40?z+1.3:z+1.57,7,20+j*.7,'chalk');
    g.prop('relic',u,15.87+sillHeight,z>40?z-.15:z+.15,'last-week',-Math.PI/2,1,j);
  }
}
