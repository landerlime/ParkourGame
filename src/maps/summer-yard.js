import {hall} from './summer-hall.js';
import {cellar} from './summer-cellar.js';
import {finish} from './summer-finish.js';
import {pavilion} from './summer-pavilion.js';
import {toys,galleries} from './summer-toys.js';
import {shed} from './summer-shed.js';
import {slide} from './summer-slide.js';
import {decor} from '../level.js';
import {random,tint} from '../geometry.js';
import {tree,bush} from './summer-grove.js';
import {flats} from './summer-flats.js';

const east=Math.PI/2,turn=2*Math.PI,sides=[-1,1];
const paper=0xffefd2,cream=0xe1d7be,red=0xc83222,navy=0x16466b,jade=0x34837a,
  black=0x302d29,steel=0x96968a,iron=0x3a4844,yellow=0xf7ba34,wood=0x9c5732;

// Full branches for the plane trees along the run, leaner canopies behind
// the boundary walls. The same bed centres drive the cicada field.
function garden(b){
  let seed=171;
  function plant(x,y,z,s,near=true){tree(b,x,y,z,s,seed+=213,near)}
  const rng=random(1934);
  for(const {type,x,y,z,args} of decor){
    if(type==='flats')flats(b,x,y,z,...args);
    if(type!=='bed')continue;
    const [w,d]=args,span=Math.max(w,d);
    for(let j=-1;j<=1;j++){
      plant(x+(x===8?1.65:0)+(w>d?j*w*.34:0),y,z+(w<d?j*d*.34:0),10+rng()*5,j===0||z>-62);
    }
    for(let i=0;i<span*.92;i++)
      bush(b,x+(rng()-.5)*(w-1.8),y,z+(rng()-.5)*(d-1.8),1+rng()*1.4,seed+=129);
  }
  for(const {type,x,y:h,z,args} of decor){
    if(type!=='tree')continue;
    plant(x,h,z,args[0]);
    for(const u of sides){
      b.box(x+u*.82,h+.055,z,.13,.15,1.78,cream,35);
      b.box(x,h+.055,z+u*.82,1.52,.15,.13,cream,35);
    }
    b.box(x,h+.01,z,1.54,.027,1.54,0x594936,35);
    for(let i=0;i<4;i++)bush(b,x+rng()-.5,h,z+rng()-.5,.44+rng()*.39,seed+=82);
  }
  for(const [x,z] of [[-10,-86],[-7,-105],[9,-101],[12,-150],[25,-141],[62,-160],[80,-143],[105,-138],
    [114,-121],[138,-122],[140,-72],[117,-63],[118,-54],[145,-49],[93,-27],[80,-7],[48,8],[43,-8],[26,10],
    [12,-36],[9,-72],[14,-81],[97,-107],[95,-64],[27,-81],[50,-43],[83,-44]]){
    plant(x,-1.42,z,10+rng()*7,false);
  }
  for(let i=0;i<25;i++){
    const x=29+rng()*73,z=-104+rng()*59;
    if((x<43)||(x>84&&x<96)||z< -96)continue;
    plant(x,-1.33,z,9+rng()*6,false);
  }
  for(let i=0;i<4;i++){
    const a=i*53-12;
    for(const [x,z,q] of [[a,40,0],[a,-193,2],[-44,a-150,3],[173,a-150,1]])
      flats(b,x,-2,z,q,45,6+Math.floor(rng()*6),seed+=219,0);
  }
}

export function estate(m,b){
  garden(b);
  finish(m.child(0,0,8));
  pavilion(m.child(44,1.8,-110));
  hall(m);cellar(m);
  toys(m);
  galleries(m);
  for(const {type,x,y,z} of decor){
    if(type!=='vent')continue;
    const v=m.child(x,y,z);
    v.box(0,.436,0,1.49,.87,.95,0x9d9883,70);
    v.box(0,.932,0,1.388,.144,.822,iron,36);
    v.box(0,.993,0,1.68,.094,1.12,cream,70);
    for(const s of sides){
      v.box(s*.748,.533,0,.035,.47,.765,iron,36);
      for(let i=0;i<5;i++)v.box(s*.775,.345+i*.094,0,.089,.033,.794,steel,36);
    }
  }
  const deck=m.child(70,16.505,-26);
  laundry(deck.child(-10.86,0,-3.72),512);
  laundry(deck.child(11,0,-3.72),412);
  for(const x of [-12,0,12]){
    const hut=deck.child(x,0,2.51);
    hut.box(0,1.806,1.8,3.491,.158,3.932,0xa09c84,70);
    hut.box(0,.78,-.041,1.41,1.56,.115,0x476f64,36);
    for(const s of sides){
      hut.pane(s*.351,.802,-.106,.65,1.407,0x678f7d);
      hut.pane(s*.063,.817,-.121,.046,.235,cream,36);
      for(let i=0;i<4;i++)hut.pane(s*.36,1.114+i*.071,-.126,.481,.051,iron);
    }
    hut.box(-1.288,.774,-.09,.108,1.791,.117,steel,36);
  }
  courts(m);
  slide(m);
  grocery(m.child(-6.35,0,-15.3,-east));
  hopscotch(b);
  curb(m,b);
  street(m,b);
  passage(m);
  roof(m,b);
  playground(m,b);
}

function grocery(m){
  const {box,pane,text,line,child}=m;
  // Recessed display behind the two swept-back halves of a striped blind.
  box(0,3.68,1.98,7.86,.21,4.62,0x969082,70);
  box(0,3.57,-.26,7.85,.071,.09,iron,36);
  box(0,3.08,-.13,7.46,.95,.27,0xa72a1c);
  pane(0,3.1,-.271,7.32,.832,paper);
  pane(0,3.1,-.28,7.26,.772,red);
  text('梧 桐 小 卖 部',0,3.12,-.3,5.93,.735,paper);
  for(const s of sides){
    line([s*3.45,1.81,-.12],[s*3.45,2.23,-1.62],.046,steel,36);
    box(s*3.44,1.29,-.115,.41,2.59,.236,cream,71);
    box(s*3.44,.17,-.13,.451,.34,.27,0x696762);
  }
  for(let i=0;i<25;i++){
    const c=i%2?0xeecf9a:0xd0432b,x=(i-12)*.3;
    line([x,2.74,-.29],[x,2.26,-1.71],.301,c,35,.042);
    box(x,2.17,-1.71,.301,.193,.04,c);
  }
  box(0,1.35,-.03,6.7,2.6,.07,0x181915);
  const colors=[0xf4cf52,0xc92a19,0x237d71,0x4578ad,0xe46c14,0xf4eaca];
  for(let i=0;i<4;i++){
    const u=-2.55+i*1.612;
    box(u,1.29,-.112,.09,2.56,.15,0x7d5542);
    if(i===3)break;
    for(let j=0;j<4;j++){
      const h=.858+j*.366;
      box(u+.806,h,-.129,1.56,.045,.15,wood);
      for(let l=0;l<8;l++){
        const a=u+.19+l*.177,hi=.188+.112*m.rng(),col=colors[(l%4<2?i+j:l+j)%6];
        pane(a,h+hi*.5,-.121,.15,hi,tint(col,.74));
        pane(a,h+hi*.57,-.128,.149,.053,cream);
        pane(a,h+hi*.57,-.131,.071,.041,col);
      }
    }
  }
  box(-.143,.416,-.151,4.87,.83,.312,0x547a67);
  box(-.143,.849,-.225,4.94,.094,.47,cream);
  for(let i=0;i<9;i++){
    const u=.39+i*.19,col=i<4?0xb4561b:0x255443;
    box(u,1.02,-.335,.092,.261,.091,col,37);
    box(u,1.18,-.335,.048,.112,.045,col,37);
    pane(u,1.012,-.384,.09,.087,paper);
  }
  box(2.82,1.23,-.13,.851,2.43,.19,0x65624a);
  pane(2.82,1.42,-.235,.741,1.84,0x263b3e,37);
  box(2.53,1.1,-.28,.037,.325,.055,cream);
  // The ice cream chest is a vaultable solid.
  box(-.9,1.015,-.49,2.25,.097,1,steel,36);
  for(const s of sides)box(-.9+s*.542,1.07,-.49,1.031,.02,.79,0x527777,37);
  pane(-.9,.592,-.969,2.065,.68,0xc93624);
  text('冰 棍 儿',-.9,.59,-.982,1.48,.45,paper);
  pane(-.9,.148,-.972,2.188,.122,steel);
  for(let i=0;i<9;i++)pane(-1.81+i*.041,.147,-.98,.024,.094,black);
  const board=child(.991,.423,-.34,-.05);
  board.box(0,0,0,1.13,.767,.048,wood);
  board.pane(0,0,-.028,1.063,.712,0x1c3f34);
  board.text('盐水棒冰',0,.185,-.032,.903,.225,paper);
  board.text('五角一支',0,-.119,-.032,.868,.209,yellow);
  const blade=child(3.412,2.071,-.73,-east);
  blade.box(0,0,0,.86,1.191,.108,iron,36);
  blade.pane(0,0,-.062,.79,1.124,0xe9debb);
  blade.text('冷',0,.266,-.069,.55,.52,red);
  blade.text('饮',0,-.259,-.069,.55,.52,red);
  line([3.412,2.68,0],[3.412,2.68,-1.2],.059,iron,36);
}

function hopscotch(b){
  // Hand-drawn strokes slightly off-square on the worn asphalt.
  const rng=random(1998),j=()=>.038*(rng()-.5);
  const stroke=(x,z,u,v,c,w=.043)=>b.strip([x+j(),.014,z+j()],[u+j(),.014,v+j()],w,c,77);
  const seg=['','bc','abged','abgcd','fgbc','afgcd','afgcde','abc','abcdefg','abcdfg'];
  const bar={a:[-1,-2,1,-2],b:[1,-2,1,0],c:[1,0,1,2],d:[1,2,-1,2],e:[-1,2,-1,0],f:[-1,0,-1,-2],g:[-1,0,1,0]};
  let n=1;
  for(let r=0;r<6;r++){
    const z=-3.74-r*.98,c=[paper,0xffdf84,0x9cffff,0xff9997][r%4];
    for(const x of r%2?[.502,-.502]:[0]){
      for(const s of sides){
        stroke(x+s*.49,z-.49,x+s*.49,z+.49,c);
        stroke(x-.49,z+s*.49,x+.49,z+s*.49,c);
      }
      for(const part of seg[n]){
        const [u,v,a,h]=bar[part];
        stroke(x-.135*u,z+.114*v,x-.135*a,z+.114*h,c,.053);
      }
      n++;
    }
  }
  for(let i=0;i<19;i++){
    const a=i*Math.PI/19,t=(i+1)*Math.PI/19;
    stroke(Math.cos(a),-9.13-.79*Math.sin(a),Math.cos(t),-9.13-.79*Math.sin(t),paper);
  }
  // Scattered winged seeds and dry leaves collect at the curb.
  for(let i=0;i<340;i++){
    const s=i%2?1:-1,x=s*(1.52+Math.sqrt(rng())*6.3),z=4-rng()*32,a=turn*rng(),r=.044+rng()*.104;
    b.strip([x,.009,z],[x+Math.cos(a)*r,.012,z+Math.sin(a)*r],r*.44,tint(i%4?0xa57c39:0x95943a,.66+rng()*.6),35);
  }
}

function gate(m,q,i,w){
  const {box,pane,text,child}=m;
  box(0,5.02,0,w+1.55,.165,1.525,0x526e68,36);
  box(0,4.181,0,w+.92,.096,1.089,cream);
  box(0,4.57,-.552,3.666,.939,.164,0x234665);
  pane(0,4.57,-.641,3.55,.846,paper);
  pane(0,4.57,-.649,3.487,.785,navy);
  text('一二三四'[i-1]+' 号 院',0,4.58,-.659,2.81,.598,paper);
  for(const s of sides){
    const x=s*w*.5;
    box(x,.331,0,.83,.668,1.077,0x607770);
    box(x,4.015,0,.91,.344,1.129,cream);
    box(x,5.164,0,.72,.145,.869,cream,71);
    box(x,2.19,-.51,.388,.723,.09,red);
    text('0'+i,x,2.192,-.569,.346,.344,paper);
  }
}

function arrow(m,side,h=2.11,s=1){
  for(let i=0;i<2;i++){
    const a=m.child((i-.5)*.413*side,h,0,0,s);
    for(const v of sides)
      a.face([[-.29*side,v*.426,0],[.007*side,v*.426,0],[.328*side,0,0],[.032*side,0,0]],red,[0,0,1],77);
  }
}

function bench(m,w){
  for(let j=0;j<4;j++)m.box(0,.801,(j-1.5)*.151,w*2+.094,.076,.137,wood);
  for(const s of sides){
    for(let i=0;i<Math.floor(w*1.62);i++){
      const x=(i+.5)*w/Math.floor(w*1.62);
      bushForWall(m.child(s*x,.839,0),.52);
    }
    m.box(s*w,.392,0,.086,.788,.656,0xb99069,70);
  }
}
function bushForWall(m,r){
  // Pots of striped spider plants left on the waist-high garden wall.
  for(let i=0;i<12;i++){
    const a=i*2.4,dx=Math.cos(a)*r,dz=Math.sin(a)*r*.47;
    const col=i%2?0x63863c:0x95a64c;
    const top=.1+m.rng()*.22;
    const pts=[[0,0,0],[dx*.6-.043,top,dz*.43],[dx,.11,dz],[dx*.6+.044,top,dz*.43]];
    for(const s of sides)m.face(pts,col,[0,s,.1],35);
  }
}

function courts(m){
  for(const {type,x,y,z,q,args} of decor){
    const a=m.child(x,y,z,q*east);
    if(type==='gate')gate(a,q,...args);
    if(type==='bench')bench(a,...args);
    if(type==='shed')shed(a,...args);
    if(type==='coping'){
      const [d]=args;
      const s=q===1?Math.sign(-152-z):q===2?Math.sign(-x):Math.sign(x-128);
      const wall=a.child(-s*.625,-5.55,0,s*east);
      for(let k=0;k<Math.floor(d/6);k++){
        const u=-s*(3.1+k*6.12);
        if(k%3!==2)windowBay(wall.child(u,3.75,0),s,k);
        else {
          const bottom=q===0?2.1:1.42;
          const door=wall.child(u,-bottom,0);
          door.pane(0,2.37+bottom*.55,-.012,1.86,bottom+.8,0x79756a,70);
          door.pane(0,1.27,-.014,1.75,2.586,iron);
          for(const e of sides){
            door.pane(e*.43,1.214,-.022,.82,2.401,0x39655c);
            door.pane(e*.43,1.772,-.033,.627,.977,0x223531,37);
            door.pane(e*.092,1.058,-.049,.055,.31,steel,36);
          }
          door.pane(.99,1.936,-.023,.254,.214,navy);
          door.text(String(11+k),.99,1.938,-.032,.241,.171,paper);
          door.box(0,2.756,-.114,1.967,.127,.371,cream,70);
        }
      }
      a.box(0,.029,d*.5,1.42,.126,d+.19,0x8c8878,70);
      a.box(0,-.21,d*.5,1.27,.056,d,0x8f7b60);
    }
    if(type==='turn'){
      const [s]=args;
      a.box(0,5.57,.63,3,.152,1.451,0x97907c,70);
      arrow(a.child(0,0,-.033),-s,2.244,1.18);
      a.pane(s*.98,3.926,-.019,.762,.568,navy);
      a.text(String(Math.abs(Math.round(z+x))%60+12),s*.98,3.916,-.027,.62,.48,paper);
      for(const e of sides)a.box(e*1.376,2.69,-.007,.065,5.379,.032,cream);
    }
  }
}

// Small barred transoms high on the lane walls keep the running line clear.
function windowBay({box,pane},s,k){
  const tint=k%3?0x37494c:0x2d392f;
  pane(0,0,-.018,2.76,1.615,0x716954,70);
  pane(0,0,-.022,2.65,1.522,tint,37);
  pane(s*.833,0,-.026,.753,1.469,k%2?0x938372:0x617c77);
  for(const u of [-1.3,-.433,.433,1.3])box(u,0,-.051,.067,1.566,.061,steel,36);
  box(0,.423,-.053,2.65,.048,.055,steel,36);
  box(0,-.804,-.075,2.845,.139,.189,0xa99f83,70);
  if(k%2){
    for(let j=-5;j<=5;j++)pane(j*.229,-.11,-.112,.026,1.29,iron);
    pane(0,-.424,-.119,2.67,.038,iron);
  }
}

function street(m,b){
  const wall=m.child(-8.53,0,-11.6,Math.PI);
  wall.pane(0,1.794,-.018,3.012,1.971,0xeadbb8,70);
  wall.pane(0,1.794,-.023,2.89,1.859,0xcd4932,70);
  wall.text('桔子汽水',0,1.995,-.031,2.62,.736,paper);
  wall.text('冰 镇 供 应',0,1.331,-.031,1.94,.322,0xffdf89);
  wall.box(1.82,1.813,-.081,.147,3.66,.155,steel,36);
  for(const h of [.3,1.761,3.26])wall.box(1.82,h,-.081,.184,.101,.191,iron);
  // Outgoing feeder wires and ceramic insulators.
  const posts=[[-5.68,0,-9],[-5.14,0,-26.7],[-6.24,-1.42,-60],[-7,-1.42,-87],[-7,-1.42,-121],[-6.48,0,-149]];
  for(const [i,[x,y,z]] of posts.entries()){
    const post=m.child(x,y,z);
    post.box(0,4.16,0,.244,8.32,.235,0xb2afa1,70);
    post.box(0,.86,0,.277,1.72,.258,cream,70);
    for(let j=0;j<4;j++)post.box(0,.22+j*.34,0,.287,.149,.265,j%2?iron:yellow);
    post.box(0,7.977,0,2.43,.117,.162,iron);
    for(let j=-1;j<=1;j++){
      post.box(.972*j,8.148,0,.121,.286,.141,0x7da698,36);
      if(!i)continue;
      const [a,h,v]=posts[i-1];
      b.cable([a+.972*j,h+8.287,v],[x+.972*j,y+8.287,z],.7+.35*j,.023,black,8);
    }
    if(i===0||i===2||i===4){
      b.cable([x,7.873+y,z],[14,10,z-8],1.627,.031,black,11);
      b.cable([x,7.713+y,z],[14,9.73,z-8],2.134,.021,iron,11);
      post.line([0,5.38,0],[1.48,6.01,0],.063,iron,36);
      post.box(1.53,5.981,0,.727,.109,.331,0x48675b,36);
      post.box(1.53,5.9,0,.554,.093,.301,paper,37);
    }
    if(i===0){
      post.box(0,1.59,-.194,.5,.69,.214,0x6f877b,36);
      post.pane(0,1.6,-.31,.402,.481,paper);
      post.text('电',0,1.609,-.32,.281,.287,red);
    }
  }
  for(const [x,z,q,h] of [[0,-158.6,2,0],[128,6.7,0,7]]){
    const a=m.child(x,h,z,q*east);
    for(const s of sides)a.box(s*1.283,1.385,0,.095,2.77,.105,iron,36);
    a.box(0,2.418,0,3.872,1.396,.152,paper);
    a.pane(0,2.418,-.083,3.78,1.311,navy);
    a.text(['四号院','三号院','二号院'][q],.617,2.434,-.103,2.027,.609,paper);
    arrow(a.child(-1.087,0,-.102),-1,2.44);

  }
}

function passage(m){
  const t=m.child(0,0,0,Math.PI);
  // Folding shutter, guide rails, and the red/white lower hem.
  t.box(-1.265,4.912,101.926,7.512,.782,.427,iron,36);
  t.pane(-1.265,4.923,101.701,3.73,.64,0xbf3e2b);
  t.text('风 雨 廊',-1.265,4.936,101.687,2.857,.52,paper,40);
  for(const z of [101.981,104.62]){
    const h=t.child(-1.265,0,z,z>103?Math.PI:0);
    for(let i=0;i<21;i++)h.pane((i-10)*.353,1.369,-.003,.354,.267,i%2?red:paper,77);
    h.pane(0,2.352,-.014,1.482,.777,navy);
    h.text('↓ ↓',0,2.36,-.021,1.28,.648,paper,40);
  }
  for(const u of [-5.01,2.48]){
    const side=Math.sign(u);
    for(let i=0;i<5;i++){
      const a=t.child(u,0,95+i*6.4,east*side);
      a.box(0,3.72,-.071,6.372,.043,.119,iron);
      a.box(0,3.701,-.16,.16,.178,.212,iron);
      a.box(0,3.513,-.17,.113,.235,.13,paper,42);
      a.light(0,3.49,-.323,1.772,.52,0xffca78);
      a.pane(0,1.714,-.013,1.74,1.027,0x274c48);
      if(i===0||i===3){
        a.pane(0,1.714,-.024,1.644,.94,0xc59065);
        for(let j=0;j<3;j++){
          a.pane((j-1)*.504,1.736,-.042,.452,.683,j===1?0xe69f76:cream);
          for(let l=0;l<5;l++)a.pane((j-1)*.504,1.907-l*.081,-.051,.341-.022*l,.023,wood);
        }
      }else windowBay(a.child(0,1.687,0,0,.614),1,i);
    }
  }
  for(const v of [92,99,106,113,120,124])
    t.box(-1.27,5.365,v,7.544,.224,.39,0xd0cabc,71);
  for(const u of [-4.38,-4.03])t.box(u,5.134,108,.131,.128,32,0xa0482c,36);
  for(let j=0;j<3;j++){
    t.box(4.734,1.017,95+10*j,3.205,.078,4.081,cream,70);
    t.box(4.734,.439,92.986+j*10,3.084,.227,.071,0x205659);
  }
}

function playground(m,b){
  function circle(x,z,r){
    const a=i=>[x+Math.cos(i*turn/48)*r,.019,z+Math.sin(i*turn/48)*r];
    for(let i=0;i<48;i++)b.strip(a(i),a(i+1),.075,paper,77);
  }
  for(const s of sides){
    b.strip([s*6.2,.017,-126],[s*6.2,.017,-154],.072,paper,77);
    const z=-140+s*14;
    b.strip([-6.2,.017,z],[6.2,.017,z],.072,paper,77);
    b.strip([0,.009,z],[0,.009,z-s*5],4.347,0xb35b43,77);
    for(const e of sides)b.strip([e*2.174,.016,z],[e*2.174,.016,z-s*5],.074,paper,77);
  }
  b.strip([-6.2,.017,-140],[6.2,.017,-140],.073,paper,77);
  circle(0,-140,1.76);
  for(const v of [-131,-149])circle(0,v,1.81);
  // Backboard faces across the court; the centre lane is free for vaults.
  const p=m.child(-7,0,-143,-east);
  p.box(0,1.667,0,.161,3.334,.176,0x2a7067);
  p.line([0,2.13,0],[0,3.15,-1.615],.132,jade);
  p.box(0,3.21,-.819,.154,.184,1.67,jade);
  p.box(0,3.5,-1.66,1.941,1.239,.136,cream);
  p.pane(0,3.536,-1.738,.845,.683,red);
  p.pane(0,3.536,-1.746,.747,.59,cream);
  p.box(0,3.067,-1.798,.156,.078,.187,red,36);
  function node(i,h=0){
    const r=.257-h*.1;
    return [r*Math.cos(i*turn/12),3.068-h*.42,-2.086+r*Math.sin(i*turn/12)];
  }
  for(let i=0;i<12;i++){
    p.line(node(i),node(i+1),.046,red,36);
    for(const s of sides)p.line(node(i),node(i+s,1),.012,paper);
  }
}


// The clothesline and the shirts share their top vertices. Their free
// lower hems follow the same breeze as the foliage.
function laundry(m,seed){
  const rng=random(seed);
  for(const s of sides){
    m.box(s*3.76,1.245,0,.079,2.49,.079,steel,36);
    m.box(s*3.76,.094,0,.414,.191,.471,0xa7a49b,70);
  }
  const at=x=>2.413-.285*(1-(x/3.76)**2);
  for(let i=-4;i<4;i++){
    const x=.94*i;
    m.line([x,at(x),0],[x+.94,at(x+.94),0],.017,iron);
  }
  const palette=[0x65a2ad,0xe8e3da,0xd99074,0x315584,0xedd595,0xc5d4bc];
  let x=-3.43;
  for(let j=0;j<5;j++){
    const quilt=j===2,w=quilt?1.848:.61+rng()*.246,h=quilt?1.413:.61+rng()*.4;
    const color=palette[Math.floor(rng()*palette.length)];
    // Folds with a front and back, weight is encoded by the vertical UV.
    function atCloth(x0,y0){
      const u=x+w*x0;
      return [u,at(u)-h*y0,.038*Math.sin(x0*24+y0*.131)+.123*y0*y0];
    }
    function panel(l,r,top,bottom,c){
      const points=[atCloth(l,bottom),atCloth(l,top),atCloth(r,top),atCloth(r,bottom)];
      for(const s of sides)m.face(points,c,[x+w*l,2,3*s],76,[0,1-bottom,0,1-top,1,1-top,1,1-bottom]);
    }
    for(let i=0;i<12;i++){
      const k=i/12,d=(i+1)/12;
      const bottom=!quilt&&(i<2||i>=10)?.38:1;
      if(quilt||j===1){
        panel(k,d,0,.792,color);
        panel(k,d,.792,.858,paper);
        panel(k,d,.858,.912,j===1?red:jade);
        panel(k,d,.912,1,color);
      }else panel(k,d,0,bottom,color);
    }
    for(const u of [x+.146,x+w-.146])m.box(u,at(u),0,.054,.157,.079,wood);
    x+=w+.454;
  }
}

function roof(m,b){
  const climb=m.child(128,7,-117),top=m.child(128,7,0,-east);
  for(const s of sides){
    laundry(climb.child(s*5.076,0,4.46,east),621+s);
    laundry(climb.child(s*5.076,0,14.67,east),825+s);
    laundry(top.child(s*5.886,0,31.296,east),161+s);
  }
  const awning=climb.child(-1.8,0,7);
  awning.box(0,4.054,1.764,7.77,.177,3.842,0x998b76,70);
  awning.box(0,1.35,-.045,7.44,.224,.126,0x20756c,36);
  awning.pane(0,2.41,-.016,2.984,1.223,jade);
  awning.pane(0,2.41,-.025,2.881,1.124,paper);
  awning.text('晒 衣 台',0,2.56,-.033,2.325,.548,0x2a7066);
  awning.text('↓  ↓  ↓',0,2.132,-.034,1.34,.327,red);
  for(const s of sides)windowBay(awning.child(2.597*s,2.526,0,0,.643),s,3);
  // Antenna masts on the wall tops frame the view toward the fourth gate.
  for(const [x,y,z] of [[124.5,12,-34],[131.56,12,-19],[90,10.45,-4.3],[99,10.45,2.67],[26,4.25,-3.6]]){
    b.box(x,y+1.813,z,.077,3.626,.077,steel,36);
    b.box(x,y+3.41,z,.052,.054,2.43,iron,36);
    for(let i=-4;i<=4;i++)b.box(x,y+3.46,z+i*.268,1.22+i*.105,.037,.045,iron,36);
  }
  // Both walls end at z = -15. Keep the windows behind the open landing.
  for(const s of sides)for(const [i,z] of [-18,-24.3].entries()){
    windowBay(m.child(128+s*2.654,9.777,z,s*east),s,i);
  }
  // Roof water tank on the lintel above the slide, with ribbed hoops
  // and separate inlet and overflow pipes.
  const tank=top.child(-.78,3.45,35.67);
  tank.box(0,.07,0,5.52,.14,3.35,iron,36);
  for(let i=-1;i<=1;i++){
    const a=tank.child(i*1.71,0,0);
    const p=(j,y,r)=>[Math.cos(j*turn/16)*r,y,Math.sin(j*turn/16)*r];
    for(let j=0;j<16;j++){
      const bands=[[.14,.745],[.22,.847],[.4,.847],[.44,.883],[.53,.883],[.56,.847],[1.749,.847],
        [1.79,.88],[1.86,.88],[1.89,.847],[2.193,.847],[2.23,.903],[2.33,.903],[2.67,.188]];
      for(let n=1;n<bands.length;n++){
        const [y,r]=bands[n-1],[h,d]=bands[n];
        a.face([p(j,y,r),p(j,h,d),p(j+1,h,d),p(j+1,y,r)],r>.87?iron:0xb4bbb0,[0,1,0],36);
      }
    }
    a.box(0,2.688,0,.42,.114,.396,steel,36);
  }
  for(const s of sides){
    tank.box(2.912*s,.74,0,.145,1.48,.151,iron,36);
    tank.box(2.66*s,1.43,0,.534,.157,.154,iron,36);
  }
  top.pane(-.78,2.283,33.97,3.347,1.194,navy);
  top.text('梧桐里',-.78,2.48,33.952,2.238,.593,paper);
  top.text('↓ ↓ ↓',-.78,1.98,33.952,1.821,.362,paper);
  for(let i=0;i<20;i++)top.pane(-3.84+i*.32,1.332,33.975,.32,.212,i%2?red:paper);
  for(const s of sides){

    const wall=top.child(s*3.07,0,83,s*east);
    for(let i=0;i<4;i++)if(s>0||i!==2)windowBay(wall.child(-s*(3.274+5.92*i),-4.374,0),s,i);
    // The descent is open on both sides. White strips distinguish its
    // edges from the roofs and grass below.
    top.line([s*5.462,.021,57],[s*5.462,-6.979,81],.11,paper,77,.021);
    top.line([s*4.814,.021,57],[s*4.814,-6.979,81],.058,red,77,.019);
  }
  const home=top.child(0,-7,92);
  home.box(0,2.955,2,1.66,.113,4.23,0xaca392,70);
  home.pane(0,1.863,-.032,1.15,.898,paper);
  arrow(home.child(0,0,-.047),-1,1.877,.778);
  home.pane(1.735,1.737,7.983,1.963,2.871,iron);
  home.text('传 达 室',1.73,2.867,7.968,1.674,.449,paper);
  windowBay(home.child(1.73,1.763,7.956,0,.612),1,1);
  // Sunlit strips at each landing continue the stripe past the roof gaps.
  const bike=m.child(0,0,-152,east);
  for(const d of [35,45.8,56.6]){
    for(const t of [d+.181,d+5.94])bike.box(-1,2.657,t,4.808,.023,.085,paper,77);
    for(const s of sides)bike.box(-1+s*2.332,2.657,d+3.075,.082,.024,5.921,yellow,77);
  }
  for(const s of sides){
    bike.line([s*3,-1.401,101],[s*3,4.021,118],.114,paper,77,.021);
    climb.line([s*3.83,-2.98,-14],[s*3.83,.018,0],.115,paper,77,.021);
  }
}

// Iron manhole covers, narrow storm drains and a slatted seat outside the store.
function curb(m,b){
  for(const [x,z] of [[-2.96,-6.59],[3.25,-24.24],[3.44,-151.65],[18.78,-1.453]]){
    const at=(i,r,y)=>[x+Math.cos(i*turn/28)*r,y,z+Math.sin(i*turn/28)*r];
    for(const [r,h,c] of [[.503,.006,0x706559],[.438,.009,0x423936],[.391,.012,0x6c5d4d]]){
      for(let i=0;i<28;i++)b.face([[x,h,z],at(i,r,h),at(i+1,r,h)],c,36,[x,0,z]);
    }
    for(let i=-6;i<=6;i++){
      const dx=i*.056,l=Math.sqrt(.36**2-dx*dx);
      b.strip([x+dx,.017,z-l],[x+dx,.017,z+l],.019,0x443e32,36);
      b.strip([x-l,.017,z+dx],[x+l,.017,z+dx],.012,0x443e32,36);
    }
  }
  for(const s of sides){
    const x=s*4.32;
    for(let i=0;i<3;i++){
      const z=-2-i*12;
      b.box(x,.009,z,.39,.022,.788,iron,36);
      for(let j=0;j<9;j++)b.strip([x-.143,.027,z+(j-4)*.08],[x+.143,.027,z+(j-4)*.08],.046,black,36);
    }
    b.strip([x,.01,-4],[x,.01,-29],.117,0x736852,35);
    b.strip([x+s*.102,.012,-4],[x+s*.102,.012,-29],.077,0xb8b2a2,35);
  }
  const seat=m.child(-7.76,0,-10.64,Math.PI);
  for(let i=0;i<5;i++)seat.box(0,.442,(i-2)*.111,2.07,.073,.095,wood);
  for(let i=0;i<3;i++)seat.box(0,.628+.156*i,.257+.03*i,2.07,.126,.069,wood);
  for(const s of sides){
    const u=.716*s;
    seat.line([u,0,.227],[u,.954,.345],.074,iron,36);
    seat.line([u,.376,-.326],[u,.376,.289],.074,iron,36);
    seat.line([u,.367,-.196],[u,0,-.27],.07,iron,36);
    seat.box(u,.029,0,.115,.062,.764,iron,36);
  }
  seat.contact(.83,.447);
  for(const [u,v] of [[-9.39,-10.58],[-6.198,-10.64],[-5.935,-18.418],[5,-17.82]]){
    const pot=m.child(u,0,v);
    pot.box(0,.146,0,.409,.298,.416,0x9e5137,70);
    pot.box(0,.296,0,.473,.139,.471,0xba6642,70);
    pot.box(0,.37,0,.419,.03,.415,0x43352d);
    bush(b,u,.378,v,.832,Math.floor(788*v+u));
    pot.contact(.438,.52);
  }
}
