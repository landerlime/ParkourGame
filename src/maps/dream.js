// An empty village above the clouds. The red front doors keep getting
// larger. At the top of the final meadow only the doorway remains.
export function dream(g){
  const {box,deck,ramp,rail,slot,prop}=g;
  const bank=(a,b,c,d,y,skin='lawn')=>box('hill',a,b,c,d,-62,y,skin);
  const house=(x,z,w,d,base,h)=>{
    const l=x-w/2,r=x+w/2;
    box('dwelling',l,r,z-d/2,z+d/2,base,h,'stucco');
    const ridge=h+Math.min(3.3,w*.29);
    ramp('roof',l,x,z-d/2,z+d/2,h,ridge,true,'roof',.14);
    ramp('roof',x,r,z-d/2,z+d/2,ridge,h,true,'roof',.14);
    prop('house',x,h,z,w,d,base);
  };
  const frame=(x,y,z,w,h)=>{
    box('jamb',x-w/2-.64,x-w/2,z,z+.72,y,y+h,'carmine');
    box('jamb',x+w/2,x+w/2+.64,z,z+.72,y,y+h,'carmine');
    box('lintel',x-w/2-.64,x+w/2+.64,z,z+.72,y+h,y+h+.72,'carmine');
  };
  // Village green, an empty doorway, then a long slide under a low sill.
  bank(-24,26,-15,22,0);
  bank(-35,-24,-7,32,-2.8);bank(26,42,-8,25,-2.2);
  frame(0,0,12,5.8,6.8);rail(-3,2.9,18,0,.9,'fence');
  house(-14,13,8,11,0,3.6);house(19,17,10,10,0,4.5);
  ramp('meadow',-12,10,22,47,0,-4,false,'lawn');
  slot(-5,5,37,39,-2.4,2.8,'stucco');
  prop('dormer',0,-1.22,36.98,9.8,4,3);
  deck('porch-eaves',-7.18,7.18,36.76,39.2,3.1,.3,'roof');
  box('porch-l',-7,-5,37,39,-4,2.8,'stucco');
  box('porch-r',5,7,37,39,-4,2.8,'stucco');
  bank(-26,-12,22,46,0);ramp('rise',10,26,22,40,0,3.6,false,'lawn');
  bank(10,30,40,47,3.6);
  bank(-12,10,47,52,-4);
  // A split through the chalk bank. A fence at the drop conceals the
  // recovery hollow, visible again through the gaps in the houses.
  bank(-27,30,52,100,-7.2);
  g.switches('cutting',0,5.2,48,98,-7.2,7,[[64,-1,.54,-7.2,4.1],[76,1,.55,-7.2,5.55],[88,-1,.53]],'stucco');
  deck('overpass',-12,12,81,85,7.6,.6,'lawn');
  ramp('overpass-ramp',4,12,60,81,3.6,7.6,false,'lawn');
  box('arch-start',4,5.2,60,68,-7.2,3,'stucco');
  box('gable-crossing',-11.6,-10,81,85,-7.2,7,'stucco');
  ramp('channel-out',-2.6,2.6,90,100,-7.2,-3,false,'lawn');
  ramp('down',-26,-12,46,62,0,-3,false,'lawn');
  deck('road',-26,-12,62,77,-3,2.4,'lawn');
  deck('road',-26,-12,82,100,-3,3.4,'lawn');
  house(-18,69,8,10,-3,.6);
  box('fence',-27,-26,63,96,-7.2,1.8,'stucco');
  ramp('return',-12,-5,85,100,-7.2,-3,false,'lawn');
  deck('high-road',12,24,47,66,3.6,2.2,'lawn');
  deck('roof-bridge',12,24,71.5,86,3.6,2.2,'lawn');
  ramp('dive',12,24,86,100,3.6,-3,false,'lawn');
  rail(12,24,59,3.6,1.04,'fence');
  box('wall-road',24,26,54,83,-7.2,9.6,'stucco');
  house(8,76,7,16,-7.2,-1.8);
  ramp('return',5,12,86,100,-7.2,-3,false,'lawn');
  bank(-36,39,100,121,-3);frame(0,-3,109,8,9.2);
  // Twin stairs wind around a red house. Cross the high gallery, climb
  // onto a roof from a lower meadow, or use the stepped orchard at its foot.
  house(0,134,16,23,-12,6.4);
  bank(-48,48,121,179,-6.2);
  ramp('west-lane',-23,-8,121,145,-3,4,false,'lawn');
  deck('terrace',-23,-8,145,160,4,2.5,'lawn');
  house(-20,152,6,8,4,7.2);
  box('low-wall',-17,-8,149,151,4,5.6,'stucco');
  deck('west-return',-25,-8,165.3,179,4,1.6,'lawn');
  box('long-gable',-8,-5.6,145.5,175,-6.2,11.2,'stucco');
  ramp('east-lane',8,23,121,145,-3,4,false,'lawn');
  deck('terrace',8,23,145,164,4,2.5,'lawn');
  deck('near-return',8,23,169.4,179,4,2.5,'lawn');
  house(26,159,6,31,-6.2,8.6);
  rail(8,23,152,4,.87,'fence');
  slot(8,16,158,160,4,8.6,'stucco');
  box('porch-end',15.45,16.1,158,160,4,8.6,'carmine');
  deck('porch-eaves',8,16.18,157.6,160.4,8.82,.22,'roof');
  prop('dormer',12,5.18,157.97,7.76,3.42,2);
  deck('ridge',-8,8,153,161,8.6,.78,'roof');
  box('ridge-end',5.6,8,146,162,-6.2,7,'stucco');
  ramp('west-out',-42,-26,141,179,-6.2,4,false,'lawn');
  ramp('east-out',31,45,141,179,-6.2,4,false,'lawn');
  for(let i=0;i<4;i++)box('orchard',-5.6,5.6,153+i*6.5,159.5+i*6.5,-6.2,-3.65+2.55*i,'lawn');
  bank(-42,46,179,199,4);frame(0,4,188,10,12.6);
  house(-28,188,11,10,4,9.3);house(35,190,9,9,4,8);
  // Two high viaducts, one deep lane. No floating platforms: all piers
  // continue down into the clouds and both arcades share their abutments.
  bank(-39,42,199,257,-4.4);
  ramp('east-flight',12,26,199,218,4,8.8,false,'lawn');
  deck('east-high',12,26,218,228,8.8,1.2,'bridge');
  deck('east-high',12,26,233,248,8.8,1.2,'bridge');
  ramp('east-tail',12,26,248,257,8.8,6,false,'lawn');
  house(30,230,8,41,-4.4,11.6);
  for(const z of [215,223,239,250])box('pier',12,15,z,z+2,-4.4,7.6,'stucco');
  bank(-10,7,199,209,4);
  g.switches('skywalk',-1,5.5,201,247,.85,16,[[219,1,.56,-4.4],[232,-1,.52,-4.4]],'carmine');
  // The high faces stay unbroken for a run. Recessed arches in the piers
  // below let someone who missed the line see both recovery ramps.
  for(const x of [-5,1.75])for(const [a,b] of [[201,221],[229,237],[245,247]])
    box('arcade',x,x+1.25,a,b,-4.4,.85,'carmine');
  // The bell tower rises free of either wall. Take the outer edge until
  // the gap beyond it opens, or stay down in the meadow below the bridge.
  g.divide(-1,221.8,1.54,2.67,-4.4,17.6,'stucco');
  deck('last-span',-5,3,242,257,6.0,1.5,'bridge');
  box('support',-1.75,-.25,250,253,-4.4,4.5,'stucco');
  ramp('recovery',-16,-9,226,257,-4.4,6,false,'lawn');
  ramp('recovery',7,11,226,257,-4.4,6,false,'lawn');
  ramp('western-path',-32,-19,199,220,4,0,false,'lawn');
  slot(-32,-19,212,214,1.55,5.2,'stucco');
  deck('western-path',-32,-19,220,230,0,1.6,'lawn');
  ramp('western-path',-32,-19,235,257,0,6,false,'lawn');
  box('boundary',-19,-17,208,244,-4.4,6.8,'stucco');
  // The meadow climbs past a house half sunk in the earth.
  bank(-35,33,257,273,6);
  ramp('field',-35,-18,273,312,6,12,false,'lawn');
  ramp('field',-18,-2,273,289,6,9,false,'lawn');
  bank(-18,-2,289,300,9);bank(-18,-2,300,312,12);
  ramp('field',-2,24,273,312,6,12,false,'lawn');
  house(9,294,12,18,6,13.8);
  frame(-10,9,295,6,7.7);
  rail(-35,-18,288,8.34,1.03,'fence');
  bank(-44,0,312,333,12);
  bank(0,37,312,320,12);
  bank(5.6,37,320,333,12);
  bank(-44,37,333,380,5.9);
  bank(0,5.6,320,333,9.2);
  // The school is a hollow shell. The upper balcony turns twice over the
  // same playground that is reachable through a low opening in the facade.
  const wing=(l,r,c,d,h=25,base=5.9)=>{
    box('classroom',l,r,c,d,base,h,'school');
    deck('tiles',l-.16,r+.16,c-.16,d+.16,h+.25,.25,'roof');
  };
  wing(-26,-15,333,345);wing(-5,21,333,345);
  wing(-15,-5,333,345,25,13.18);
  slot(-15,-5,332.7,333,12,17,'shutter');
  box('threshold',-15,-5,333,336,5.9,12,'stucco');
  ramp('alley',-15,-5,336,353,12,5.9,false,'bridge');
  wing(-24,-9,358,363);wing(-3,9,358,363);wing(-9,-3,358,363,25,9.8);
  slot(-9,-3,357.6,358,5.9,13,'shutter');
  // A second opening is carved through the middle mass at ground level.
  // Its two shoulders double as the end of a sprint along the yard.
  wing(-40,-36,333,361,23);
  ramp('west-roof',-36,-26,333,350,12,16,false,'lawn');
  deck('playground-wall',-36,-26,350,359,16,2.5,'lawn');
  deck('return-roof',-36,-26,364,380,16,2.5,'lawn');
  box('western-spine',-26,-24,345,380,5.9,22,'stucco');
  box('gatepost',-35,-32,351,354,16,19.2,'carmine');
  ramp('west-recover',-44,-37,361,380,5.9,9,false,'lawn');
  // The upper line carries the energy of a slide all the way to the turn.
  ramp('covered-walk',21,32,333,361,12,5.9,false,'bridge');
  wing(32,37,326,360,24.5);
  slot(21,32,346,348,9.2,15.8,'stucco');
  deck('walk-roof',21,32,346,348,16,.22,'roof');
  prop('dormer',26.5,10.38,345.99,10.7,5.42,3);
  frame(26.5,5.9,363,6.8,12.9);
  // A short cross-wall catch escapes the lower gallery. The lateral
  // connection is visible from the entire far side of the playground.
  box('low-library',-11,-9,362,367,5.9,13.2,'stucco');
  box('low-library',-3,22,362,367,5.9,13.2,'stucco');
  box('low-library',-9,-3,363,367,9.8,13.2,'stucco');
  box('low-library',-16,19,374,377,5.9,12.4,'stucco');
  const yard=g.turn(0,370,3,'yard');
  yard.rail(-3,4,-14,5.9,.97,'fence');
  yard.slot(-3,4,-4,-2,5.9,11,'shutter');
  box('staircase',-16,-10,367,374,5.9,9,'bridge');
  deck('return',-24,-16,362,380,9,1.15,'bridge');
  ramp('outside',-24,-17,345,362,5.9,9,false,'bridge');
  ramp('rejoin',-16,-9,376.9,380,5.9,9,false,'lawn');
  ramp('east-recovery',21,37,367,380,5.9,9,false,'lawn');
  bank(-44,37,380,391,9);
  ramp('last-field',-35,25,391,405,9,12,false,'lawn');
  bank(-35,25,405,428,12);
  frame(-10,12,413,6.8,8);
  prop('portal',-10,12,414.4,6.8,8);
  prop('swings',5,9,384);
  prop('swings',-32,9,384);
  for(const x of [5,-32]){
    for(const s of [-1,1])for(const f of [-1,1]){
      const px=x+3.2*s,pz=384+f*1.35;
      box('trestle',px-.065,px+.065,pz-.065,pz+.065,9,12.52,'carmine');
    }
    box('top-bar',x-3.35,x+3.35,383.925,384.075,13.57,13.73,'carmine');
    box('seat',x-1.98,x-.83,383.78,384.22,9.62,9.74,'wood','sill');
    box('seat',x+.83,x+1.98,383.78,384.22,9.62,9.74,'wood','sill');
  }
  prop('ball',-3,6.23,350,.33);
  // Utility poles are physical at ground level. Hanging wires are above
  // the jump envelope, leaving the road clear below.
  const line=[[-6.6,0,0],[-10.6,-1,28],[-10,-7.2,55],[-8,-7.2,82],[-6,-3,110],
    [-26,-6.2,137],[-26,-6.2,167],[-19,4,189],[-14,-4.4,217],
    [-12,-4.4,249],[-18,6,271],[-18,8,296],[-19,12,318]];
  for(let i=0;i<line.length;i++){
    const [x,y,z]=line[i],top=y+(y<0?21:13);
    box('pole',x-.13,x+.13,z-.13,z+.13,y,top,'wood');
    prop('power',x,top,z,line[i-1]);
  }
}
