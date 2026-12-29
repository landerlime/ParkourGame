// A 64 × 64 m centreline wraps a sealed square shaft. The threshold in
// the west gallery and its first 11 metres in BOTH directions never move.
// Corner rooms, lift doors and the atrium glazing persist through all passes.
export function loop(g,pass,S,laps){
  const {box,deck}=g;
  const half=S/2,w=7.2,H=6.4;
  const origins=[[0,-half],[0,half],[S,half],[S,-half]];
  const arms=origins.map(([x,z],i)=>g.turn(x,z,i,'hall'+i));
  // The four inside walls are a single unbroken core. Recessed windows
  // look into a light well; the glazing is also the collision face.
  box('shaft',w,S-w,-half+w,half-w,-4,H,'well');
  for(let i=0;i<4;i++){
    const h=arms[i];
    h.box('outside',-w-1,-w,-w,S+w,-2,H,'panels');
    h.deck('floor',-w,w,-w,S-w,0,1.1,'terrazzo');
    h.deck('ceiling',-w,w,-w,S-w,H+.6,.6,'coffers');
    for(let j=0;j<8;j++)h.prop('room',-w,0,3.1+8*j,i,j);
    h.prop('clock',-w+.02,3.9,0,i);
    h.prop('floor-sign',-w+.02,1.96,0,Math.min(pass+1,4),i);
    h.prop('tubes',0,H,0,5.3,3.5);
    for(let j=0;j<8;j++){
      h.prop('tubes',0,H,4+8*j,4.4,3);
      h.prop('tubes',-5.15,H,6.5+8*j,1.9,1);
      h.prop('tubes',5.15,H,6.5+8*j,1.9,1);
    }
  }
  if(pass>=laps){
    const f=pass===laps?g:g.turn(0,0,2,'return');
    f.box('exit-l',-w,-3.2,12.3,16,0,H,'dark');
    f.box('exit-r',3.2,w,12.3,16,0,H,'dark');
    f.box('exit-h',-3.2,3.2,12.3,16,4.3,H,'dark');
    f.prop('portal',0,0,16.75,6.4,4.3);
    f.prop('portal',0,0,19.6,14.4,H);
    // Both approaches to the now-open door end in the illuminated lobby.
    f.box('end',-w,w,19.8,20.4,0,H,'light');
    return;
  }
  const [a,b,c,d]=arms;
  const bank=(h,side,l,r,base=0,top=H)=>h.box('partition',side<0?-w:-.55,side<0?.55:w,l,r,base,top,'panels');
  const low=(h,x,y,v)=>h.slot(x,y,v,v+2.5,0,H,'shutter');
  const bench=(h,x,y,v)=>h.rail(x,y,v,0,.97,'trim');
  const lift=(h,l,r)=>{h.ramp('up',-w,-2.4,l,l+8,0,2.75,false,'terrazzo');
    h.deck('bridge',-w,-2.4,l+8,r,2.75,.48,'terrazzo');
    h.ramp('down',-w,-2.4,r,r+8,2.75,0,false,'terrazzo')};
  // Fixed vestibule, then a different obstacle silhouette each time.
  if(!pass){
    bench(a,-w,2.6,47);bank(a,1,51,54);
    b.switches('exchange',0,5.4,10,50,0,H,[[25,-1],[38,1]],'panels');
    b.divide(0,27.7,1.68,3.8,0,H,'panels');
    b.box('kiosk',-w,-3.95,19,27,0,2.75,'trim');
    b.box('kiosk',3.95,w,36,44,0,2.55,'trim');
    low(b,-w,-3.95,35);bench(b,3.95,w,23);
    low(c,-3.7,3.7,18);bank(c,1,32,36);
    bench(c,-w,-.55,34);bank(c,-1,47,50);
    c.box('setback',-w,-4.3,15,26,0,3.1,'trim');
    lift(d,7,42);low(d,-2.4,2.7,21);bank(d,1,29,34,0,2.8);
    bench(d,-2.4,3.6,44);d.box('pillar',4,6.5,44,47,0,H,'panels');
    bank(a,-1,8,11);bench(a,-.55,w,12);
  }else if(pass===1){
    bank(a,-1,44.5,48);low(a,.55,4.8,46);bench(a,4.8,w,45);
    bank(a,1,55,57,0,2.6);
    lift(b,9,44);low(b,-2.4,w,20);bank(b,1,33,37);
    b.box('landing',-2.4,-.55,30,37,0,2.75,'trim');bench(b,1,7.2,48);
    b.rail(-7.2,-2.4,27,2.75,.85,'trim');
    c.switches('exchange',0,5,8,57,0,H,[[21,1],[34,-1],[46,1]],'panels');
    c.divide(0,25.8,1.44,1.55,0,H,'panels');
    low(c,-w,-3.75,18);low(c,3.75,w,33);bench(c,-w,-3.75,46);
    c.box('store',3.75,w,16,21,0,3.2,'trim');
    bank(d,-1,12,17);bank(d,1,27,32,1.18);bench(d,-w,0,29);
    d.box('cabinet',-w,-1,39,42,0,3.1,'panels');low(d,-1,w,45);
    bank(a,1,9,13);low(a,-w,-.55,13);bench(a,.4,w,19);
  }else{
    bank(a,1,44,47);bench(a,-w,-.55,48);
    bank(a,-1,55,57,1.18);bench(a,.55,w,56);
    b.switches('exchange',0,5.2,8,56,0,H,[[20,-1],[32,1],[44,-1]],'panels');
    low(b,-w,-3.85,28);bench(b,-w,-3.85,18);bench(b,3.85,w,38);
    b.box('platform',3.85,w,14,21,0,2.94,'trim');
    bank(c,-1,10,13);c.ramp('stair',-3,w,16,25,0,2.8,false,'terrazzo');
    c.deck('landing',-3,w,25,36,2.8,.65,'terrazzo');
    c.rail(.9,w,30,2.8,.93,'trim');
    c.deck('landing',-w,2,41,46,2.8,.67,'terrazzo');
    c.ramp('stair',-w,2,46,55,2.8,0,false,'terrazzo');
    low(c,-w,-3,21);bank(c,1,40,44,0,1.4);bench(c,-3,2,37);
    d.switches('exchange',0,5.2,8,54,0,H,[[20,1],[31,-1],[43,1]],'panels');
    d.divide(0,33.7,1.55,2.33,0,H,'panels');
    bench(d,-w,-3.85,19);low(d,3.85,w,18);low(d,-w,-3.85,40);
    d.box('island',3.85,w,33,38,0,2.98,'trim');
    bank(a,-1,7,10);bank(a,1,15,18,1.18);bench(a,-w,-.55,16);
  }
}
