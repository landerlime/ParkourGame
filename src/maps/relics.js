import {Batch,random} from '../geometry.js';
import {chapter,decor,floorAt} from '../level.js';

import {east,both,paper,iron,red,brass,flat,metal,print,sin,cos,clock} from './fittings.js';
import {details} from './surroundings.js';

export const glyphs=new Map();
const cols=16;

// yaw is the viewer's heading. In local coordinates X goes right and Z
// moves away from the viewer. The front of a shop faces local negative Z.
function model(ctx,x,y,z,yaw=0,scale=1){
  const {b,words,atlas,glare}=ctx,ct=cos(yaw)*scale,st=sin(yaw)*scale;
  const at=(u,h,v)=>[x+ct*u+st*v,y+h*scale,z+ct*v-st*u];
  const box=(u,h,v,w,r,d,c,k=flat)=>b.beam(at(u,h,v-d/2),at(u,h,v+d/2),w*scale,r*scale,c,k);
  const line=(a,d,w,c,k=flat,r=w)=>b.beam(at(...a),at(...d),w*scale,r*scale,c,k);
  // Save the local radius and orientation for a second hand which
  // repeatedly catches on one mark and springs back.
  const hand=(a,d,w,c)=>{
    const start=b.uv.length;
    line(a,d,w,c,33,.01);
    const theta=Math.atan2(d[0],d[1]);
    for(let i=start;i<b.uv.length;i+=2){
      const j=i/2*3;
      const u=(b.p[j]-x)*cos(yaw)+(b.p[j+2]+z)*sin(yaw);
      b.uv[i]=u*sin(theta)+(b.p[j+1]-y)*cos(theta);
      b.uv[i+1]=yaw;
    }
  };
  const face=(pts,col,center,k=flat,uv)=>b.face(pts.map(p=>at(...p)),col,k,at(...center),uv);
  const pane=(u,h,v,w,r,c,k=flat)=>face([[u-w/2,h-r/2,v],[u-w/2,h+r/2,v],[u+w/2,h+r/2,v],[u+w/2,h-r/2,v]],c,[u,h,v+1],k);
  const child=(u,h,v,r=0,s=1)=>model(ctx,...at(u,h,v),yaw+r,scale*s);
  function text(str,u,h,v,w,r,c,k=print){
    const chars=Array.isArray(str)?str:[...str],n=chars.length;
    chars.forEach((a,i)=>{
      if(a===' ')return;
      if(!glyphs.has(a))glyphs.set(a,glyphs.size);
      const j=glyphs.get(a),s=(j%cols)/cols,t=1-(Math.floor(j/cols)+1)/cols;
      const l=u+(i/n-.5)*w,f=l+w/n,d=1/cols;
      words.face([at(l,h-r/2,v),at(l,h+r/2,v),at(f,h+r/2,v),at(f,h-r/2,v)],c,k,at(u,h,v+1),[s,t,s,t+d,s+d,t+d,s+d,t]);
    });
  }
  function light(u,h,v,power,size=0,color=paper){
    const [X,Y,Z]=at(u,h,v);
    if(power)atlas.lights.push({x:X,y:Y,z:Z,power:power*scale});
    if(size)glare(X,Y,Z,size*scale,color);
  }
  function contact(radius,strength=.4){
    const floor=floorAt(x,y,z);
    if(floor)atlas.contact(floor,x,z,radius*scale,strength);
  }
  return {box,line,pane,text,face,child,light,contact,hand,rng:ctx.rng};
}

export function relics(b,atlas,glare,add){
  const extra=details[chapter.id];
  glyphs.clear();
  const words=new Batch(),scene={b,words,atlas,glare,rng:random(65893)};
  extra.draw?.(model(scene,0,0,0),decor,b);
  if(chapter.id==='nap'){
    extra.school(model(scene,0,0,0));
  }
  if(chapter.pinwheels){
    const {estate,rotor}=extra;
    estate(model(scene,0,0,0),b);
    for(const [i,color] of [...chapter.pinwheels.map(w=>w.color),0xff341b].entries()){
      const toy=new Batch();
      rotor(model({...scene,b:toy},0,0,0),color);
      add(toy,'Windmill '+i);
    }
  }
  if(chapter.id==='mall')extra.store(model(scene,0,0,0));
  for(const {type,x,y,z,q,args} of decor){
    if(type!=='relic')continue;
    const [kind,angle=0,scale=1,value]=args;
    const m=model(scene,x,y,z,angle+q*east,scale);
    if(chapter.id==='mall')extra.prop(m,kind,value,x);
    else if(kind==='last-week'){
      // The fourth tear-off page is a date the school will never reach.
      m.pane(0,0,-.014,2.01,2.55,0x775644);
      m.pane(0,0,-.029,1.89,2.39,0xebe1c5);
      m.pane(0,.848,-.04,1.89,.663,0xa33929);
      m.text('六 月',0,.84,-.053,1.165,.481,paper);
      m.text(String(28+value),0,-.165,-.048,1.54,1.39,0xb33a29);
      m.pane(0,-.779,-.04,1.61,.014,red);
      m.text('宜 午 睡',0,-.996,-.05,1.21,.26,iron);
      for(const u of both)m.box(u*.56,1.212,-.052,.081,.294,.082,brass,metal);
    }else if(kind==='plaque'){
      // Keep the lettering on the exposed part of the end pier.
      m.pane(0,0,-.009,1.28,3.05,0x703c31);
      m.pane(0,0,-.015,1.21,2.97,0xd8c3a0);
      m.pane(0,0,-.022,1.15,2.91,0x983b32);
      [...value].forEach((c,i)=>m.text(c,0,.617-i*1.234,-.03,1.06,1.12,paper));
    }
    else if(kind==='clock')clock(m,chapter.id==='mall');
  }
  if(words.p.length)add(words,'Signage');
}
