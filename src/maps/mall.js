// The two crossings share an atrium, 14 metres apart vertically. +Z is
// north on the upper bridge, +X is east in the concourse underneath it.
const east=Math.PI/2,west=-east,south=Math.PI;
// Above the spawn point, facing runners returning along the canopy.
const foyerCeiling=7.2,canopyThickness=.47;
export const mallCat={x:0,y:foyerCeiling+canopyThickness,z:0,height:.64,turn:0,popAt:1.68,
  preview:{wide:{x:-.42,z:-1.85},narrow:{x:.6,z:-1.7}}};
// A 29 m drop takes about 1.5 s. Landing on the earlier route under
// the upper bridge still counts as a miss, even above the fall limit.
const stage=(x,y,z,yaw,name,minLanding=y-5)=>({x,y,z,yaw,name,minLanding,kill:y-29});
export const mallStages=[
  stage(0,0,0,south,'橱窗试跳'),
  stage(4,0,-66,east,'桥下横切'),
  stage(128,0,-66,east,'逆向扶梯'),
  stage(176,18,-112,south,'货架短墙'),
  stage(173,18,-176,west,'停梯急弯',8),
  stage(93,14,-126,0,'十墙飞接'),
  stage(97.2,14,-39.5,0,'双层卷闸'),
  stage(91,14,28,west,'午夜录像厅')
];
const theatreFloor=14,theatreCeiling=20.24;
export const mallGoal=[20,theatreFloor,15,2.1,theatreCeiling-theatreFloor];

// A short sequence teaches the split and the landing. The long one uses
// both sides of the upper bridge. Each fin ends before the next one starts.
function relay(g,y,n){
  const k=n===5?'sky':'stock',switchAt=6.5+n*5.5,top=y+9;
  for(let i=0;i<n;i++){
    const v=4+5.5*i;
    g.box(k+'-r'+i,.33,1.7,v,v+4.2,y-4,top,i%2?'shutter':'marble');
    g.box(k+'-l'+i,-5.7,-4.47,switchAt+5.5*i,switchAt+5.5*i+4.2,y-4,top,i%2?'shutter':'marble');
  }
  g.box(k+'-sign',-1.04,1.7,switchAt-1.5,switchAt-.2,y-2,y+7,'sign');
}

export function mall(g){
  const {box,deck,ramp}=g;
  const shutter=(name,x0,x1,z0,z1,y,h=1.15)=>box('mall-gate-'+name,x0,x1,z0,z1,y+h,y+6,'shutter');
  const counter=(name,x0,x1,z0,z1,y)=>box(name,x0,x1,z0,z1,y-4.8,y,'marble');

  // 1. Sink three sections of the mirror hall between old shop displays.
  deck('foyer',-4,4,-10,6,0,.68,'arcade');
  counter('perfume',-1.23,1.2,-18.2,-15.5,0);
  deck('cosmetics',-3.5,3.5,-36.6,-23.3,0,.68,'arcade');
  shutter('beauty',-3.5,3.5,-30.8,-27.1,0);
  counter('jewels',-1.9,.76,-45.2,-42.8,0);
  counter('watches',-.73,1.72,-54.26,-51.5,0);
  deck('arc-turn',-3.5,1,-69.8,-59.8,0,.76,'arcade');
  deck('arc',1,12.6,-69.8,-61.9,0,.76,'arcade');

  // 2. Swerve around the hanging displays, underneath the upper relay.
  const eastHall=g.turn(8,-66,1,'under');
  const fin=(id,u,v,end)=>eastHall.box(id,u,u+1.4,v,end,-6,7,'glass');
  fin('A',.4,3,15.7);
  fin('B',-5.55,18,31);
  fin('C',.4,34,47.5);
  eastHall.box('rack-A',-1.6,2,15.7,17.1,-5,7.5,'sign');
  eastHall.box('rack-B',-6,-2.58,31,32.4,-5,7.5,'patina');
  eastHall.box('island',-1.35,-.16,21.6,24.6,-5,6.8,'wood');
  deck('gallery',61,77,-66.9,-60.7,0,.78,'arcade');
  counter('clock-desk',83.25,85.8,-64.6,-62.4,0);
  deck('atrium',91.6,106,-67.4,-60.65,0,.78,'arcade');
  shutter('clocks',96.2,98.7,-67.4,-60.65,0);
  counter('camera',112,116,-66.9,-63.1,0);
  deck('escalator-base',122.1,133,-70,-62.4,0,.8,'arcade');

  // 3. Missing treads on the rising flights. Both breaks follow the same
  // pitch as the remaining stairs, so jumping late costs headroom.
  ramp('rise-east',133,137.5,-67.6,-64.4,0,1.75,true,'metal');
  ramp('rise-east-return',141.4,151,-67.6,-64.4,7*8.4/18,7,true,'metal');
  ramp('rise-east-head',155.9,169,-67.6,-64.4,7,12,true,'metal');
  deck('east-lobby',169,180,-72,-62,12,.8,'arcade');
  box('counter-west',170.8,175,-72,-67.24,12,14.8,'glass');
  box('counter-east',177.28,180,-72,-64.7,12,14.8,'wood');
  ramp('rise-south',174.3,177.7,-78,-72,12+36/19,12,false,'metal');
  ramp('rise-south-return',174.3,177.7,-91,-82.55,18,12+63.3/19,false,'metal');
  deck('sign-turn',173.8,178.2,-100,-91,18,.88,'marble');
  shutter('staff',173.8,178.2,-96,-93,18);
  deck('stock-base',171,180,-117,-106.4,18,.88,'arcade');

  // 4. Short stock racks face a narrow unsheltered canopy.
  relay(g.turn(176,-112,2,'mall'),18,3);
  deck('stock-tip',174,177.4,-170,-162.45,18,.88,'patina');
  deck('down-lobby',167,180,-180,-170,18,.88,'arcade');

  // 5. The descending flight ends in a jump before a right-angle turn.
  ramp('descent',143,167,-177.5,-174.5,14,18,true,'metal');
  shutter('basement',142,145,-177.5,-174.5,14.4,1.23);
  deck('lower-head',137.8,143,-178,-174,14,.72,'marble');
  counter('souvenir',126.8,131.5,-177.3,-174.7,14);
  deck('stationery',107.5,120,-178,-174,14,.74,'arcade');
  shutter('stationery',111,114,-178,-174,14);
  deck('return-lobby',89.2,101.05,-180,-169.24,14,.8,'arcade');
  counter('service-bench',91.7,94.3,-163.32,-160.6,14);
  deck('inspector',91.1,94.9,-154.6,-141.4,14,.84,'marble');
  shutter('inspector',91.1,94.9,-151.45,-148.6,14);
  deck('relay-base',88,96,-134.9,-118,14,.72,'arcade');

  // 6. The second bridge passes above the clock counter. A kick on the
  // last left fin gives just enough distance to reach the neon light box.
  for(const [x0,x1] of [[88,91.56],[93.58,96]]){
    box('bridge-till',x0,x1,-120.42,-118.38,14,14.87,'wood');
    box('bridge-till-cap',x0,x1,-120.42,-118.38,14.87,15.05,'patina');
  }
  box('bridge-rail',91.56,93.58,-119.44,-119.22,14,14.84,'glass');
  box('bridge-rail-cap',91.56,93.58,-119.44,-119.22,14.84,14.98,'patina');
  relay(g.turn(93,-123,0,'mall'),14,5);
  deck('light-box',96.4,98,-41.63,-29,14,.9,'sign');

  // 7. Squeeze under a pair of rolling grilles on either side of a void.
  shutter('lamp',95.55,98.85,-36.4,-33.05,14);
  box('music',97.55,99.8,-30.1,-13,9,20,'glass');
  box('headphones',92.28,93.9,-10.55,-1,9,22,'glass');
  box('stereo',95.98,99.4,-13,-11.5,9,21,'wood');
  deck('video',94,100,5.7,17.72,14,.66,'arcade');
  shutter('video',94,100,11.4,13.15,14);
  deck('tape-lobby',82.2,101,24.1,31.8,14,.72,'arcade');

  // 8. Countertops feed the one-step TV stands and the projection window.
  counter('cashier',73.7,76.5,26.7,29.3,14);
  deck('ticket',54,67.8,25.7,30.3,14,.7,'marble');
  shutter('ticket',58,62,25.7,30.3,14);
  counter('telly-A',45.43,48.1,27.1,28.9,14);
  counter('telly-B',36.4,39.7,27.1,28.9,14);
  deck('projector',16,30.24,24.24,32,14,.7,'arcade');
  box('booth-sill',16,30.24,21,21.75,8,14.6,'wood');
  box('booth-header',16,30.24,21,21.75,17.96,22,'sign');
  for(const [x0,x1] of [[16,18.92],[21.08,30.24]])box('booth-jamb',x0,x1,21,21.75,14.6,17.96,'shutter');
  deck('theatre',16,26,11,18.58,theatreFloor,.8,'marble');
  shopfronts(g);
}

// Covered shopping streets alternate with the two open courts. Keep the
// underside of every lintel well above the intended wall-kick flight.
function shopfronts(g){
  const {box,prop}=g;
  const sign=(x,y,z,yaw,scale,text)=>prop('relic',x,y,z,'sign',yaw,scale,text);
  const light=(x,y,z,yaw=0,scale=1)=>prop('relic',x,y,z,'light',yaw,scale);
  function canopy(x0,x1,z0,z1,h,rows=1){
    const cross=x1-x0>z1-z0,run=cross?x1-x0:z1-z0,span=cross?z1-z0:x1-x0;
    box('soffit',x0,x1,z0,z1,h,h+canopyThickness,'ceiling');
    const count=Math.max(1,Math.round(run/6.2));
    for(let i=0;i<count;i++)for(let j=0;j<rows;j++){
      const v=(i+.5)*run/count,u=span*((j+.5)/rows);
      if(i%8===6&&j===1)continue; // one strip of dead tubes
      light(x0+(cross?v:u),h,z0+(cross?u:v),cross?east:0,1.16);
    }
  }
  // x,z is the centre of the bank. The glass sits behind the visible
  // jambs so a player following the windows has to clear the piers.
  function bank(x,z,q,y,top,bay,labels){
    const row=g.turn(x,z,q,'shop'),half=labels.length*bay/2;
    row.box('plinth',-half,half,0,1,y-6,y+.32,'patina');
    row.box('crown',-half,half,0,1,y+3.6,top,'marble');
    row.box('fascia',-half,half,-.22,0,y+3.52,y+3.71,'patina');
    row.box('trim',-half,half,-.23,0,y+4.8,y+5.03,'patina');
    labels.forEach((name,i)=>{
      const a=i*bay-half,b=a+bay;
      row.box('display',a,b,0,1,y+.32,y+3.6,i%3===1?'shutter':'glass');
      row.box('jamb',a,a+.48,-.67,0,y-.2,y+5.23,'marble');
      if(i%3!==1)for(let j=1;j<4;j++){
        const u=a+j*bay/4;
        row.box('mullion',u-.037,u+.037,-.08,0,y+.32,y+3.6,'patina');
      }
      if(name){
        const [X,Z]=row.point((a+b)/2,-.03);
        sign(X,y+4.25,Z,q*east,1.03,name);
      }
    });
  }

  // Mirrored entry with hanging enamel signs. A blank arcade wall at
  // the far end reveals the transverse passage only on approach.
  for(const x of [-4.15,3.5]){
    const end=x<0?-69.8:-59.9;
    box('entrance',x,x+.65,end,5.8,-6.2,3.2,'glass');
    box('entrance-crown',x,x+.65,end,5.8,3.2,7.2,'marble');
  }
  box('rear',-4.15,4.15,5.8,6.7,-6,7.2,'shutter');
  canopy(-4.15,4.15,-59.9,5.8,foyerCeiling,2);
  for(const z of [-6.5,-17.55,-39.3,-51.8]){
    box('corridor-beam',-3.5,3.5,z,z+.58,5.25,7.2,'arcade');
    box('beam-cove',-3.5,3.5,z-.09,z+.66,5.15,5.25,'patina');
  }
  sign(0,4.15,-6.2,south,1.26,'千禧百货');
  sign(0,4.15,-51.5,south,1.12,'顾客至上');

  // The open side of the lower concourse gives a first view of the clock.
  bank(27.35,-70.6,2,0,8.8,9,['钟表柜台','照相器材','','金银首饰','针纺织品','护肤用品','']);
  canopy(-4.15,58.85,-70.6,-59.9,8.8,2);
  box('mirror-end',-4.15,3.5,-70.6,-69.8,-6,8.8,'marble');
  sign(.05,3.12,-69.8,south,1.17,'钟表柜台');
  for(const x of [6.5,23.7,41.7,57.4]){
    box('clock-post',x,x+1,-59.9,-58.9,-6,8.8,'marble');
    box('clock-cap',x-.24,x+1.24,-60.14,-58.66,6.72,7.16,'patina');
  }
  box('clock-beam',58.85,59.7,-69.55,-59.2,8.43,9.86,'arcade');
  sign(58.85,9.12,-63.85,east,1.1,'照相器材');
  bank(115,-71.3,2,0,8.5,9,['家用电器','','金银首饰','']);
  canopy(110,132.5,-71.3,-61,8.5,2);

  // East stair lobby and the walk past the stock shelves. The open
  // side faces the dry fountain, not a second wall to bypass the relay.
  bank(181.2,-69,1,12,20.2,8.5,['家用电器','照相器材']);
  canopy(168.8,181.2,-77.5,-60.5,20.2,2);
  canopy(171.6,180.4,-116.8,-89,25.8);
  bank(184,-143.5,1,18,27.2,9,['针纺织品','','家用电器','钟表柜台','','照相器材','金银首饰','']);
  box('stock-beam',171.6,180.4,-111.95,-111.4,22,25.8,'arcade');
  sign(176,22.8,-111.4,south,1.33,'针纺织品');
  canopy(170.2,184,-168.1,-116.8,27.2,2);
  bank(168.8,-181,2,18,26,8,['护肤用品','钟表柜台','家用电器','']);
  canopy(162.4,183.95,-181,-168.1,26,2);
  box('stock-end',171,179,-180.31,-179.82,18,22.83,'wood');
  sign(175,20.9,-179.82,south,1.13,'家用电器');

  // The back corridor has a low shutter and a deep view down to the
  // fountain. Close it again just before the relay takeoff.
  bank(116,-181,2,14,21.4,9,['','钟表柜台','顾客至上','','护肤用品','金银首饰']);
  canopy(88.5,143,-181,-171.65,21.4);
  bank(87.6,-152.9,3,14,21.4,9,['录像厅','','照相器材','家用电器','针纺织品','']);
  canopy(87.6,97.2,-171.65,-122,21.4);
  box('sky-beam',87.6,97.2,-123,-122.5,17.96,21.4,'arcade');
  sign(93,18.74,-123,0,1.25,'家用电器');
  box('sky-rail',96.4,98,-41.63,-30,11.2,13.1,'patina');
  sign(97.2,12.06,-41.63,0,1.42,'录像厅');

  // The last stalls close around the projection window.
  bank(103.2,15.7,1,14,21.4,9,['家用电器','照相器材','金银首饰','']);
  canopy(92,103.2,3.9,24,21.4);
  bank(58.2,32.65,0,14,21.4,9,['顾客至上','录像厅','','照相器材','针纺织品','金银首饰','','护肤用品','家用电器','']);
  canopy(15.5,103.2,24,32.65,21.4);
  for(const x of [32,49,70,81]){
    box('sentinel',x,x+1,23.2,24.2,8,21.4,'marble');
    box('sentinel-trim',x-.12,x+1.12,23.08,24.32,18.55,18.75,'patina');
  }
  box('booth-back',15.45,16,10.54,32.65,8,22,'wood');
  box('booth-return',26,26.65,10.54,21,8,22,'wood');
  box('booth-dark',16,26,10.54,11,8,22,'dark');
  box('booth-ceiling',16,26,11,21,theatreCeiling,20.9,'ceiling');
  box('booth-eave',16,30.24,21.75,24,21.4,22,'ceiling');
  sign(20,18.97,21.75,south,1.27,'录像厅');
  light(21,theatreCeiling,17,0,.85);
}
