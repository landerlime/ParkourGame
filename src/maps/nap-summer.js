import {bellX,sillHeight} from './nap-after.js';
import {random,tint} from '../geometry.js';

const pi=Math.PI,east=pi/2,west=-east,sin=Math.sin,cos=Math.cos;
const cream=0xf6ebcc,bronze=0x89714b,red=0xc23e2e,iron=0x413e38,
      enamel=0x457776,pale=0xa2c6b4,ink=0x204842,steel=36;

// The exam card and the faded school sign carry the same name.
export const schoolName='第八中学';
function notice({box,text,pane,face,contact}){
  for(const d of [-1,1]){
    box(1.31*d,1.37,.06,.082,2.74,.092,enamel,steel);
    box(1.31*d,.155,.06,.15,.31,.158,bronze,steel);
    box(1.31*d,.028,.06,.26,.056,.358,iron);
  }
  box(0,1.688,0,3.32,1.77,.123,0xa4764c);
  box(0,2.58,0,3.54,.084,.169,enamel,steel);
  pane(0,1.688,-.065,3.17,1.619,0x245248);
  pane(.629,1.706,-.07,1.612,1.262,0xc9bea1);
  pane(.617,1.725,-.073,1.607,1.255,cream);
  for(const d of [-1,1])pane(.617+.69*d,2.279,-.079,.041,.043,red);
  text('高考考点',.617,1.993,-.081,1.16,.323,red);
  pane(.617,1.777,-.079,1.263,.014,red);
  text('请保持安静',.617,1.507,-.082,1.134,.228,ink);
  // A chalk drawing of a sun setting behind a paper boat.
  const mark=(pts,c,d=-.079)=>face(pts.map(([x,y])=>[x,y,d]),c,[0,0,0]);
  const sun=(i,r)=>[-1.176+cos(i*pi/12)*r,2.013+sin(i*pi/12)*r];
  for(let i=0;i<24;i++){
    mark([[-1.176,2.013],sun(i,.185),sun(i+1,.185)],0xffbf51);
    if(i%2)mark([sun(i,.221),sun(i+.35,.221),sun(i+.35,.304),sun(i,.304)],0xe99d55);
  }
  mark([[-.955,1.445],[-.369,1.445],[-.721,2.18]],cream);
  mark([[-.721,2.18],[-.37,1.446],[-.679,1.446]],0xf7b16c,-.082);
  mark([[-1.312,1.56],[-.943,1.266],[-.592,1.266]],0xa9d9c9,-.085);
  mark([[-.31,1.584],[-.59,1.24],[-.985,1.24]],cream,-.089);
  for(let i=0;i<28;i++){
    const wave=j=>[-1.577+j*.049,1.214+sin(j*.671)*.043];
    mark([wave(i),wave(i+1),[-1.577+(i+1)*.049,.89],[-1.577+i*.049,.89]],0x488998,-.092);
  }
  contact(1.08);
}
function calendar({text,pane}){
  pane(0,0,-.006,5.16,1.617,0x255149);
  pane(-1.18,-.05,-.013,.015,1.37,pale);
  text('值日生',-1.88,.419,-.012,.94,.293,cream);
  for(const y of [-.426,.015])pane(-1.88,y,-.013,.975,.013,pale);
  text('六月三十一日',.64,.13,-.014,3.12,.489,cream);
  pane(.64,-.257,-.014,3.16,.021,0xe7aa6c);
}

// A dark green bottle with a rolled lip and a secondhand textbook.
function summerDesk({child,box}){
  const m=child(.285,.752,.128);
  const section=[[0,.034],[.012,.043],[.179,.043],[.207,.039],[.235,.02],
                 [.295,.018],[.298,.022],[.31,.021],[.31,.013],[.285,.013]];
  const at=(i,j)=>[section[j][1]*cos(i*pi/6),section[j][0],section[j][1]*sin(i*pi/6)];
  for(let i=0;i<12;i++){
    for(let j=0;j<section.length-1;j++){
      const c=[0x32665a,0xd5841f,0xcf781d,0xdca440,0x407861,0x79a876,0x70a98a,0x6f9d75,0x234231][j];
      m.face([at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)],tint(c,i===8?1.37:1),[0,.16,0],steel);
    }
  }
  m.pane(0,.117,-.044,.075,.088,0xf7dfa5);
  m.pane(0,.141,-.046,.075,.026,red);
  m.text('橘子',0,.14,-.048,.057,.024,cream);
  m.text('汽水',0,.099,-.048,.069,.034,0xb53325);
  m.line([0,.263,0],[.015,.366,0],.007,cream);
  m.line([.015,.366,0],[.086,.381,.015],.007,cream);
  box(-.142,.792,.147,.322,.061,.035,0x397975);
  const book=child(-.12,.785,.156,-.075);
  book.box(0,0,0,.296,.031,.032,0xd9d4b6);
  book.box(0,.217,.03,.298,.414,.032,cream);
  book.pane(0,.217,.012,.281,.396,0xbd623e);
  book.pane(0,.244,.01,.255,.269,0xf1d49a);
  book.text('语文',0,.304,.008,.215,.091,ink);
  book.text('高三总复习',0,.181,.008,.224,.049,ink);
  book.box(-.138,.211,.031,.019,.421,.04,0x7c452d);
  book.box(.143,.196,.054,.013,.394,.02,0xb5392f);
}

// The number on the card at the start has no matching chair in the class.
function examCard({box,pane,text}){
  box(0,.083,0,.242,.166,.006,cream);
  box(0,.006,0,.252,.012,.078,0x83583b);
  pane(0,.136,-.004,.224,.042,0x467771);
  text('准考证',0,.136,-.005,.139,.035,cream);
  pane(-.032,.061,-.004,.002,.083,0xbb946d);
  text('座号',-.073,.089,-.005,.065,.025,ink);
  text('08',-.073,.044,-.005,.064,.052,red);
  text(schoolName,.04,.084,-.005,.118,.029,ink);
  for(const y of [.03,.051])pane(.04,y,-.005,.109,.004,bronze);
}

// A spun tin horn. The folded rim and narrow inner throat are separate
// from its enamel shell so the mouth stays dark in full sunlight.
function horn({face,box,line}){
  const rings=[[.081,.07],[.102,-.075],[.161,-.266],[.343,-.544],[.344,-.577],
               [.312,-.582],[.131,-.266],[.075,-.093],[.005,-.093]];
  const p=(i,k)=>{
    const [r,z]=rings[k];
    return [r*sin(i*pi/8),r*cos(i*pi/8)+z*.24,z];
  };
  const c=[enamel,0x789d90,pale,bronze,cream,0x725c48,0x4f4a40,0x212c26];
  for(let i=0;i<16;i++)for(let k=0;k<c.length;k++){
    const pts=[p(i,k),p(i+1,k),p(i+1,k+1),p(i,k+1)];
    const angle=(i+.5)*pi/8,z=(rings[k][1]+rings[k+1][1])/2;
    const ref=k<4?[0,.24*z,z]:k===4||k===7?[0,0,.01]:
      [sin(angle),cos(angle)+.24*z,z];
    face(pts,c[k],ref,steel);
  }
  box(0,0,.058,.152,.159,.145,enamel,steel);
  line([0,-.018,0],[0,-.327,0],.046,iron,steel);
}
function radio({box,child,line,contact}){
  box(0,2.67,0,.161,5.34,.161,0x948c74);
  box(0,.388,0,.25,.776,.25,0x968573);
  for(const s of [-1,1]){
    // Each bell opens along local -Z, away from the centre post.
    horn(child(.451*s,4.879,0,-.727*s,1.26));
    line([0,3.823,0],[.426*s,4.49,0],.038,iron,steel);
    line([s*.451,4.49,0],[s*.401,4.42,.022],.031,bronze);
  }
  box(0,4.484,0,1.11,.085,.101,iron,steel);
  for(const y of [3.53,3.8,4.39,4.59,5.27])box(0,y,0,.181,.044,.181,iron,steel);
  box(.13,3.644,-.02,.161,.275,.226,enamel,steel);
  line([.154,3.78,-.49],[.155,3.78,-.07],.012,iron);
  const p=t=>[.154+.025*sin(pi*t),3.78+sin(pi*t)*.264,-.325-.165*cos(pi*t)];
  for(let i=0;i<8;i++)line(p(i/4),p((i+1)/4),.012,iron);
  contact(.39);
}

function fan(child,x,y,z,scale,side=1,depth=.42){
  // Anchor the rear of the motor at the wall. The compact cages project
  // only 23 cm from the pier so a runner can brush past the guard.
  const {face,box,line}=child(x,y,z,side>0?0:pi,scale);
  const axial=d=>(d-.365)*depth/scale;
  const hub=(t,r,d)=>[r*cos(t),r*sin(t),axial(d)];
  const c=[0,0,axial(.126)];
  function ring(r,d,z,col,n=28){
    const point=(i,r)=>hub(i*2*pi/n,r,z);
    for(let i=0;i<n;i++)
      face([point(i,r),point(i+1,r),point(i+1,r+d),point(i,r+d)],col,c,steel);
  }
  box(0,0,axial(.23),.201,.352,.27*depth/scale,enamel,steel);
  box(0,-.306,axial(.2785),.155,.432,.173*depth/scale,iron,steel);
  for(let i=0;i<24;i++){
    const t=i*pi/12,t2=(i+1)*pi/12;
    face([hub(t,.476,-.039),hub(t2,.476,-.039),hub(t2,.476,.102),hub(t,.476,.102)],enamel,c,steel);
    line(hub(t-.125,.085,-.156),hub(t,.465,-.042),.009,0xb7b894,steel);
    if(!(i%3))line(hub(t,.093,.149),hub(t,.464,.094),.021,iron,steel);
  }
  ring(.449,.028,-.046,0xc0c3a7);
  ring(.321,.011,-.083,bronze);
  ring(.173,.01,-.133,0xb2b79c);
  ring(.071,.035,-.162,cream,18);
  for(let i=0;i<18;i++)face([[0,0,axial(-.164)],hub(i*pi/9,.077,-.164),hub((i+1)*pi/9,.077,-.164)],0x226459,c,steel);
  for(let j=0;j<3;j++){
    const phi=j*2*pi/3;
    const points=[[.006,.047],[.157,.119],[.448,.245],[.681,.362],[.538,.431],
                  [.266,.434],[-.098,.406],[-.311,.307],[-.393,.17],[-.165,.041]];
    const pt=(t,r)=>hub(t+phi,r,.018+.019*sin(t*2.15));
    for(let i=0;i<points.length;i++){
      const pts=[pt(.12,.208),pt(...points[i]),pt(...points[(i+1)%points.length])];
      const uv=pts.flatMap(([u,v])=>[u*scale*side,v*scale]);
      face(pts,0x77bab0,[0,0,axial(.187)],31,uv);
    }
  }
  line([.008,-.105,axial(-.176)],[.008,.059,axial(-.176)],.012,red,steel);
}

// A handful of exercise sheets caught in rising air. Their folds, red
// grading mark and blue ruling share the same wind deformation.
function page({face},bend,slope){
  const p=(u,h,d=0)=>[u,h+slope*u,.203*Math.abs(u)+d+bend*(h+.19)**2];
  for(const s of [-1,1]){
    const flap=[p(0,-.227),p(0,.227),p(s*.154,.202),p(s*.154,-.232)];
    for(const f of [-1,1])face(flap,cream,[0,0,f],30);
  }
  for(let j=0;j<5;j++){
    const y=.09-j*.038;
    face([p(.01,y,-.003),p(.123,y,-.003),p(.123,y-.006,-.003),p(.01,y-.006,-.003)],0x759197,[0,0,1],30);
  }
  const check=(a,b)=>face([p(...a,-.005),p(...b,-.005),p(b[0],b[1]-.02,-.005),p(a[0],a[1]-.02,-.005)],red,[0,0,1],30);
  check([-.145,.107],[-.094,.067]);check([-.094,.067],[-.028,.178]);
}

// The crooks still point up. The fabric underneath hangs inside out.
function umbrella({face,line},col,tilt){
  const p=(u,h,v)=>[u*cos(tilt)+h*sin(tilt),h*cos(tilt)-u*sin(tilt),v];
  const rib=(t,s)=>{
    const a=pi*t/4,w=.612*s*(1-.06*(t%1));
    return p(w*sin(a),-.29+.279*s*s-(t%1)*.084*s,w*cos(a));
  };
  for(let j=0;j<16;j++){
    const t=j/2,u=t+.5;
    const c=tint(col,j%2?.93:1.08);
    for(const s of [-1,1]){
      face([p(0,-.29,0),rib(t,.57),rib(u,.57)],c,[0,s,0]);
      face([rib(t,.57),rib(t,1),rib(u,1),rib(u,.57)],c,[0,s,0]);
    }
    if(!(j%2)){
      line(rib(t,1),p(0,-.29,0),.009,iron,steel);
      line(rib(t,.57),p(0,.09,0),.009,bronze,steel);
    }
  }
  line(p(0,-.376,0),p(0,.495,0),.018,iron,steel);
  for(let i=0;i<7;i++){
    const hook=t=>p(.077*(1-cos(t*pi/7)),.495+.077*sin(t*pi/7),0);
    line(hook(i),hook(i+1),.029,0x7e472c);
  }
}

// An upright piano fills the existing lintel. The keys and pedal case are
// only a few centimetres deep, above the full opening of the slide.
function piano({pane,text}){
  pane(0,1.73,-.006,9.99,3.459,0x573b2d);
  pane(0,1.865,-.012,9.82,2.978,0x2c2924);
  pane(0,2.431,-.017,9.591,1.635,0x785038);
  pane(0,2.431,-.022,9.455,1.549,0x3c3029);
  for(const d of [-1,1])pane(d*4.608,2.44,-.03,.013,1.31,bronze);
  text('少 年 宫',0,1.927,-.03,1.415,.276,0xd6b47a);
  pane(0,1.472,-.03,9.816,.047,bronze);
  pane(0,.34,-.03,9.886,.095,0x5b3a2c);
  for(let j=0;j<52;j++){
    const w=.184,x=(j-25.5)*w;
    pane(x,.913,-.037,.174,.849,j%4?0xe2d7be:0xddd1b2);
    if(![1,4].includes(j%7)&&j!==51)pane(x+w*.5,1.082,-.046,.101,.559,0x231f1a);
  }
}
// Sheet-metal corner straps and the pale, worn underside belong to the
// wood, not the opening. The lower edge follows the collision clearance.
function strap({pane,face},width,height){
  const w=width/2;
  pane(0,.079,-.006,width,.126,0x593623);
  pane(0,.044,-.013,width,.063,0xe6cca2);
  for(const side of [-1,1]){
    const x=side*(w-.214);
    pane(x,height/2,-.011,.259,height-.024,0x4c4940,steel);
    pane(x,height/2,-.017,.21,height-.032,0x797d6f,steel);
    for(const h of [.153,.389,height-.194]){
      pane(x,h,-.022,.094,.094,iron,steel);
      pane(x,h+.009,-.026,.066,.066,0xbab89d,steel);
    }
    for(const [y,d] of [[.217,.78],[height-.305,.965],[height*.505,.572]]){
      const l=x-.2*side;
      face([[l,y,-.004],[l,y+.046,-.004],[l-side*d,y+.016,-.004]],0xbe9265,[0,0,1]);
    }
  }
}

function schoolBell({face,box,line,pane,text}){
  const cx=-.142,h=1.526;
  const rim=[[.654,-.041],[.689,-.079],[.689,-.223],[.656,-.249],
             [.624,-.256],[.59,-.31],[.438,-.362],[.213,-.402],[.065,-.416]];
  const enamel=[0x6d3024,0x9a2118,0xd3422b,0x873128,0xbc2920,0xcd3826,0xcc3322,0xb52a21];
  const point=(a,r,d)=>[cx+r*sin(a),h+r*cos(a),d];
  const c=[cx,h,0];
  // A dished, rolled steel rim, with worn patches around the striker.
  for(let i=0;i<32;i++){
    const t=i*pi/16,w=(i+1)*pi/16;
    for(let j=0;j<rim.length-1;j++){
      const paint=j===2&&[6,10,11,22].includes(i)?0x98826a:enamel[j];
      face([point(t,...rim[j]),point(w,...rim[j]),point(w,...rim[j+1]),point(t,...rim[j+1])],paint,c,steel);
    }
    face([c,point(t,...rim[0]),point(w,...rim[0])],iron,[cx,h,-.1],steel);
  }
  for(let i=0;i<8;i++){
    const t=i*pi/4,u=t+pi/4;
    face([point(t,.103,-.418),point(u,.103,-.418),point(u,.059,-.44),point(t,.059,-.44)],bronze,c,steel);
    face([[cx,h,-.448],point(u,.061,-.448),point(t,.061,-.448)],iron,c,steel);
  }
  box(cx,1.02,-.069,.393,1.069,.132,iron,steel);
  box(.757,.865,-.129,.458,.557,.251,0x333c39,steel);
  box(.757,.868,-.263,.41,.361,.049,0x555f58,steel);
  for(let i=0;i<4;i++)pane(.757,.78+i*.062,-.291,.31,.035,iron);
  line([.733,1.09,-.189],[.65,1.641,-.186],.041,0xbab69e,steel);
  line([.588,1.641,-.192],[.748,1.641,-.192],.141,0x4b4236,steel);
  line([.535,1.641,-.192],[.588,1.641,-.192],.113,bronze,steel);
  for(const dx of [-1,1]){
    const p=t=>[.741+.067*dx+.151*t,.681+.5*t-.077*sin(pi*t),-.042*(1-t)];
    for(let j=0;j<5;j++)line(p(j/5),p((j+1)/5),.015,iron);
  }
  box(cx,.462,-.092,1.06,.415,.185,0xb58b54);
  pane(cx,.462,-.191,1.002,.368,cream);
  text('上课铃',cx,.464,-.197,.84,.283,0x903325);
  for(const side of [-1,1])pane(cx+side*.455,.481,-.198,.029,.029,iron);
}

function scoreboard({box,line,pane,text,contact}){
  const board=0x275851;
  for(const s of [-1,1]){
    line([s*1.066,.043,-.194],[s*.959,1.073,.023],.063,board,steel);
    line([s*1.066,.043,.318],[s*.959,1.073,.023],.063,board,steel);
    box(s*1.066,.029,.064,.082,.058,.622,iron,steel);
  }
  box(0,1.439,.022,2.313,1.573,.166,board,steel);
  box(0,.631,-.001,2.365,.072,.219,bronze,steel);
  pane(0,1.434,-.071,2.221,1.472,0x193b34);
  for(const s of [-1,1]){
    const x=s*.546;
    pane(x,1.971,-.075,.972,.308,s<0?0xa5352a:0x376477);
    text(s<0?'一班':'二班',x,1.97,-.081,.597,.281,cream);
    box(x,1.223,-.151,.773,.946,.146,0xcaba98);
    pane(x,1.219,-.232,.747,.915,cream);
    text('0',x,1.236,-.239,.709,.927,iron);
    pane(x,1.234,-.244,.754,.01,0x948f80);
    for(const a of [-1,1]){
      const p=t=>[x+.246*a,1.636+.139*sin(pi*t),-.18-.081*cos(pi*t)];
      pane(x+.246*a,1.619,-.243,.068,.067,iron);
      for(let j=0;j<6;j++)line(p(j/6),p((j+1)/6),.022,bronze,steel);
    }
    pane(0,1.219+s*.108,-.085,.076,.079,cream);
  }
  contact(1.03);
}

export function summer({child}){
  const bell=child(bellX,9.19,60.925,east);
  strap(bell,3.25,2.54);
  schoolBell(bell);
  strap(child(134.2,14.19+sillHeight,39.975,west),4.95,2.06);
  strap(child(0,-5.21,70.8),3.3,1.61);
  scoreboard(child(171.46,9+sillHeight,57.07,2.34));
  const rng=random(13571);
  notice(child(3.91,0,5.87,.567));
  calendar(child(33.072,6.252,9.35,west));
  summerDesk(child(2.61,0,3.37,.42,1.12));
  examCard(child(2.61,0,3.37,.42,1.12).child(.166,.753,-.058,.12));
  summerDesk(child(37.47,0,110.2,east+.52,1.16));
  summerDesk(child(39.28,4.5,12.9,west-.6,1.14));
  piano(child(43,7.19,60,east));
  radio(child(6.132,0,6.39,.367,1.14));
  radio(child(27.71,0,116.42,east-.24));
  radio(child(195.68,22.45,86.15,pi,1.26));
  radio(child(210.14,23,61.62,pi,1.27));

  // Mount the fans over the class plaques, clear of the side walls.
  fan(child,-2.56,4.33,21,1.19);
  fan(child,2.47,5.979,35.1,1.33);
  fan(child,-2.49,6.233,72.6,1.412);
  fan(child,2.54,7.267,89.2,1.44);
  fan(child,212.163,24.148,5,5.06,-1,5.06);

  // A few pages lift off each desk. The long, loose arc across the sky
  // stays well above both the broken wind screens and the central lane.
  function pages(n,angle,curve){
    for(let i=0;i<n;i++){
      const [x,y,z,r]=curve(i/(n-1),i);
      const yaw=angle+2.24*(rng()-.5);
      const m=child(x+(rng()-.5)*.56,y+(rng()-.5)*.38,z+(rng()-.5)*.56,yaw,r);
      page(m,(rng()-.5)*.921,(rng()-.5)*2.3);
    }
  }
  pages(16,0,t=>[2.25+sin(t*8)*1.02,2.87+5.6*t,3.54+8.44*t,1+t]);
  pages(31,0,t=>[5.1-16*t,9.63+5.22*t+sin(t*10)*1.45,18+34*t+sin(19*t),1.79+rng()]);
  pages(21,east,t=>[37.8+7.5*t,2.25+14.61*t,109.42+sin(11*t)*.88,1+1.32*t]);
  pages(17,west,t=>[39.9+6.46*t,6.89+sin(t*5)*.077,6.81+t*4.76,.85]);

  // Umbrellas hang over the stands as if the seats had been inverted.
  const colours=[0x4c858b,0xb55b3d,0xeadcbc,0x2e6267,0x9ab6ab];
  for(let i=0;i<10;i++){
    const pos=child(220+rng()*5.5,25.61+rng()*3,100-4.42*i,rng(),1.7+rng()*1.13);
    umbrella(pos,colours[i%5],rng()-.42);
  }
  for(let i=0;i<9;i++){
    // Keep the canopies clear of the upper windows on the west wall.
    const x=Math.max(35.5,35+sin(i*.91)*3.26);
    const pos=child(x,15+i*.57,23+i*4.8,rng(),1.18+rng()*1.49);
    umbrella(pos,colours[(i+2)%5],rng()-.55);
  }
}
