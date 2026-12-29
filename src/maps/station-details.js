import {board,roller,skyline} from './years-details.js';
import {both,metal,paper,iron,red,brass,luminous,east,clock} from './fittings.js';
const green=0x254236,yellow=0xe4b543;
function coach(m,length,i){
  for(const s of both){
    const side=m.child(1.69*s,0,0,-s*east);
    const u=length*.5*s;
    side.pane(u,-1.75,0,length,.19,yellow);
    side.pane(u,-2.94,0,length,.085,yellow);
    for(let j=2.6;j<length-1.3;j+=1.74){
      side.pane(s*j,-1.01,-.013,1.43,1.12,0x918e72);
      side.pane(s*j,-1.01,-.025,1.33,1.02,0x273735,37);
      side.pane(s*j,-1.12,-.038,1.36,.034,iron);
      side.pane(s*j-.48,-1.01,-.038,.23,.98,0xc2baa3);
    }
    side.pane(.85*s,-1.69,-.02,1.02,2.85,0x39534a);
    side.pane(.85*s,-1.12,-.04,.51,.68,0x1a3031);
    side.text('硬座',u,-2.2,-.036,.62,.23,paper);
    side.box(u,-3.82,.65,length-.8,.62,.52,iron);
    m.box(1.54*s,.019,length/2,.079,.051,length,0x8a958f,metal);
    for(let z=1;z<length;z+=1.4)m.box(.87*s,.013,z,1.18,.03,.064,0x688071,metal);
  }
  if(i<3)for(let j=0;j<6;j++)m.pane(0,.116+j*.073,6.985,1.7,.031,iron);
  m.pane(0,-1.81,-.009,1.37,3.34,0x141e1d);
  m.pane(0,-1.8,-.024,1.09,3.02,green);
  m.pane(0,-1.23,-.038,.65,.72,0xc6cbb3);
  for(const s of both)m.box(s*1.28,-1.98,-.056,.23,.19,.13,red);
}
export function draw(m,decor){
  skyline(m);
  for(const x of [-24,-16,-8,8,16,24,32,40,48,55,63,71]){
    for(const s of both)m.box(x+s*.76,-1.34,86,.093,.17,240,0x767576,metal);
    for(let z=-13;z<198;z+=1.21)m.box(x,-1.418,z,2.78,.101,.24,0x493c35);
    if(![-8,8,24,40,63].includes(x))continue;
    for(let z=-17;z<185;z+=22.2){
      if(x===8&&z<10)continue;
      m.box(x,.9,z+10.5,3.36,3.6,21,green);
      coach(m.child(x,2.7,z),21,4);
    }
  }
  for(const p of decor)if(p.type==='coach')coach(m.child(p.x,p.y,p.z),...p.args);
  for(const s of both){
    m.box(s*4.36,.012,7,.29,.024,46,yellow);
    for(let j=-15;j<=29;j+=.47)m.box(s*4.36,.028,j,.24,.016,.053,0xb69448);
    m.box(s*3.32,.03,5,.13,.06,36,paper);
    for(let z=-9;z<30;z+=8){
      const col=m.child(3.95*s,0,z);
      col.box(0,2.87,0,.31,5.74,.42,0x688484,metal);
      col.box(0,.51,0,.43,1.02,.54,0x2b5656);
      col.line([0,4.43,0],[-2*s,5.5,0],.14,0x405557);
      col.contact(.85);
      if(z===15)board(col.child(0,3.1,-.29),'1',.79,1.01);
    }
    for(let z=-12;z<30;z+=3.6){
      m.box(0,5.67,z,11.6,.2,.115,0x475655,metal);
      m.box(2*s,5.5,z,2.58,.06,.093,0xfff0bc,luminous);
    }
    for(let z=30;z<52;z+=2.2){
      const h=(z-30)*7.6/22;
      m.box(3.18*s,h+.52,z,.072,1.17,.072,iron,metal);
    }
    m.line([s*3.18,1.09,30],[s*3.18,8.69,52],.097,0xbf9465,metal);
    for(let x=6;x<=50;x+=2.2)m.box(x,9.6,58+s*3.128,.09,4,.064,paper,metal);
    m.box(28,8.67,58+3.11*s,44,.09,.075,brass);
  }
  m.box(0,5.96,6,11.7,.39,48,0x688180);
  m.box(28,11.77,58,50,.36,7.14,0x6a8080);
  for(let z=0;z<194;z+=32){
    if(z===64)continue;
    for(let x=-28;x<83;x+=16){
      m.box(x,3.42,z,.185,10,.185,iron,metal);
      m.box(x+8,8.16,z,16,.17,.17,iron,metal);
      m.line([x,6.5,z],[x+2.5,8.16,z],.092,iron);
    }
  }
  for(const x of [-8,8,24,40,63])m.box(x,7.56,91,.034,.034,218,iron);
  board(m.child(0,4.12,8.8),'第一站台',5.7,1.28);
  for(const x of [-2,2])m.box(x,5.1,8.8,.045,1,.045,iron);
  clock(m.child(3.16,3.67,6,0,.64));
  roller(m.child(0,0,21),3.7);
  board(m.child(0,2.74,20.64),'北行  06:18',5.5,1.03,0x242c2a,0xffb750);
  for(const z of [10,11.2])for(let x=-2.3;x<.87;x+=1.09){
    for(const d of [.14,.87])m.box(x+d,.44,z+.38,.06,.86,.79,brass);
    m.pane(x+.49,.49,z-.024,.31,.19,paper);
    m.text('新生',x+.49,.49,z-.043,.255,.134,red);
  }
  board(m.child(0,9.41,63.52),'二站台  →',5.1,1.14);
  board(m.child(53,10.6,58,east),'←  北行',4.7,1.02);
  for(const [x,z] of [[0,63.67],[53,58]])m.box(x,8.82,z,.1,2.48,.1,iron);
  for(let z=86;z<=173;z+=29){
    m.box(51,2.8,z,.15,8.42,.15,iron);
    m.box(51,6.51,z,.73,1.71,.27,iron);
    m.box(51,6.9,z-.16,.36,.36,.05,0x98f7b4,luminous);
    m.light(51,6.9,z-.26,0,1.76,0x9afac1);
  }
  m.pane(55,4.19,176,3,3,0xffe5af,luminous);
  board(m.child(55,5.64,171.77),'硬座  08',3.5,.74);
  m.light(55,4,175,8,5);
}
