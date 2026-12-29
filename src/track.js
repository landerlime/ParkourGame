import {Batch,mat as M,tint} from './geometry.js';
import {solids,lamps,arches,heightAt} from './level.js';

// The visible structure is built directly from the collision world. No decals,
// lane colours, floating platforms, guide arrows or non-solid catwalks.
const concrete=0xaaa99d;
const house=0x918f84;
export function track(put,point){
  const cells=new Map();
  const cell=(x,z)=>{
    const id=Math.floor(x/55)+':'+Math.floor(z/55);
    if(!cells.has(id))cells.set(id,new Batch());
    return cells.get(id);
  };
  const face=(b,vs,color,kind,c)=>b.face(vs,color,kind,c);
  for(const o of solids){
    if(o.type==='arch')continue;
    const b=cell(o.x,o.z),{x0:a,x1:e,z0:l,z1:r,base:y}=o;
    const c=[o.x,(y+heightAt(o,o.x,o.z))*.5,o.z];
    const A=[a,y,l],B=[e,y,l],C=[e,y,r],D=[a,y,r];
    const E=[a,heightAt(o,a,l),l],F=[e,heightAt(o,e,l),l],
        G=[e,heightAt(o,e,r),r],H=[a,heightAt(o,a,r),r];
    const tone=.971+.035*Math.sin(o.x*25.14+o.z*4.7);
    const slab=tint(concrete,tone);
    face(b,[E,F,G,H],slab,M.road,c);
    if(y>-60)face(b,[A,D,C,B],tint(concrete,.82),M.stone,c);
    const kind=o.type==='house'?M.house:M.stone;
    const color=o.type==='house'?tint(house,tone):slab;
    let side=0;
    for(const v of [[A,E,H,D],[B,C,G,F],[A,B,F,E],[D,H,G,C]]){
      // The bay grid starts and ends at a full storey on each face.
      const axis=side++<2?2:0;
      const width=axis===0?e-a:r-l;
      if(kind===M.house&&width>=3.75&&o.top-y>=9){
        const nx=Math.round(width/2.29),ny=Math.floor((o.top-y)/3.68);
        const uv=v.flatMap(p=>[(p[axis]-A[axis])*nx/width,(p[1]-o.top)*ny/(o.top-y)]);
        b.face(v,color,kind,c,uv);
      }else face(b,v,color,M.stone,c);
    }
  }
  for(const {a,b,c,d,y,rise,side} of arches){
    const center=side?(c+d)/2:(a+b)/2,R=side?(d-c)/2:(b-a)/2;
    const geo=cell((a+b)/2,(c+d)/2);
    const v=(t,s,cap=false)=>{
      const u=center+R*Math.cos(t),h=y+(cap?rise:Math.sin(t)*rise);
      return side?[s?b:a,h,u]:[u,h,s?d:c];
    };
    for(let j=0;j<28;j++){
      const t=j*Math.PI/28,u=(j+1)*Math.PI/28;
      const p=v((t+u)*.5,0);
      const mid=[side?(a+b)*.5:p[0],y+rise+3,side?p[2]:(c+d)*.5];
      geo.face([v(t,0),v(t,1),v(u,1),v(u,0)],concrete,M.stone,mid);
      for(const s of [0,1]){
        const pts=[v(t,s),v(u,s),v(u,s,true),v(t,s,true)];
        if(j===13)pts.splice(2,1);
        if(j===14)pts.pop();
        geo.face(pts,concrete,M.stone,mid);
      }
    }
  }
  for(const {x,y,z,power,length,alongZ} of lamps){
    if(!length)continue;
    const b=cell(x,z);
    b.box(x,y+.069,z,alongZ?.28:length+.14,.139,alongZ?length+.14:.28,0x413e35);
    b.box(x,y-.013,z,alongZ?.14:length,.028,alongZ?length:.14,0xdfbc8e,M.lamp);
    point(x,y-.09,z,power*2.16,0xdba566);
  }
  for(const [name,b] of cells)put(b,'Quarter '+name);
}
