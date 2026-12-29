// Covered exterior passage at the turn after the long jump. Leave the
// second bay open to the diagonal takeoff for the music rooms.
export function veranda({box}){
  // Set the jamb slightly proud of the deck to avoid flush end faces.
  box('veranda-wall',31,33.5,13.98,26,-24,8.6,'veranda');
  box('veranda-roof',31,39.35,14,26,8.6,8.96,'veranda');
  box('veranda-sill',38.76,39,14,18.35,4.5,5.49,'veranda');
  for(const z of [14,18])box('veranda-post',38.65,39,z,z+.35,5.49,8.6,'veranda');
}

const iron=0x303735,putty=0xb8b7a5,enamel=0x456775,steel=36,lit=43;
function door({box,pane,text},number){
  box(0,1.4,-.033,1.31,2.8,.061,iron);
  pane(0,1.13,-.066,1.16,2.22,enamel);
  for(const side of [-1,1]){
    box(.61*side,1.12,-.081,.059,2.24,.061,0x334953);
    pane(.264*side,.61,-.07,.43,.91,0x2c4551);
    pane(.264*side,.61,-.075,.4,.88,0x486c78);
    pane(.275*side,2.52,-.068,.51,.39,0x182729,37);
  }
  pane(0,1.65,-.073,.85,.88,0x253235);
  pane(0,1.65,-.079,.79,.82,0x192729,37);
  for(let j=-2;j<=2;j++)pane(j*.131,1.65,-.082,.018,.87,0x68797b,steel);
  box(.477,1.03,-.101,.065,.17,.048,iron,steel);
  box(.427,1.069,-.148,.152,.028,.037,putty,steel);
  pane(0,.071,-.08,1.14,.128,0x677275,steel);
  box(.9,2.31,-.024,.36,.177,.04,0x2e586b);
  text(number,.9,2.31,-.05,.291,.14,0xf4f1dc);
}

function windowBay({pane,box}){
  pane(0,1.98,-.012,2.74,1.83,0x425250);
  pane(0,1.99,-.021,2.63,1.699,0x111c1e,37);
  pane(.66,1.995,-.025,1.24,1.55,0x233033);
  for(const u of [-1.32,-.66,0,.66,1.32])box(u,1.99,-.044,.047,1.76,.057,0x87918a,steel);
  for(const h of [1.14,2.36,2.84])box(0,h,-.047,2.69,.048,.055,0x667671,steel);
  for(let j=-9;j<=9;j++)box(.139*j,1.997,-.105,.016,1.743,.02,iron);
  for(const y of [1.39,2.25])box(0,y,-.117,2.64,.024,.021,iron);
  box(0,1.076,-.084,2.84,.087,.173,0xb9b6a5);
}
function meters({box,pane,line}){
  for(const u of [-.134,.134]){
    box(u,1.84,-.092,.251,.395,.167,0xc0bfae,steel);
    pane(u,1.9,-.182,.178,.122,0x242e2e);
    pane(u,1.91,-.184,.126,.064,0x66796e);
    pane(u,1.738,-.184,.121,.026,0x8d4122);
    line([u,2.04,-.063],[u,3.26,-.063],.031,iron);
    line([u,1.64,-.077],[u,1.49,-.072],.026,iron);
    line([u,1.49,-.072],[0,1.38,-.058],.026,iron);
  }
  box(0,1.35,-.054,.165,.139,.087,0x999787);
  box(0,.665,-.028,.031,1.33,.031,0xd3c8b2);
}
export function corridor({child}){
  const wall=child(33.5,4.5,14,-Math.PI/2);
  wall.box(6,.068,-.013,12,.136,.025,0x37474e);
  for(let i=0;i<2;i++){
    door(wall.child(1.03+i*6,0,0),String(301+i));
    meters(wall.child(2.23+i*6,0,0));
    windowBay(wall.child(4.21+i*6,0,0));
  }
  for(const h of [3.26,3.31,3.37])wall.box(6,h,-.071,12,.026,.028,iron);
  for(let j=0;j<8;j++)wall.box(.43+j*1.57,3.313,-.059,.046,.212,.115,0x626656,steel);
  const roof=child(36.14,8.6,14);
  roof.box(0,-.02,6,.038,.039,12,0x87897b);
  roof.box(2.9,-.16,6,.46,.32,12,0x9a9d96);
  roof.box(2.53,-.199,6,.162,.16,12,0x878d88,steel);
  roof.box(2.738,-.325,6,.068,.069,12,0xb6ae99,steel);
  for(const z of [.47,4.51,8.41,11.73]){
    roof.box(2.53,-.201,z,.19,.191,.095,iron,steel);
    roof.box(2.53,-.072,z,.044,.134,.033,iron,steel);
  }
  for(const z of [2.22,8.65]){
    roof.box(0,-.07,z,1.46,.094,.235,0x646c65,steel);
    for(const s of [-1,1])roof.box(0,-.141,z+s*.055,1.373,.048,.044,0xdde9d9,lit);
    roof.light(0,-.24,z,.95,.56,0xd8f4dc);
  }
  const exit=roof.child(-1.62,0,11.26);
  for(const u of [-.29,.29])exit.box(u,-.265,0,.02,.53,.021,iron);
  exit.box(0,-.654,0,.921,.278,.085,0x243637);
  exit.pane(0,-.65,-.045,.874,.229,0x0c8d54,42);
  exit.text('安全出口',0,-.65,-.051,.78,.202,0xb9ffd4,40);
  exit.light(0,-.69,-.08,.16,.396,0x69ffa2);
}
