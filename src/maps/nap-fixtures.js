import {prism} from '../facets.js';
import {afterGoal,sillHeight} from './nap-after.js';

const east=Math.PI/2;
export const desks=[
  [2.61,0,3.37,.42,1.12,0],
  [37.47,0,110.2,east+.52,1.16,1],
  [39.28,4.5,12.9,-east-.6,1.14,0]
];
for(let j=0;j<5;j++)for(let i=-3;i<=3;i++){
  if(!i)continue;
  // Count from the blackboard. The gap in row two belongs to seat 08.
  const seat=(4-j)*6+(i>0?4-i:3-i);
  if(seat===8)continue;
  desks.push([108+j*2.79,8,61+i*2.18,east+.025*Math.sin(i+5*j),1.33,i+j+4,seat]);
}

// The prop batch draws the furniture. Keep its rotated edges in the same
// coordinates as the rendered seats so a jump can land between the rows.
export function fixtures(g){
  const hull=(id,x0,x1,z0,z1,y0,y1)=>g.box(id,x0,x1,z0,z1,y0,y1,'grille');
  function rotated(x,y,z,yaw,s=1){
    const ct=Math.cos(yaw)*s,st=Math.sin(yaw)*s;
    return (id,w,v0,v1,h0,h1,u=0)=>{
      const points=[[-w,v0],[w,v0],[w,v1],[-w,v1]].map(([a,v])=>[x+ct*(a+u)+st*v,z+ct*v-st*(a+u)]);
      const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
      return prism(hull(id,Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),y+s*h0,y+s*h1),points);
    };
  }
  for(const [x,y,z,yaw,s] of desks){
    const seat=rotated(x,y,z,yaw,s);
    seat(y===8?'classroom-desk':'school-desk',.392,-.2435,.2435,0,.752);
    seat(y===8?'classroom-chair':'chair',.322,-.583,-.245,0,.432);
    seat(y===8?'classroom-backrest':'backrest',.32,-.639,-.603,.406,.8115);
  }
  const half=13*3.15/2;
  hull('school-building',17,24.5,55-half,55+half,-3,10.65);
  hull('school-eaves',16.452,17.412,55-half-.32,55+half+.32,10.485,10.815);
  hull('school-name',17.035,17.445,46.545,63.455,10.65,12.83);
  hull('name-cap',16.925,17.555,46.34,63.66,12.7685,12.8915);
  for(let i=0;i<4;i++){
    const y=3.22*i-1.907;
    hull('school-sill',16.541,17,55-half-.115,55+half+.115,y-.085,y+.085);
  }
  for(const [x,y,z,a,s] of [[111,0,115.48,east-.13,.72],[130,8,69.4,east,2.08]]){
    const board=rotated(x,y,z,a,s);
    board('chalkboard',2.085,-.0585,.0585,.8,2.58);
    for(const u of [-1.76,1.76])board('board-post',.036,-.041,.041,0,1.116,u);
  }
  rotated(171.46,9+sillHeight,57.07,2.34)('flip-score',1.157,-.22,.105,.595,2.226);
  rotated(3.91,0,5.87,.567)('notice',1.66,-.062,.062,.803,2.621);
  for(const [x,y,z,yaw,w] of [[3.8,0,-5.4,0,5.5],[-6.78,0,.23,-east,11],
                              [29,0,116.89,0,6],[215.74,18,44.1,east,17]]){
    rotated(x,y,z,yaw)('wire-fence',w/2,-.036,.036,0,2.674);
  }
  // The giant dial has a metre-wide rim. Adjacent chords make the upper
  // and lower curves physical without filling in its empty corners.
  const clock=rotated(-23.5,23.8,56,-.39,13.1);
  for(let i=-30;i<30;i++){
    const a=i*Math.PI/60,b=(i+1)*Math.PI/60,h=Math.cos((a+b)/2);
    clock('clock-rim',(Math.sin(b)-Math.sin(a))/2,0,.115,-h,h,(Math.sin(a)+Math.sin(b))/2);
  }
  for(const z of [36.5,82.5]){
    hull('goal-bar',152.89,158.11,z-.056,z+.056,6.1595,6.2605);
    for(const x of [152.95,158.05])hull('goalpost',x-.057,x+.057,z-.057,z+.057,4,6.24);
  }

  // The door with the dial is the finish. Both leaves open
  // away from the run-in so that an airborne finish can land in the doorway.
  const [x,y,z]=afterGoal;
  function frame(id,u,v,w,d,base,top,color){
    const o=hull(id,x-v-d/2,x-v+d/2,z+u-w/2,z+u+w/2,y+base,y+top);
    o.exterior={color,kind:35};
  }
  for(const sign of [-1,1]){
    frame('gate-upright',1.87*sign,0,.48,.54,0,5.11,0xefe6cc);
    frame('gate-foot',1.87*sign,0,.58,.65,0,1.16,0x427870);
    frame('open-door',1.67*sign,1.05,.118,1.57,.06,3.96,0xa7392a);
  }
  frame('gate-head',0,0,4.24,.52,4,5.07,0xe2d9bc);
  frame('gate-cap',0,0,4.66,.84,5.07,5.28,0x417570);
}
