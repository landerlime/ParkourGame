export const maps=[
  {id:'strand',style:'pool',theme:'离岸',number:'壹',
    goal:'跳进海面上的红色水池',
    tip:'沿长池绕过北岸，折向西侧水道。踩上有泳池摆件的平台，落水后回到最后解锁的复活点。',
    hero:[-1.08,2.2,13.2,.025,-.044,68],
    marks:[[0,'出发台'],[1,'红池']]},
  {id:'nap',theme:'午睡',number:'贰',
    goal:'最后一次放学，从露天教室飞向校门',tip:'每段都可以换跑法。踩上安全台保存进度，挂着班牌的墙会挡住去路，提前换边。',
    hero:[.45,1.94,.25,.009,.056,68],
    hints:[
      '沿中线可以三跳过操场。想抢速度就跑到左侧第一面墙再起跳，在一班前蹬向右墙，接完两块断墙后在二班前蹬回左墙。',
      '从两只气球间落到悬空的白砖小道上，滑过低梁。也可以从左侧直接上墙，先右后左，从连廊上方飞过。',
      '从花坛中间交替蹬墙，或在围网尽头向左拐，沿外侧断墙换边上红色高台。',
      '靠右滑过校门再跳向斜坡。想从外面绕过校门，先向左找七班的墙，接对面的短墙再折回。',
      '从两侧窗框换墙跳上木窗台。也可以向右切进窗框背面，连续四次贴墙飞向看台。',
      '顺坡上看台可以从低门滑过。想走高处，在半坡左转，穿过两排高墙，再沿看台外侧绕过门框。',
      '走到底右转，沿白线接八跳。想走断墙就提前在白砖平台右转，第二排末端能切回跑道接五跳，也能换边跑完四排，从最后一面墙斜飞到气球之间的窄台。',
      '在黑板前右转。沿直廊走可以穿过讲桌踩课桌。想走近路，出门后从右缘斜跳，沿琴房外的斜墙左右换边，最后一蹬直接飞向草坪。按顺序落到露天教室的草地或课桌上，听到铃声就说明进度已保存。',
      '滑过电铃或从左边绕过。先蹬左墙，再蹬右墙，借窗下正墙蹬回左侧穿窗。连续换墙到红跑道。落到球场后，可以沿北侧斜坡下到草地，再沿小路回到校门。',
      '上红坡右转，滑过矮梁后朝右前方的两张课桌连跳，再从白砖平台跳到红门前。也可以从裁判席右前角蹬斜墙，切到弯道内侧连续换墙。'
    ]},
  {id:'summer',theme:'蝉鸣',number:'叁',
    goal:'梧桐里　·　夏日午后',tip:'',startYaw:Math.PI,
    hero:[-.77,1.8,1.96,3.014,-.042,68]},
  {id:'mall',theme:'百货',number:'肆',
    goal:'儿童票一角，穿过中庭去找录像厅',tip:'踏上安全台才会保存本段进度。留意卷帘和广告牌，分两组接住十面断墙，斜飞到灯箱上。',
    hero:[.7,1.6,3,3.15,-.05,68],
    hints:[
      '从香水柜接跳，滑过美容柜台的卷帘门。后面两座短柜台略微错开。',
      '先贴右边玻璃，提前换到对面绕开广告牌。看到钟楼后，落到桥下的柜台。',
      '扶梯有两处断口。转过柜台间的窄缝后，跳过第三处断口，准备滑铲。',
      '贴着右侧三片短墙跑，赶在吊牌前蹬到左侧，再从最后一面墙跳向窄台。',
      '下扶梯时滑铲加速，出卷帘门起身。右转前收一点速度，下一段柜台在正前方。',
      '跳过玻璃栏杆，沿右边五面墙加速，在吊牌前换到左边五面墙。出最后一面墙时斜向右跳，瞄准红色灯箱。',
      '从第一道卷帘门下滑出，起身接右墙。绕开木柜，落台后还要滑过第二道门。',
      '滑过售票处，踩两个电视柜连跳。向左转，对准录像厅的窗口再起跳。'
    ]},
  {id:'station',theme:'搭车',number:'伍',comingSoon:true,
    goal:'越过站台天桥，赶上北去的绿皮车',tip:'沿黄线找检票口，过天桥后左转下坡。落到车顶再起跳。',
    hero:[-1.3,1.82,1,.12,-.065,66]},
  {id:'shift',theme:'夜班',number:'陆',comingSoon:true,
    goal:'穿过高空连廊，赶上午夜的电梯',tip:'翻过长桌，滑过半落的隔断。沿着楼层指示牌过连廊，借会议桌跳到电梯厅。',
    hero:[-.8,1.61,2.45,.48,-.054,66]},
  {id:'dusk',theme:'散步',number:'柒',comingSoon:true,
    goal:'过九曲桥，到湖边长椅旁找红风车',tip:'沿湖畔的矮石墩走，在亭子里右转，过棋摊后左转。桥边的石栏也能落脚。',
    hero:[-1.5,1.94,.35,.13,-.073,66]},
  {id:'monument',theme:'丰碑',number:'捌',finale:true,comingSoon:true,
    goal:'穿过松柏公墓，在白菊尽头落下',tip:'过石门，沿白菊上山。最后一段放慢脚步，走进无字碑前新挖的土坑。',
    hero:[-1.28,1.77,-.7,.106,.003,64]}

];
export const chapters=Object.fromEntries(maps.map(v=>[v.id,v]));
export const laps=3,ringSide=64;
export const defaultMap='strand';
export function initialMap(requested){
  return maps.find(m=>m.id===requested)??chapters[defaultMap];
}

// Only menu metadata is needed before a choice. Keep each layout and its
// gameplay data in the same lazy chunk, including any Unity replacements.
const loaders={
  strand:()=>import('./strand.js'),nap:()=>import('./nap.js'),
  mall:()=>import('./mall.js'),summer:()=>import('./summer.js'),
  station:()=>import('./station.js'),shift:()=>import('./shift.js'),
  dusk:()=>import('./dusk.js'),monument:()=>import('./monument.js')
};
export async function prepareCourse(id){
  if(!Object.prototype.hasOwnProperty.call(loaders,id))throw Error('Unknown map '+id);
  const m=chapters[id];
  if(m.build)return;
  const data=await loaders[id]();
  if(id==='strand')Object.assign(m,{gate:data.strandGoal,waterline:data.strandWaterline,checkpoints:data.strandStarts});
  if(id==='nap'||id==='mall'){
    const stages=data[id+'Stages'];
    Object.assign(m,{stages,gate:data[id+'Goal'],openFinish:true,bellAt:data.napBell,
      marks:[...stages.map((s,i)=>[i,s.name]),[stages.length,id==='nap'?'放学':'录像厅']]});
  }
  if(data.route){
    const {stages,gate,hints,end}=data.route;
    Object.assign(m,{stages,gate,hints,marks:[...stages.map((s,i)=>[i,s.name]),[stages.length,end]]});
  }
  if(id==='summer'){
    const {pinwheels,poles,fitting,cicadaTrees,summerGoal}=data;
    Object.assign(m,{pinwheels,poles,fitting,cicadaTrees,gate:summerGoal,
      marks:[[0,'梧桐里'],...pinwheels.map(({name},i)=>[i+1,name]),[5,'梧桐里']]});
  }
  m.build=data[id];
}

export const ringAngle=(x,z)=>Math.atan2(z,ringSide/2-x);
export const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
// The four split volumes correspond to the dry landings between galleries.
// Each row is centre X/Z, half-width/depth, and safe X/Z/yaw.
export const originalSplits=[
  [.29,62.09,6.6,.65,0,63,0],[-8.91,174.43,1,6.6,-10,173,-Math.PI/2],
  [-162.64,172.79,7.35,.65,-161,171,Math.PI],[-151.58,33.63,3.65,.65,-152,32,Math.PI]
];
export let raceSplits=originalSplits;

// Node's route tests and guide generators select maps synchronously.
// Both browser builds eliminate this branch and start with an empty cache.
export const offlineMaps=[];
if(typeof __DEV__==='undefined'){
  const {fixtures,splits}=await import('./fixtures.js');
  offlineMaps.push(...fixtures(ringSide,laps));
  raceSplits=splits??originalSplits;
  await Promise.all(maps.map(m=>prepareCourse(m.id)));
}
export function raceDistrict(x,z){
  if(x> -15&&z<14)return '出发台';
  if(x> -12&&z<163)return z<62?'浅池跳台':'双水道';
  if(z>=162)return x> -75?'北岸':'错墙廊';
  if(x< -144&&z>10)return z>80?'西池':'落水井';
  if(z<12)return x< -104?'回水弯':x< -66?'换墙间':'高跳台';
  return '内场';
}
function raceBearing(p){
  const {x,z,cp}=p;
  if(cp===0&&z<54&&x> -9)return [0,64,'浅池跳台'];
  if(cp===1&&x> -9&&z<158)return [0,159,'双水道'];
  if(cp===2&&z>156&&x> -148)return [Math.max(-157,x-27),x< -80?176:174,'错墙廊'];
  if(cp===3&&z>44&&x< -140)return [z>135?-162:z>70?-155:-152,Math.max(33,z-28),'西池'];
  if(cp===4){
    if(z>9&&x< -140)return [-151,3,'回水弯'];
    if(x< -26)return [Math.min(-16,x+24),x< -123?2:x< -75?0:-5,'高跳台'];
    if(x< -9)return [-4,-5,'出发台'];
    return [0,.06,'冲线'];
  }
  const [u,v]=raceSplits[Math.min(cp,3)];
  return [u,v,'第'+['一','二','三','四'][Math.min(cp,3)]+'道计时拱'];
}
export function roomDistance(x,z,y=0){
  if(z< -12||x<17&&z<29&&y>=4.5){
    if(x>72)return 254-z;
    if(x>=18)return 390-x;
    return 440+z;
  }
  if(x<17)return z;
  if(x<76)return 113+(x-17);
  return 254-z;
}
export function inStageGoal(map,x,y,z,tolerance=0){
  const [gx,gy,gz,r,height]=map.gate;
  if(Math.hypot(x-gx,z-gz)>r+tolerance)return false;
  if(map.openFinish)return y>=gy-.03-tolerance&&y<gy+height+tolerance;
  return Math.abs(y-gy)<=.4+tolerance;
}

export function bearing(map,p){
  if(map.pinwheels){
    let closest=null,dist=Infinity;
    for(const [i,w] of map.pinwheels.entries()){
      if(p.pinwheels&(1<<i))continue;
      const d=(p.x-w.x)**2+(p.z-w.z)**2;
      if(d<dist){closest=w;dist=d}
    }
    return closest?[closest.x,closest.z,closest.name]:[map.gate[0],map.gate[2],'梧桐里'];
  }
  if(map.stages){
    const next=map.stages[p.cp+1];
    return next?[next.x,next.z,next.name]:[map.gate[0],map.gate[2]];
  }
  if(map.id==='race')return raceBearing(p);
  // The exit is directly over the lobby. Point to a visible connection,
  // without requiring any particular doorway or checkpoint.
  if(map.id==='backrooms'){
    if(p.z>=-12&&p.x<17&&p.z<=29&&p.y>=4.5)return [0,18];
    if(p.z< -12){
      if(p.x>=72&&p.z> -53)return [87,-59,'分拣厅'];
      if(p.x>17)return [9,Math.min(-57,Math.max(-84,p.z)),'装订室'];
      if(p.y<1.15&&p.z< -29)return [-10,-42,'上坡'];
      if(p.z<-29&&p.x< -1)return [-9,-21,'回梯'];
      return [0,-10,'前台上层'];
    }
    if(p.x<17&&p.z<30)return [p.x<4?0:13,35,'档案室'];
    if(p.x<76)return [85,p.z>65?79:p.z>50?55:36,'东厅'];
    return [96,-15,'投递口'];
  }
  if(map.id!=='loop')return [map.gate[0],map.gate[2]];
  if(p.lap>=laps)return [0,p.circuitSign*15];
  const a=ringAngle(p.x,p.z),t=a+(p.winding<-.001?-1:1)*.59;
  const d=ringSide*.5/Math.max(Math.abs(Math.cos(t)),Math.abs(Math.sin(t)));
  return [ringSide*.5-Math.cos(t)*d,Math.sin(t)*d];
}
