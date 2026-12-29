const quarter=Math.PI/2,diagonal=quarter/2,sides=[-1,1];
const cinnabar=0xae402c,lacquer=0x78281b,rosewood=0x552924,jade=0x236351,
  turquoise=0x408370,ink=0x1d3934,brass=0xd29a49,gold=0xffdb82,sandstone=0xb5a592;

// Revolve a profile of height, radius, colour and finish. Open ends are
// buried in the adjoining timbers. Zero-radius ends close the finial.
function turned({face},n,profile){
  const point=(j,y,r)=>[r*Math.sin(4*quarter*j/n),y,r*Math.cos(4*quarter*j/n)];
  for(let i=1;i<profile.length;i++){
    const [y,r]=profile[i-1],[h,s,c,k=36]=profile[i];
    for(let j=0;j<n;j++){
      const p=[point(j,y,r),point(j,h,s),point(j+1,h,s),point(j+1,y,r)];
      if(!r)p.pop();
      if(!s)p.splice(2,1);
      face(p,c,[0,(y+h)/2,0],k);
    }
  }
}

// Each slope has a row of fluted pans. Lift the corners only near the
// perimeter so the eight hips sweep upwards without twisting the crown.
const courses=[[.05,7.79],[.36,6.43],[.72,5.78],[1,5.63]];
const lift=(u,t)=>.72*Math.abs(u)**3*t**5;
function roofSide({face,line},short){
  const z=short?5.34:4.925,w=(short?4.925:5.34)*Math.SQRT2-z;
  const rows=short?6:10;
  const point=(u,[t,h],rise=0)=>[u*w*t,h+lift(u,t)+rise,z*t];
  const top=[0,-10,0],bottom=[0,20,0],inside=[0,5.5,0];
  for(let j=0;j<rows;j++){
    const a=2*j/rows-1,b=2*(j+1)/rows-1,c=(a+b)*.5;
    for(let i=1;i<courses.length;i++){
      const l=courses[i-1],r=courses[i];
      const ridge=(u,s)=>point(u,s,.082*s[0]);
      const left=ridge(a,l),right=ridge(b,l),endL=ridge(a,r),endR=ridge(b,r);
      const glaze=[0x347460,0x3e8169,0x367a69][(i+2*j)%3];
      face([left,endL,point(c,r),point(c,l)],glaze,top,71);
      face([right,endR,point(c,r),point(c,l)],jade,top,71);
    }
    const e=courses[courses.length-1],edge=(u,h)=>point(u,e,h);
    const mid=edge(c,(lift(a,1)+lift(b,1))*.5-lift(c,1)-.11);
    face([edge(a,.082),edge(c,0),mid,edge(a,-.11)],turquoise,inside,36);
    face([edge(c,0),edge(b,.082),edge(b,-.11),mid],turquoise,inside,36);
    face([edge(a,-.11),edge(b,-.11),edge(b,-.252),edge(a,-.252)],cinnabar,inside);
    // The deep soffit hides the back of the roof when seen from below.
    const inner=[.72,5.33];
    face([edge(a,-.252),edge(b,-.252),point(b,inner),point(a,inner)],rosewood,bottom);
    face([[0,6.51,0],point(a,inner),point(b,inner)],0x935438,bottom);
  }
  // Raised ceramic hip cap, closed at the upturned outer tip.
  const length=Math.hypot(w,z);
  const cap=([t,h],s,y)=>[t*w+s*z/length,h+lift(1,t)+y,t*z-s*w/length];
  const rim=p=>[cap(p,-.136,-.087),cap(p,-.077,.164),cap(p,.077,.164),cap(p,.136,-.087)];
  for(let i=1;i<courses.length;i++){
    const a=rim(courses[i-1]),b=rim(courses[i]);
    for(let j=0;j<3;j++)
      face([a[j],b[j],b[j+1],a[j+1]],j===1?0x68a086:ink,top,36);
    if(i===courses.length-1)face(b,brass,inside,36);
  }
  line([0,6.47,0],[0,5.26,z*.72],.135,lacquer,35,.176);
}

function lantern(m){
  turned(m,8,[[4.625,0],[4.66,.124,brass],[4.732,.214,lacquer],
    [4.763,.252,brass],[5.127,.252,gold,42],[5.165,.292,cinnabar],[5.256,.108,lacquer],
    [5.54,.024,brass]]);
  // Thin timber mullions split the translucent shade into paper panels.
  for(let i=0;i<8;i++){
    const at=(a,y)=>[Math.sin(a)*.254,y,Math.cos(a)*.254];
    const t=i*diagonal;
    m.face([at(t-.055,4.76),at(t-.055,5.13),at(t+.055,5.13),at(t+.055,4.76)],lacquer,[0,5,0]);
  }
  m.light(0,4.946,0,2.5,.69,0xffc56b);
}

function seat(m){
  for(let i=0;i<3;i++)m.box(0,.433,(i-1)*.19,2.2,.094,.178,i===1?0xbc7045:0xaa5836);
  m.box(0,.953,.362,2.2,.126,.114,lacquer);
  m.box(0,.716,.304,2.2,.137,.071,cinnabar);
  for(const s of sides){
    const u=.822*s;
    m.box(u,.197,0,.172,.394,.494,sandstone,70);
    m.line([u,.334,.212],[u,.98,.369],.084,lacquer);
    m.child(u,0,0).contact(.475,.51);
  }
}

// A small teaching board and the neighbours' enamel tea mug.
function game(m){
  const board=m.child(-.15,.48,0,.095);
  board.box(0,.015,0,.446,.03,.446,0xd2a769);
  for(let i=-4;i<=4;i++){
    const x=i*.047;
    for(const side of [board,board.child(0,0,0,quarter)])
      side.face([[x-.002,.031,-.19],[x+.002,.031,-.19],[x+.002,.031,.19],[x-.002,.031,.19]],
        rosewood,[0,-1,0]);
  }
  const stones=[[-2,-1],[-1,-1],[-2,0],[0,1],[2,-2],[2,-1],[1,-2],[0,2],[-3,2],[1,-1],[2,2]];
  for(const [i,[x,z]] of stones.entries()){
    const at=j=>[x*.047+.021*Math.sin(j*diagonal),.033,z*.047+.021*Math.cos(j*diagonal)];
    for(let j=0;j<8;j++)board.face([[x*.047,.041,z*.047],at(j),at(j+1)],
      i%2?0xfaf1d6:0x212421,[0,-1,0],36);
  }
  const mug=m.child(.605,.48,-.082);
  turned(mug,10,[[0,.058],[.123,.064,0xf4edd6],[.134,.065,0x26537a],[.14,.058,0x26537a],
    [.143,0,0x7c4123]]);
  mug.box(.093,.066,0,.021,.082,.024,0xf4edd6);
  for(const y of [.031,.1])mug.box(.077,y,0,.043,.018,.024,0xf4edd6);
  const flask=m.child(.526,.48,.148);
  turned(flask,8,[[0,.087],[.036,.092,ink],[.304,.088,cinnabar],[.326,.072,brass],
    [.376,.059,cinnabar],[.394,0,brass]]);
  flask.box(.114,.204,0,.024,.17,.034,lacquer);
  for(const y of [.13,.282])flask.box(.101,y,0,.05,.027,.034,lacquer);
}

function frame({box,line,pane,text,face},entry){
  box(0,5.128,-3.6,7.49,.493,.307,cinnabar);
  box(0,4.913,-3.6,7.6,.083,.341,brass,36);
  box(0,5.284,-3.6,7.66,.106,.359,jade);
  for(const s of sides){
    line([3.58*s,4.724,-3.6],[2.59*s,5.046,-3.6],.196,lacquer,35,.153);
    // Faded lozenge inlay on the lintel, either side of the name board.
    for(let j=0;j<5;j++){
      const x=s*(1.41+j*.414);
      for(const t of sides){
        const z=-3.6+.16*t;
        const p=[[x-.147,5.086,z],[x,5.196,z],[x+.147,5.086,z],[x,4.976,z]];
        face(p,j%2?turquoise:brass,[x,5,-3.6]);
      }
    }
  }
  if(entry){
    box(0,5.049,-3.827,2.44,.794,.161,rosewood);
    pane(0,5.049,-3.912,2.36,.714,brass,36);
    pane(0,5.049,-3.917,2.304,.656,ink);
    text('听 蝉 亭',0,5.055,-3.924,1.782,.497,gold);
  }
}

export function pavilion(m){
  for(let i=0;i<8;i++)roofSide(m.child(0,0,0,i*diagonal),i%2);
  turned(m,8,[[7.51,.426],[7.889,.351,jade],[7.965,.385,turquoise],[8.02,.167,ink],
    [8.165,.25,brass],[8.326,.15,brass],[8.59,0,brass]]);
  for(let i=0;i<4;i++){
    frame(m.child(0,0,0,i*quarter),i%2);
    const corner=m.child(0,0,0,diagonal+i*quarter);
    const post=corner.child(0,0,3.6*Math.SQRT2);
    turned(post,12,[[0,.18],[.25,.18,sandstone,70],[.318,.16,0xd2c3a7,70],
      [.372,.18,brass],[4.54,.18,cinnabar],[4.602,.18,brass],[4.874,.18,lacquer]]);
    post.contact(.48,.57);
    post.box(0,4.796,0,.494,.283,.494,lacquer);
    post.box(0,5.064,0,.732,.26,.592,turquoise);
    post.box(0,5.313,0,.984,.251,.692,lacquer);
    lantern(corner.child(0,0,3.68));
    const bench=corner.child(0,0,4.27);
    seat(bench);
    if(i===1)game(bench);
  }
}
