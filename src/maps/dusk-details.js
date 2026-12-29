import {board,lamp,skyline} from './years-details.js';
import {tree} from './nap-trees.js';
import {both,east,red,iron,paper,metal,brass,PI} from './fittings.js';

const jade=0x34574c,wood=0x803e27;
function bench(m){
  for(const s of both){
    m.box(s*1.22,.29,0,.13,.56,.43,iron);
    m.box(s*1.22,.63,.27,.08,1.21,.09,iron);
  }
  for(let j=0;j<4;j++){
    m.box(0,.52,-.24+j*.16,3.2,.046,.143,wood);
    m.box(0,.722+j*.13,.24,3.2,.105,.061,wood);
  }
  m.contact(1.6);
}
function pinwheel(m){
  m.box(0,.99,0,.048,2,.048,brass);
  for(let i=0;i<4;i++){
    const a=i*PI/2,x=Math.cos(a)*.52,y=Math.sin(a)*.52;
    m.face([[0,1.98,-.08],[x,1.98+y,.024],[x-y*.86,1.98+y+x*.86,-.06]],red,[0,2,1]);
    m.face([[0,1.98,-.08],[x,1.98+y,.024],[(x-y)*.5,1.98+(y+x)*.5,-.13]],0xfc7840,[0,2,1]);
  }
  m.box(0,1.98,-.11,.065,.065,.09,0xffcb47);
}
function roof(t,w,y,h){
  const corner=(i,r,v)=>[r*[1,1,-1,-1][i],v,r*[1,-1,-1,1][i]];
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    const ridge=(s,r,v)=>corner(i,r,v).map((x,k)=>x*(1-s)+corner(j,r,v)[k]*s);
    const eave=s=>ridge(s,w,y+.72*(2*s-1)**6);
    for(let k=0;k<24;k++){
      const a=k/24,b=(k+1)/24;
      const u=ridge(a,w*.17,y+h),v=ridge(b,w*.17,y+h);
      t.face([eave(a),eave(b),v,u],jade,[0,y-.4,0]);
      t.line(eave(a),u,.061,0x607568);
      t.line(eave(a),eave(b),.18,brass);
    }
    t.line(eave(0),ridge(0,w*.17,y+h),.23,jade);
  }
}
export function draw(m){
  skyline(m);
  for(const x of [-13,-8,8,13])for(const z of [10,16])tree(m.child(x,.57,z,0,1.52));
  for(const x of [41,49,54,67,75,82])for(const z of [137,151])tree(m.child(x,0,z,0,1.34+m.rng()*.4));
  for(const s of both){
    const t=m.child(s*4.7,0,3);
    for(let j=0;j<4;j++){
      const v=t.child(0,0,j*3.1);
      v.box(0,.92,0,.12,1.84,.12,0x208698,metal);
      v.box(0,1.8,0,1.42,.082,.082,0xf2ab42,metal);
      for(const side of both){
        v.line([0,.83,0],[.48*side,.31,0],.09,0xe99c2f);
        v.box(.48*side,.29,0,.42,.14,.48,0x207c8a);
      }
    }
    bench(m.child(s*3,0,16,-s*east));
    for(const z of [21,45,57,105,131]){
      const x=(z>80?60:0)+s*2.23,y=z===57?1.62:0;
      m.box(x,y/2-.74,z,.52,y+1.53,.52,0x6c6451);
      lamp(m.child(x,y,z),2.6);
    }
    for(let z=80;z<=104;z+=2)m.box(60+s*2.33,1.22-Math.abs(z-92)*.216,z,.125,3.47,.125,0xb5ac9c);
    for(let z=46.6;z<=58;z+=1.9)m.box(s*1.98,(z-46.6)*.161+.36,z,.15,1.17,.15,red);
    m.line([s*1.98,.86,46.6],[s*1.98,2.86,59],.118,wood);
    for(let j=0;j<3;j++)m.box(0,6.38+j*.27,65+4.45*s,9.8,.17,.35,j%2?jade:red);
    for(const x of [-4.4,4.4]){
      m.box(x,2.23,65+s*4.4,.65,.46,.65,0x817571);
      m.box(x,6.34,65+s*4.4,.48,.13,.48,brass);
    }
  }
  const t=m.child(0,2,65);
  roof(t,6.99,5.1,2.62);roof(t,3.77,7,2.4);
  t.box(0,8.37,0,1.42,2.48,1.42,red);
  t.box(0,9.93,0,.3,1.1,.3,brass);
  board(t.child(0,4.42,-4.75),'晚晴亭',3.96,1.01,jade,0xfaca77);
  board(t.child(0,1.64,4.24),'棋苑  →',2.17,.65,jade);
  t.box(0,.86,4.36,.16,1.72,.14,wood);
  for(const [x,z] of [[8,63.2],[18.7,66.8],[24,59.2],[30.3,59.2],[36.4,66.8],[43.5,66.8]]){
    m.box(x,.24,z,.38,3.53,.38,wood);
    lamp(m.child(x,2,z),1.17);
  }
  const club=m.child(66.35,0,74);
  board(club.child(0,1.94,0),'退休职工棋社',3.31,.72,jade,paper);
  for(const s of both)club.box(1.53*s,1.04,0,.081,2.12,.093,iron);
  const chess=m.child(64,0,69);
  chess.box(0,.45,0,.55,.9,.55,iron);
  chess.box(0,.91,0,1.49,.12,1.64,0xbe9a69);
  for(let j=0;j<10;j++){
    chess.box(0,.975,(j-4.5)*.15,1.21,.009,.011,iron);
    if(j<9)chess.box((j-4)*.15,.975,0,.011,.009,1.36,iron);
    for(const s of both)chess.box((j%7-3)*.15,1,s*(.52-j%3*.15),.107,.04,.108,s>0?red:iron);
  }
  for(const s of both)chess.box(0,.25,1.59*s,.61,.5,.63,0xb6ab92);
  tree(m.child(69,0,69,0,1.94));
  bench(m.child(60,0,145.32));
  pinwheel(m.child(60.95,0,144.82));
  m.box(59.23,.75,145.31,.17,.45,.17,0xe1e3d6,metal);
  m.box(59.23,.99,145.31,.17,.07,.17,jade);
  m.box(60.23,.57,145.27,.55,.06,.42,paper);
  m.light(60.95,1.97,144.62,0,1.2,0xffb14c);
}
