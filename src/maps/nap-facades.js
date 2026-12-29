import {random,tint} from '../geometry.js';
import {solids} from '../level.js';

const south=Math.PI,east=south/2;
const steel=36,glass=37,tube=43;
const putty=0xb7bcb0,iron=0x475653,blue=0x486a71,shade=0x25373b;

// The faces are mounted on the existing walls. Keep the jambs and
// hard edges shallow enough to leave the entire running plane clear.
function sash({pane,face},width,height,lights,seed){
  const r=width/2,t=height/2;
  pane(0,0,-.008,width+.14,height+.12,0x424b48);
  pane(0,-.021,-.014,width+.058,height+.058,putty,steel);
  const blind=seed<.27,slat=seed>.82;
  const base=tint(seed<.43?0x334043:0x526667,.77+.26*seed);
  pane(0,0,-.019,width-.046,height-.048,base,glass);
  // The shadow of the lintel, a lowered roller blind, and a reflection
  // in the transom break up the uninterrupted band of dark glazing.
  if(blind){
    const h=(.16+seed*1.86)*height;
    pane(0,t-.04-h*.5,-.026,width-.086,h,0x81877b);
    pane(0,t-.04-h,-.032,width-.086,.038,iron);
  }else if(lights){
    pane(.13,t-.26,-.027,width*.53,.041,0xd7e8d2,tube);
  }else if(slat){
    pane(-r*.598,-.17,-.024,r*.68,height-.48,0x788680);
    for(let j=0;j<6;j++)pane(-r*.598,t-.45-j*.14,-.028,r*.68,.035,iron);
  }
  pane(0,t-.093,-.035,width-.048,.137,shade);
  pane(0,t-.376,-.039,width,.053,putty,steel);
  const n=width>2.46?4:3;
  for(let j=1;j<n;j++)pane(width*j/n-r,0,-.043,j*2===n?.081:.043,height,putty,steel);
  // Only the top and the front lip of the folded sill are visible.
  face([[-r,-t,0],[r,-t,0],[r,-t,-.078],[-r,-t,-.078]],0xd7d5c9,[0,-t-1,0]);
  pane(0,-t-.034,-.078,width,.069,0x82928b,steel);
}

function drain({box,pane},h){
  pane(.039,h/2,-.007,.18,h,0x667570);
  box(0,h/2,-.082,.107,h,.114,0xc7c7b6,steel);
  pane(.037,h/2,-.141,.028,h,0x818779);
  for(let y=.37;y<h;y+=3.96){
    pane(0,y,-.145,.149,.13,0xadb0a2,steel);
    pane(0,y-.064,-.15,.15,.029,0x774f39);
  }
}

// Narrow condenser cabinets sit between the real sills. A round intake
// lies behind the horizontal wires, with a separate fuse panel on the right.
function condenser({pane,face,box,line},old){
  const white=old?0xc3b89b:0xd5d5c8;
  pane(.03,-.06,-.008,1.15,.717,0x68706a);
  box(0,0,-.111,1.024,.661,.211,white,steel);
  const p=i=>[-.118+.271*Math.cos(i*Math.PI/10),.269*Math.sin(i*Math.PI/10),-.222];
  for(let i=0;i<20;i++)face([[-.118,0,-.222],p(i),p(i+1)],shade,[0,0,0]);
  for(let i=-5;i<=5;i++){
    const y=i*.046;
    pane(-.118,y,-.228,2*Math.sqrt(.276**2-y*y),.018,0x9b9f94,steel);
  }
  pane(-.118,0,-.233,.11,.102,0x777f77);
  pane(.228,0,-.224,.013,.634,0x707973);
  pane(.365,.17,-.224,.18,.056,old?0x904732:blue);
  for(const s of [-1,1])pane(.34*s,-.357,-.208,.078,.065,iron);
  line([.515,-.19,-.11],[.63,-.22,-.11],.047,iron);
  line([.63,-.22,-.11],[.662,.24,-.047],.043,0x91896a);
}

function gallery({child,pane},width,rows,bays,rng,storey=4){
  for(let i=0;i<rows;i++){
    const y=i*storey;
    pane(0,y+.865,-.008,width-.14,.059,blue);
    for(let j=0;j<bays;j++){
      const u=width*((j+.5)/bays-.5);
      const roll=rng();
      sash(child(u,y+Math.min(2.224,storey-1.14),0),Math.min(3.56,width/bays-.955),2.064,roll>.74,roll);
      if(j===0&&i%3===1)condenser(child(u+.265,y+.59,0),i===1);
    }
  }
  drain(child(-width*.5+.221,0,0),rows*storey-.14);
}

// Cables run along the underside of the east stand roof to pairs of tubes.
// Only a few tubes are still lit. Downpipes follow the physical columns.
function standRoof(child,roof,post,base,columns){
  const {box}=child(0,0,0);
  const x=roof.x0+2.75,y=roof.base;
  box(x,y-.027,roof.z,.043,.054,roof.depth-.27,iron,steel);
  for(const z of columns){
    drain(child(post,base,z+.4,east),y-base);
    box((post+x)*.5,y-.026,z+.4,post-x,.052,.052,iron,steel);
  }
  for(let i=0;i<9;i++){
    const z=roof.z0+roof.depth*(i+.5)/9;
    box(x,y-.084,z,.31,.081,1.614,0x767e74,steel);
    for(const side of [-1,1]){
      const on=i%3===1||i===3&&side===1;
      box(x+side*.081,y-.161,z,.063,.073,1.49,on?0xd2e2cb:0xa2a493,on?tube:steel);
    }
  }
}

// The large north wing already has physical bays, columns and window
// ledges. Detail the gaps between them rather than overlaying a second grid.
function classrooms({child,pane},width,levels,rng){
  const n=Math.round((width-3)/5.4);
  for(let i=-1;i<levels;i++){
    const y=i*4;
    for(let j=0;j<n;j++){
      const u=1.5+(j+.5)*5.4,roll=rng();
      const half=roll>.5?1.17:-1.17;
      pane(u+half,y+1.85,-.213,2.265,1.601,roll>.35?0x3d5557:0x23363c,glass);
      if(roll<.21){
        const length=.25+roll*5.65;
        pane(u+half,y+2.64-length/2,-.223,2.211,length,0x849084);
        pane(u+half,y+2.64-length,-.232,2.211,.049,iron);
      }else if(roll>.86){
        pane(u+half,y+2.879,-.221,1.091,.045,0xf0e5c9,tube);
      }
      for(const side of [-1,1])pane(u+side*1.23,y+2.16,-.251,.059,2.22,putty,steel);
      pane(u,y+1.28,-.439,4.68,.045,0x657779,steel);
      if((i+2*j)%5===0)condenser(child(u+.94,y+.408,0),roll<.5);
    }
    // A staggered run of narrow frosted stairwell windows.
    for(const s of [-1,1]){
      const u=width+2.5+s*.67;
      pane(u,y+2.08,-2.414,1.19,2.6,iron);
      pane(u,y+2.08,-2.428,1.038,2.436,0x58706e,glass);
      pane(u,y+2.81,-2.442,1.087,.08,putty);
    }
  }
  for(const x of [.42,width-.42])drain(child(x,-4,0),levels*4+4);
}

// The music-room fins are rotated. Derive the two window planes from
// the actual prism, leaving the short sides clear for wall transfers.
function musicWindows(o,child,rng){
  const points=o.cut.points;
  for(const i of [0,2]){
    const [a,b]=points[i],[c,d]=points[i+1];
    const x=(a+c)/2,z=(b+d)/2,w=Math.hypot(c-a,d-b);
    let yaw=Math.atan2(b-d,c-a);
    if((x-o.x)*Math.sin(yaw)+(z-o.z)*Math.cos(yaw)>0)yaw+=Math.PI;
    const bay=child(x,0,z,yaw);
    const h=o.top-.19;
    drain(bay.child(.5*w-.23,-3,0),h+3);
    for(let j=-1;j*4+3.4<h;j++){
      sash(bay.child(-.23,j*4+2.25,0),w-1.88,2.03,rng()>.78,rng());
      if((j+i)%3===0)condenser(bay.child(.5*w-1.32,j*4+.682,0),i===0);
    }
  }
}

// The half-landings show up as offset windows between the classroom bays.
function trackStairs({pane},floors){
  for(let i=0;i<floors;i++){
    for(const side of [-1,1]){
      const u=side*.67,h=i*4+2+side*.6;
      pane(u,h,-.012,1.23,2.65,iron);
      pane(u,h,-.023,1.08,2.51,0x58706e,glass);
      pane(u,h+.68,-.031,1.12,.075,putty,steel);
    }
  }
}

export function facades({child}){
  const rng=random(6108),music=random(8113),wing=random(2276);
  const track=random(608);
  for(const o of solids){
    if(o.id==='track-wing'||o.id==='track-stairwell'){
      const floors=(o.top-o.base)/4;
      for(const side of [child(o.x,o.base,o.z0),child(o.x,o.base,o.z1,south)]){
        if(o.id==='track-stairwell')trackStairs(side,floors);
        else gallery(side,o.width,floors,Math.round(o.width/4.4),track);
      }
    }
    if(/^music-\d$/.test(o.id))musicWindows(o,child,music);
    if(o.id==='east-canopy')standRoof(child,o,227,23.955,[51.5,71,91,112]);
    if(o.id==='wing')classrooms(child(o.x0,0,o.z0),o.width,o.top/4,rng);
    if(o.id==='piano-wing'){
      const floors=o.top/4;
      gallery(child(o.x0,0,o.z,east),o.depth,floors,8,wing);
      // The piano landing meets a solid spandrel between the two banks
      // of windows. No glazing or sill intersects the walkable tiles.
      gallery(child(o.x1,0,o.z,-east),o.depth,1,8,wing);
      gallery(child(o.x1,8,o.z,-east),o.depth,floors-2,8,wing);
    }
    // Outside faces only. From the track and pitch these look like the
    // same apartment repeated, with one extra floor on every other row.
    if(/^wind-\d-\d$/.test(o.id)){
      const row=Number(o.id[5]),odd=row%2;
      const m=child(o.x,0,odd?o.z1:o.z0,odd?south:0);
      const width=Math.min(2.978,o.width-1.2);
      for(let y=2.2;y<o.top-1.08;y+=4){
        const v=rng();
        sash(m.child(0,y,0),width,2.078,v>.79,v);
      }
      if(o.id.endsWith('-1'))drain(m.child(-o.width/2+.25,-2,0),o.top+2);
      if(o.id.endsWith('-2'))condenser(m.child(.53,12.6,0),odd);
    }
  }
  // End elevation of the exam building and the service court behind it.
  gallery(child(20.75,-3,34.525),7.5,4,2,rng,3.22);
  gallery(child(24.5,-3,55,-east),40.95,4,9,rng,3.22);
  gallery(child(29.5,0,36,east),20,4,4,rng);
  gallery(child(29.5,16,36,east),20,4,4,wing);
  gallery(child(33.5,16,36,-east),20,4,4,wing);
  gallery(child(33.5,4.5,37,-east),18,3,4,rng,3.82);
  gallery(child(40,0,45,-east),18,4,4,rng);
  gallery(child(38.5,0,45,east),18,4,4,music);
  gallery(child(63,6,58.6,south),20,3,4,rng);

  // The main stretch passes through classroom windows on the left.
  // Each pillar interrupts the line, preserving the readable exit gaps.
  for(const [a,b] of [[39,58],[59.26,86],[87.26,96]]){
    const m=child((a+b)*.5,0,115.5);
    const n=Math.floor((b-a)/4.1);
    for(let j=0;j<n;j++){
      const u=(b-a)*((j+.5)/n-.5);
      for(const y of [2.27,6.27,10.27]){
        sash(m.child(u,y,0),3.1,1.99,rng()>.79,rng());
      }
    }
  }
  gallery(child(162.5,4,110.5,south),13,3,3,rng);
  gallery(child(173,4,115.5),14,4,3,rng);
  gallery(child(201,8,87,south),12,3,3,rng);
  gallery(child(202,12,79.1),14,4,3,rng);
  gallery(child(217,12,17.5,east),25,4,5,rng);
  // Weathered service stacks at the far turn, to either side of the fan.
  const end=child(211,12,5,south);
  for(const u of [-5,5]){
    drain(end.child(u,0,0),18.87);
    for(let i=0;i<4;i++)sash(end.child(u*.76,2.18+4*i,0),1.88,1.861,false,rng());
  }
}
