// Floor plan folds around the plant room. The north atrium and sunken
// archive link the two wings at different heights. A sorting hall turns
// back towards the only exit, one storey above the starting room.
export function backrooms(g){
  const {box,deck,rail,ramp,slot,prop}=g;
  const wall=(a,b,c,d,h=8.4,y=0)=>box('paper',a,b,c,d,y,h,'paper');
  const post=(x,z,h=8.4,y=0,w=1.8)=>wall(x-w/2,x+w/2,z-w/2,z+w/2,h,y);
  const table=(a,b,c,d,y=0,h=1.04)=>box('file',a,b,c,d,y,y+h,'file','sill');
  const roof=(a,b,c,d,h)=>deck('ceiling',a,b,c,d,h+.5,.5,'coffers');
  // Dusty ceiling panels are positioned relative to the actual rooms.
  function lit(a,b,c,d,h,pitch=6){
    for(let z=c;z<d;z+=pitch)for(let x=a;x<b;x+=pitch){
      if(Math.sin(23*x+13*z)*Math.sin(x-z)>.79)continue;
      prop('panel',x,h,z);
    }
  }
  wall(-19,-18,-13,104,10);wall(122,123,-13,104);
  wall(-18,122,103,104);
  wall(-18,17,-13,-12,4.7,-3);
  wall(17,91,-13,-12,12,-3);wall(101,122,-13,-12,12,-3);
  wall(91,101,-13,-12,12,6.6);
  wall(17,76,-12,30);
  deck('lobby',-18,17,-12,29,0,1);
  // The ceiling of reception is also the floor of the last room.
  // These openings are covered by walkable grating on both sides.
  const roofTile=(a,b,c,d)=>deck('clerestory',a,b,c,d,4.7,.5,'gallery');
  roofTile(-18,17,-12,-3);roofTile(-18,17,6,29);
  roofTile(-18,-4.8,-3,6);roofTile(4.8,17,-3,6);
  deck('grille',-4.8,4.8,-3,6,4.7,.5,'grille');
  prop('grille',0,4.7,1.5,9.6,9);
  lit(-15.6,17,-9.6,29,4.2,4.8);
  wall(-18,-5.4,6,10.2,4.2);wall(4.2,11,10.8,14.4,4.2);
  wall(-9.6,-7.8,-5.4,2.4,4.2);wall(7.8,9.6,-12,3,4.2);
  wall(-4.8,-3,13.2,25.8,4.2);wall(9.6,12,20.4,29,4.2);
  wall(-14,-7.8,20.4,22.2,4.2);
  table(-3,4.2,16.8,17.48);
  slot(4.2,9.6,22,24,0,4.2,'shutter');
  prop('ball',-11,.18,12.6,.18);
  prop('socket',-3,.35,18.2,1);
  // Archive room. The recessed path catches a late kick. It exits by
  // a ramp; high shelves provide a transfer to the mezzanine at right.
  roof(-18,17,29,66,8.4);lit(-15.6,17,32.4,66,8.4);
  box('ceiling-step',-18,17,28.8,29,4.2,8.4,'paper');
  deck('trench',-3.85,3.85,29,66,-2.4);
  g.switches('records',0,5.2,28,65,-2.4,8.4,[[42,-1,.54],[54,1,.58]],'paper');
  for(const z of [33,39,45,51,57,63])prop('panel',0,8.4,z);
  ramp('trench-out',-2.6,2.6,57,66,-2.4,0);
  deck('stacks',-18,-3.85,29,66,0);
  deck('stacks',3.85,17,29,66,0);
  ramp('stacks-spine',-16,-9,29,40,0,3.3);
  deck('overlook',-16,-9,40,49,3.3);
  deck('overlook',-16,-9,54.2,66,3.3);
  wall(-9,-7.8,39,61);
  table(-7.8,-3.85,44,44.7);
  slot(-7.8,-3.85,55,57,0,6.6,'shutter');
  wall(-18,-14.4,56,59,3.3);
  wall(7,9,30,46);
  slot(3.85,7,36,38,0,4.2,'shutter');table(9,17,33,33.5);
  wall(11,17,45,50);table(3.85,10.8,53,53.6);
  wall(12.6,14.4,59,66);
  // Long way around the north. A continuous low floor, overhead shortcuts
  // and rooms beneath them can trade places through gaps in the balustrade.
  deck('north',-18,122,66,103,0,1.6);
  roof(-18,122,66,103,8.4);lit(-15.6,122,68.4,103,8.4);
  ramp('view',-16,-9,66,80,3.3,0);
  for(const x of [-10,5,27,47,71,94,113])for(const z of [71,90,99])post(x,z);
  wall(-7.2,-4.8,78,93);wall(7.8,10.2,83,103);
  wall(17,21,65,77);wall(17,21,83,96);
  box('airshaft',21,43,73,76,0,3,'file');
  box('spine',25,38,82,87,0,8.4,'paper');
  const n=g.turn(0,80,1,'north');
  n.rail(-3,3,17,0,.88,'file');n.slot(-2,4,33,35,0,4.2,'shutter');
  n.ramp('slope',-16,-10,21,36,0,3.3);
  n.deck('balcony',-16,-10,36,49,3.3);
  n.deck('balcony',-16,-10,54.4,68,3.3);
  n.ramp('exit',-16,-10,68,82,3.3,0);
  wall(43,45,68,79);wall(43,45,86,95,3.3);
  wall(53,56,75,85,3.6);wall(64,67,79,95);
  wall(58,69,68,71);table(43,55,91,91.6,3.3);
  n.rail(-6,2,46,0,.99,'file');n.slot(1,9,60,62,0,6.3,'shutter');
  n.rail(-2,5,73,0,.99,'file');wall(78,81,82,103);
  wall(84,87,66,76);wall(99,103,75,84,3.6);
  wall(108,110,80,103);prop('ball',114,.18,85,.18);
  // The inner route crosses the building in half the floor space. Both
  // openings to the archive can reach its long elevated central bookcase.
  roof(17,76,30,66,8.4);lit(20.4,76,32.4,66,8.4);
  deck('storage',17,76,30,66,-3.3);
  wall(17,19,41,52,8.4,-3.3);wall(17,19,59,66,8.4,-3.3);
  ramp('down',17,31,30,41,0,-3.3,true);
  // Stay on the file tops to keep the take-off at lobby height. Dropping
  // either side leaves the slower, walkable route beneath the stacks.
  deck('binder',17,30,33.4,35.46,0,.48,'file');
  ramp('up',17,31,52,59,0,3.3,true);
  wall(20,37,44,47,6,-3.3);
  const m=g.turn(0,36,1,'archive');
  m.switches('aisle',0,5.2,30,67,-3.3,8.4,[[43,1,.56],[55,-1,.52]],'paper');
  m.divide(0,45.5,1.5,2.6,-3.3,8.4,'file');
  m.deck('entry',-2.6,2.6,30,34,0);
  m.ramp('exit',-2.6,2.6,60,76,-3.3,0);
  m.rail(-2.6,2.6,32,0,.8,'file');
  deck('shelf',31,46,52,59,3.3);deck('shelf',51.6,68,52,59,3.3);
  ramp('landing',68,76,52,59,3.3,0,true);
  wall(38,57,50,52,8.4,-3.3);wall(60,63,55,66,3.3,-3.3);
  wall(68,72,41,52,8.4,-3.3);
  ramp('storage-out',62,76,44,50,-3.3,0,true);
  ramp('north-exit',26,34,55,66,-3.3,0);
  wall(18,76,64,66,8.4,0);
  wall(38,41,48,55,0,-3.3);
  // East end runs back towards reception below the mezzanine.
  deck('east',76,122,-12,66,0);
  roof(76,122,22,66,8.4);lit(79.2,122,24,66,8.4);
  wall(89,91,40,62);wall(102,104,46,66);
  wall(110,116,55,58);wall(87,92,28,35);wall(100,106,28,35);
  wall(111,113,17,44);wall(76,83,40,42);post(84,57);post(107,38);
  table(91,102,54,54.7);
  slot(91,102,39,41,0,6.6,'shutter');
  slot(112,122,48,50,0,4.2,'shutter');
  ramp('east-balcony',104,110,45,66,3.6,0);
  deck('east-balcony',104,110,30,45,3.6);
  deck('view',82,110,25,30,3.6);
  wall(76,90,20,22,8.4,5.4);wall(102,122,20,22,8.4,5.4);
  box('drop',90,102,21.8,22,6.6,8.4,'paper');
  ramp('door-ramp',90,102,8,22,2.8,0);
  deck('door-platform',83,109,-9,8,2.8,2.8);
  ramp('door-return',83,90,8,20,2.8,0);
  ramp('door-return',102,109,8,20,2.8,0);
  wall(76,93.35,-5,2.4,6.6,2.8);wall(98.65,122,-5,2.4,6.6,2.8);
  roof(76,122,-12,22,6.6);lit(79.2,122,-9.6,22,6.6,4.8);
  wall(83,91,-10,-9,6.6,0);wall(101,109,-10,-9,6.6,0);
  deck('through',91,101,-19,-9,2.8,2.8);
  // The mail hall takes the building back over its own entrance.
  mailHall(g,{wall,lit,roof,table});
}

// A second, taller room with a sunken belt, two raised walkways and an
// overhead return. Reaching the first floor does not require a checkpoint.
function mailHall(g,{wall,lit,roof,table}){
  const {box,deck,ramp,rail,slot,prop}=g;
  const H=12,base=-2.4;
  const divider=(a,b,c,d,h=H)=>wall(a,b,c,d,h,base);
  const stack=(a,b,c,d,h)=>box('mail',a,b,c,d,base,h,'file');
  divider(-19,-18,-105,-13);divider(122,123,-105,-13);
  divider(-18,122,-105,-104);
  divider(17,72,-53,-13);
  deck('mail-floor',-18,122,-104,-13,base,1.2);
  roof(-18,122,-104,-53,H);lit(-15,122,-101,-53,H,7.2);
  roof(72,122,-53,-13,H);lit(75,122,-50,-13,H,6);
  roof(-18,17,-53,-13,H);lit(-15,17,-50,-13,H,6);
  // A short clear ledge to look into the well before choosing a line.
  deck('foyer',76,91,-25,-13,2.8);deck('foyer',101,119,-25,-13,2.8);
  deck('foyer',91,101,-25,-19,2.8);
  ramp('conveyor',91,101,-49,-25,-.8,2.8);
  deck('belt-turn',91,101,-73,-49,-.8);
  slot(91,101,-37,-35,1.3,8,'shutter');
  stack(89,91,-50,-30,5.6);stack(101,103,-42,-30,8.7);
  divider(73,79,-41,-31);divider(116,122,-49,-39);
  stack(75,83,-51,-45,1.5);stack(106,109,-73,-51,3.6);
  stack(102,105,-62,-54,3);divider(112,115,-78,-53);
  // The inside balcony rounds a blind corner and starts rising to the west.
  deck('zip',79,89,-64,-25,2.8);
  slot(79,89,-34,-31,2.8,8.1,'shutter');
  rail(79,89,-48,2.8,1.04,'file');
  ramp('long-way',103,115,-48,-25,6.2,2.8);
  deck('long-way',103,115,-61,-48,6.2);
  deck('long-way',103,112,-86,-66.4,6.2);
  ramp('low-return',114,122,-99,-79,4.7,base);
  // Local forward points west, local right points north.
  const m=g.turn(96,-68,3,'post');
  m.deck('elbow',-4.2,4.2,4,14,-.8);
  m.switches('belt',0,5.5,9,78,base,H,[[23,-1,.5],[36,1,.54],[50,-1,.55],[65,1,.52]],'file');
  m.divide(0,26,1.6,2.5,base,10.8,'paper');
  m.divide(0,54,1.36,2.4,base,11.4,'paper');
  m.ramp('exit',-2.75,2.75,68,84,base,1.2);
  m.deck('exit',-2.75,2.75,84,95,1.2);
  // Banks of fluorescent tubes alternate with unlit parts of the belt.
  for(let i=14;i<78;i+=12)m.prop('tubes',0,H,i,5.8,5.8);
  m.deck('inside',4.1,15,17,41,2.8);
  m.deck('inside',4.1,15,46.5,61,2.8);
  m.ramp('incline',4.1,15,61,79,2.8,4.7);
  m.deck('bridge',4.1,15,79,87.9,4.7);
  m.rail(4.1,15,32,2.8,.89,'file');
  m.slot(4.1,15,53,55,2.8,11.1,'shutter');
  divider(59,64,-57,-53);divider(26,32,-64,-60);
  m.deck('outside',-25,-10,-13,15,6.2);
  m.ramp('outside',-25,-10,15,39,6.2,1.5);
  m.deck('outside',-25,-10,39,65,1.5);
  m.ramp('outside',-25,-10,65,87,1.5,4.7);
  m.deck('outside',-25,-10,87,110,4.7);
  m.slot(-25,-10,28,30,3.66,10,'shutter');
  m.rail(-25,-10,49,1.5,.85,'file');
  for(const x of [-15,12,40,63,90,112]){
    divider(x,x+2,-100,-94);divider(x,x+2,-77,-74);
  }
  stack(19,29,-93,-86,7.8);stack(65,80,-84,-78,6.2);
  ramp('return-from-belt',57,64,-78,-72,1.5,base);
  // The low level has its own return ramps. A miss never leaves the player
  // underneath a walkway with no way back up.
  ramp('outer-up',-14,-6,-86,-70,4.7,base);
  ramp('bindery',-14,-6,-65,-38,base,4.7);
  ramp('belt-riser',1,8,-65.25,-53,1.2,4.7);
  deck('corner',-3,8,-70.75,-65.25,1.2);
  box('upper-entry',-1,17,-53,-29,base,4.7,'carpet');
  box('return',-18,17,-29,-13,base,4.7,'carpet');
  box('rear-balcony',-14,-6,-38,-29,base,4.7,'carpet');
  box('service-spine',-6,-1,-35,-29,base,4.7,'carpet');
  divider(-6,-1,-62,-35);divider(9,12,-45,-23);
  divider(-16,-12,-34,-20);divider(-5,4,-25,-23);
  table(-1,9,-42, -41.5,4.7);
  slot(-1,9,-33,-30,4.7,9.2,'shutter');
  rail(-12,-5,-27,4.7,.94,'file');
  // Reception is recognizable through the metal flooring. Its actual desk,
  // carpet and lower fluorescent fixtures are visible through the slats.
  roof(-18,17,-13,29,9.6);lit(-15.6,17,-10.2,29,9.6,4.8);
  wall(-18,17,27,29,9.6,4.7);wall(17,18,-13,29,10,4.7);
  wall(-18,-6.6,-13,-12,10,4.7);wall(6.6,17,-13,-12,10,4.7);
  wall(-18,-5.4,6,10.2,9.6,4.7);wall(4.2,17,10.8,14.4,9.6,4.7);
  wall(-9.6,-7.8,-5.4,2.4,9.6,4.7);wall(7.8,9.6,-12,3,9.6,4.7);
  wall(-18,-2.65,17.2,23,9.6,4.7);wall(2.65,17,17.2,23,9.6,4.7);
  table(-4.2,3,-6,-5.32,4.7);
  prop('ball',-11,4.88,12.6,.18);
  prop('portal',0,4.7,19.8,5.3,4.1);
}
