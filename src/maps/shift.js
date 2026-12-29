import {routeFor} from './years.js';

export const route=routeFor([
  ['开放办公区',0,0,0,0,'沿工位中间的过道翻过两张桌子，滑过半开的门。跳过复印间的两处断口，进前厅后右转。'],
  ['空中连廊',0,0,73,1,'在两排落地窗之间连跳过三处断口。也可以贴着玻璃跑，到了对面的前厅再右转。'],
  ['档案室',68,0,73,2,'穿过档案柜，滑过低门。跳到会议长桌上，沿桌面跑到另一端，再跳回地板。'],
  ['电梯厅',68,0,9,1,'向左转进电梯走廊，翻过前台，滑过半开的门。跑进开着门的电梯。']
],[108,0,9,1.14],'电梯',-4.8);

const ceiling=3.9,east=Math.PI/2;
export function shift(g){
  // Every room is at the same height. The two turns have separate floor
  // slabs, so a wall run past a landing cannot advance the checkpoint.
  const floor=(name,x0,x1,z0,z1,skin='officeCarpet')=>g.deck(name,x0,x1,z0,z1,0,.44,skin);
  const roof=(x0,x1,z0,z1)=>g.box('ceiling',x0,x1,z0,z1,ceiling,ceiling+.25,'acoustic');
  const wall=(x0,x1,z0,z1)=>g.box('wall',x0,x1,z0,z1,0,ceiling,'officeWall');
  // Draw frames on the room side of each pane, including at the breaks
  // in the bridge where the panes serve as continuous wall-run faces.
  function windowAt(x,z,width,q){
    g.turn(x,z,q,'window').box('pane',-width/2,width/2,0,.12,0,ceiling,'officeGlass');
    g.prop('shiftWindow',x,0,z,width,q*east);
  }
  function slot(x,z,q,halfWidth){
    const local=g.turn(x,z,q,'door'),r=1.7;
    local.box('left',-halfWidth,-r,-.13,.13,0,ceiling,'officeWall');
    local.box('right',r,halfWidth,-.13,.13,0,ceiling,'officeWall');
    local.box('panel',-r,r,-.13,.13,1.19,ceiling,'oak','slot');
    g.prop('officeSlot',x,1.19,z,r*2,q*east);
  }
  function desk(x,z,q,w,d){
    const t=g.turn(x,z,q,'office');
    t.box('desk',-w/2,w/2,-d/2,d/2,.71,.82,'desk','sill');
    for(const s of [-1,1]){
      const a=s*(w/2-.13);
      t.box('leg',a-.05,a+.05,-d/2+.05,d/2-.05,0,.71,'oak');
    }
    g.prop('officeDesk',x,.82,z,w,d,q*east);
  }

  // West tower. Each bay has a clear entry facing the middle aisle.
  floor('workstations',-6.6,6.6,-8,32);
  roof(-6.6,6.6,-8,32);
  wall(-6.6,6.6,-8.2,-8);
  wall(-6.8,-6.6,-8,32);
  windowAt(6.6,12,40,1);
  for(const side of [-1,1])for(let i=0;i<8;i++){
    const x=side*3.12,z=5*i-4;
    g.box('worktop',x-1.4,x+1.4,z-.42,z+.42,.68,.76,'desk');
    g.box('pedestal',x+side-.26,x+side+.26,z-.37,z+.37,0,.68,'filing');
    g.box('divider',x-1.65,x+1.65,z+.42,z+.52,0,1.36,'partition');
    g.box('return',side*4.72-.05,side*4.72+.05,z-1.42,z+.42,0,1.36,'partition');
    g.prop('cubicle',x,.76,z,side,i);
  }
  desk(0,10,0,3.34,.88);
  desk(0,20,0,3.34,.88);
  slot(0,32,0,6.6);

  roof(-3,3,32,67);
  wall(-3.2,-3,32.13,67);
  windowAt(3,49.5,35,1);
  for(const [a,b] of [[32,42],[45.6,54],[57.8,67]]){
    floor('copy-room',-3,3,a,b);
    for(const x of [-2.54,2.54])
      g.box('copier-files',x-.42,x+.42,a+1,b-1,0,x>0?.96:2.11,'filing');
  }

  // Landings cover the full depth of the bridge approaches. The only
  // openings are the doors into each tower and the span between them.
  floor('west-landing',-6,6,67,79,'tileLobby');
  roof(-6,6,67,79);
  wall(-6.2,-6,67,79);
  wall(-6,6,79,79.2);
  wall(-6,-3,66.8,67);
  wall(3,6,66.8,67);
  for(const x of [6,61.8]){
    wall(x,x+.2,67,70);
    wall(x,x+.2,76,79);
  }
  roof(6,62,70,76);
  windowAt(34,76,56,0);
  windowAt(34,70,56,2);
  for(const [a,b] of [[6,17],[21,31],[35,46],[50,62]])floor('skybridge',a,b,70,76,'tileLobby');

  floor('east-landing',62,74,67,79,'tileLobby');
  roof(62,74,67,79);
  wall(62,74,79,79.2);
  windowAt(74,73,12,1);

  // East tower. A long conference table is the only intermediate landing
  // over the open floor. Its actual surface and end panels catch the feet.
  roof(62,74,15,67);
  wall(61.8,62,3,67);
  windowAt(74,41,52,1);
  floor('archives',62,74,47,67);
  slot(68,56,2,6);
  for(const x of [63.1,65.34,70.66,72.9]){
    for(const [a,b] of [[49,54],[58,65]])g.box('files',x-.48,x+.48,a,b,0,2.27,'filing');
  }
  desk(68,38.7,2,3.1,9.4);
  floor('boardroom',62,74,15,30.5,'parquet');

  floor('reception',62,75,3,15,'tileLobby');
  roof(62,75,3,15);
  wall(62,75,2.8,3);
  wall(74,75,15,15.2);
  wall(75,75.2,3,6);
  wall(75,75.2,12,15);
  floor('hall',75,105,6,12,'tileLobby');
  roof(75,105,6,12);
  wall(75,105,12,12.2);
  windowAt(90,6,30,2);
  desk(84.5,9,1,4.6,.98);
  slot(95,9,1,3);

  // The finish radius is wholly inside the car. The front, side and
  // back walls prevent shortcuts or a finish outside the open doors.
  wall(105,105.25,6,7.95);
  wall(105,105.25,10.05,12);
  g.box('lintel',105,105.25,7.95,10.05,2.45,ceiling,'elevator');
  floor('car',105,110,7.35,10.65,'elevator');
  for(const z of [7.25,10.75])g.box('car-side',105.25,110,z-.1,z+.1,0,2.85,'elevator');
  g.box('car-back',110,110.2,7.35,10.65,0,2.85,'elevator');
  g.box('car-ceiling',105.25,110,7.35,10.65,2.85,3.1,'acoustic');
}
