import {board} from './years-details.js';
import {pit} from './monument.js';
import {both,iron,PI,cos,sin} from './fittings.js';
import {tint} from '../geometry.js';

const basalt=0x333c3d,edge=0x8a918a,pearl=0xbec2b8,stone=38;
function cypress(t,h,near){
  const r=h*(.095+t.rng()*.051),n=near?9:6;
  const ring=(v,w)=>Array.from({length:n},(_,i)=>{
    const a=2*PI*(i+t.rng()*.16)/n,rho=.7*r*w*(.82+.34*t.rng());
    return [rho*cos(a),h*(v+.065*t.rng()),rho*sin(a)];
  });
  t.box(0,h*.19,0,r*.24,h*.42,r*.24,0x584b39);
  if(near)t.contact(r*1.65,.55);
  let last=ring(.13,.17);
  const green=tint(0x284637,.67+t.rng()*.53);
  for(const [v,w] of [[.19,.88],[.44,1],[.71,.72],[.86,.4],[.96,.057]]){
    const next=ring(v,w);
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=last[i],b=last[j],c=next[j],d=next[i];
      const tone=tint(green,.74+t.rng()*.43+v*.16);
      t.face([a,b,c,d],tone,[0,h*v,0],46);
    }
    last=next;
  }
  // Sprays share the estate leaf atlas. Stagger the tip height and roll
  // around the trunk so their silhouettes remain irregular from all sides.
  const count=near?138:45;
  for(let i=0;i<count;i++){
    const u=i/count,a=i*2.4,uplift=.135+.74*u;
    const reach=r*(.89-.65*u*u)*(.92+t.rng()*.41);
    const x=cos(a),z=sin(a),dx=-z*r*.69,dz=x*r*.69;
    const base=[reach*x*.43,h*uplift,reach*z*.43];
    const top=[reach*x,h*(uplift+.15+t.rng()*.083),reach*z];
    const q=(p,s)=>[p[0]+dx*s,p[1],p[2]+dz*s];
    const l=.5*(i%2),b=i%4<2?.5:0;
    const points=[q(base,-1),q(top,-1),q(top,1),q(base,1)];
    const tone=tint(0x4c785e,.74+.5*t.rng());
    const uv=[l,b,l,b+.5,l+.5,b+.5,l+.5,b];
    t.face(points,tone,[0,h*uplift,0],75,uv);
    t.face(points,tone,[2*x*r,h*uplift,2*z*r],75,uv);
  }
}
function mums(t,count=5){
  for(let i=0;i<count;i++){
    const a=i*2.4,x=cos(a)*.17,z=sin(a)*.16,y=.31+.19*t.rng();
    t.line([0,0,0],[x,y,z],.014,0x45542c);
    t.face([[x*.5,y*.56,z*.5],[x+.086,y*.74,z],[x+.18,y*.79,z-.05]],0x677545,[x,y+.2,z+.3]);
    const col=i%4===2?0xf9c853:0xfffae5;
    for(let j=0;j<(count<4?3:6);j++){
      const u=PI*j/(count<4?3:6);
      t.line([x+.098*cos(u),y+.061*sin(u),z+.063*sin(u)],
        [x-.098*cos(u),y-.061*sin(u),z-.063*sin(u)],.04,col,35,.058);
    }
    t.box(x,y,z-.04,.052,.048,.055,0xeab13a);
  }
}
function grave(t,i){
  t.box(0,.27,.01,1.55,.26,.55,basalt,stone);
  t.box(0,1.65,0,1.32,.09,.36,edge,stone);
  if(i%3===0)t.box(0,1.73,0,1.12,.092,.33,basalt,stone);
  t.pane(0,1.02,-.142,1.12,1.14,0x6a6e68);
  t.pane(0,1.02,-.151,1.065,1.09,0x242c2b);
  const text=['永怀','长眠','思亲','追思','怀念'][i%5];
  [...text].forEach((word,j)=>t.text(word,0,1.23-j*.37,-.16,.26,.27,0xd5c49b));
  for(const s of both){
    t.box(.81*s,.23,-.99,.08,.18,1.94,edge,stone);
    t.pane(.397*s,.769,-.16,.021,.43,0x96896e);
  }
  t.box(0,.185,-1.31,1.33,.085,.94,0x858e8a,stone);
  t.box(0,.246,-.53,.38,.21,.29,basalt);
  if(i%4===1)mums(t.child(-.52,.14,-.48),3);
  else if(i%7===0)t.box(.52,.295,-.43,.15,.32,.15,0xa03322);
}
function gate(t){
  for(const x of [-6.9,-3.15,3.15,6.9]){
    t.child(x,0,0).contact(1.18,.54);
    for(const [y,w,h] of [[.18,1.42,.36],[.45,1.19,.21],[.76,1.02,.46],[1.08,1.11,.12],[4.18,1.12,.26],[5.72,1.24,.32]])
      t.box(x,y,0,w,h,w,edge,stone);
    for(const s of both)t.box(x+s*.32,2.6,-.4,.031,2.72,.05,0x666f6a);
  }
  for(const [x,y,w] of [[-5,5.5,4.74],[5,5.5,4.74],[0,6.07,8.4]]){
    t.box(x,y-.28,0,w-.94,.72,1.21,pearl,stone);
    t.box(x,y-.07,0,w-.49,.25,1.54,basalt,stone);
    for(const s of both){
      t.box(x,y+.11,s*.68,w,.136,.67,0x505758);
      t.line([x,y+.66,0],[x+s*w*.47,y+.82,0],.171,basalt);
      t.line([x+s*w*.47,y+.82,0],[x+s*w*.55,y+1.17,0],.17,basalt);
      for(let j=-19;j<=19;j++){
        const u=j*w/39;
        t.line([x+u,y+.62,0],[x+u,y+.127+.29*(j/19)**8,s*1.07],.102,basalt,stone);
      }
    }
  }
  board(t.child(0,4.98,-.765),'松 柏 公 墓',5.42,1.46,0x222a29,0xe1c991);
  for(const s of both){
    const l=t.child(3.21*s,0,-2.35);
    for(const [y,w,h] of [[.19,.94,.38],[.83,.37,.93],[1.34,.81,.18],[1.7,.6,.62],[2.09,.93,.14],[2.22,.66,.14],[2.4,.18,.23]])
      l.box(0,y,0,w,h,w,edge,stone);
    l.pane(0,1.7,-.306,.43,.42,0xf4d79a,40);
    l.light(0,1.71,-.42,.21,.91,0xffd590);
    l.contact(1,.61);
    mums(t.child(s*2.54,0,-2.53),7);
  }
}
// Broken lips and a loose spoil heap stand outside the clear fall volume.
function excavation(t){
  const {w,d}=pit;
  for(const [x,z,r] of [[1.93,0,1.27],[0,2.56,1.08],[-1.51,1.38,.6]])
    t.child(x,0,z).contact(r,.43);
  const shovel=t.child(1.56,0,.87,-.29);
  shovel.line([0,.07,0],[.29,1.63,.12],.057,0xb88a5e);
  shovel.line([-.13,.15,0],[.144,.19,0],.095,0x575b53,36,.36);
  shovel.box(.294,1.7,.125,.24,.068,.068,iron);
  for(const s of both)shovel.line([.29,1.49,.108],[.29+s*.102,1.7,.125],.036,iron);
  for(let i=0;i<132;i++){
    const x=1.43+t.rng()*1.41,z=(t.rng()-.5)*4.4;
    const h=.75*Math.max(.03,1-((x-2.1)/.85)**2-(z/2.21)**2);
    const a=(t.rng()-.5)*.33;
    t.line([x,h*.38,z],[x+a,h*.58,z+.28],.37,tint(0x654b38,.61+.47*t.rng()),35,h+.096);
  }
  for(const s of both){
    for(let j=0;j<22;j++){
      const z=(t.rng()-.5)*d,x=s*(w*.5+.068+t.rng()*.11);
      t.line([x,.003,z],[x+s*.13,.032,z+.12],.07+.18*t.rng(),0x51392a,35,.08*t.rng());
    }
    for(let j=0;j<5;j++)mums(t.child(s*(1.47+.32*t.rng()),0,-d/2-.25-j*.76));
  }
  const stoneFace=t.child(0,0,d/2+.57);
  stoneFace.box(0,.138,0,2.54,.276,.93,edge,stone);
  stoneFace.box(0,.35,0,2.19,.22,.72,basalt,stone);
  stoneFace.box(0,2.24,0,2.16,.13,.58,basalt,stone);
  stoneFace.pane(0,1.31,-.21,1.83,1.51,edge);
  stoneFace.pane(0,1.31,-.22,1.788,1.47,0x20282b);
  mums(t.child(-1.42,0,1.4),9);
}
export function draw(m,decor){
  gate(m.child(0,0,10));
  let n=0;
  for(const p of decor)if(p.type==='grave')grave(m.child(p.x,p.y,p.z),n++);
  for(const s of both){
    for(let x=0;x<2;x++)for(let i=0;i<22;i++){
      const z=i*8.36-10+m.rng()*2;
      const y=z<45?-.16:z<101?2.86:5.86;
      cypress(m.child(s*(x*13+17+m.rng()*3),y,z),7+m.rng()*9,false);
      if(z<25||z>110)continue;
      for(let j=0;j<6;j++){
        const a=s*(16+j*2.65);
        m.box(a,y+.15,z,1.92,.3,2.13,edge,stone);
        m.box(a,y+.96,z+.78,1.24,1.47,.28,basalt,stone);
      }
    }
    for(const [z,y] of [[-2,0],[6,0],[14,0],[21,0],[32,-.1],[42,-.1],[53,2.9],[71,2.9],[89,2.9],[99,2.9],[108,5.9],[119,5.9],[130,5.9],[139,5.9],[149,5.9]]){
      const x=z<25?5.35:z<136?3.43:6.18;
      cypress(m.child(s*x,y,z),6.7+m.rng()*4.7,true);
    }
    // An outward-facing run of stones behind the gate, visible from spawn.
    for(let z=2;z<25;z+=4.1)for(let j=0;j<6;j++){
      const g=m.child(s*(8.55+j*2.86),0,z,-s*.21);
      g.box(0,.1,-.8,1.91,.2,2.27,edge,stone);
      g.box(0,.88,0,1.24,1.41,.27,basalt,stone);
      g.pane(0,1,-.143,.076,.72,0xaba085);
    }
    for(const [a,b,y] of [[29,45,0],[88.6,101,3]]){
      const x=s*2.86;
      for(let i=0;i<=8;i++){
        const u=i/8;
        m.box(x,y+u*3+.29,a+(b-a)*u,.24,1.42,.24,pearl,stone);
      }
      m.line([x,y+.85,a],[x,y+3.85,b],.18,edge,stone);
      m.line([x,y+.06,a],[x,y+3.06,b],.21,edge,stone);
    }
    for(const [x,z,y] of [[2.6,22,0],[2.64,49,3],[2.1,74,3],[1.74,82,3],[2.56,108,6],[1.93,128,6],[1.86,133,6]])
      mums(m.child(s*x,y,z),5);
    for(let z=115;z<124;z+=2)m.box(s*1.32,6.17,z,.19,.41,.19,pearl,stone);
    for(let i=0;i<13;i++)cypress(m.child(s*(i*2.61+.67),5.8,155+m.rng()*8),8+m.rng()*9,false);
  }
  for(let i=0;i<22;i++)mums(m.child(-1.71+m.rng()*4.31,4.36,58.76+m.rng()*7.65),3);
  board(m.child(.44,3.83,58.32),'←  长眠园',3.61,.86,basalt);
  for(let i=0;i<4;i++)mums(m.child(-7,3,58+i*3.16));
  excavation(m.child(0,pit.rim,pit.z));
}
