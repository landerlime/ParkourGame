import {solids} from '../level.js';
import {random,tint} from '../geometry.js';
import {galleries} from './mall-atrium.js';
import {brokenEscalator} from './escalator.js';

import {PI,north,south,east,west,both,paper,iron,red,brass,flat,metal,glass,screen,luminous,print,boxLight,fluoro,sin,cos,clock} from './fittings.js';
// Department store. The clock and fountain face the atrium landings;
// shallow shop fittings line the original collision walls.
const brown=0x723e2f,stone=0xc4b395,dark=0x272d2c,enamel=0x386667;
function sign({box,pane,text,light},name,ink=red,lit=true,w=4,h=.9){
  const d=Math.min(.173,h*.155);
  box(0,0,-d/2,w,h,d,0x78513c,metal);
  pane(0,0,-d-.005,w-.058,h-.058,brass,metal);
  pane(0,0,-d-.012,w-.107,h-.11,ink,lit?boxLight:flat);
  text(name,0,.006,-d-.021,Math.min(w*.895,h*name.length*.917),h*.75,0xffefbe,lit?luminous:print);
  if(lit)light(0,-h*.58,-.59,.79);
}
function suspended(m,name){
  const {box,child}=m;
  const color=name==='千禧百货'?0x902922:enamel;
  sign(m,name,color,true,4.06,1.06);
  sign(child(0,0,-.164,PI),name,color,true,4.06,1.06);
  for(const s of both)box(s*1.54,1.88,-.085,.032,2.74,.032,iron,metal);
}

function fixture({box,light}){
  for(const v of both)box(0,-.108,v*.71,.036,.216,.036,iron,metal);
  box(0,-.248,0,.524,.131,1.86,0x8e8575,metal);
  box(0,-.322,0,.44,.034,1.827,0xc2c9b0);
  for(const s of both)box(s*.127,-.36,0,.074,.056,1.772,0xd5f0e1,fluoro);
  light(0,-.5,0,2.3,2.2,0xe3f2ce);
}

function pot({box,line,face,contact,rng}){
  box(0,.044,0,.688,.088,.688,0x8d5131);
  box(0,.296,0,.559,.428,.559,0xa36137);
  box(0,.537,0,.65,.072,.65,0xbc8158);
  box(0,.579,0,.564,.019,.564,0x564b36);
  for(let i=0;i<16;i++){
    const a=i*1.688,dx=cos(a),dz=sin(a),h=1+rng()*.75,r=.27+rng()*.39;
    const leaf=(t,side)=>[dx*r*t+dz*side, .525+h*t-.7*t*t, dz*r*t-dx*side];
    line(leaf(0,0),leaf(.55,0),.018,0x597039);
    const c=tint(i%2?0x546838:0x365541,.95+rng()*.49);
    const points=[leaf(.27,0),leaf(.6,.098),leaf(1.18,0),leaf(.6,-.098)],crease=leaf(.56,0);
    crease[1]+=.091;
    for(let j=0;j<4;j++){
      const tri=[points[j],points[(j+1)%4],crease];
      face(tri,c,[0,0,0]);face(tri,tint(c,.69),[0,3,0]);
    }
  }
  contact(.54);
}

function television({box,pane,light,contact},on=true){
  box(0,.406,0,.997,.726,.709,0x41372e);
  for(const s of both)box(.341*s,.037,0,.146,.074,.53,dark);
  box(0,.421,-.32,1.049,.728,.238,0x302d28);
  pane(-.088,.44,-.443,.782,.621,0x69655a,metal);
  pane(-.088,.44,-.448,.742,.594,0x1c1c19);
  pane(-.088,.44,-.452,.694,.552,on?0x829faa:0x2a3030,on?screen:glass);
  for(const u of [.334,.457])box(u,.573,-.454,.076,.076,.073,0x645c4e,metal);
  for(let i=0;i<8;i++)pane(.39,.18+i*.032,-.447,.173,.011,0x716b5e);
  pane(.343,.689,-.45,.034,.018,red,on?luminous:flat);
  if(on)light(-.09,.44,-.73,1.12,1.26,0x8de5e9);
  contact(.63);
}

function shop({box,pane,light,rng,text},name,index,daylight){
  const trim=index%2?brown:enamel,closed=index%4===3;
  // Interior facade, 5.4 m wide. The dark shadow line behind the bronze
  // trim separates rail, counter and picture window even at grazing angles.
  pane(0,1.61,-.012,5.36,3.18,closed?0xb2a78d:0x172f30,closed?metal:glass);
  box(0,.106,-.078,5.41,.212,.156,dark,metal);
  box(0,3.02,-.094,5.42,.45,.19,trim);
  box(0,3.24,-.179,5.42,.024,.047,brass,metal);
  box(0,2.807,-.196,5.42,.026,.035,0xf5d97e,closed?metal:luminous);
  text(name,0,3.02,-.198,2.97,.414,paper,closed?print:luminous);
  box(-2.67,3.51,-.135,.216,7.01,.276,0x9b967e,metal);
  for(const y of [.28,3.45,5.96,6.39])box(-2.672,y,-.145,.269,.092,.291,brass,metal);
  for(let j=0;j<3;j++){
    const u=-1.69+j*1.69;
    pane(u,4.754,-.04,1.61,2.37,trim,metal);
    pane(u,4.754,-.049,1.527,2.282,0x30403d,daylight?44:glass);
    box(u,4.246,-.074,1.55,.052,.069,iron,metal);
    box(u+.49,4.003,-.111,.084,.145,.069,brass,metal);
  }
  if(daylight)light(0,4.78,-.61,1.74,2.58,0xafdee5);
  if(closed){
    for(let j=0;j<22;j++)pane(0,.42+j*.105,-.031,5.31,.015,0x635e54);
    box(0,.292,-.088,5.26,.135,.116,iron,metal);
    pane(-.51,1.653,-.05,1.17,.493,paper);
    text('暂停营业',-.51,1.653,-.059,.937,.228,red);
    return;
  }
  for(const s of both){
    box(1.591*s,1.438,-.138,.033,2.48,.036,brass,metal);
    pane(2.084*s,1.899,-.031,.76,1.61,tint(trim,1.19));
    pane(2.084*s,1.899,-.041,.683,1.478,stone);
    pane(2.084*s,1.971,-.051,.59,1.146,index%3===1?0xc69275:0x68847d);
    const copy=s>0?'新品上市':'优惠酬宾';
    for(let i=0;i<copy.length;i++)text(copy[i],2.084*s,2.34-i*.242,-.062,.215,.217,paper);
    pane(2.084*s,1.398,-.061,.4,.016,brass);
    pane(2.084*s,1.234,-.061,.465,.073,iron);
  }
  for(let j=0;j<3;j++){
    const h=1.121+j*.566;
    box(0,h,-.117,3.18,.049,.214,brass,metal);
    if(index%3===1||j===2)pane(0,h-.036,-.212,3.05,.015,0xcaddbc,38);
    const appliances=name==='家用电器'||name==='老式相机';
    const stacked=name==='床上用品'||name==='绸缎布匹'||name==='皮鞋皮具';
    const n=appliances?4:stacked?5:7;
    for(let i=0;i<n;i++){
      if(rng()<.31)continue;
      const u=((i+.5)/n-.5)*2.98,dy=.13+rng()*.238,c=[0xb6986d,0xb8694f,0x9eabad,0x778472,0xd4c1ad][(index+i+j)%5];
      if((i+j)%2===0){
        pane(u,h,-.23,.13,.061,paper);
        pane(u,h+.011,-.232,.089,.009,red);
      }
      if(appliances){
        box(u,h+.215,-.099,.534,.371,.218,dark);
        pane(u,h+.216,-.211,.502,.333,c);
        pane(u-.056,h+.216,-.218,.336,.277,0x232725);
        pane(u-.056,h+.216,-.229,.286,.228,0x4c5652,i===1&&j===1?screen:glass);
        for(const s of both)pane(u+.184,h+.22+.068*s,-.22,.064,.067,iron);
      }else if(stacked){
        for(let k=0;k<=1+(i+j)%3;k++){
          box(u,h+.075+k*.107,-.119,.491,.097,.229,tint(c,1.24-k*.173));
          pane(u+.083,h+.075+k*.107,-.241,.078,.076,paper);
        }
      }else{
        box(u,h+.025+dy/2,-.082,.193,dy,.126,c);
        pane(u,h+.019+.49*dy,-.152,.15,.056,paper);
        box(u,h+.05+dy,-.082,.121,.045,.108,brass,metal);
      }
    }
  }
  box(0,.584,-.167,5.144,.779,.317,trim);
  box(0,.978,-.189,5.177,.055,.389,brass,metal);
  for(let i=0;i<5;i++){
    const u=(i-2)*1.009;
    pane(u,.551,-.332,.958,.533,0xb69d79,metal);
    pane(u,.551,-.338,.918,.493,tint(trim,1.33));
  }
  light(0,2.59,-.61,1.4);
}

// Slightly tarnished glass counters on the landing islands.
function cabinet({box,pane},w){
  pane(0,-.669,-.013,w-.04,1.309,0x493e34);
  pane(0,-.529,-.017,w-.124,.867,0x79a8ae,glass);
  for(const s of both)box(s*(w/2-.063),-.51,-.035,.057,.947,.06,brass,metal);
  for(const h of [-.07,-.979,-1.158])box(0,h,-.036,w,.042,.068,brass,metal);
  for(let j=0;j<6;j++)pane(w*((j+.5)/6-.5),-.693,-.025,w*.076,.221,0xb79567);
}

function basin({face,child,line}){
  const point=(r,h,i)=>[r*cos(PI*i/24),h,r*sin(PI*i/24)];
  for(const [r,y,h] of [[16.97,.03,.79],[8,.02,.56],[4.69,.05,3.6],[6.4,3.62,1.24],[2.31,4.83,3.08],[3.8,7.89,.978],[.98,8.86,3.29]]){
    for(let i=0;i<48;i++){
      const [a,b,c,d]=[point(r,y,i),point(r,y,i+1),point(r,h+y,i+1),point(r,h+y,i)];
      face([a,b,c,d],i%2?0x738884:0x637a73,[0,y,0],metal);
      face([d,c,point(r-.4,h+y,i+1),point(r-.4,h+y,i)],stone,[0,y,0]);
      face([point(r-.4,h+y,i),point(r-.4,h+y,i+1),point(r-.4,y,i+1),point(r-.4,y,i)],enamel,point(r+1,y,i));
      if(r<10)face([point(r-.4,h+y,i),point(r-.4,h+y,i+1),[0,y+h,0]],0x445854,[0,y,0]);
    }
  }
  for(let i=0;i<24;i++){
    line(point(13.5,0,2*i),point(12.9,1.83,2*i),.125,brass,metal);
    if(i%3===0)pot(child(...point(18.63,.02,2*i),0,2.58));
  }
}

function gateShops({child}){
  const labels={
    beauty:['美容化妆',south],clocks:['钟表维修',east],staff:['内部通道',south],
    basement:['纪念品',west],stationery:['文体用品',west],inspector:['存包处',north],
    lamp:['音像天地',north],video:['磁带专柜',north],ticket:['售票处',west]
  };
  for(const s of solids){
    if(!s.id.startsWith('mall-gate-'))continue;
    const [name,yaw]=labels[s.id.slice(10)];
    const alongX=s.width>s.depth,w=alongX?s.width:s.depth;
    const m=child(s.x-sin(yaw)*(alongX?s.depth:s.width)*.5,s.base,s.z-cos(yaw)*(alongX?s.depth:s.width)*.5,yaw);
    sign(m.child(0,3.72,0),name,brown,true,w,.875);
    for(const r of both)m.box((w-.097)*.5*r,1.661,-.071,.101,3.34,.148,brass,metal);
    m.box(0,.091,-.072,w,.173,.144,dark,metal);
    m.box(0,.141,-.157,w,.043,.023,stone,metal);
    m.pane(0,1.267,-.015,1.3,.48,paper);
    m.text('暂停营业',0,1.267,-.023,1.106,.302,0x8f2a22);
  }
}

function atria({child}){
  // The four-faced clock is visible from both bridge elevations.
  const hub=child(48,-8,-16);
  for(const side of both)for(const j of both)hub.box(side*4,9,j*4,1.08,18,1.08,brown,metal);
  hub.box(0,10,0,7.4,20,7.4,enamel);
  for(const h of [.82,9.4,16.56,30.8])hub.box(0,h,0,14.1,.746,14.1,0xbb9a65,metal);
  hub.box(0,23.7,0,13.43,13.64,13.43,0x987042,metal);
  for(let i=0;i<4;i++){
    const a=hub.child(0,0,0,i*east);
    a.pane(0,23.7,-6.741,12.72,13,0x653b2d);
    clock(a.child(0,23.7,-7.55,0,6.24),true);
    sign(a.child(0,15.58,-3.72),'千禧百货',red,true,7.56,1.66);
    for(const r of both)a.box(r*2.626,8.5,-3.9,.22,12.2,.198,brass,metal);
  }
  for(const s of both)for(const v of both){
    hub.box(s*6.4,35.23,v*6.4,.193,8.49,.194,iron,metal);
    hub.box(s*6.4,23.7,v*6.4,.36,13.42,.36,brass,metal);
  }
  basin(child(136,-8,-112,0,.65));
  // Enamel floor markers and sale banners give a human scale to the
  // repeated galleries. Only a few bulbs are still lit below the clock.
  for(const [x,z,yaw] of [[17,-39,north],[81,8,south],[122,-145,north],[155,-87,south]]){
    const pier=child(x,0,z,yaw);
    for(let j=0;j<7;j++){
      const h=7.4-6.8*j;
      const m=pier.child(0,h,-.59);
      m.box(0,0,-.08,1.49,2,.16,brass,metal);
      m.pane(0,0,-.166,1.384,1.9,j%3===0?0x862e25:0x205150,boxLight);
      m.text(String(12-j)+'F',0,.11,-.179,1.26,.914,paper,luminous);
      m.pane(0,-.49,-.18,.99,.031,0xffefbd,luminous);
      m.pane(0,-.61,-.18,.99,.016,0xffefbd,luminous);
    }
  }
  for(const [x,z,yaw,y,copy] of [[28,-37,north,13,'迎春特卖'],[36,5,south,16,'千禧百货'],
      [125,-90,west,15,'换季清仓'],[154,-141,east,12,'周年店庆']]){
    const m=child(x,y,z,yaw);
    const h=31.5-y-5;
    for(const r of both)m.box(r*1.26,5+h/2,0,.041,h,.041,iron,metal);
    for(const j of both)m.box(0,j*5,0,3.38,.127,.129,brass,metal);
    m.box(0,0,0,3.03,10,.082,0x912e2a);
    for(const side of [0,PI]){
      const a=m.child(0,0,0,side);
      for(const r of both)a.pane(r*1.38,0,-.05,.032,9.97,brass);
      [...copy].forEach((v,i)=>a.text(v,0,3.2-2.08*i,-.058,1.8,1.84,0xffe7ac));
      a.pane(0,-4.38,-.06,2.41,.042,paper);
    }
  }
  for(const [x,z,h] of [[17,-51,-1.2],[40,-51,-1.2],[63,-51,-1.2],[82,-23,-1.2],
      [37,15,-1.2],[66,15,-1.2],[107,-114,5.6],[107,-146,5.6],[162,-128,5.6],
      [139,-161,5.6],[134,-82,5.6]])pot(child(x,h,z,0,2.1));
}

export function store(m){
  const {child}=m;
  const brands=['手表修理','香水专柜','文具礼品','本地特产','老式相机','绸缎布匹','皮鞋皮具','家居用品','首饰加工','床上用品','家用电器','毛巾百货'];
  for(const s of both)for(let i=0;i<12;i++){
    const j=s>0?i:11-i;
    shop(child(s*3.483,0,3.091-5.451*i,east*s),brands[j],j,s<0&&i%5!==3);
  }
  for(const [x,z,w,y,yaw] of [[0,-15.5,2.42,0,south],[-.57,-42.8,2.66,0,south],[.5,-51.5,2.45,0,south],
      [83.25,-63.5,2.2,0,east],[112,-65,3.8,0,east],[131.5,-176,2.6,14,west],[93,-163.32,2.6,14,north],[76.5,28,2.6,14,west]])
    cabinet(child(x,y,z,yaw),w);
  gateShops(m);
  atria(m);
  pot(child(2.36,0,-3.4,0,1.12));
  // A hand-lettered price board and the same concession at the last door.
  const matinee=child(-2.46,0,-4.85,south-.27);
  for(const s of both){
    matinee.box(.59*s,.86,0,.05,1.72,.04,brown);
    matinee.box(.59*s,.043,0,.21,.086,.56,brass);
  }
  matinee.box(0,1.18,0,1.42,1.07,.081,brown);
  matinee.pane(0,1.18,-.05,1.35,1,paper);
  matinee.pane(0,1.46,-.058,1.35,.42,red);
  matinee.text('少儿专场',0,1.46,-.067,1.18,.24,paper);
  matinee.text('儿童票 一角',0,.97,-.064,1.19,.19,brown);
  matinee.contact(.79,.43);
  sign(child(22.64,17.53,11.03,south),'少儿专场',enamel,true,1.98,.45);
  television(child(7.7,0,-68.99,east+.32,1.36),false);
  pot(child(130.72,0,-63.23,0,1.04));
  pot(child(172.92,18,-114.2));
  television(child(169.4,18,-178.7,west-.38));
  pot(child(90.22,14,-121.85));
  television(child(87.77,14,30.56,west+.35,1.51));
  // Printed product marquees on the two central baffles.
  for(const [x,y,z,yaw] of [[175.67,18,-133.5,south],[93.33,14,-90.5,north]]){
    const m=child(x,y,z,yaw);
    m.pane(0,3.4,-.034,2.493,6.63,0x753a2b,boxLight);
    [...'季末特卖'].forEach((glyph,i)=>m.text(glyph,0,5.563-i*1.481,-.043,1.25,1.28,paper,luminous));
  }
  // Period CRT sets on the ticket pedestals, then a wall of off-air sets.
  for(const x of [48.1,39.7]){
    const m=child(x,14,28,west);
    m.pane(0,-.72,-.016,1.744,1.437,iron);
    m.pane(0,-.72,-.023,1.618,1.247,0x576665,screen);
  }
  for(let i=-3;i<=3;i++)for(let j=0;j<4;j++){
    television(child(20+i*1.13,14+.822*j,11.69,south,1.05),(i+3*j)%4!==1);
  }
  sign(child(20,18.41,11.04,south),'录像放映厅',red,true,7.28,1.302);
  for(let i=0;i<6;i++)for(const side of both){
    const t=child(20+side*3.773,14,12.41+i*.941,south);
    t.box(0,2.12,0,.27,4.24,.343,brown);
    t.box(0,2.12,.33,.39,4.24,.342,0x8a2b24);
  }
}
export function prop(m,kind,value,x){
  if(kind==='sign'){
    if(['千禧百货','顾客至上'].includes(value)&&x===0)suspended(m,value);
    else sign(m,value,value==='录像厅'?red:enamel);
  }else if(kind==='light')fixture(m);
  else if(kind==='tv')television(m);
  else if(kind==='pot')pot(m);
}

export function surroundings(b,atlas,glare){
  const rng=random(2001);
  const box=(x,y,z,w,h,d,c,k=35)=>b.box(x,y,z,w,h,d,c,k);
  const tile=0xc8bb9f,bronze=0x956b46,stone=0xb0a995;
  // Two interlocked halls. The roof is open over each atrium, with real
  // solar occlusion from the trusses. It never caps the traversable gaps.
  function hall(x0,x1,z0,z1,ax,bx,az,bz){
    const slab=(u,v,s,t,y,h,c,k)=>box((u+v)/2,y,(s+t)/2,v-u,h,t-s,c,k);
    slab(x0,ax,z0,z1,32,1.2,tile,45);slab(bx,x1,z0,z1,32,1.2,tile,45);
    slab(ax,bx,z0,az,32,1.2,tile,45);slab(ax,bx,bz,z1,32,1.2,tile,45);
    for(let i=0;i<=10;i++){
      const u=ax+(bx-ax)*i/10,v=az+(bz-az)*i/10;
      box(u,32.35,(az+bz)/2,.31,.86,bz-az,0x564e46,36);
      box((ax+bx)/2,32.96,v,bx-ax,.37,.19,0x695d51,36);
      if(i%2===0)for(const z of [az,bz])b.beam([u,26,z],[u,32,z+(z===az?6:-6)],.22,.18,bronze,36);
    }
    for(const anchor of [ax,bx])for(const z of [az,bz]){
      // Keep a clear view of both clock faces on the upper return.
      const x=ax===30?(anchor===ax?17:81):anchor;
      box(x,-29,z,1.13,122,1.13,stone,45);
      for(let j=0;j<6;j++)box(x,-1+j*6,z,1.6,.41,1.6,bronze,36);
      if(x!==anchor)b.beam([x,27,z],[anchor,31.74,z],.71,.61,stone,45);
    }
    for(let i=0;i<13;i++){
      const x=ax+1+(bx-ax-2)*rng(),z=az+1+(bz-az-2)*rng(),h=17+13*rng();
      if(ax===30 && (Math.abs(x-48)<9&&Math.abs(z+16)<9||h<23.7))continue;
      box(x,(h+32)/2,z,.032,32-h,.032,0x776651);
      box(x,h,z,.54,1.37,.54,i%3?0xb68a56:0x7c372c,38);
      glare(x,h,z,1.76,0xb17942);
    }
  }
  hall(-17,117,-78,43,30,66,-39,8);
  hall(76,197,-192,-78,122,155,-145,-87);
  // The ascending flight turns south through the seam between both atria.
  // Run the gallery around that elbow, keeping the full crossing open.
  for(const x of [121,193])box(x,32,-63,8,1.2,30,tile,45);
  for(const z of [-52,-74])box(157,32,z,64,1.2,8,tile,45);
  for(let i=0;i<=16;i++)box(125+4*i,32.2,-63,.22,.6,14,bronze,36);
  for(const z of [-58,-63,-68])box(157,32.7,z,64,.5,.2,bronze,36);
  galleries(b);
  for(const s of solids){
    if(s.slope&&s.skin==='metal')brokenEscalator(b,s);
    // Cantilevered display islands have a narrower stone pier and a
    // brass reveal. Keep the frame under the existing collision slab.
    if(s.skin==='marble'&&Math.abs(s.top-s.base-4.8)<.01){
      const {x,z,width:w,depth:d,base:y}=s;
      box(x,y+.13,z,w+.04,.22,d+.04,bronze,36);
      box(x,y-.13,z,w*.92,.3,d*.92,0x22353c,36);
      box(x,y-1.72,z,w*.62,2.9,d*.62,stone,45);
      box(x,y-3.2,z,w*.71,.21,d*.71,bronze,36);
      const cross=d>w;
      const length=cross?d:w;
      for(const r of [-1,1]){
        const offset=length*.24*r;
        box(x+(cross?0:offset),y-44,z+(cross?offset:0),.3,82,.3,0x476465,36);
      }
    }
    if(s.id.startsWith('mall-sky-')||s.id==='music'||s.id==='headphones'||s.id==='stereo'){
      for(const z of [s.z0+.21,s.z1-.21])box(s.x,(s.top+31.4)/2,z,.076,31.4-s.top,.076,bronze,36);
    }
  }
  // Trim around the exposed lower edge of the entrance shop windows.
  for(const s of [-1,1]){
    box(s*3.76,-.99,-27.1,.67,.18,65.6,bronze,36);
    box(s*3.52,-1.13,-27.1,.15,.072,65.6,0x76a7a5,38);
    for(let i=0;i<6;i++){
      const z=-6.6-i*10.9;
      box(s*3.89,-2.3,z,.48,2.48,.48,stone,45);
      b.beam([s*3.89,-3.54,z],[s*6.16,-7.95,z],.42,.42,stone,45);
      box(s*3.89,-3.44,z,.55,.21,.55,bronze,36);
    }
  }
}

