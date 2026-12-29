// The two ramps pass on opposite sides of the garden walk. Their local
// +Z runs downhill, so both the approach signs and the kerbs face out.
const floor=-7.2,soffit=-1.8,garden=-1.27,walk=-1.12;
const ramps=[[60,-112.65,1],[82,-107.35,3]];
const columns=[66,76],beams=[-116,-104];
const risers=[[60.54,3],[81.46,1]];
const well=[[67,75,-121,-121],[67,75,-117,-117],[67,67,-121,-117],[75,75,-121,-117]];
const bikes=[[64,-123,0x46807b],[66,-123,0x9f4e38],[76,-123,0x3b607d],[78,-123,0x6a7967]];
const sides=[-1,1],paper=0xffedc2,amber=0xe7a949,iron=0x424c48,red=0xb14329,teal=0x286763;

export function cellarLayout(g){
  const {box}=g;
  const roof=(a,b,c,d,h=garden)=>box('cellar-roof',a,b,c,d,soffit,h,h===garden?'lawn':'paving');
  box('cellar-floor',60,82,-127,-100,floor-.54,floor,'paving');
  for(const x of [60,81.66])box('cellar-sides',x,x+.34,-127,-100,floor,soffit,'oldTile');
  for(const z of [-127,-100.34])box('cellar-ends',60.34,81.66,z,z+.34,floor,soffit,'oldTile');

  roof(60,82,-111.2,-108.8,walk);
  roof(60,82,-105.9,-100);
  roof(60,82,-127,-121);
  roof(60,82,-117,-114.1);
  roof(60,67,-121,-117);
  roof(75,82,-121,-117);
  for(const [x,z,q] of ramps){
    const a=g.turn(x,z,q,'cellar');
    a.ramp('entry',-1.45,1.45,0,8.8,walk,floor,false,'paving',.34);
    a.box('lintel',-1.45,1.45,5.9,22,soffit,walk,'paving');
    for(const s of sides){
      const u=s*1.54;
      a.box('handrail',u-.085,u+.085,0,5.93,garden,walk+.84,'grille','sill');
    }
    a.box('headboard',-1.45,1.45,5.88,6.04,walk,walk+.73,'grille','sill');
  }
  for(const [a,b,c,d] of well)
    box('lightwell',a-.064,b+.064,c-.064,d+.064,garden,garden+.94,'grille','sill');
  for(const z of beams){
    box('cellar-beam',60.34,81.66,z-.26,z+.26,soffit-.38,soffit,'oldTile');
    for(const x of columns)box('cellar-pier',x-.36,x+.36,z-.36,z+.36,floor,soffit,'oldTile');
  }
  for(const [x,z] of bikes)box('parked-cycle',x-.28,x+.28,z-.88,z+.88,floor,floor+1.05,'grille');
  for(const x of [64,78]){
    box('storeroom',x-2.6,x+2.6,-126.66,-126.39,floor,floor+3.28,'grille');
    box('hose-cabinet',x-.48,x+.48,-100.64,-100.34,floor+.39,floor+1.68,'grille');
  }
  for(const [x] of risers)
    box('hydrant',x-.14,x+.14,-121.85,-121.47,floor,soffit,'grille');
}

// Timber noticeboards, painted arrows and enamel handrails frame the ramps.
function entrance(m){
  const {box,face,pane,line,text}=m;
  const level=v=>walk+(floor-walk)*v/8.8+.014;
  for(const s of sides){
    const x=s*1.54;
    box(x,walk+.022,2.95,.178,.34,5.9,0xaea998,70);
    for(let j=0;j<=5;j++)box(x,walk+.49,.06+j*1.16,.06,.73,.06,teal,36);
    for(const y of [.42,.82])box(x,walk+y,2.95,.072,.066,5.9,teal,36);
    line([s*1.32,level(0),0],[s*1.32,level(8.8),8.8],.076,amber,35,.011);
    for(let i=0;i<3;i++){
      const v=.6+i*1.89;
      line([s*.65,level(v),v],[0,level(v+.57),v+.57],.125,paper,35,.016);
    }
  }
  // The painted arrows lead from the foot of the ramp towards the
  // centre aisle. Keep them on the floor, clear of the pickup itself.
  const drain=m.child(0,floor+.011,8.97);
  const stripe=(x,w,c)=>drain.face([[x,0,-.11],[x+w,0,-.11],[x+w,0,.11],[x,0,.11]],c,[0,-1,0],35);
  for(let i=0;i<25;i++){
    const a=-1.25+i*.1;
    stripe(a,.066,0x252923);
    stripe(a+.066,.034,0x777c72);
  }
  for(let i=0;i<2;i++){
    const a=m.child(-i*.54,floor+.012,9.5+i*.54,-Math.PI*.25);
    for(const s of sides)a.line([s*.46,0,0],[0,0,.36],.13,amber,35,.009);
  }
  box(0,walk+.362,5.96,3.04,.724,.163,teal,36);
  pane(0,walk+.362,5.874,2.94,.623,paper);
  text('地下自行车库',0,walk+.363,5.862,2.48,.423,0x195552);
  // Lower sign is visible when approaching the exit from underground.
  const back=m.child(0,soffit-.145,5.98,Math.PI);
  back.box(0,0,0,1.3,.303,.09,teal,36);
  back.text('↑ 出口',0,0,-.054,1.12,.234,paper,40);
  for(let i=0;i<14;i++){
    const a=i*.2-1.4;
    face([[a,soffit,5.894],[a+.09,soffit,5.894],[a+.18,soffit+.18,5.894],[a+.09,soffit+.18,5.894]],amber,[0,soffit,6],35);
  }
}

function bicycle({line,box,face,contact},paint){
  const rim=0x9c9f94,rubber=0x282b29;
  for(const z of [-.55,.55]){
    const point=(i,r,x=0)=>[x,.342+r*Math.sin(i*Math.PI/6),z+r*Math.cos(i*Math.PI/6)];
    for(let i=0;i<12;i++){
      face([point(i,.342,-.021),point(i,.342,.021),point(i+1,.342,.021),
        point(i+1,.342,-.021)],rubber,[0,.342,z],35);
      if(i<6)face([point(i,.357,-.032),point(i,.357,.032),point(i+1,.357,.032),
        point(i+1,.357,-.032)],paint,[0,.342,z],36);
      for(const s of sides){
        const center=[-s,.34,z],x=s*.021;
        face([point(i,.342,x),point(i+1,.342,x),point(i+1,.302,x),point(i,.302,x)],rubber,center,35);
        face([point(i,.302,x),point(i+1,.302,x),point(i+1,.287),point(i,.287)],rim,center,36);
        const a=point(i,.3),b=point(i+3,.3);
        face([[0,.342,z],a,[0,a[1]+(b[1]-.342)*.034,a[2]+(b[2]-z)*.034]],rim,center,36);
      }
    }
  }
  const rear=[0,.342,.55],seat=[0,.85,.206],pedal=[0,.324,.084],stem=[0,.788,-.393];
  for(const [a,b] of [[seat,pedal],[seat,rear],[rear,pedal],[seat,stem],[pedal,stem],
    [stem,[0,.342,-.55]],[stem,[0,1.047,-.36]]])line(a,b,.036,paint,36);
  line([-.237,1.047,-.36],[.237,1.047,-.36],.036,rim,36);
  for(const s of sides){
    line([s*.237,1.047,-.36],[s*.237,1.047,-.222],.041,rubber);
    line([s*.105,.32,.084],[s*.105,.32+.118*s,.123],.023,rim,36);
    box(s*.132,.32+.118*s,.123,.102,.033,.077,rubber,36);
  }
  box(0,.876,.216,.158,.073,.261,0x422f26);
  box(0,.749,.55,.169,.036,.429,rim,36);
  box(0,.72,.765,.091,.052,.029,red,36);
  line([0,.342,.55],[0,.749,.655],.023,iron,36);
  line([-.03,.27,.251],[-.205,.019,.33],.026,iron,36);
  contact(.71,.57);
}

function storage(m){
  const {box,pane,text}=m;
  box(0,1.64,0,5.2,3.28,.256,0x52605b,36);
  pane(0,1.36,-.133,4.88,2.72,0x77908b,72);
  for(let j=1;j<20;j++){
    pane(0,j*.135,-.139,4.88,.022,iron);
    pane(0,j*.135+.026,-.139,4.88,.013,0xa6b4aa);
  }
  for(const x of [-2.5,0,2.5])box(x,1.35,-.158,.055,2.7,.045,iron,36);
  for(const x of [-.169,.169])box(x,1.06,-.192,.04,.275,.063,paper,36);
  text('非机动车停放处',0,2.99,-.141,3.17,.36,paper,40);
}

function warning(m){
  const {pane,face}=m;
  pane(0,.75,-.364,.724,1.5,iron);
  for(let i=0;i<4;i++){
    const a=.08+i*.31;
    face([[-.36,a,-.37],[.36,a+.3,-.37],[.36,a+.45,-.37],[-.36,a+.15,-.37]],amber,[0,0,0],35);
  }
}

function lamp(m){
  const {box,light}=m;
  for(const x of sides)box(x*.67,.254,0,.026,.519,.026,iron,36);
  box(0,0,0,1.76,.095,.324,0x6f7770,36);
  box(0,-.071,0,1.594,.076,.236,paper,42);
  light(0,-.174,0,2.04,.59,0xffd490);
}

function pipe(m,length,r,c){
  const point=(i,z)=>[r*Math.sin(i*Math.PI/4),r*Math.cos(i*Math.PI/4),z];
  for(let i=0;i<8;i++)m.face([point(i,0),point(i+1,0),point(i+1,length),point(i,length)],c,[0,0,0],36);
  for(let z=.5;z<length;z+=3.5){
    m.box(0,0,z,r*2.18,r*2.18,.076,iron,36);
    m.box(0,.34,z,.029,.68,.029,iron,36);
  }
}

function valve({line,box}){
  box(0,2.39,0,.142,4.78,.142,red,36);
  for(const y of [.27,1.02,1.35,2.1,4.73])box(0,y,0,.183,.1,.183,iron,36);
  box(0,1.187,-.138,.083,.08,.28,iron,36);
  const pt=i=>[Math.cos(i*Math.PI/6)*.182,1.187+Math.sin(i*Math.PI/6)*.182,-.278];
  for(let i=0;i<12;i++)line(pt(i),pt(i+1),.029,red,36);
  for(const i of [0,3])line(pt(i),pt(i+6),.024,red,36);
}

function equipment({box,pane,text}){
  box(0,1.035,0,.96,1.29,.293,red,36);
  pane(0,1.145,-.15,.816,.839,0x66332b);
  text('消火栓',0,1.122,-.158,.722,.231,paper,40);
  box(.416,.777,-.169,.047,.164,.047,iron,36);
  pane(0,3.59,.139,3.56,.94,iron);
  for(let i=0;i<8;i++)pane(0,3.208+.109*i,.128,3.53,.064,0x75847e,36);
}

export function cellar(m){
  const {box,line,child}=m;
  for(const [x,z,q] of ramps)entrance(child(x,0,z,q*Math.PI/2));
  for(const [a,b,c,d] of well){
    const n=Math.max(b-a,d-c)/2;
    for(let i=0;i<n;i++)
      box(a+(b-a)*i/n,garden+.47,c+(d-c)*i/n,.066,.94,.066,teal,36);
    for(const y of [.15,.53,.92])
      line([a,garden+y,c],[b,garden+y,d],.063,teal,36);
  }
  // Two-tone wainscot and scuffed skirting boards around the perimeter.
  for(const [x,z,q,w] of [[71,-126.65,2,21.32],[71,-100.35,0,21.32],
    [60.35,-113.5,3,26.32],[81.65,-113.5,1,26.32]]){
    const wall=child(x,floor,z,q*Math.PI/2);
    wall.pane(0,.745,0,w,1.49,0x559286,70);
    wall.pane(0,1.517,0,w,.052,0x264e48,70);
    wall.pane(0,.088,-.008,w,.176,0x454942,70);
  }
  for(const x of columns)for(const z of beams){
    for(let q=0;q<4;q++)warning(child(x,floor,z,q*Math.PI/2));
    box(x,floor+1.57,z,.733,.071,.733,amber,36);
  }
  for(const z of [-124,-114.85,-105.11])for(const x of [64,71,78])
    lamp(child(x,soffit-.5,z));
  for(const [x,z] of [[68.2,-108],[73.8,-112]])
    lamp(child(x,soffit-.5,z));
  for(const [z,r,c] of [[-121.66,.103,red],[-122.06,.062,0x9a845c],[-102,.085,red]])
    pipe(child(60.34,soffit-.66,z,Math.PI/2),21.32,r,c);
  for(const [x,q] of risers)valve(child(x,floor,-121.66,q*Math.PI/2));
  for(const x of [64,78]){
    storage(child(x,floor,-126.53,Math.PI));
    equipment(child(x,floor,-100.49));
  }
  for(const [x,z,c] of bikes)bicycle(child(x,floor,z,Math.PI+.102),c);
  for(const x of [63,65,67,75,77,79])box(x,floor+.006,-123,.056,.012,2.7,amber);
  for(const x of [65,77])box(x,floor+.006,-121.65,4,.012,.054,amber);
  const sign=child(71,floor+2.41,-100.42);
  sign.box(0,0,0,4.51,.78,.126,red,36);
  sign.text('禁止私拉电线充电',0,0,-.071,4.18,.484,paper,40);
}
