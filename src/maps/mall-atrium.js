import {random} from '../geometry.js';
import {escalatorPair} from './escalator.js';

const storey=6.8,base=-8,lowest=-12;
const level=i=>base+i*storey;
const stone=0xc6ccc4,bronze=0x94754d,slate=0x476465;
const both=[-1,1];

// A strip of mall between two open wells. Only the edge profile, the
// walking surface and the recessed shop fronts need geometry per floor.
// The UVs on the nosing are in metres so posts line up on both faces.
export function galleries(b){
  const rng=random(1998);
  const box=(x,y,z,w,h,d,c,k=35)=>b.box(x,y,z,w,h,d,c,k);
  const openings=[];
  function railing(a,d,nx,nz){
    const [x,y,z]=a,[u,,v]=d;
    const len=Math.hypot(u-x,v-z),posts=Math.round(len/1.65);
    const edge=(r,t,h)=>[x+(u-x)*r+nx*t,y+h,z+(v-z)*r+nz*t];
    for(const s of both){
      const h=s>0?-.84:0;
      b.face([edge(0,s*.05,h),edge(0,s*.05,1.06),edge(1,s*.05,1.06),edge(1,s*.05,h)],
        slate,47,edge(.5,0,.5),[0,h,0,1.06,posts,1.06,posts,h]);
    }
    b.face([edge(0,-.085,1.06),edge(0,.085,1.06),edge(1,.085,1.06),edge(1,-.085,1.06)],
      bronze,36,edge(.5,0,.5));
  }

  // A landing or crosswalk interrupts the guardrail only on its own floor.
  function balcony(a,d,nx,nz){
    const [x,y,z]=a,len=Math.hypot(d[0]-x,d[2]-z);
    const spans=[];
    for(const [u,h,v,w] of openings){
      if(Math.abs(h-y)>.01||Math.abs((u-x)*nx+(v-z)*nz)>.05)continue;
      const t=(v-z)*nx-(u-x)*nz;
      if(t>0&&t<len)spans.push([t-w/2,t+w/2]);
    }
    let start=0;
    const at=t=>[x-nz*t,y,z+nx*t];
    for(const [l,r] of spans.sort((a,b)=>a[0]-b[0])){
      if(l>start+.6)railing(at(start),at(l),nx,nz);
      start=Math.max(r,start);
    }
    if(start<len-.6)railing(at(start),d,nx,nz);
  }

  // The visible edge follows a mitered polygon. Insetting the shop line
  // leaves the balcony open even when looking straight down through it.
  function frontage(a,d,backA,backD,last,outer=false){
    const [x,z]=a,[u,v]=d,len=Math.hypot(u-x,v-z);
    const nx=(v-z)/len,nz=(x-u)/len;
    const [x0,z0]=backA,[x1,z1]=backD;
    const bays=Math.max(1,Math.round(Math.hypot(x1-x0,z1-z0)/9));
    const at=(r,y,t=0)=>[x0+(x1-x0)*r+t*nx,y,z0+(z1-z0)*r+t*nz];
    const edge=(r,y)=>[x+(u-x)*r,y,z+(v-z)*r];
    for(let f=lowest;f<=last;f++){
      const y=level(f),next=y+storey;
      const deck=(h,k)=>b.face([edge(0,h),edge(1,h),at(1,h),at(0,h)],
        stone,k,at(.5,y-.4),[0,0,len,0,len,1,0,1]);
      deck(y,34);deck(y-.84,35);
      balcony(edge(0,y),edge(1,y),nx,nz);
      if(f===last&&!outer)continue;
      if(outer&&f===last){
        // A ribbon of rain-streaked clerestory windows under the roof.
        b.face([at(0,y),at(0,32),at(1,32),at(1,y)],stone,44,at(.5,y,-1),
          [0,0,0,1,bays/3,1,bays/3,0]);
        b.beam(at(0,26,.18),at(1,26,.18),.4,.26,stone,45);
        continue;
      }
      for(let j=0;j<bays;j++){
        const l=j/bays,r=(j+1)/bays;
        const cell=Math.floor(rng()*16),s=(cell%4)*.25,t=Math.floor(cell/4)*.25;
        const on=rng()<.27?.36:.74+rng()*.26;
        b.face([at(l,y),at(l,next-.83),at(r,next-.83),at(r,y)],
          [on,on,on],46,at(l,y,-1),[s,t,s,t+.25,s+.25,t+.25,s+.25,t]);
        if(f>=-3&&on>.5&&rng()<.66){
          const lamp=p=>at((j+p)/bays,next-.96,1.84);
          b.beam(lamp(.34),lamp(.66),.16,.085,0xb1dad7,43);
        }
      }
    }
    for(let j=0;j<bays;j++){
      b.beam(at(j/bays,level(lowest),.16),at(j/bays,outer?31.5:level(last)-.1,.16),.54,.54,stone,45);
    }
  }
  // Frontage faces rightwards along each segment in the game's X/Z plan.
  function loop(edge,back,last,outer){
    edge.forEach((p,i)=>{
      const j=(i+1)%edge.length;
      frontage(p,edge[j],back[i],back[j],last,outer);
    });
  }
  function bridge(x,z,u,v,y,w=4){
    const len=Math.hypot(u-x,v-z),nx=(v-z)/len,nz=(x-u)/len;
    openings.push([x,y,z,w],[u,y,v,w]);
    b.beam([x,y-.41,z],[u,y-.41,v],w,.82,stone,45);
    for(const s of both){
      const dx=nx*s*w*.5,dz=nz*s*w*.5;
      railing([x+dx,y,z+dz],[u+dx,y,v+dz],s*nx,s*nz);
    }
  }

  // An escalator bank switches sides at each half-turn. The landings
  // meet the balcony at one end and share a pair of structural columns.
  function bank(x,z,dx,dz,top,openSide,width=10){
    const depth=openSide===0?6:4;
    const nx=dz/14,nz=-dx/14;
    const at=(v,u)=>[x+dx*v/14+nx*u,z+dz*v/14+nz*u];
    const narrow=width<6;
    for(let f=top;f>=lowest;f--){
      const y=level(f),s=(top-f)%2?1:-1;
      for(const side of both){
        if(!narrow&&s!==-side)continue;
        const v=side<0?-depth/2:14+depth/2;
        const end=v+side*depth/2;
        const [l,m]=at(v,-width/2),[r,n]=at(v,width/2);
        b.beam([l,y-.41,m],[r,y-.41,n],depth,.82,stone,45);
        const [ax,az]=at(end,-width/2),[bx,bz]=at(end,width/2);
        if(!openSide){
          const [a,d]=at(end,0);
          openings.push([a,y,d,width]);
        }else{
          railing([ax,y,az],[bx,y,bz],dx/14*side,dz/14*side);
        }
        for(const dir of both){
          const [a,d]=at(v,dir*width/2);
          const [ex,ez]=at(end,dir*width/2),[ix,iz]=at(v-side*depth/2,dir*width/2);
          if(dir===openSide)openings.push([a,y,d,depth]);
          else{
            railing([ex,y,ez],[ix,y,iz],nx*dir,nz*dir);
          }
        }
        if(y>=level(-4))b.beam([l,y-.88,m],[r,y-.88,n],.105,.12,0x83adab,43);
        if(f===top||(!narrow&&f===top-1)){
          const [a,d]=at(end-side*.5,narrow?-1.8:0),bottom=level(lowest);
          box(a,(y+bottom)/2,d,.62,y-bottom,.62,stone,45);
        }
      }
      if(f===top)continue;
      const dir=narrow?1:s;
      const [a,d]=at(dir===1?0:14,narrow?0:dir*2.33);
      escalatorPair(b,a,y,d,dir*dx,dir*dz,f>=top-2);
    }
  }
  // The escalators sit to one side of each run. The centre of the
  // jumping lane is left clear, all the way down to the haze.
  bank(70,-23,0,14,2,1);
  bank(90,-42,14,0,1,0);
  bank(152,-149,0,14,2,1);
  bank(118,-114,0,14,2,-1);
  bank(45,23,14,0,1,1);
  bank(134,-73,14,0,0,1,14);
  // Narrow gap below the perfume counters, and two crossover bridges
  // visible from the upper ticket hall and the ten-wall relay.
  bank(-3.65,-21.5,0,14,0,-1,4.7);
  for(let f=0;f>lowest;f-=3){
    const y=level(f);
    bridge(-6,-47,6,-47,y);
    bridge(29,-72,29,-54,y);
    bridge(84,-17,110,-17,y);
    bridge(166,-120,190,-120,y);
    bridge(128,-185,128,-164,y);
    bridge(74,18,74,36,y);
    bridge(82,-141,104,-141,y);
  }

  // The tower and the dry fountain now stand on their own cores.
  box(48,-49,-16,8,82,8,slate,37);
  for(let f=0;f>=lowest;f--){
    const y=level(f);
    box(48,y-.44,-16,13,.87,13,stone,45);
    box(48,y-.81,-16,13.06,.12,13.06,0x759692,38);
  }
  box(136,-49,-112,6,82,6,stone,45);
  const rim=(i,h,r)=>[136+r*Math.cos(i*Math.PI/24),h,-112+r*Math.sin(i*Math.PI/24)];
  for(let i=0;i<48;i++){
    b.face([[136,base,-112],rim(i,base,12.95),rim(i+1,base,12.95)],stone,45,[136,base-1,-112]);
    for(const [h,t,r] of [[0,-.86,12.95],[-.86,-1.1,13],[-1.1,-6,12.95]]){
      const end=t===-6?3.2:r;
      b.face([rim(i,base+h,r),rim(i+1,base+h,r),rim(i+1,base+t,end),rim(i,base+t,end)],
        t===-1.1?bronze:stone,t===-1.1?36:45,[136,base,-112]);
    }
  }
  bridge(136,-99.1,136,-89,base);
  bridge(48,-45,48,-22.5,base);
  bridge(75,-7,110,-7,level(2));

  loop([[-6,36],[110,36],[110,-54],[190,-54],[190,-185],[82,-185],[82,-72],[-6,-72]],
    [[-17,43],[117,43],[117,-48],[197,-48],[197,-192],[76,-192],[76,-78],[-17,-78]],4,true);

  // A bevel at each corner opens the sightline into the next void. The
  // inside and outside share a central spine of double-fronted stores.
  function court(x0,x1,z0,z1,last){
    const ring=inset=>{
      const l=x0+inset,r=x1-inset,s=z0+inset,n=z1-inset,c=8-.56*inset;
      return [[l+c,s],[r-c,s],[r,s+c],[r,n-c],[r-c,n],[l+c,n],[l,n-c],[l,s+c]];
    };
    loop(ring(0),ring(4.5),last,false);
    loop(ring(9).reverse(),ring(4.5).reverse(),last,false);
  }
  court(6,84,-54,18,1);
  court(104,166,-164,-80,2);
}
