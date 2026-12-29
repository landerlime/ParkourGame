import {solids} from '../level.js';
import {both,metal,luminous,fluoro,paper,brass,PI,east,west,south,sin,cos} from './fittings.js';
import {cubicle,obstacle,filing,copier,chair} from './shift-furniture.js';
import {nightCity,outerWalls} from './shift-skyline.js';

const bronze=0x9f7c50,oak=0x855637,dark=0x4c3729,frame=0x454743,cream=0xeae0cc;
const wood=38,ink=0x273d39,lime=0xb3efb4,amber=0xffcf71;
function fixture(m,across=false,off=false){
  const t=m.child(0,3.9,0,across?east:0);
  t.box(0,-.017,0,.68,.038,1.276,0x72726b,metal);
  t.box(0,-.043,0,.622,.026,1.218,0xc3c0a9,metal);
  t.box(0,-.061,0,.576,.016,1.166,off?0xaaa89c:0xfff8da,off?35:fluoro);
  for(const s of both)t.box(.095*s,-.071,0,.015,.009,1.16,off?0x807e71:0xdbd9c1);
  for(let j=-2;j<=2;j++)t.box(0,-.071,j*.2,.579,.008,.011,off?0x807e71:0xe4dfcd);
  if(!off){
    t.light(0,-.29,0,2.07);
    t.light(0,-.084,0,0,1.29,0xffefc8);
  }
}
function lighting(m){
  for(const [u,v,xs,across] of [
    [-7.8,31,[-3.6,0,3.6],false],[35.4,67,[0],false],
    [18.6,67,[64.4,68,71.6],false],[10.8,62,[73],true],[78,105,[9],true]
  ])for(const x of xs)for(let z=u;z<=v;z+=4.8){
    fixture(across?m.child(z,0,x):m.child(x,0,z),across,!across&&x!==0&&m.rng()<.155);
  }
  for(const [x,z] of [[0,73],[68,73],[68,9]])for(const s of [-3.6,0,3.6])for(const t of [-3.6,0,3.6])
    fixture(m.child(x+s,0,z+t),true,s===0&&t!==0);
  for(const [x,z] of [[1.8,4.2],[-1.8,18.6],[1.8,24.6],[1.8,49.8],[17,74.8],[53,71.2],[66.2,20.4],[69.8,63.6],[90,7.2]]){
    m.box(x,3.881,z,.608,.04,.612,0x968f80);
    for(let i=-5;i<=5;i++)m.box(x,3.856,z+.05*i,.569,.012,.024,frame);
  }
}

function windowBay(t,w,blinds){
  const bays=Math.round(w/2.44),step=w/bays;
  for(const [h,d] of [[.095,.19],[3.77,.26],[3.01,.068],[.615,.062]])
    t.box(0,h,-.035,w,d,.101,frame,metal);
  t.box(0,.194,-.079,w,.044,.182,0xaa9877,metal);
  for(let i=0;i<=bays;i++){
    const x=i*step-w/2;
    t.box(x,1.94,-.058,.099,3.88,.157,frame,metal);
    t.box(x-.027,1.95,-.139,.016,3.79,.009,0xbcb5a3,metal);
    if(i===bays||!blinds)continue;
    const rows=[9,13,7,26,8][i%5],u=x+.5*step;
    t.box(u,3.58,-.184,step-.086,.115,.113,0x938c79);
    for(let j=0;j<rows;j++){
      const h=3.49-.059*j;
      t.box(u,h,-.182,step-.117,.024,.079,0xc5bca4);
    }
    for(const s of both)t.box(u+s*step*.363,3.513-.0295*rows,-.209,.009,.059*rows,.011,0x73706a);
    t.box(u,3.531-.059*rows,-.179,step-.11,.046,.076,0x9a9180);
  }
}
function door(m,n){
  m.box(0,1.309,-.042,1.411,2.618,.11,dark,wood);
  m.box(0,1.254,-.106,1.244,2.508,.049,0x241c16);
  m.box(0,1.249,-.128,1.204,2.468,.044,oak,wood);
  m.box(0,1.834,-.157,.814,.799,.023,dark,wood);
  m.pane(0,1.838,-.174,.721,.707,0xb5b5a2,37);
  for(let j=-4;j<=4;j++)m.pane(0,1.832+j*.076,-.18,.706,.017,0xaba595);
  m.box(0,1.825,-.187,.578,.236,.023,0x312820);
  m.text(String(n),0,1.826,-.201,.482,.161,0xf8e8bb);
  m.box(-.462,1.032,-.166,.094,.275,.05,bronze,metal);
  m.box(-.383,1.077,-.222,.221,.045,.082,brass,metal);
  m.box(.946,1.357,-.054,.152,.206,.035,cream);
  m.box(.946,1.365,-.081,.082,.101,.019,0xb6ac96);
  m.child(0,0,-.086).contact(.44,.23);
}
function woodwork(m){
  for(const o of solids){
    if(o.skin!=='officeWall')continue;
    const w=o.x1-o.x0,l=o.z1-o.z0,a=w>l;
    const u=m.child(o.x,0,o.z,a?0:east);
    for(const [y,h,d,c] of [[.095,.19,.065,dark],[.952,.068,.049,oak],[3.76,.16,.083,0xb9ac8c]])
      u.box(0,y,0,Math.max(w,l),h,Math.min(w,l)+d,c,wood);
  }
  for(let i=0;i<7;i++)door(m.child(-6.6,0,27.5-5*i,west),2617+i);
  for(let i=0;i<3;i++)door(m.child(62,0,17.4+5*i,west),2628+i);
  for(let i=0;i<6;i++)door(m.child(77.4+i*4.8,0,12),2631+i);
}
// Bilingual floor directories in the two lift lobbies. The same gilt
// arrows mark the half-closed partitions and identify the safe turn.
function directory(m,title,en,side=1){
  m.box(0,2.122,-.086,4.72,1.195,.175,dark,wood);
  m.pane(0,2.122,-.181,4.624,1.102,ink);
  m.pane(-1.211,2.122,-.19,.016,.841,bronze);
  m.text('26F',-1.757,2.18,-.196,.896,.501,amber);
  m.text(title,-.038,2.288,-.196,1.966,.451,paper);
  m.text(en,-.044,1.918,-.196,1.86,.231,amber);
  const a=m.child(1.607,2.12,-.207);
  a.box(0,0,0,.86,.087,.019,amber,luminous);
  for(const s of both)a.line([side*.435,0,0],[side*.116,s*.31,0],.082,amber,luminous);
  m.light(0,2.65,-.66,2.1);
}
function partition(m,w,z){
  for(const s of both){
    m.box(s*(w*.5+.019),.767,0,.091,3.9,.38,dark,wood);
    m.box(0,.91,s*.136,.019,1.75,.018,dark);
    m.box(0,.085,s*.14,w,.14,.022,bronze,metal);
    for(const h of [.047,.129])m.box(0,h,s*.158,w,.019,.014,amber,luminous);
  }
  for(const s of both){
    m.box(s*.83,.843,-.141,1.276,.851,.036,dark,wood);
    m.pane(s*.83,.843,-.162,1.169,.742,0x6f7566,37);
    for(let i=-4;i<=4;i++)m.pane(s*.83,.843+i*.077,-.17,1.156,.031,0x998d76);
  }
  const t=m.child(0,2.085,-.196);
  t.box(0,0,0,2.46,.595,.131,ink);
  t.text(z===32?'复 印 室':z===56?'会 议 室':'电 梯 厅',-.271,0,-.074,1.38,.344,cream);
  t.text('↓',.819,.014,-.074,.411,.425,amber);
  m.light(0,-.1,-.17,.83);
}
function plant(m){
  m.contact(.46,.52);
  const pos=(i,h,r)=>[r*sin(i*PI/6),h,r*cos(i*PI/6)];
  for(let i=0;i<12;i++){
    m.face([pos(i,0,.169),pos(i+1,0,.169),pos(i+1,.45,.272),pos(i,.45,.272)],0x844b34,[0,.25,0]);
    m.face([pos(i,.45,.272),pos(i+1,.45,.272),pos(i+1,.523,.272),pos(i,.523,.272)],0xae7147,[0,.25,0]);
    m.face([pos(i,.483,.27),pos(i+1,.483,.27),[0,.483,0]],0x3c2c22,[0,.36,0]);
  }
  for(let j=0;j<34;j++){
    const d=.237+.418*m.rng(),a=12*m.rng(),h=.912+.928*m.rng();
    const mid=pos(a,h,d*.6),end=pos(a,h-.096-.36*m.rng(),d);
    const root=pos(a,h-.34,.049);
    m.line([0,.48,0],root,.018,0x48522c);
    for(const s of both){
      const wing=pos(a+s*.422,h-.094,d*.61);
      const center=[wing[0],wing[1]-.3,wing[2]];
      const color=[0x47572e,0x688248,0x344c30,0x86934c][j%4];
      for(const tip of [root,end]){
        m.face([tip,wing,mid],color,center);
        m.face([tip,mid,wing],0x485b35,[wing[0],wing[1]+.3,wing[2]]);
      }
    }
  }
}
function bridge(m){
  for(const x of [6.37,15,24.6,34.2,43.8,53.4,61.61]){
    m.box(x,3.691,73,.244,.393,6,0xc4bca9,metal);
    for(const s of both)m.box(x,1.91,73+s*2.911,.244,3.82,.175,0x595c56,metal);
  }
  for(const s of both){
    m.box(34,.81,73+s*2.861,56,.067,.086,bronze,metal);
    m.box(34,.116,73+s*2.81,56,.046,.026,0xffd799,luminous);
  }
  for(const [a,b] of [[17,21],[31,35],[46,50]])for(const s of both){
    const x=s<0?a:b;
    m.box(x+s*.079,-.026,73,.161,.062,6,bronze,metal);
    m.box(x+s*.079,.009,73,.059,.008,5.94,amber,luminous);
    m.box(x,-.266,73,.077,.432,6,frame,metal);
    m.box(x-s*.044,-.176,73,.016,.052,5.99,amber,luminous);
  }
}
// A view down to the dark floor below each missing slab. The bridge
// itself has no lower floor and looks down onto the road.
function atrium(m,w,d){
  for(const s of both){
    m.box(s*(w*.5+.072),-2.9,0,.144,5.8,d,0x4e5152);
    m.box(0,-3.12,s*(d*.5+.071),w,5.36,.142,0x383d3b);
    m.box(0,-.19,s*d*.5,w,.37,.036,0x62574b);
    m.box(0,-.011,s*(d*.5+.063),w,.034,.132,brass,metal);
    m.box(0,.008,s*(d*.5+.074),w-.031,.006,.043,amber,luminous);
    const wall=m.child(0,0,s*d*.5,s<0?south:0);
    for(let x=.71;x<w;x+=1.4){
      wall.pane(x-w*.5,-2.315,-.019,1.29,2.76,0x232a32);
      m.box(x-w*.5,-3.694,s*(d*.5-.044),1.32,.027,.091,0x98724a);
    }
  }
  m.box(0,-5.751,0,w,.1,d,0x272f34);
  undercroft(m,w,d);
}
function elevator(m){
  const steel=0x8a7c60;
  for(const s of both){
    m.box(s*1.12,1.29,0,.158,2.58,.245,steel,metal);
    m.box(s*1.063,1.214,-.119,.022,2.428,.022,amber,luminous);
    m.box(s*1.641,.947,2.579,.061,.086,4.47,bronze,metal);
    for(let j=0;j<5;j++)m.box(s*1.641,1.386,.485+j*.964,.024,2.772,.026,steel);
    m.box(s*.659,1.39,4.974,.027,2.78,.062,steel,metal);
    m.box(s*.674,1.39,4.961,.022,2.78,.05,0xffe4a8,luminous);
    m.box(s*.705,2.81,2.54,1.23,.103,4.42,0xfff6d7,fluoro);
    m.light(s*.75,2.632,2.84,2.7,1.63,0xffedc5);
  }
  m.box(0,2.519,0,2.401,.158,.246,steel,metal);
  m.box(0,2.49,-.121,2.135,.039,.02,amber,luminous);
  m.box(0,2.947,-.106,1.164,.434,.21,frame);
  m.text('↓ 26',0,2.95,-.219,.937,.332,0xffba4c);
  m.box(-1.47,1.247,-.042,.206,.503,.095,steel,metal);
  m.text('↓',-1.47,1.212,-.099,.173,.205,lime);
  m.box(0,.947,4.946,3.24,.086,.089,bronze,metal);
  m.pane(0,1.86,4.95,1.203,1.714,0xa8895a,wood);
  m.pane(0,1.86,4.935,1.067,1.59,ink);
  m.text('↓',0,2.188,4.929,.45,.451,amber);
  m.text('1F',0,1.709,4.929,.751,.541,cream);
  m.text('大 厅',0,1.343,4.929,.637,.188,amber);
  const buttons=m.child(-1.635,1.346,.69,west);
  buttons.box(0,0,0,.409,1.586,.033,frame,metal);
  buttons.text('26',0,.563,-.027,.279,.149,amber);
  for(let j=0;j<9;j++)for(let i=-1;i<=1;i++)
    buttons.box(i*.117,.357-j*.124,-.031,.079,.077,.027,j===8&&i===-1?amber:0xc1b9a7,j===8&&i===-1?luminous:metal);
  for(let i=0;i<3;i++)m.box(0,.009,.091*i,2.119,.014,.031,frame,metal);
  m.light(0,1.552,.452,4.24);
}
function print(m){
  m.box(0,0,-.051,3.09,1.519,.109,dark,wood);
  m.pane(0,0,-.108,2.984,1.412,brass);
  m.pane(0,0,-.113,2.94,1.372,cream);
  m.pane(0,0,-.119,2.741,1.137,cream,44);
  m.pane(1.15,-.366,-.124,.094,.117,0x9d2717);
}
function rota(m){
  m.box(0,0,-.067,2.953,1.691,.128,oak,wood);
  m.pane(0,0,-.137,2.841,1.592,0xad8b5f);
  m.pane(0,.546,-.14,2.675,.321,0x874032);
  m.text('本 月 值 班 表',0,.541,-.146,1.617,.243,paper);
  for(let i=-2;i<=2;i++){
    const t=m.child(i*.524,-.183,-.148);
    t.pane(0,0,0,.456,.944,cream);
    for(let j=-3;j<=3;j++)t.pane(0,j*.081,-.008,.375,.009,0x938875);
    t.pane(0,.379,-.011,.036,.041,0x952923);
  }
  m.pane(.607,-.163,-.176,.726,.479,0xf3da8a);
  m.text('2606',.607,-.169,-.18,.616,.234,0x683423);
}

// Eight more deserted desks are visible a floor down in the meeting room.
function undercroft(m,w,d){
  for(const s of both){
    const t=m.child(w*.5*s,0,0,s*east);
    t.box(0,-.683,-.056,d,.377,.125,0x252b2c,metal);
    t.box(0,-3.912,-.077,d,.175,.16,0x625b4f,metal);
    for(let j=1;j<d;j+=2){
      t.pane(j-d*.5,-2.289,-.012,1.905,2.97,0x273233,37);
      t.box(j-d*.5,-1.076,-.038,1.896,.035,.064,0x898c7d);
      t.box(j-d*.5,-3.192,-.038,1.896,.067,.064,0x958e76);
    }
    if(w<10)continue;
    for(let i=-1;i<=2;i++){
      const v=m.child(s*3.825,-5.694,i*3.8-1.9,0);
      v.box(0,.773,0,2.846,.11,.82,0x998e75);
      v.box(0,.698,.462,3.142,1.396,.095,0x69685d);
      v.box(0,1.39,.462,3.16,.048,.129,frame);
      v.box(.039,1.116,.017,.511,.533,.529,0xd3c7af);
      v.pane(.039,1.15,-.254,.437,.372,0x173a39);
      v.box(-.867,.856,.004,.505,.049,.366,paper);
      chair(v.child(s*.081,0,-1.038,-s*.261));
    }
  }
}

export function draw(m,decor){
  nightCity(m);
  outerWalls(m);
  lighting(m);
  woodwork(m);
  for(const {type,x,y,z,args:[a,b,c]} of decor){
    const t=m.child(x,y,z);
    if(type==='shiftWindow')windowBay(t.child(0,0,0,b),a,x===6.6||x===74&&z===41);
    if(type==='cubicle')cubicle(t,a,b);
    if(type==='officeDesk')obstacle(t.child(0,0,0,c),a,b);
    if(type==='officeSlot')partition(t.child(0,0,0,b),a,z);
  }
  for(const o of solids){
    if(o.id!=='files'&&o.id!=='copier-files')continue;
    const sign=o.x<(o.id==='files'?68:0)?-1:1;
    filing(m.child(o.x-sign*(o.x1-o.x0)/2,0,o.z,sign*east),o.z1-o.z0,o.top);
    if(o.id==='copier-files'&&sign>0)copier(m.child(o.x,o.top,o.z,east));
    if(o.id==='files'){
      const t=m.child(o.x,0,o.z1,south);
      filing(t,.96,o.top);
      t.box(0,2.225,-.043,.788,.243,.092,ink);
      t.text('档 案',0,2.221,-.094,.605,.163,cream);
    }
  }
  for(const [x,z] of [[-5.61,1.91],[5.657,12.6],[5.668,22.56],[-5.55,30.43],[-4.78,77.96],[4.89,78],[63,78],[73,78],
    [63.15,16.49],[72.93,26.17],[63.16,4.046],[73.819,4.33],[103.5,6.93]])plant(m.child(x,0,z));
  for(const [x,z,q] of [[-6,73,west],[68,79,0],[62,19.89,west],[62,9,west],[0,-8,south],[3.993,31.87,0]]){
    print(m.child(x,2.132,z,q));
  }
  rota(m.child(-3.99,2.13,31.87));
  rota(m.child(-6.6,2.143,5,west));
  directory(m.child(0,0,79),'东座连廊','EAST WING');
  directory(m.child(73.68,0,73,east),'档案室','ARCHIVES');
  directory(m.child(68,0,3,south),'电梯厅','LIFTS',-1);
  for(const s of both) m.box(73.808,1,73+s*2.12,.09,1.992,.087,frame);
  for(const [a,b] of [[42,45.6],[54,57.8]])atrium(m.child(0,0,(a+b)/2),6,b-a);
  atrium(m.child(68,0,38.75),12,16.5);
  bridge(m);
  elevator(m.child(105,0,9,east));
}
