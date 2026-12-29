import {Batch,random,tint} from '../geometry.js';
import {solids,decor,heightAt,nearby} from '../level.js';

function villa(b,x,y,z,w,d,floor){
  const base=floor+.018,s=z-d/2;
  const window=(x,y,z)=>{
    b.box(x,y,z,1.57,1.78,.132,0xe7ddbf,20);
    b.box(x,y,z-.069,1.42,1.63,.036,0x242c2a,26);
    b.box(x,y,z-.1,.052,1.58,.038,0xe6d8b6,20);
    b.box(x,y+.15,z-.1,1.51,.065,.038,0xe6d8b6,20);
    b.box(x,y-.9,z-.056,1.69,.105,.23,0xd4caa7,20);
  };
  b.box(x,base+1.3,s-.05,1.74,2.6,.12,0x87261d,24);
  b.box(x+.58,base+1.18,s-.14,.08,.18,.13,0xfcd885,25);
  if(w>=6)for(const h of [-1,1])window(x+w*.298*h,base+1.67,s-.034);
  if(w>7.3)window(x,y+1.1,s-.029);
  for(let h=base+5;h<=y-1.1;h+=3.3)
    for(const side of [-1,1])window(x+w*.27*side,h,s-.039);
  for(const h of [-1,1]){
    b.box(x+h*w/2,y-.02,z,.2,.24,d+.22,0x762e1c,24);
    b.beam([x+h*(w/2+.12),y-.05,s-.04],[x,y+Math.min(3.3,w*.29),s-.04],.13,.16,0x913326,24);
    for(let r=s+2.4;r<z+d/2-1;r+=4.5){
      b.box(x+h*(w/2+.03),base+1.73,r,.11,1.73,1.53,0xf0eacb,20);
      b.box(x+h*(w/2+.093),base+1.73,r,.042,1.6,1.43,0x2f3938,26);
      b.box(x+h*(w/2+.124),base+1.73,r,.042,1.61,.065,0xddccac,20);
    }
  }
}
// The distant slopes stop short of the playable valley. No near silhouette
// covers a traversable edge. A sparse line of identical facades breaks scale.
function landscape(b,rand){
  for(const side of [-1,1]){
    for(let j=-2;j<15;j++){
      const x=side*(127+rand()*72),z=j*38,h=14+rand()*31;
      const r=47+rand()*25,depth=45+rand()*48;
      const point=(a,i)=>[x+Math.cos(a)*i*r,h-i*i*(h+14),z+Math.sin(a)*i*depth];
      for(let i=0;i<8;i++)for(let k=0;k<28;k++){
        const a=k*Math.PI/14,beta=(k+1)*Math.PI/14;
        const p=point(a,i/8),q=point(beta,i/8),s=point(a,(i+1)/8),t=point(beta,(i+1)/8);
        b.face(i?[p,q,t,s]:[p,t,s],0x92ae54,28,[x,-64,z]);
      }
      if(rand()>.42){
        b.box(x,h+1,z,9,6,9,0xe7dbba,20);
        for(const s of [-1,1])b.box(x+s*2.4,h+5,z,5.8,.36,10,0x9c3020,24,-s*.47);
        b.box(x,h+3.5,z,6.4,4.6,9,0xe7dbba,20);
      }
    }
  }
}
export function meadow(b,add){
  const rand=random(16731);
  landscape(b,rand);
  for(const {type,x,y,z,args} of decor){
    if(type==='house')villa(b,x,y,z,...args);
    if(type==='dormer'){
      const [w,h,count]=args;
      for(let s=0;s<count;s++){
        const u=x+w*((s+.5)/count-.5),r=w/count*.58,v=y+h*.54;
        b.box(u,v,z-.012,r,1.58,.14,0xffebc6,20);
        b.box(u,v,z-.11,r-.15,1.43,.08,0x283132,26);
        b.box(u,v,z-.17,.085,1.53,.06,0xefe2bd,20);
        b.box(u,v+.16,z-.17,r-.1,.074,.06,0xefe2bd,20);
      }
    }
    if(type==='swings'){
      const ink=0x952d1d;
      for(const s of [-1,1])for(const f of [-1,1])
        b.beam([x+s*3.2,y+3.46,z+f*1.35],[x+s*3.2,y+4.65,z],.13,.13,ink,24);
      for(const s of [-1,1]){
        const u=x+s*1.4;
        for(const f of [-1,1])b.beam([u+f*.56,y+4.6,z],[u+f*.48,y+.69,z],.031,.032,0x252623,25);
      }
    }
    if(type==='power'){
      b.box(x,y-.62,z,3.84,.19,.18,0x5a4434,20);
      b.box(x,y-2.1,z,2.8,.16,.18,0x574735,20);
      for(const s of [-1.55,-.6,.6,1.55]){
        b.box(x+s,y-.39,z,.17,.42,.17,0x343b34,20);
        const p=args[0];
        if(p)b.cable([p[0]+s,p[1]+(p[1]<0?21:13)-.2,p[2]],[x+s,y-.2,z],2.1,.044,0x302c29,16);
      }
    }
  }
  const cells=new Map();
  for(const o of solids){
    if(o.skin!=='lawn')continue;
    for(let i=0;i<o.width*o.depth*.48;i++){
      const x=o.x0+rand()*o.width,z=o.z0+rand()*o.depth,y=heightAt(o,x,z);
      if(nearby(x,z).some(t=>t!==o&&x>=t.x0&&x<t.x1&&z>=t.z0&&z<t.z1&&t.top>y+.04&&t.base<y+1))continue;
      const cell=Math.floor(z/35);
      if(!cells.has(cell))cells.set(cell,new Batch());
      const g=cells.get(cell);
      const high=rand()*.132+.043;
      const color=tint(0x8dbe38,.56+rand()*.61);
      for(let j=0;j<3;j++){
        const a=rand()*6.28,w=rand()*.017+.012,p=Math.cos(a)*w,q=Math.sin(a)*w;
        g.face([[x-p,y-.028,z-q],[x+p,y-.028,z+q],[x+q*1.8,y+high*(1+rand()*.5),z-p]],color,27);
      }
      if(rand()<.065){
        const top=y+high+.093;
        g.face([[x-.018,y,z],[x+.018,y,z],[x,top,z]],0x547a25,27);
        const r=.066;
        g.face([[x-r,top,z-r],[x-r,top+.03,z+r],[x+r,top,z+r],[x+r,top,z-r]],rand()>.14?0xfff8db:0xd79835,27,[x,y,z]);
      }
    }
  }
  for(const [key,geo] of cells)add(geo,'Meadow '+key);
}
