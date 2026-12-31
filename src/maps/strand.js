import data from './strand.json' with {type:'json'};
import {bevel,prism} from '../facets.js';

// The gate marks the water centre. Its supporting pier forms the pool floor.
export const strandGoal=data.goal;
export const strandWaterline=data.props.find(p=>p.type==='water').y;

// Bring just the low pier into standing-jump range for the cat visit.
// The scored route and saved replays keep the original takeoff.
const pier=data.blocks.find(b=>b.id==='last-launch');
const cx=(pier.x0+pier.x1)/2,cz=(pier.z0+pier.z1)/2;
const [gx,,gz]=strandGoal,yaw=Math.atan2(gx-cx,gz-cz);
const shift=Math.hypot(gx-cx,gz-cz)-8.6;
const dx=shift*Math.sin(yaw),dz=shift*Math.cos(yaw);
const closePier={...pier,x0:pier.x0+dx,x1:pier.x1+dx,z0:pier.z0+dz,z1:pier.z1+dz,
  corners:pier.corners.map(([x,z])=>[x+dx,z+dz])};

// Looking east at the three teal ribs, north is screen left. Use the
// far left corner of the taller section, across the roof from the ribs.
const roof=data.blocks.filter(b=>b.id==='east-tower').reduce((a,b)=>a.z1>b.z1?a:b);
export const strandCat={x:roof.x1-.5,y:roof.top,z:roof.z1-.5,height:.64,turn:-Math.PI/8,popAt:1.68,
  shortcut:{x:cx+dx,y:pier.top,z:cz+dz,yaw,pitch:-.43,dx,dz},
  preview:{wide:{x:-2.02,z:17.5},narrow:{x:-.98,z:17.5}}};

// Feet are resolved against the actual floor. The height hint selects the
// playable tier under the overhead bridges. Yaw faces the next takeoff.
const west=-Math.PI/2,south=Math.PI;
const point=(x,z,height,yaw=0)=>({x,z,height,yaw});
export const strandStarts={
  start:point(0,0,0),
  intake:point(.55,63.3,0,.30),
  bend:point(-10,172.1,-.4,west-.08),
  lowBridge:point(-162.7,176.3,2.4,south+.23),
  lowGate:point(-151.906,35,4.59,south),
  upperPool:point(-23,144,12.85,west)
};

// One pool fixture per restart. World-space offsets keep the run-up clear
// even at the diagonal landings. Angles turn the fixture relative to the view.
const poolside={
  //           kind       dx    dz    turn     accent
  start:       ['chair',  2.35, 3.65, 1.25,   0xc64d39],
  intake:      ['ring',  -2.54, 4.28,-.82],
  bend:        ['shade', -4.68, 2.88, .14,    0xc9563d],
  lowBridge:   ['ring',  -2.95,-3.9,  .43],
  lowGate:     ['ball',   1.94,-2.4,  .24],
  upperPool:   ['shade', -4.7,  3.45, .3,     0xc9563d]
};

export function strand(g,phase){
  for(const original of data.blocks){
    const b=phase==='cat'&&original===pier?closePier:original;
    const {id,x0,x1,z0,z1,base,top,skin,type,slope,stop,corners}=b;
    const o=g.box(id,x0,x1,z0,z1,base,top,skin,type,slope);
    if(stop)o.stop=stop;
    if(corners?.length===3)bevel(o,...corners.flat());
    else if(corners)prism(o,corners);
  }
  // Match the inner wall and keep the pillar centred in the west channel.
  g.divide(-157.81,122.94-.9,1,1.8,-6,15.2,'lagoon');
  // Bridge only the narrow outer flume, with a low passage above the water.
  g.deck('west-flume-beam',-160.221,-158.33,94,95.2,1.2,1.2,'lagoon');
  for(const {type,x,y,z,q,args} of data.props)g.turn(x,z,q,'').prop(type,0,y,0,...args);
  for(const [id,{x,z,height,yaw}] of Object.entries(strandStarts)){
    const [kind,dx,dz,turn,accent]=poolside[id];
    g.prop('poolside',x+dx,height,z+dz,id,kind,yaw+turn,accent);
  }
  const [x,y,z,half,bottom]=strandGoal,rim=half+.24;
  const edge=(x0,x1,z0,z1)=>g.box('finish-rim',x+x0,x+x1,z+z0,z+z1,bottom,y+.1,'vermilion');
  edge(-rim,-half,-rim,rim);
  edge(half,rim,-rim,rim);
  edge(-half,half,-rim,-half);
  edge(-half,half,half,rim);
  g.prop('finish-pool',x,y,z,2*half,2*half);
  g.prop('ladder',x-half,y+.1,z+.54,1);
}
