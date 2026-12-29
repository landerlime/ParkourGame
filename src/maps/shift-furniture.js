import {both,metal,screen,luminous,paper,red,iron,PI,sin,cos} from './fittings.js';

const charcoal=0x323332,plastic=0xd8d2bc,edge=0x837f72,trim=0x5b574d;
const folder=[0x5a7974,0x813e31,0x50627a,0xbb8543,0x525152];
function binders(m,n){
  m.contact(.291,.35);
  for(let i=0;i<n;i++){
    const t=m.child((i-n*.5)*.077,0,.014*m.rng());
    const c=folder[Math.floor(m.rng()*folder.length)],h=.29+.044*m.rng();
    t.box(0,h/2,0,.074,h,.244,c);
    t.pane(0,h*.65,-.123,.047,.143,plastic);
    t.pane(0,h*.22,-.124,.031,.033,charcoal);
    t.pane(0,h*.72,-.125,.035,.008,trim);
  }
}
function files(m){
  m.contact(.212,.32);
  for(let i=0;i<4;i++){
    const t=m.child(m.rng()*.065,.018+i*.036,0,.32*m.rng()-.16);
    t.box(0,0,0,.308,.033,.237,paper);
    t.box(0,.016,0,.322,.004,.243,i%2?0xbc8554:0x82a09b);
    t.box(-.106,.02,-.09,.046,.003,.082,plastic);
  }
}

// Beige CRT with a deep rear housing, disk drive, green standby lamp
// and a few notes tucked under the frame.
function terminal(m,on,i){
  m.contact(.321,.35);
  m.box(0,.061,.034,.534,.122,.405,plastic);
  m.pane(-.12,.064,-.17,.179,.018,iron);
  m.pane(.209,.059,-.17,.033,.033,trim);
  m.box(0,.156,0,.249,.068,.246,edge);
  m.box(0,.39,.09,.371,.33,.281,plastic);
  m.box(0,.388,-.107,.494,.417,.174,plastic);
  m.pane(0,.401,-.195,.424,.325,edge);
  m.pane(0,.401,-.198,.405,.307,0x192426);
  m.pane(0,.401,-.201,.391,.296,on?(i%3?0x72d1a4:0x7eb7ed):0x233439,on?screen:37);
  m.pane(.181,.221,-.196,.019,.009,on?0x9dff79:0xf99437,luminous);
  m.pane(-.158,.222,-.196,.065,.013,trim);
  for(let k=0;k<6;k++)m.box(0,.518,k*.022,.378,.009,.009,trim);
  if(i%3){
    m.pane(-.21,.264,-.205,.078,.082,0xffe675);
    for(const j of [0,1,2])m.pane(-.217,.28-.014*j,-.208,.036+.014*m.rng(),.004,trim);
  }
  const keys=m.child(.007,0,-.301);
  keys.box(0,.018,0,.493,.034,.147,plastic);
  keys.box(0,.037,0,.471,.007,.132,trim);
  for(let j=0;j<5;j++)for(const x of [-.074,.136,.199])
    keys.box(x,.043,.026*(j-2),x<0?.315:.051,.011,.022,j===4?0xada998:plastic);
  keys.box(.364,.006,.009,.184,.008,.194,0x465964);
  keys.box(.36,.028,.006,.064,.044,.093,plastic);
  if(on)m.light(0,.35,-.27,.21,.33,0x79c8bc);
}

export function chair(m,color=0x43585a){
  m.contact(.53,.43);
  m.box(0,.236,0,.094,.383,.093,charcoal,metal);
  m.box(0,.435,0,.542,.099,.525,color);
  m.box(0,.386,0,.483,.038,.445,charcoal);
  m.box(0,.625,-.266,.104,.562,.054,charcoal);
  m.box(0,.865,-.262,.495,.417,.082,charcoal);
  m.box(0,.87,-.219,.49,.385,.074,color);
  for(const s of both){
    m.box(.262*s,.532,0,.042,.237,.064,charcoal);
    m.box(.262*s,.663,0,.061,.044,.298,charcoal);
  }
  for(let i=0;i<5;i++){
    const arm=m.child(0,0,0,i*PI*.4);
    arm.box(0,.097,.162,.051,.051,.326,charcoal);
    arm.box(0,.048,.306,.077,.096,.069,charcoal);
  }
}

// A child's sketch following the red pinwheel from summer into adulthood.
function sketch(m){
  m.pane(0,0,.002,.45,.326,0xb9b09b);
  m.pane(0,0,0,.44,.318,0xfff4d5);
  m.pane(.074,-.057,-.004,.172,.121,0xe1a653);
  m.pane(.104,-.089,-.007,.038,.056,0x616653);
  m.pane(.044,-.05,-.007,.041,.042,0x8eb7c9);
  m.face([[-.035,.004,-.006],[.081,.114,-.006],[.186,.004,-.006]],red,[0,0,1]);
  for(let i=0;i<4;i++){
    const a=.22+i*PI/2,x=.063*cos(a),y=.063*sin(a);
    m.face([[-.12,.022,-.012],[x-.12,y+.022,-.012],[x-y-.12,y+x+.022,-.012]],0xd53823,[0,0,1]);
  }
  m.box(-.12,-.051,-.007,.006,.144,.006,iron);
  m.box(0,.14,-.009,.022,.023,.013,red);
  for(let j=0;j<22;j++)m.pane((j-10.5)*.019,-.12+m.rng()*.013,-.014,.016,.015+m.rng()*.018,0x7d9963);
}
function deskClock(m){
  m.contact(.202,.32);
  m.box(0,.08,0,.4,.16,.149,0x565148);
  m.pane(0,.089,-.076,.369,.113,0x281d18);
  m.text('23:58',0,.089,-.079,.321,.105,0xffac56);
  m.light(0,.08,-.15,.23,.21,0xf88b46);
}
export function cubicle(m,side,i){
  // The divider, return, pedestal and worktop are solid route geometry.
  m.box(0,.614,.473,3.35,.058,.123,trim,metal);
  m.box(side*1.60,.615,-.502,.125,.058,1.91,trim,metal);
  for(const s of both)m.box(s*1.634,-.08,.471,.063,1.364,.119,edge,metal);
  m.box(side*1.6,-.08,-1.399,.124,1.36,.052,edge,metal);
  m.box(0,-.032,-.412,2.817,.066,.033,0x956334,38);
  m.box(-side*1.29,-.42,0,.055,.68,.757,edge);
  for(let j=0;j<3;j++){
    m.pane(side,-.137-j*.206,-.374,.477,.192,0xbab5a3);
    m.box(side,-.082-j*.206,-.389,.194,.026,.034,trim,metal);
  }
  terminal(m.child(.037*side,0,.086,-.076*side),i%3===2||side<0&&i===1,i);
  if(i%3!==1)binders(m.child(side*.997,0,.237),4+i%3);
  if(i%2!==0||side===-1)files(m.child(-side*.934,0,-.038,-side*.09));
  else files(m.child(.72,0,-.071,.086));
  for(let j=0;j<2;j++){
    const x=side*(.57+j*.287);
    m.pane(x,.408,.415,.227,.286,j===1?paper:0xd5e2d7);
    m.pane(x,.526,.413,.026,.023,red);
    for(let l=0;l<5;l++)m.pane(x,.484-l*.026,.411,.17-l*.007,.005,edge);
  }
  const plaque=m.child(-side*1.302,.454,.394);
  plaque.box(0,0,0,.526,.195,.039,0x3b423e);
  plaque.text('26'+String(i*2+(side>0?2:1)).padStart(2,'0'),0,0,-.023,.381,.146,0xffe9b4);
  if(i===2&&side===1){
    sketch(m.child(-.764,.352,.392));
    deskClock(m.child(-.774,0,.174,-.148));
  }else if(i%2===1)deskClock(m.child(-side*.577,0,.214,-side*.06));
  chair(m.child(side*(m.rng()-.4)*.4,-.76,-1.07,(m.rng()-.56)*.85),i%3?0x435957:0x874c37);
}

export function obstacle(m,width,depth){
  const meeting=depth>3;
  m.box(0,-.066,0,width+.012,.079,depth+.013,0x8b5d3c,38);
  if(meeting){
    // The missing floor exposes the two long trestles and the storey below.
    for(const s of both){
      m.box(s*1.42,-3.336,0,.129,5.04,depth-.17,0x473527,38);
      for(let j=-3;j<=3;j++){
        const place=m.child(s*1.11,0,j*1.208,-s*PI/2);
        place.box(0,.006,0,.67,.01,.453,0x46514d);
        place.box(0,.014,0,.423,.007,.272,paper);
        place.box(.237,.02,0,.022,.026,.209,0x292d32);
        place.box(-.266,.085,.172,.071,.17,.074,0xcdd3bf,37);
      }
    }
    m.box(0,.007,0,.51,.013,depth-.09,0x834134);
    return;
  }
  m.box(0,-.378,.229,width-.29,.531,.059,0x895e40,38);
  m.box(0,-.538,.194,width-.39,.023,.014,0xcca167,metal);
  m.box(0,-.176,.192,width-.39,.023,.016,0xc49a64,metal);
  for(const s of both){
    const t=m.child(s*(width/2-.335),0,.052,s*.072);
    if(s<0)files(t);
    else binders(t,4);
    m.child(s*width*.22,-.82,0).contact(.82,.34);
  }
  if(width>4)m.text('接 待 处',0,-.357,.188,1.05,.261,0xf8d494);
}

export function filing(m,width,height){
  // Single planes for recessed drawer fronts and the inset label holders.
  const cols=Math.round(width/.82),rows=Math.round(height/.495);
  const w=width/cols,h=(height-.1)/rows;
  m.pane(0,height*.5,-.004,width-.018,height-.02,0x494940);
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const t=m.child((i+.5)*w-width*.5,(j+.5)*h+.073,-.008);
    t.pane(0,0,0,w-.012,h-.014,(i+j)%3?0xbab7a6:0xc4beab);
    t.pane(0,.068,-.003,.271,.107,0x656156);
    t.pane(0,.068,-.006,.249,.088,paper);
    t.pane(-.021,.072,-.009,.147,.01,0x847968);
    t.box(0,-.048,-.022,.173,.041,.041,0x6d6b62,metal);
  }
}

export function copier(m){
  m.box(0,.169,0,.874,.338,.633,plastic);
  m.box(0,.358,0,.89,.057,.646,trim);
  m.box(0,.424,.04,.864,.09,.532,plastic);
  m.box(.154,.516,.051,.482,.108,.399,edge);
  m.box(.154,.576,.051,.51,.044,.396,plastic);
  m.box(.16,.608,.05,.313,.018,.224,paper);
  m.box(-.137,.227,-.348,.435,.151,.102,trim);
  m.pane(-.21,.236,-.402,.213,.083,0x7daea0,luminous);
  for(let i=0;i<3;i++)m.pane(i*.038,.232,-.405,.021,.023,i===1?red:paper);
  m.box(.09,.07,-.321,.607,.083,.034,charcoal);
  m.box(.09,.044,-.387,.371,.032,.175,paper);
}
