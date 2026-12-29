// A chain of swimming halls set into one sea wall. Walkways cut across the
// basins at three elevations, with shallow channels under the express line.
export function pool(g){
  const {box,deck,rail,slot,ramp,prop}=g;
  const sea=-25;
  const pier=(id,a,b,c,d,h)=>box(id,a,b,c,d,sea,h);
  const col=(x,z,b,t,w=2.4)=>box('column',x-w/2,x+w/2,z-w/2,z+w/2,b,t);
  const water=(a,b,c,d,y)=>prop('water',(a+b)/2,y,(c+d)/2,b-a,d-c);
  const steps=(x,y,z,n,w)=>{for(let i=0;i<n;i++)deck('tread',x-w/2,x+w/2,z+i*.44,z+(i+1)*.44,y+.22*i,.35+i*.22)};
  // Shallow end. Light cuts across the deck through the open right side.
  pier('start',-22,2.4,-14,13,0);
  pier('sill',2.4,33,-14,-5,0);
  pier('shallow',2.4,23,-5,25,-.68);
  water(2.4,23,-5,25,-.14);
  pier('edge',23,33,-5,26,0);
  pier('shallow-west',-22,-7.2,13,25,-.68);
  water(-22,-7.2,13,25,-.14);
  pier('runway',-7.2,2.4,13,25,0);
  pier('landing',-22,33,25,32,0);
  ramp('out',14,20,21,25,-.68,0);
  ramp('out',-15,-10,21,25,-.68,0);
  box('back',-22,33,-15,-14,sea,10);
  box('west',-23,-22,-14,32,sea,10);
  deck('canopy',-23,4.8,-15,24,9.6,1.2);
  deck('canopy',4.8,9.6,-15,2.4,9.6,1.2);
  deck('canopy',4.8,9.6,9.6,24,9.6,1.2);
  deck('canopy',9.6,32,-15,1,9.6,1.2);
  deck('beam',9.6,32,16.8,24,9.6,1.2);
  for(const x of [-16.8,-8.4,8.4,25.2])for(const z of [-1.2,10.8,21.6]){
    col(x,z,sea,x>10&&z>4&&z<16?6:8.4,2.4);
  }
  for(const z of [4,16,27])box('bay',-22,-19.6,z,z+2.4,0,8.4);
  prop('ladder',2.4,0,5,1);
  prop('ladder',-7.2,0,17,-1);
  rail(-7.2,2.4,15.6,0,.84);
  // You can jump between the two gate cheeks, or tread the pool bottom.
  // The rectangular shoulders cut off a runner who stays on the same wall.
  pier('filter-bed',-7,7,32,76,-1.22);
  water(-7,7,32,76,-.13);
  g.switches('sluice',0,5.4,28.5,75,-1.22,10.8,[[44,-1,.57],[56.5,1,.55],[67.8,-1,.49]]);
  g.divide(0,46.8,1.9,2.44,-1.22,9.6);
  ramp('water-step',-2.7,2.7,70,76,-1.22,0);
  deck('sluice-lintel',-7,7,28.5,34,10.8,1.2);
  deck('sluice-lintel',-7,7,57,62,10.8,1.2);
  // Outer decks, crossed by a walkable transverse aqueduct.
  pier('west-basin',-30,-7,32,76,-.68);water(-30,-7,32,76,-.14);
  ramp('west-board',-17,-7,32,50,0,4.8);
  deck('west-balcony',-17,-7,50,69,4.8);
  ramp('west-tail',-17,-7,69,76,4.8,0);
  ramp('west-out',-28,-20,71,76,-.68,0);
  pier('east-basin',7,33,32,76,-.68);water(7,33,32,76,-.14);
  deck('east',9,25,32,47,0);
  deck('east',9,25,52.2,64,0);
  deck('east',9,25,69,76,0);
  ramp('east-out',26,32,71,76,-.68,0);
  box('screen',11,14,38,63,sea,7.2);
  box('screen',25,26.4,44,71,sea,9.6);
  slot(14,25,58,60.4,0,4.8);
  deck('east-roof',14,25,44,63,5.4,.6);
  deck('high-west',-26,-17,53,60,4.8);
  deck('mid-water',-7,-3.95,42,49,3.4);
  deck('mid-water',-7,-3.95,54,61,3.4);
  ramp('catch',-7,-4,61,76,3.4,0);
  ramp('catch',4,7,65,76,-1.22,0);
  col(-24,58,sea,4.8,3.6);
  deck('crosswater',-7,15,53,58,10.8,.92);
  for(let z=36;z<76;z+=12){
    col(-29,z,sea,11.4);col(32,z,sea,11.4);
    deck('cross-rib',-30,-17,z-1.2,z+1.2,12,.6);
    deck('cross-rib',25,33,z-1.2,z+1.2,12,.6);
  }
  // Water tower splits the approach. It has an opening underneath, a high
  // side gallery, a shorter diving platform and a way back up from the pool.
  pier('concourse',-32,34,76,90,0);
  pier('tower-bed',-46,46,90,144,-.82);
  water(-46,46,90,144,-.14);
  box('tower-west',-12,-3.6,87,130,-.82,20.4);
  box('tower-east',3.6,12,87,130,-.82,20.4);
  deck('tower-roof',-3.6,3.6,87,130,20.4,12);
  slot(-3.6,3.6,88,90,0,6);
  box('weir',-3.6,3.6,106,111,-.82,2);
  box('weir-b',-3.6,3.6,116,123,-.82,4.4);
  deck('weir-c',-3.6,3.6,130,144,4.4);
  deck('hatch',-12,12,123,130,4.4);
  for(const s of [-1,1]){
    const [a,b]=s<0?[-24,-12]:[12,24];
    ramp('grand',a,b,90,110,0,4.8);
    deck('grand',a,b,110,s<0?119:124,4.8);
    deck('high',a,b,s<0?124.5:129.7,144,4.8);
    box('flying-wall',s<0?-26.4:24,s<0?-24:26.4,106,135,sea,13.2);
    for(const z of [96,112,128,140]){
      col(38*s,z,sea,15.6,3.6);col(30*s,z,sea,15.6,2.4);
    }
    deck('bleachers',s<0?-46:26.4,s<0?-26.4:46,90,144,16.8,1.2);
    ramp('recovery',s<0?-37:30,s<0?-30:37,132,144,-.82,4.8);
  }
  box('high-divider',-21,-12,114,116,4.8,8.4);
  rail(12,24,115,4.8);
  ramp('central-out',-12,-4,132,144,-.82,4.8);
  ramp('central-out',4,12,132,144,-.82,4.8);
  // A high dive opens onto the sea. Downhill slide delivers enough speed
  // to jump the first drain; missing it leaves a climbable recessed basin.
  pier('diving',-40,39,144,158,4.8);
  deck('diving-end',39,53,148,154,4.8,.8);
  for(const x of [-32,-10,10,32])col(x,151,4.8,13.2,3.6);
  deck('cloister',-35,35,148,154,14.4,1.2);
  box('front-buttress',-14,8,158,181,sea,17);
  ramp('overflow',12,23,158,180,4.8,0);
  pier('toe',12,23,180,185,0);
  pier('basin',8,42,158,222,-1.1);water(8,42,158,222,-.14);
  pier('grate',12,23,191,204,0);
  ramp('grate-return',12,23,204,222,0,2.4);
  ramp('service-return',27,38,203,222,-1.1,2.4);
  box('canal-wall',23,25,169,203,-1.1,9.6);
  slot(12,23,174,176,1.32,7.2);
  rail(12,23,198,0);
  box('pier-right',8,11,180,202,-1.1,8.4);
  pier('left',-36,-14,158,178,4.8);
  pier('left-bed',-36,8,178,222,-.6);water(-36,8,178,222,-.14);
  deck('left-throat',-29,-18,178,194,4.8);
  deck('left-throat',-29,-18,199.2,209,4.8);
  ramp('left-tail',-29,-18,209,222,4.8,2.4);
  box('left-blade',-18,-15,172,212,-.6,13.2);
  box('left-blade',-32,-29,182,204,-.6,13.2);
  rail(-29,-18,186,4.8);
  deck('across',-16,12,207,212,4.8,.9);
  col(0,210,-.6,4,2.4);
  ramp('short-exit',-11,1,202,222,-.6,2.4);
  ramp('escape',-36,-32,207,222,-.6,2.4);
  for(let k=0;k<3;k++)col(33,173+k*12,-1.1,13.2,2.4);
  // The last basin fans out. A jump across the central walk, a stair and
  // the high outer railing all meet the same opening on the horizon.
  pier('last-lobby',-36,40,222,232,2.4);
  pier('final-pool',-36,40,232,262,1.5);
  water(-36,40,232,262,2.22);
  deck('central',-4.8,4.8,232,242,2.4);
  deck('central',-4.8,4.8,247.5,254,2.4);
  box('final-rise',-4.8,4.8,254,262,1.5,4.8);
  ramp('outer',-24,-13,232,256,2.4,4.8);deck('outer',-24,-13,256,262,4.8);
  ramp('under',6,12,247,262,1.5,4.8);
  steps(20,2.38,232,12,7);deck('last-pier',16.5,23.5,237.28,262,4.8);
  for(const x of [-27,-7.2,7.2,27])for(const z of [235,247,259])col(x,z,1.5,15.6);
  deck('last-sky',-36,40,228,245,16.8,1.2);
  deck('last-sky',-36,40,257,265,16.8,1.2);
  pier('sea-wall',-28,28,262,281,4.8);
  for(const s of [-1,1])box('gate',s<0?-17:3.6,s<0?-3.6:17,268,279,4.8,20.4);
  box('gate-head',-3.6,3.6,268,279,12.8,20.4);
  for(const x of [-33,35])for(let j=0;j<4;j++)col(x,262+j*8,sea,7+j*3,2.4);
  // Offshore baths. The upper promenade folds across the pool twice. The
  // low route through the tank shortens the turn but gives up the high dive.
  pier('outer-basin',-48,40,281,337,1.5);
  water(-48,40,281,337,2.22);
  deck('crosswalk',-26,25,281,289,4.8);
  // The central mass is a bank of three pools: an open gap between the
  // foundations at water level, a mid-height walk and a sun terrace above.
  box('tank',-12,-3.6,289,315,1.5,15.6);
  box('tank',3.6,12,289,315,1.5,15.6);
  deck('tank-bridge',-3.6,3.6,289,315,15.6,7.2);
  slot(-3.6,3.6,289,291.2,4.8,8.4);
  ramp('flume',-3.6,3.6,289,301,4.8,1.5);
  box('basin-step',-3.6,3.6,307,311,1.5,3.6);
  deck('tank-steps',-3.6,3.6,315,322,4.8);
  for(const z of [289,301,313,325,335]){
    col(-43.2,z,1.5,13.2,3.6);col(34.8,z,1.5,13.2,3.6);
  }
  // Two of the left colonnade's bridge slabs meet at right angles, so
  // the landing heading makes the difference between the high and low exit.
  ramp('upper-west',-26,-15,289,306,4.8,9.6);
  deck('upper-corner',-27,-15,306,317,9.6);
  box('jump-wall',-25,-15,309,310,9.6,10.68,'','sill');
  deck('high-return',-27,-17,322.6,332,9.6);
  box('west-separator',-17,-14.4,310,332,1.5,17);
  ramp('down-at-sea',-27,-17,332,346,9.6,4.8);
  deck('roof-west',-48,-30,282,339,14.4,1.2);
  deck('roof-east',27.6,40,282,339,14.4,1.2);
  ramp('low-west',-40,-30,313,337,1.5,4.8);
  ramp('low-east',25,32,313,337,1.5,4.8);
  // The east ridge has one-sided cantilevers. Runners can chain twice
  // along its uninterrupted wall or transfer to the inside before the end.
  deck('ridge',14,24,289,300,4.8);
  box('ridge-cheek',24,26.4,287,325,1.5,15.6);
  box('inside-fin',15.6,18,302,320,1.5,12);
  g.divide(21,308.5,1.24,3.2,1.5,12);
  box('end-stop',20.9,24,318,319.2,1.5,15.6,'','baffle').stop=1;
  deck('ridge-landing',14,24,320,330,4.8);
  deck('footbridge',-14.4,14,322,330,4.8);
  ramp('outer-catch',5,13,306,322,1.5,4.8);
  ramp('outer-catch',-12,-5,306,322,1.5,4.8);
  // Recessed outlet and a shared, bright horizon. The wide pools are
  // shallow enough to get out by a deliberate jump even without a run-up.
  deck('last-step',-8,10,335.1,337,4.8);
  pier('final-terrace',-40,32,337,348,4.8);
  pier('last-dock',-24,3,348,365,4.8);
  box('gate-left',-24,-14.4,348,361,4.8,20.4);
  box('gate-right',-7.2,3,348,361,4.8,20.4);
  box('lintel',-14.4,-7.2,348,361,12.8,20.4);
  prop('portal',-10.8,4.8,360.6,7.2,8);
  for(let j=0;j<7;j++)for(const s of [-1,1]){
    const x=s<0?-51.6:44.4;
    col(x,292+j*12,sea,5.4+2.4*j,3.6);
  }
}
