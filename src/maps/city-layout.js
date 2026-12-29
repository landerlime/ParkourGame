import {outskirts} from '../quarters.js';

export function city({block,lamps,arches,BASE}){
  const pier=(i,a,b,c,d,h,type='stone')=>block(i,a,b,c,d,BASE,h,type);
  const house=(i,a,b,c,d,h,base=BASE)=>block(i,a,b,c,d,base,h,'house');
  const slab=(i,a,b,c,d,h,th=1.18)=>block(i,a,b,c,d,h-th,h,'slab');
  const sill=(i,a,b,c,d,y,h=.94)=>block(i,a,b,c,d,y,y+h,'sill');
  const ramp=(i,a,b,c,d,y0,y1,side=false,base=Math.min(y0,y1)-1.6)=>block(i,a,b,c,d,base,Math.max(y0,y1),'ramp',{y0,y1,side});
  const light=(x,y,z,power=1,length=1.4,alongZ=false)=>lamps.push({x,y,z,power,length,alongZ});
  const slot=(i,a,b,c,d,y,h=3.54)=>block(i,a,b,c,d,y+1.18,y+h,'slot');
  // A semicircular intrados tangent to both jambs. Additional small collision
  // slices follow the curve at the spring line and are omitted from the mesh.
  function arch(i,a,b,c,d,y,rise,side=false){
    arches.push({i,a,b,c,d,y,rise,side});
    const center=side?(c+d)*.5:(a+b)*.5,r=side?(d-c)*.5:(b-a)*.5;
    for(let j=0;j<10;j++){
      const lo=center+r*j/10,hi=center+r*(j+1)/10,base=y+rise*Math.sqrt(1-((j+.5)/10)**2);
      for(const f of [false,true]){
        const l=f?lo:2*center-hi,h=f?hi:2*center-lo;
        side?block(i,a,b,l,h,base,y+rise,'arch'):block(i,l,h,c,d,base,y+rise,'arch');
      }
    }
  }

  // A second transverse passage above the street. The lower wall stays in
  // one piece so the long runnable face and its inside corner remain intact.
  function skyCut(id,a,b,c,d,top,through0,through1,deck,thick){
    house(id,a,b,c,d,deck-thick);
    house(id+'-stair',a,b,c,through0,top,deck-thick);
    house(id+'-abutment',a,b,through1,d,top,deck-thick);
    house(id+'-upper',a,b,through0,through1,top,deck+5.25);
    arch(id+'-arch',a,b,through0,through1,deck+2.91,2.34,true);
    light((a+b)*.5,deck+5.14,(through0+through1)*.5,1.42,1.84,true);
  }

  // The south abutment looks out over a vertical sea of cloud. The same wing
  // has an exterior shear face, a descending passage and an open upper cloister.
  const spawnFloor=slab('threshold',-17,3.7,-12,12,0,2.7);
  pier('foot',-15,-1.2,-10,12,-2.7);
  slab('nose',-1.2,2,12,16,0);
  house('windward',-3.45,-1.2,11,34,49);
  block('canopy',-17,-3.45,-7,31,5.8,7.1);
  house('entrance',-24,-17,-14,32,68);
  house('hearth',-10,-3.8,-6,1.5,5.8);
  block('peristyle',-10,-8.6,8,20,-7,5.8);
  block('peristyle',-10,-8.6,24,31,-7,5.8);
  light(-6,5.7,9,1.5,2.6,true);
  light(-13,5.7,22,1.7,1.8);
  ramp('throat',-8.6,-3.45,12,29,0,-3.8);
  ramp('loggia',-17,-10,12,30,0,2.9);
  slab('western-balcony',-18,-10,30,59,2.9);
  slab('forecourt',-10,-3.45,29,43,-3.8);
  slab('eave',-3.45,4.8,28,44,-.45,1.42);
  pier('apron',-3.45,2.15,33,44,-1.87);
  slab('well-step',-6.35,-3.45,35,40,-2.17);
  sill('balustrade',-8.6,-3.45,31.6,32.22,-3.8);
  block('brow',-3.45,3.18,39,43,.73,2.9,'slot');
  block('brow-leg',-3.45,-1.72,39,46,-.45,5.8);
  block('outer-leg',2.72,3.56,39,43,-.45,2.9);
  slab('overlook',-3.45,3.18,43,52,2.9,.83);
  light(.42,1.97,46,1.5,2);
  ramp('spillway',-2.35,4.8,44,61,-.45,-4.8);
  slab('side-bridge',4.8,13,32,38,-.45);
  pier('court-pier',13,25,28,45,1.55);
  sill('bench',4.4,5.1,32,38,-.45);
  house('beacon',16,22,36.5,43,25);
  slab('balcony-return',22,29,35,55,1.55);
  slab('ring-street',13,22,45,55,1.55);
  slab('side-column',-13,-10,59,72,2.9);
  slab('clerestory',-10,22,52,58,2.9);
  slab('library',-17,-2.35,43,68,-3.8,1.24);
  pier('stair',-20,-16,39,61,.4);
  house('index',-8,-3.45,44,49,19,-3.8);
  house('bookend',-13,-9,57,65,27,2.9);
  light(-6,-.04,56,1.5,0);
  slab('suspended-cloister',-49,-18,47,53,2.9);
  slab('garden',-32,-18,28,47,2.9,2.1);
  ramp('reader',-33,-24,7,28,0,2.9);
  slab('portico',-45,-17,-13,7,0);
  slab('inner-return',-17,-9,-12,-6,0);
  block('opening',-17,-15,-12,-2,0,10);
  block('ceiling',-27,-17,-8,6,4.7,11.5);
  // The wing behind the starting terrace is open, too.
  slab('south-gallery',-36,17,-30,-12,0,2);
  house('south-wall',-38,-32,-37,-15,46);
  house('south-counterweight',-14,-6,-29,-18,22);
  ramp('south-slope',17,42,-23,-15,0,5,true);
  slab('south-terrace',42,57,-32,6,5);

  // Across the cut. Four exits from this court, a mezzanine overhead and
  // daylight on both sides. There is no continuous straight line to the north.
  slab('nave',-12,9,61,76,-4.8,2.4);
  ramp('court-west',-22,-12,66,76,.5,-4.8,true);
  ramp('court-east',9,24,65,75,-4.8,1.4,true);
  house('bell',-11.7,11.6,76,97,37);
  house('bell-north',-11.7,11.6,106,115,37);
  house('bell-top',-11.7,11.6,97,106,37,7.1);
  slab('bell-through',-11.7,16,97,106,2.7);
  sill('gallery-sill',-1,.26,97,106,2.7,.81);
  light(-8,7,101.5,1.3,2.1,true);light(8,7,101.5,1.3,2.1,true);
  for(const z of [62,73])for(const x of [-9,5.5])block('pier',x,x+1.3,z,z+2,-4.8,2.9);
  slab('roof-crossing',-9,7,62,76,2.9);
  slab('narthex',-10,-6,58,62,2.9);
  slab('low-crossing',-9,7,69,76,.36,.64);
  light(.9,-.37,72.5,1.6,3.45);
  arch('transept',-7.7,5.5,73,75,-2.81,2.5);
  slab('climb-out',-16,-9,68,73,-2.35);
  slab('exterior',-28,-22,60,84,.5);
  slab('west-rim',-22,-11.7,76,91,.5);
  sill('west-sill',-21.5,-11.7,81,81.65,.5);
  ramp('west-flight',-18,-11.7,91,98,.5,2.7);
  slab('west-dock',-21,-11.7,98,117,2.7);
  house('stone-sail',-25,-21,83,114,29);
  slab('arcade',-36,-25,84,114,3.85);
  slab('remote-west',-52,-28,73,80,.5);
  slab('aqueduct',-52,-26,110,117,3.85);
  slab('upper-rim',-26,-13,59,65,2.9);
  ramp('upper-pass',-37,-26,56,65,7.1,2.9,true);
  slab('west-lantern',-45,-37,52,70,7.1);
  slab('choir',-28,0,115,128,2.7,2.4);
  slab('return-arch',-25,11,107,113,12.5,1.5);
  block('cliff',-40,-34,87,107,BASE,61,'house');
  slab('first-rib',-34,-25,96,102,7.45);
  slab('second-rib',-29,-25,102,107,10.26);
  house('eastern-hall',11.6,16.4,76,97,16.2);
  slab('seam',16,21,77,106,1.4);
  slot('fissure',16.4,21,88,91,1.4,7.1);
  slab('colonnade',24,35,64,90,1.4,1.55);
  slab('lintel-lane',16,22,55,65,2.9);
  slab('corner-step',22,30,55,64,1.4);
  house('cantilever',21,23.9,81,111,32);
  pier('east-eye',31,42,85,102,-2.4);
  slab('outer-walk',35,42,61,85,1.4);
  slab('eastern-cut',32,40,102,120,-2.4);
  slab('east-cloister',26.1,32,108,120,2.7);
  slab('east-foot',24,29,99,108,-4.5);
  ramp('east-recovery',24,30,108,124,-4.5,-1.8);
  slab('arm',0,32,115,128,2.7,1.61);
  slab('below-arm',16,36,120,128,-1.8);
  slab('bay',30,53,49,64,1.4);
  slab('roof-e',36,55,96,102,-2.4);
  house('stilt',30,33,46,69,50);
  slab('east-inner',16,21,106,115,2.7);
  sill('entry-sill',16,16.65,115,127,2.7);
  house('tower-one',6,12,123,141,32);
  house('tower-two',-19,-12,125,146,23);
  slab('viewing-ledge',-12,6,128,137,2.7);
  light(2,6.66,121,1.1,0);

  // At the organ pipes a pair of shear faces makes it possible to cross
  // the entire void by transferring between walls at speed. Both transepts
  // return to the same atrium on different floors.
  pier('altar',-10,6,137,150,6.36);
  slab('south-cheek',-12,-10,136,149,4.3);
  slab('left-rostrum',-12,-4,149,156,6.36);
  skyCut('left-pipe',-9,-3.6,146,173,53,158.25,163.75,18.25,2.25);
  skyCut('right-pipe',1.28,8.7,151,179,48,158.25,163.75,18.25,2.25);
  slab('bridgehead',-5,1.28,150,152,6.36);
  slab('choir-loft',-9,1.28,175,191,7.75,2.1);
  slab('sun-terrace',-17,-9,172,195,7.75);
  slab('balcony',-10,-9,157,172,5);
  slab('pipe-arcade',-22,-10,146,159,6.36);
  ramp('bypass-west',-19,-12,159,173,6.36,7.75);
  slab('exit-west',-24,-17,173,189,7.75);
  slab('west-link',-56,-22,146,153,6.36);
  slab('upper-pass-west',-35,-29,135,167,9.62);
  pier('stair-footing',-34.7,-32.9,156,165,8.44);
  block('stair-wall',-35,-34.65,154,158,9.62,11.87);
  block('upper-buttress',-39,-38,152,158,12.75,15.32);
  skyCut('soundboard',-28,-21,154,173,37,158.25,163.75,18.25,2.25);
  ramp('terrace',-30,-19,128,146,2.7,6.36);
  slab('west-gutter',-35,-24,128,136,2.7);
  slab('flying-arch',-38,19,158,164,18.25,2.25);
  // The observatory rests on deep abutments on both sides of the court.
  pier('west-bearing',-52,-45,166,180,45.25);
  pier('east-bearing',48,55,166,180,43.8);
  pier('north-buttress',38,42,83,91,54);
  pier('south-buttress',-48,-44,70,74,55);
  pier('outer-buttress',66,70,250,257,80.5);
  slab('organ-step',-38,-35,141,165,13.05);
  slab('organ-crown',-43,-38,151,165,16.5);
  ramp('bypass-east',12,25,128,151,2.7,-1.45);
  slab('east-arrival',8.7,24,151,177,-1.45);
  house('screen',17.45,24,145,166,9.6,-1.45);
  block('hood',8.7,17.45,151,171,2.45,4.1);
  arch('round',8.7,17.45,151,154,.67,1.78);
  light(13,2.35,154,1.4,2.2);
  sill('balcony-sill',8.7,16,162,162.62,-1.45);
  ramp('lift',19,25,166,183,-1.45,4.1);
  slab('east-upper',8.7,19,171,185,4.1);
  slab('east-late',19,32,183,194,4.1);
  slab('after-pipes',1.28,9,179,193,4.1);
  slab('east-ring',25,42,134,153,3.5,2.6);
  slab('east-extension',42,55,138,145,3.5);
  slab('choir-overlook',29,39,153,179,6.13);
  slab('fold',24,35,179,183,5.15);
  slab('north-link',32,55,183,189,4.1);
  slab('drop-shelf',-3.6,8.7,169,185,-5.4);
  slab('catch',-3.6,13,185,198,-5.4);
  ramp('back-up',13,29,191,198,-5.4,1.5,true);
  slab('connect-east',29,33,194,208,1.5);


  // The transfer hall has a long, steep floor down the west side, another
  // channel in the opposite direction, and a gallery running across both.
  ramp('great-chute',-17,-9,195,220,7.75,-1.65);
  skyCut('stair-core',-9,1.28,191,232,39,201,205,11.1,1.18);
  slab('pulpit',-29,-17,189,209,7.75);
  slab('outer-gate',-49,-29,189,198,7.75);
  ramp('collar',-32,-26,209,221,7.75,4.5);
  slab('gallery-above',-32,-24,221,247,4.5);
  slab('speaker',-32,-17,198,204,11.1);
  slab('high-gallery',-17,15,201,205,11.1);
  block('folded-roof',-17,-9,207,211,4.5,5.65);
  block('eaves',-17,-9,211,214,3.5,4.5);
  slab('low-lobby',-25,-9,220,232,-1.65,1.4);
  house('counterweight',-17.8,-9,224,253,34);
  slab('south-lip',-23,-17.8,232,234,-1.65);
  slab('hidden-shelf',-21,-17.8,236,245,-6);
  slab('basement-e',-35,-17.8,245,259,-6);
  slab('outside-bench',-24,-17.8,246,262,-1.65);
  slab('outside-return',-31,-24,247,256,1.2);
  pier('loading-pier',-31,-29.5,249,254,.02);
  slab('freight-lift',-28,-24,251,262,-1.65);
  slab('drydock',-17.8,3,253,262,-1.65);
  block('interior',-17.8,1.28,253,262,2.46,5.9);
  block('southern-jamb',-12,-10,253,254.2,-1.65,2.46);
  block('northern-jamb',-12,-10,260.8,262,-1.65,2.46);
  arch('arched-cut',-12,-10,254.2,260.8,.76,1.7,true);
  light(-11,2.37,257.5,1.44,1.8,true);
  light(-3,2.37,257.5,1.02,1.1,true);
  sill('vaultable',-6.5,-5.8,254.4,262,-1.65);
  slab('concourse',-9,1.28,232,253,2.32);
  ramp('bridge-down',1.28,11,193,213,4.1,1.5);
  slab('east-vestibule',1.28,21,213,243,1.5,3.35);
  slab('link',11,29,198,213,1.5);
  slab('link-2',24,47,209,215,1.5);
  house('ventilation-a',9,16,204,225,32,1.5);
  house('ventilation-b',5.5,12,233,252,40,1.5);
  slab('fly',14,20,194,210,11.1);
  slab('fly-to',20,26,199,209,7.85);
  slab('fly-from',26,29,199,209,4.66);
  block('abutment-east',25,26.5,199,201,1.5,6.67);
  block('abutment-west',20,21,207,209,1.5,9.92);
  sill('broken-sill',1.28,9,215.5,216.16,1.5);
  slab('roof-link',-9,5.5,235,240,5.9);
  slab('roof-link-b',-9,5.5,240,257,5.9);
  ramp('rising-back',12,22,243,270,1.5,6);
  slab('east-trim',22,33,241,270,2.9);
  slab('wall-edge',29,36,215,232,4.5);
  house('sail',34.8,40,222,263,16);
  slab('ledge-via',32,34.8,237,249,4.5);
  slab('fuselage',33,55,264,270,2.9);
  slab('balcony-behind',-55,-28,235,241,4.5);
  ramp('service',-44,-35,241,259,4.5,-1.8);
  slab('wharf',-44,-28,259,275,-1.8);
  slab('underpier',-35,-24,259,274,-6);
  slab('return',-25,-16,268,277,-3.26);
  pier('quay-base',-24,-17,274,276,-4.44);
  slab('base-of-chute',-17,8,262,282,-4.5,2.25);
  ramp('riser',-15,-8,282,298,-4.5,2.8);
  ramp('upstage',-1.75,5,262,281,-1.65,3.8);
  slab('cross-dock',5,24,270,278,6,1.21);
  slab('jetty',-17,-1.75,270,278,5.9);
  slab('floor',-1.75,9,281,299,3.8);
  slab('return-window',-8,-1.75,292,299,3.8);
  block('hanging-baffle',-1.75,5,286,289,4.98,12.55,'slot');
  block('right-of-baffle',5,14,282,292,-4.5,12.55);
  slab('doorleaf',-7,-1.75,284,292,.2);
  block('left-of-baffle',-7,-1.75,286,289,.2,12.55);
  slab('soffit',-1.75,5,289,296,7.65,1.1);
  light(1.4,6.42,292,.96,1.25);
  ramp('zig',-33,-15,279,289,1.36,5.9,true);
  slab('zig-in',-21,-15,273,279,5.9);
  slab('zig-out',-39,-33,271,295,1.36);
  slab('canal',14,28,278,306,6);
  block('arcade-roof',14,28,281,303,10.26,12.55);
  for(let j=0;j<4;j++)block('window',26.5,28,281+j*6,282.45+j*6,6,10.26);
  light(20,10.15,285,1.23,2.9);
  light(20,10.15,299,1.23,2.9);
  slab('flyover',-18,14,289,292,12.55);
  slab('overlook-b',-22,-18,284,292,9.21);
  slab('arch-approach',-22,-19,278,284,5.9);
  pier('arch-pier',-22,-20,289,291,8.03);


  // North end. A split block surrounds an open light well with high and low
  // approaches. Running along the top of a lintel skips an entire switchback.
  slab('mirror-pool',-22,16,299,310,3.8,2.2);
  slab('step-to-mirror',-15,-8,298,299,2.8);
  slab('long-porch',-37,-22,295,319,1.36);
  slab('outer-step',-54,-37,292,301,1.36);
  slab('overlook-e',28,54,296,303,6);
  house('north-bastion',-3.6,14,310,338,46);
  house('south-bastion',-20,-10,310,320,27);
  house('crossing',-20,-10,328,348,30);
  slab('underpass',-27,-3.6,320,328,3.8);
  house('vault',-20,-10,320,328,30,8.1);
  light(-17,8,324,1.25,2,true);
  slab('transom',-10,-3.6,310,317,3.8);
  sill('parapet',-10,-3.6,310,310.71,3.8);
  slab('northern-lip',-10,-3.6,328,333,4.95);
  slab('flint',-10,-3.6,333,345,8.51,4.4);
  slab('lintel',-3.6,19,338,345,8.51);
  slab('roof-west',-31,-20,326,352,5.22,2.9);
  house('block-west',-38,-31,317,351,17);
  slab('west-rampart',-51,-31,338,344,8.21);
  slab('outreach',-28,-20,310,320,3.8);
  ramp('north-fly',14,24,306,320,6,8.51);
  house('pulpit-north',23.4,31,313,339,38);
  slab('cut-above',14,23.4,320,329,8.51);
  slab('cut-below',14,23.4,329,343,2.5);
  slab('colonnade-n',31,39,309,349,5.8);
  slab('eastern-entry',31,50,303,309,6);
  slab('promenade',19,31,339,350,5.8);
  slab('outer-foot',37,52,334,340,5.8);
  slab('wind-bowl',-10,10,345,357,8.51);
  ramp('half-pipe',-26,-10,348,357,5.22,8.51,true);
  ramp('inward',10,24,350,357,8.51,5.8,true);
  pier('fin',1.3,9,357,375,16);
  pier('fin-west',-8,-2.42,362,387,29);
  ramp('terminal-dive',-4,1.3,357,369,8.51,4.7);
  slab('final-sill',-2.42,1.3,369,375,4.7);
  slab('lower-shelf',-2.42,6,387,401,2.7);
  slab('return-gallery',-19,-8,357,374,8.12);
  slab('side-crossing',-52,-19,364,371,8.12);
  ramp('sky-ramp',-17,-8,374,392,8.12,2.7);
  slab('west-upturn',-25,-17,371,391,5.3);
  slab('access-west',-25,-2.42,392,401,2.7);
  slab('east-step',9,18,357,375,7.3);
  slab('far-side',18,27,357,387,5.8);
  slab('east-link',27,50,373,381,5.8);
  ramp('sun-path',9,18,375,392,7.3,2.7);
  slab('access-east',6,24,392,401,2.7);
  slab('upper-arc',-8,9,375,380,16);
  slab('fin-step',9,14,363,370,10.8);
  slab('fin-rail',9,12,370,375,13.5);
  slab('terminal-front',-18,18,401,410,2.7,2.5);
  pier('sanctum',-7.8,7.8,410,436,2.7);
  house('gate-left',-28,-4.2,408,428,56);
  house('gate-right',4.2,28,408,428,56);
  block('keystone',-4.2,4.2,408,428,12.6,56);
  arch('sun-round',-4.2,4.2,408,412,8.4,4.2);
  arch('sun-round-back',-4.2,4.2,424,428,8.4,4.2);
  for(let i=0;i<3;i++)light(0,12.48,413+i*4,2.1,5.2);

  outskirts({block,slab,pier,house,light,sill,slot,ramp,arch});
  return spawnFloor;
}
