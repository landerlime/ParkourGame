import {both,metal,paper,iron,luminous} from './fittings.js';

// All units are metres in the frame of the observer facing the sign.
export function board(m,title,w,h,base=0x1c485e,ink=paper){
  m.box(0,0,0,w,h,.14,base);
  for(const s of both){
    m.box(0,s*(h*.5-.057),-.08,w-.09,.022,.014,ink);
    m.box(s*(w*.5-.055),0,-.08,.021,h-.12,.014,ink);
  }
  m.text(title,0,.01,-.087,Math.min(w-.39,.69*h*title.length),h*.64,ink);
}
export function roller(m,w){
  for(let i=0;i<16;i++)m.box(0,1.28+i*.166,-.235,2*w,.032,.044,0x414845,metal);
  m.box(0,1.22,-.242,2*w,.075,.073,0xeebb4c);
  for(const s of both){
    m.box(s*(w-.4),2.33,-.245,.24,.38,.065,iron);
    m.box(s*(w-.4),2.33,-.29,.12,.17,.024,0x99e8a9,luminous);
  }
}
export function lamp(m,h=3.5){
  m.contact(.61,.37);
  m.box(0,h/2,0,.086,h,.086,iron,metal);
  m.box(0,.32,0,.21,.64,.21,iron,metal);
  m.box(0,h,0,.46,.54,.46,0xffdd9b,luminous);
  for(const s of both){
    m.box(0,h+.31*s,0,.61,.092,.61,iron);
    for(const t of both)m.box(s*.224,h,t*.224,.044,.58,.044,iron);
  }
  m.light(0,h,0,1.75,1.64,0xffc471);
}
export function skyline(m){
  for(const s of both)for(let row=0;row<2;row++)for(let i=0;i<14;i++){
    const h=9+m.rng()*41,w=8+m.rng()*13;
    const t=m.child(31+s*(94+row*28+m.rng()*15),-5,i*17-27,s*Math.PI/2);
    t.box(0,h*.5,0,w,h,13,0x95887a);
    t.box(0,h+.8,0,w*.61,1.6,8,iron);
    for(let j=6;j<h-2;j+=3.35){
      t.pane(0,j,-6.51,w-.4,1.58,0x3d5056);
    }
  }
}
