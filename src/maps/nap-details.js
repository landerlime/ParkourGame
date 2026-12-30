import {corridor} from './nap-veranda.js';
import {tree as camphor} from './nap-trees.js';
import {facades} from './nap-facades.js';
import {finishYaw} from './nap-after.js';
import {desks} from './nap-fixtures.js';
import {schoolName,summer} from './nap-summer.js';
import {chapter,solids} from '../level.js';
import {tint} from '../geometry.js';
import {PI,south,east,west,both,paper,teal,iron,red,brass,metal,glass,sin,cos,clock} from './fittings.js';
function desk(m,index=0,seat){
  const {box,line,pane,contact}=m;
  const wood=index%3?0xae6f39:0xb78446;
  box(0,.726,0,.784,.052,.487,wood,48);
  box(0,.629,.016,.711,.144,.407,teal,metal);
  pane(0,.633,-.191,.666,.085,0x302a20);
  box(-.054,.615,-.124,.42,.024,.167,0xe0d2ac);
  for(const sign of both){
    const x=sign*.296;
    box(x,.3,.01,.042,.568,.048,0x507f79,metal);
    box(x,.024,.01,.057,.048,.46,iron,metal);
    line([x,.016,-.6],[x,.455,-.45],.032,teal,metal);
    line([x,.014,-.221],[x,.432,-.491],.032,teal,metal);
    line([x,.406,-.527],[x,.784,-.626],.03,teal,metal);
  }
  box(0,.406,-.414,.644,.052,.338,wood,48);
  box(0,.731,-.621,.64,.161,.036,wood,48);
  if(seat){
    pane(0,.731,-.643,.212,.131,paper);
    m.text(String(seat).padStart(2,'0'),0,.731,-.648,.158,.122,iron);
  }
  if(index%4===0){
    box(-.102,.769,-.024,.285,.035,.323,paper);
    box(-.102,.792,-.024,.295,.011,.329,index?0x638d94:0x427278);
    box(-.113,.799,.032,.152,.007,.063,paper);
    box(index ? .152 : .335,.76,.033,.018,.013,.246,red);
  }
  contact(.56);
}

function board({box,line,pane,text,contact},exam=false){
  box(0,1.69,0,4.17,1.78,.117,0x97643e);
  pane(0,1.69,-.063,4.014,1.64,0x245145);
  for(const s of both){
    box(s*1.76,.558,0,.072,1.116,.082,teal,metal);
    box(s*1.76,.041,0,.118,.082,.781,iron,metal);
  }
  box(0,.844,-.14,4.122,.071,.182,0x925d32);
  box(-.68,.918,-.131,.278,.077,.111,0xcab588);
  box(-.213,.894,-.151,.124,.026,.026,paper);
  if(exam){
    text('距离高考还有',-.317,2.087,-.08,2.46,.393,0xfaf1d6);
    pane(-.565,1.405,-.075,1.032,.686,0xf3e6c8);
    text('22',-.565,1.401,-.086,.896,.677,0xb43e2a);
    text('天',.266,1.31,-.081,.364,.353,0xfaf1d6);
    for(const s of both)box(-.565+s*.382,1.747,-.088,.041,.092,.029,brass);
  }else text('午 休',0,1.894,-.072,1.74,.56,0xfaf1d6);
  text('值日生',1.53,2.236,-.072,.596,.19,paper);
  line([1.12,1.11,-.069],[1.12,2.437,-.069],.014,0xb6baa3);
  for(let i=0;i<2;i++)line([1.29,1.65+i*.33,-.069],[1.81,1.65+i*.33,-.069],.011,0xb6baa3);
  contact(1.23);
}

function door({box,pane,child,contact},open=false){
  for(const s of both)box(s*.68,1.49,0,.09,2.98,.176,paper);
  box(0,2.95,0,1.44,.09,.176,paper);
  box(0,2.384,0,1.36,.078,.137,paper);
  pane(0,2.653,0,1.284,.516,0xc6ebe2,glass);
  const slab=open?child(-.62,0,0,PI*.39).child(.62,0,0):child(0,0,0);
  slab.box(0,1.178,0,1.258,2.326,.06,0x93b4ab);
  for(const s of both){
    slab.pane(.291*s,1.782,-.032,.521,.846,0x3f5d5f,glass);
    slab.pane(.291*s,1.782,-.038,.472,.79,0xc4d4be,glass);
    slab.pane(.291*s,.712,-.036,.528,1.07,teal);
    slab.pane(.291*s,.712,-.042,.495,1.04,0x87a799);
  }
  slab.box(.493,1.187,-.08,.093,.084,.109,brass,metal);
  contact(.8);
}

// Overlapping crowns with irregular rims and deep green undersides.
function tether({line,face,box},h,r,dx=0,dz=0){
  box(dx,.08,dz,.24,.16,.24,teal,metal);
  const knot=h-1.22*r;
  const rope=t=>[dx*(1-t)+.12*sin(PI*t),knot*t,dz*(1-t)+.066*sin(2*PI*t)];
  for(let i=0;i<8;i++)line(rope(i/8),rope((i+1)/8),.024,iron);
  const skin=(j,i)=>{
    const v=PI*(j/10-.5),u=PI*i/9,w=r*cos(v)*(1+.164*sin(v));
    return [w*sin(u),h+1.23*r*sin(v),w*cos(u)];
  };
  for(let i=0;i<18;i++)for(let j=0;j<10;j++){
    const p=[skin(j,i),skin(j,i+1),skin(j+1,i+1),skin(j+1,i)];
    if(!j)p.shift();
    if(j===9)p.pop();
    face(p,0xd92f21,[0,h,0],48);
  }
}

function hoop({line,box,pane,face,contact}){
  box(0,1.42,0,.167,2.84,.167,teal,metal);
  box(0,.67,0,.35,1.34,.36,0x367072);
  line([0,2.28,0],[0,3.66,-1.21],.14,teal,metal);
  for(const s of both)line([0,2.71,0],[s*.73,3.21,-1.21],.058,teal,metal);
  box(0,3.462,-1.24,1.86,1.2,.078,paper);
  pane(0,3.462,-1.282,1.779,1.127,0x354f53);
  pane(0,3.462,-1.284,1.702,1.06,0xeae0c7);
  pane(0,3.265,-1.286,.584,.446,0x903e28);
  pane(0,3.265,-1.288,.518,.376,paper);
  box(0,3.05,-1.364,.16,.057,.171,red,metal);
  const ring=(i,r=.230,h=3.05)=>[r*sin(i*PI/8),h,r*cos(i*PI/8)-1.651];
  for(let i=0;i<16;i++){
    line(ring(i),ring(i+1),.031,0xca4a27,metal);
    if(i%2)continue;
    const q=ring(i+1,.157,2.865);
    const a=ring(i,.138,2.669);
    line(ring(i),q,.013,paper);line(ring(i+2),q,.013,paper);
    line(q,a,.013,paper);line(ring(i-1,.157,2.865),a,.013,paper);
  }
  contact(.56);
}

function schoolBlock({box,pane,text,face},cols=13){
  const w=cols*3.15,h=13.65;
  box(0,h/2,3.75,w,h,7.5,0xdccda6);
  box(0,.49,-.05,w,.98,.141,0x847c6c);
  for(let j=0;j<4;j++){
    const y=2.16+j*3.22;
    for(let i=0;i<cols;i++){
      const u=(i-(cols-1)/2)*3.15;
      pane(u,y,-.012,2.64,1.94,0x678885);
      for(const s of both){
        pane(u+s*.606,y-.165,-.022,1.143,1.401,((i+j)%5===0&&s>0)?0x282f31:0x3e5d61,glass);
        pane(u+s*.606,y+.768,-.022,1.143,.334,0x597575,glass);
      }
      if(i%4===j)box(u+.788,y+.132,-.16,.747,1.71,.322,0x4c7067);
    }
    box(0,y-1.067,-.211,w+.23,.17,.496,0xe6dfc8);
    box(0,y+1.262,-.071,w+.1,.16,.19,0xa1523e);
  }
  box(0,h,-.068,w+.64,.33,.96,paper);
  box(0,h+1,.24,16.91,2.455,.41,0xdcd5c2);
  box(0,h+2.18,.24,17.32,.123,.63,0x92886d);
  text([...schoolName].join(' '),0,h+1.04,.017,15.32,2.11,0xc52b20);
  // A cloth banner tied at the two ends, the letters following its sag.
  const wish='祝全体考生金榜题名';
  const drop=t=>10.59-.31*cos(t*PI/2);
  for(let i=0;i<wish.length;i++){
    const a=2*i/wish.length-1,b=a+2/wish.length,t=(a+b)/2;
    const edge=(u,d)=>[u*10.5,drop(u)+d,-.56-.066*cos(PI*u*3)];
    face([edge(a,-.826),edge(a,.826),edge(b,.826),edge(b,-.826)],
      i%2?0xb43828:0xaf3728,[0,9,0]);
    text(wish[i],10.5*t,drop(t),-.643,1.408,1.317,0xffe3a3);
  }
  for(const s of both){
    box(s*w*.48,h*.5,-.16,.59,h,.51,paper);
    box(s*w*.48,h*.5,-.441,.42,h,.078,0x937a54);
  }
}

function fence({line,box},length){
  // Pipe uprights and two sheets of diagonal court wire.
  const h=2.64,c=0x35655c;
  const n=Math.ceil(length/3.3);
  for(let i=0;i<=n;i++)box(length*(i/n-.5),h/2,0,.073,h,.073,c,metal);
  for(const v of [.1,h])box(0,v,0,length,.068,.068,c,metal);
  for(let i=-h+.21;i<length-.15;i+=.42){
    const a=Math.max(.1,-i),b=Math.min(h,length-i);
    for(const s of both)line([(i+a-length/2)*s,a,0],[(i+b-length/2)*s,b,0],.016,c,metal);
  }
}

function soccer({child,line,box,face}){
  const width=17,depth=23;
  for(const side of both){
    line([-width,.014,side*depth],[width,.014,side*depth],.112,paper);
    line([side*width,.014,-depth],[side*width,.014,depth],.112,paper);
    const goal=child(0,0,side*depth,side<0?PI:0);
    for(const s of both){
      goal.box(s*2.55,1.12,0,.114,2.24,.113,paper,metal);
      goal.box(s*2.55,.052,.685,.092,.104,1.37,paper,metal);
      goal.line([s*2.55,.08,1.37],[s*2.55,2.2,0],.072,paper,metal);
      for(const [u,d] of [[8,7],[4.8,2.6]])goal.box(s*u,.014,-d*.5,.132,.01,d,paper);
    }
    goal.box(0,2.21,0,5.22,.101,.112,paper,metal);
    for(const [u,d] of [[8,7],[4.8,2.6]])goal.box(0,.014,-d,u*2,.01,.132,paper);
    for(let i=0;i<=18;i++)goal.line([i*.28-2.52,.021,1.35],[i*.28-2.52,2.2,0],.034,paper);
    for(let i=0;i<=9;i++)goal.line([-2.55,i*.243,(9-i)*.15],[2.55,i*.243,(9-i)*.15],.034,paper);
  }
  box(0,.012,0,width*2,.01,.13,paper);
  const p=(r,i)=>[r*cos(i*PI/16),.022,r*sin(i*PI/16)];
  for(let j=0;j<32;j++)face([p(4.5,j),p(4.65,j),p(4.65,j+1),p(4.5,j+1)],paper,[0,0,0]);
}

// The hands on all three clocks are caught in the same second. In the
// last patch of grass, the whole flower bed faces the dial above the door.
function dismissal({child,box,pane,text,line,face,rng}){
  box(0,4.54,-.275,3.3,.994,.094,0x794633);
  pane(0,4.54,-.328,3.183,.896,0xb03722);
  text('放  学',0,4.54,-.339,2.21,.749,paper);
  clock(child(0,6.54,-.06,0,1.32));
  for(const s of both){
    for(const y of [1.23,3.87,5]){
      box(s*1.87,y,-.281,.417,.042,.056,brass,metal);
    }
    box(s*1.87,2.58,-.296,.36,2.32,.08,0x8f3326);
    const words=s<0?'好好学习':'天天向上';
    for(let i=0;i<4;i++)text(words[i],s*1.87,3.377-i*.53,-.345,.32,.36,paper);
    const d=child(s*1.61,0,1.05,s*east);
    for(const y of [1,2.97]){
      d.box(0,y,0,1.413,1.78,.059,0x722a22);
      d.pane(0,y,-.032,1.29,1.65,0xbe4732);
    }
    d.box(.59*s,1.78,-.092,.074,.434,.145,brass,metal);
    for(let i=0;i<18;i++){
      const u=s*(1.91+.914*rng()),v=rng()*4.62-3.45;
      const h=.44+.96*rng(),r=.074+.088*rng(),t=u*.889;
      line([u,0,v],[t,h,v],.023,0x477131);
      for(const side of both){
        const y=h*(side<0?.35:.59),k=u*(1-.111*y/h);
        const leaf=[[k,y,v],[k+.142*side,y+.083,v-.091],[k+.284*side,y+.083,v],[k+.142*side,y+.083,v+.091]];
        face(leaf,0x80a432,[k,y-.3,v]);face(leaf,0x517133,[k,y+.3,v]);
      }
      const center=[t,h,v],point=(a,l,w=0)=>[t+l*cos(a)*r,h+.58*l*sin(a)*r+w,v+.815*l*sin(a)*r-w];
      for(let j=0;j<12;j++){
        const a=j*PI/6;
        face([point(a-.38,.57),point(a,1.26),point(a+.38,.57),point(a,.36,-.018)],
          j%2?0xf4b530:0xe49517,[t,h-.22,v+.22]);
        face([center,point(a,.6),point(a+PI/6,.6)],0x673813,[t,h-.22,v+.22]);
      }
    }
  }
}

function yard({child,rng,face,box}){
  dismissal(child(...chapter.gate.slice(0,3),finishYaw));
  for(const o of solids)if(o.id==='drawer'){
    // The near edge of the tilted desk carries its books and handle.
    const [,a,b]=o.cut.points;
    const m=child((a[0]+b[0])/2,o.base,(a[1]+b[1])/2,finishYaw);
    m.pane(0,.278,-.008,1.952,.371,0x16292a);
    for(let i=0;i<3;i++){
      const w=.895-i*.082;
      m.box(-.278+i*.046,.136+i*.067,-.041,w,.057,.192,paper);
      m.box(-.278+i*.046,.168+i*.067,-.043,w+.028,.014,.203,i===2?0xb63828:0x668477);
    }
    m.box(.62,.16,-.041,.398,.136,.177,0x7d988c,metal);
    m.pane(.62,.163,-.134,.286,.067,paper);
  }
  // A normal sized basketball court under a hall-sized, suspended dial.
  clock(child(-23.5,23.8,56,-.39,13.1));
  // Balloons at both drops train the eye on a consistent sightline.
  const strip=solids.find(o=>o.id==='landing-strip');
  for(const side of both){
    tether(child(2.16*side,-6.4,68.66),8.9,.48,-.66*side);
    const anchor=strip.z+side*(strip.depth/2-.13);
    tether(child(strip.x,strip.top,anchor+side*1.1),14.56,.621,0,-1.1*side);
  }
  schoolBlock(child(17,-3,55,east));
  soccer(child(155.5,4,59.5));
  const tree=m=>camphor(m,true);
  for(let i=0;i<8;i++){
    const scale=i>=2&&i<=5?1.22+rng()*.17:1.35+rng()*.42;
    tree(child(12.8+(i%2)*1.9,-3,28.6+i*8.1,0,scale));
  }
  for(let i=0;i<13;i++)tree(child(67+i*8.7,-3,89+rng()*4,0,1.1+rng()*.75));
  for(const z of [50,54.8])tree(child(126,8,z,0,1.21));
  tree(child(125.1,8,73.92,0,.97));
  for(let i=0;i<4;i++)tree(child(109+i*4.48,8,72.6,0,1.02+rng()*.39));
  // Each retry deck has a different silhouette just outside the takeoff.
  hoop(child(-4.7,0,4.72,-.77,1.12));
  fence(child(3.8,0,-5.4),5.5);
  fence(child(-6.78,0,.23,west),11);
  for(const [x,y,z,yaw,scale,n,seat] of desks)desk(child(x,y,z,yaw,scale),n,seat);
  door(child(2.41,0,55.5,.54,.94),true);
  fence(child(29,0,116.89),6);
  board(child(111,0,115.48,east-.13,.72));
  door(child(151.72,4,116.28,east-.45,.85));
  hoop(child(189.73,8,96.36,south+.5));
  fence(child(215.74,18,44.1,east),17);
  hoop(child(214.75,18,50,south-.43));
  board(child(130,8,69.4,east,2.08),true);
  clock(child(130,14.6,69.4,east,1.01));
  for(const [x,y,z] of [[114,0,111.4],[43,6,61],[79.5,8,61]]){
    const {box,pane,text}=child(x,y,z,east);
    const gate=x===114;
    box(0,3.29,-.11,gate?2.22:5.38,1.24,.17,gate?0x9c372e:0x296157);
    text(gate?'午休':'保持安静',0,3.29,-.201,gate?1.8:4.28,.92,paper);
  }
  // Sample the two edges of the turf so tufts stay on the turned landing.
  for(const o of solids)if(o.skin==='grass'){
    const [a,b,,d]=o.cut?.points??[[o.x0,o.z0],[o.x1,o.z0],[o.x1,o.z1],[o.x0,o.z1]];
    const ux=b[0]-a[0],uz=b[1]-a[1],vx=d[0]-a[0],vz=d[1]-a[1];
    const n=Math.min(o.id==='schoolyard'?160:80,Math.round(Math.abs(ux*vz-uz*vx)*.65));
    for(let i=0;i<n;i++){
      const u=rng(),v=rng(),x=a[0]+ux*u+vx*v,z=a[1]+uz*u+vz*v,y=o.top;
      const h=.03+rng()*.086;
      for(let j=0;j<2;j++){
        const a=rng()*6.28,c=cos(a)*.013,s=sin(a)*.013;
        face([[x-c,y-.007,z-s],[x+c,y-.007,z+s],[x+s*3,y+h,z-c*3]],tint(0x889d59,.78+.39*rng()),[x,y-.03,z]);
      }
    }
  }
}

export function school(campus){
  yard(campus);summer(campus);facades(campus);corridor(campus);
}

// Reuse the collision outline. Grass terraces only narrow upwards, so
// every bottom is buried in another tier or below the cloud floor.
export function exterior(b,o){
  const {x,z,x0,x1,z0,z1,width,depth,base,top}=o;
  const {color,kind,lid=true,bottom=false}=o.exterior;
  const center=[x,(base+top)/2,z];
  if(o.cut){
    const {points}=o.cut;
    // Keep the sharp edges of the gate and the underside of its lintel.
    if(points.length===4&&lid&&bottom){
      b.hexa([base,top].flatMap(y=>points.map(([u,v])=>[u,y,v])),color,kind);
      return;
    }
    b.sides(points,base,top,color,kind);
    // Start at the centre so triangles span one radius at most. A fan
    // from an edge would put most of the terrace in the wide tile.
    const cap=y=>{
      const ring=points.map(([u,v])=>[u,y,v]);
      const fan=[[x,y,z],...ring,ring[0]];
      b.face(fan,color,kind,center,new Float32Array(fan.length*2));
    };
    if(lid)cap(top);
    if(bottom)cap(base);
  }else if(o.id==='horizon-post'||o.id==='horizon-column'){
    // Roof posts meet the handrail. The taller columns have an exposed
    // underside, but their tops are inside the same roof slab.
    b.sides([[x0,z0],[x1,z0],[x1,z1],[x0,z1]],base,top,color,kind);
    if(o.id==='horizon-column'){
      b.face([[x0,base,z0],[x1,base,z0],[x1,base,z1],[x0,base,z1]],color,kind,center);
    }
  }else{
    b.box(...center,width,top-base,depth,color,kind);
  }
}

export function surroundings(b){
  for(const o of solids)if(o.exterior)exterior(b,o);

  // Strings disappear into the cloud deck. Their vertical displacement
  // follows the same slow wind as the gas bags in the vertex shader.
  for(const [x,y,z,r] of [[-23,8,29,1.14],
    [33,21,136,1.6],[124,25,136,2.1],[198,27,126,1.31],[236,32,28,1.85],
    [112,16,68,.5],[20,15,51,.86],[75,21,69,1.3]]){
    const slices=12,rows=6;
    const balloon=(i,j)=>{
      const v=Math.PI*(j/rows-.5),a=i*Math.PI*2/slices;
      const width=r*Math.cos(v)*(1+.19*Math.sin(v));
      return [x+Math.sin(a)*width,y+1.23*r*Math.sin(v),z+Math.cos(a)*width];
    };
    for(let i=0;i<slices;i++)for(let j=0;j<rows;j++){
      const p=[balloon(i,j),balloon(i+1,j),balloon(i+1,j+1),balloon(i,j+1)];
      if(j===0)p.shift();
      if(j===rows-1)p.pop();
      b.face(p,0xd72f21,34,[x,y,z]);
    }
    let a=[x,y-1.2*r,z];
    for(let j=1;j<=9;j++){
      const p=[x+Math.sin(j*.87)*.19,y-1.2*r-j*.78,z+.067*j];
      b.beam(a,p,.023,.023,0x766757,34);a=p;
    }
  }
}

