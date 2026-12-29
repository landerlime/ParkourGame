import {random} from '../geometry.js';
import {both,east,luminous} from './fittings.js';

const street=-99,glass=110,flats=111;
const concrete=0x465062,steel=0x243044,vent=0x69727c;
const office=[0x28364b,0x344458,0x233146,0x38435b],housing=[0x56575a,0x454953,0x545968];
const trim=[0x8daec9,0xe4ae71,0x7cb3c8,0xc9c8af];
const lamp=0xe99f4f,beacon=0xff3d28;

// The cylinder seams and the two dark bands are visible from above,
// along with the small platform and the diagonals between its four legs.
function tank(t){
  for(const s of both){
    for(const v of both)t.box(s*1.22,1.25,v*1.22,.17,2.5,.17,steel);
    t.line([-1.22,.18,s*1.22],[1.22,2.4,s*1.22],.12,steel);
    t.line([s*1.22,.18,-1.22],[s*1.22,2.4,1.22],.12,steel);
  }
  t.box(0,2.53,0,3.56,.19,3.56,steel);
  const p=(i,y,r)=>[r*Math.cos(i*Math.PI/6),y,r*Math.sin(i*Math.PI/6)];
  for(let i=0;i<12;i++){
    for(const [a,b,r,q,c] of [[2.61,2.96,1.46,1.46,vent],[2.96,3.12,1.46,1.46,steel],
      [3.12,4.81,1.46,1.46,vent],[4.81,4.97,1.46,1.46,steel],[4.97,5.27,1.46,1.46,vent],
      [5.27,5.62,1.46,.42,concrete]])
      t.face([p(i,a,r),p(i+1,a,r),p(i+1,b,q),p(i,b,q)],c,[0,4,0]);
    t.face([p(i,5.62,.42),p(i+1,5.62,.42),[0,5.62,0]],vent,[0,4,0]);
  }
}

function aerial(t,h){
  t.box(0,h*.52,0,.16,h*1.04,.16,vent);
  for(const s of both){
    t.line([s*1.37,0,0],[0,h*.69,0],.08,vent);
    t.line([0,0,s*1.37],[0,h*.69,0],.08,vent);
    t.box(s*.41,h*.76,0,.27,1.91,.36,0x7b8a99);
  }
  t.box(0,h*1.04,0,.41,.54,.41,beacon,luminous);
}

// The nearest buildings have equipment and stepped parapets. The outer
// rings only need silhouettes, windows and an occasional aircraft light.
function tower(t,rng,w,d,top,kind,detail){
  const residential=kind===flats,palette=residential?housing:office;
  const color=palette[Math.floor(rng()*palette.length)];
  const h=top-street;
  t.box(0,street+h/2,0,w,h,d,color,kind);
  const roof=t.child(0,top,0);
  if(!detail){
    if(top>15){
      roof.box(0,1.8,0,w*.62,3.6,d*.57,steel);
      if(rng()>.45)roof.box(0,3.92,0,.74,.66,.74,beacon,luminous);
    }
    return;
  }
  const band=trim[Math.floor(rng()*trim.length)];
  roof.box(0,.18,0,w+.32,.42,d+.32,concrete);
  roof.box(0,2.24,d*.22,w*.46,3.8,d*.29,concrete);
  roof.box(0,4.2,d*.22,w*.49,.2,d*.33,steel);
  for(const s of both){
    roof.box(s*(w*.5-.096),.76,0,.2,.85,d,steel);
    roof.box(0,.76,s*(d*.5-.096),w,.85,.2,steel);
    if(!residential){
      roof.box(0,-1.16,s*(d*.5+.035),w-.31,.19,.09,band,luminous);
      roof.box(s*(w*.5+.035),-1.16,0,.09,.19,d-.31,band,luminous);
      for(const v of both)t.box(s*w*.5,street+h*.5,v*d*.5,.42,h,.42,concrete);
    }
  }
  if(top<5){
    for(let i=0;i<3;i++){
      const x=-w*.31+i*1.96;
      roof.box(x,.97,-d*.26,1.64,1.18,2.44,vent);
      roof.box(x,1.59,-d*.26,1.29,.09,1.87,steel);
    }
    tank(roof.child(w*.26,.39,-d*.19));
  }
  if(top>0||rng()>.57)aerial(roof.child(0,4.3,d*.22),7+rng()*7);
}

// Flat markings and paired headlamps keep the cars readable from 100 m
// up without making each one a separate mesh.
function avenue(t,rng,length){
  const patch=(x,z,w,d,h,c,k)=>t.face([[x-w,h,z-d],[x+w,h,z-d],[x+w,h,z+d],[x-w,h,z+d]],c,[x,h-1,z],k);
  t.box(0,-.51,0,14,1,length,0x202631);
  for(const s of both){
    patch(s*6.52,0,.077,length/2,.018,0x908973);
    patch(s*.53,0,.083,length/2,.018,0x9c7947);
    for(let z=-length/2+4;z<length/2-2;z+=8)patch(s*3.56,z,.067,1.53,.021,0x8f9497);
    for(let z=-length/2+7;z<length/2;z+=18){
      t.box(s*6.81,3.58,z,.116,7.2,.116,steel);
      t.box(s*6.16,7.17,z,1.51,.15,.17,steel);
      t.box(s*5.58,7.16,z,.73,.25,.46,lamp,luminous);
    }
    for(let lane=0;lane<2;lane++){
      for(let z=-length/2+4+rng()*8;z<length/2-3;z+=7+rng()*15){
        const x=s*(2.09+lane*2.99);
        patch(x,z,.91,1.98,1.34,rng()<.4?0x818690:0x343d4c);
        for(const v of both){
          patch(x+v*.59,z+1.88*s,.23,.24,1.38,0xffe8bf,luminous);
          patch(x+v*.59,z-1.88*s,.23,.21,1.38,0xf4482c,luminous);
        }
      }
    }
  }
}

export function nightCity(m){
  const rng=random(7821);
  m.box(56,street-1,33,870,2,790,0x202739);
  // The two office wings continue below the suspended corridor.
  for(const [x,z,w,d] of [[0,35.5,13.2,87],[68,41,12,76],[92,9,36,6]]){
    const h=-5.8-street;
    m.box(x,street+h/2,z,w,h,d,0x2b3b50,glass);
  }
  for(const x of [-25,143])avenue(m.child(x,street+.15,37),rng,114);
  for(const z of [-28,102])avenue(m.child(59,street+.15,z,east),rng,291);
  avenue(m.child(34,street+.15,37),rng,114);
  // A parking-level link crosses above the main road. It is directly
  // below all three gaps, and terminates at the two basement garages.
  avenue(m.child(34.3,street+9,72,east),rng,55.4);
  for(const x of [18,50])m.box(x,street+4,72,1.62,8.04,8.37,concrete);
  for(const x of [6.66,61.94]){
    m.box(x,street+11.14,72,.12,4.3,13,0x0b121b);
    m.box(x,street+13.42,72,1.61,.28,13.56,concrete);
    m.box(x,street+13.18,72,1.18,.14,12.34,0xe5d2a3,luminous);
  }
  // Lower roofs below the eastern windows and the three skybridge gaps.
  const near=[
    [17,25,13,37,-39,flats],[48,23,12,24,-19,glass],[49,49,14,19,-32,flats],
    [97,41,22,20,-17,glass],[111,72,25,27,9,glass],[122,-9,16,16,-35,flats],
    [-57,-5,25,24,-21,flats],[-62,41,31,29,16,glass],[-52,79,19,19,-13,glass],
    [169,-7,20,26,21,glass],[173,33,28,22,-13,flats],[168,77,23,32,33,glass],
    [-47,127,21,24,12,flats],[-10,132,24,33,42,glass],[24,124,20,22,-15,flats],
    [57,142,26,31,24,glass],[86,123,18,22,-29,glass],[127,133,30,23,37,glass],
    [-28,-63,26,23,-9,flats],[16,-62,29,31,24,glass],[53,-55,20,21,-22,flats],
    [91,-62,27,28,12,glass],[132,-66,26,27,-6,glass]
  ];
  for(const [x,z,w,d,y,k] of near)tower(m.child(x,0,z),rng,w,d,y,k,true);
  for(const s of both)for(let row=0;row<3;row++){
    const reach=4+row;
    for(let i=-reach;i<=reach;i++){
      const x=58+i*38+rng()*7;
      const z=37+s*(146+row*39+rng()*7);
      tower(m.child(x,0,z),rng,14+rng()*15,17+rng()*12,-33+rng()*91,rng()<.45?flats:glass,false);
    }
    for(let i=1-reach;i<reach;i++){
      const x=58+s*(163+row*39+rng()*7);
      const z=37+i*36+rng()*7;
      tower(m.child(x,0,z),rng,17+rng()*12,15+rng()*14,-29+rng()*95,rng()<.45?flats:glass,false);
    }
  }
}

// Continue the three wings above and below the playable storey. Cover
// their exposed backs without obscuring the view through the bridge.
export function outerWalls(m){
  const cladding=0x27374c;
  for(const [x,z,w,d,h] of [[-.1,35.5,13.59,87.8,31],[68,41,12.55,76.88,19],[92,9,36.82,6.94,12]]){
    // Hollow shell at this level so interior voids still look down
    // on desks on the floor underneath.
    for(const s of both){
      m.box(x+s*(w/2-.047),-3.14,z,.094,5.38,d,cladding,glass);
      m.box(x,-3.14,z+s*(d/2-.047),w,5.38,.094,cladding,glass);
    }
    m.box(x,4.15+h*.5,z,w,h,d,cladding,glass);
    m.box(x,4.245,z,w+.25,.242,d+.25,steel);
    for(const s of both){
      m.box(x+s*w/2,-.532,z,.214,.234,d+.25,steel);
      m.box(x,-.532,z+s*d/2,w+.25,.234,.214,steel);
    }
    m.box(x,h+3.34,z,w+.19,.116,d+.19,0xb8bb9d,luminous);
  }
  for(const [x,z,w,d] of [
    [61.64,36.3,.142,66.95],[61.64,77.78,.142,3.43],
    [92.54,12.39,35.8,.129],[110.37,9,.135,6.9],
    [6.33,68.45,.145,3.07],[6.33,77.67,.145,3.32],
    [4.91,32.32,3.64,.094],[4.7,66.69,3.1,.096]
  ])m.box(x,1.87,z,w,4.61,d,cladding,glass);
}
