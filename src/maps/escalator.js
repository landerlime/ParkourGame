const metal=36,glass=37,lamp=38,tread=48;
const steel=0xa5a69c,edge=0xc1b79f,skirt=0x59615d,pane=0x537672,belt=0x202422;
const both=[-1,1],lift=([v,h],dh)=>[v,h+dh];

// Local v runs uphill, u runs across the flight. Dimensions are in metres.
function frame(b,x,y,z,axisX,axisZ){
  const at=(u,[v,h])=>[x+axisX*v+axisZ*u,y+h,z+axisZ*v-axisX*u];
  // Sweep a cross section from p to q. Reverse the path for the soffit.
  const span=(l,r,p,q,c,k=metal,uv)=>b.face([at(l,p),at(l,q),at(r,q),at(r,p)],
    c,k,at(l,[p[0]+q[1]-p[1],p[1]+p[0]-q[0]]),uv);
  const side=(u,s,points,c,k=metal)=>b.face(points.map(p=>at(u,p)),c,k,at(u-s,[0,0]));
  return {at,span,side};
}

function handrails({span,side},rails,path,detailed){
  for(let i=1;i<path.length;i++){
    const p=path[i-1],q=path[i];
    for(const u of rails){
      for(const s of both){
        side(u+s*.018,s,[lift(p,.2),lift(q,.2),lift(q,.87),lift(p,.87)],pane,glass);
        side(u+s*.069,s,[lift(p,.87),lift(q,.87),lift(q,.97),lift(p,.97)],belt);
      }
      span(u-.069,u+.069,lift(p,.97),lift(q,.97),belt);
    }
  }
  if(!detailed)return;
  // Wrap the rubber belt over each glass return, following the local pitch.
  for(const s of both){
    const n=path.length,p=path[s<0?0:n-1],q=path[s<0?1:n-2];
    const slope=(q[1]-p[1])/(q[0]-p[0]);
    const center=lift(p,.58);
    const arc=(i,r)=>{
      const ds=s*r*Math.sin(i*Math.PI/6);
      return [center[0]+ds,center[1]+slope*ds+r*Math.cos(i*Math.PI/6)];
    };
    for(let i=0;i<6;i++){
      const l=arc(i,.39),r=arc(i+1,.39),a=arc(i,.29),d=arc(i+1,.29);
      for(const u of rails){
        span(u-.069,u+.069,s<0?r:l,s<0?l:r,belt);
        for(const j of both){
          side(u+j*.069,j,[l,r,d,a],belt);
          side(u+j*.018,j,[a,d,center],pane,glass);
        }
      }
    }
  }
}

// A pair of stationary escalators between gallery edges.
export function escalatorPair(b,x,y,z,dx,dz,detailed=true){
  const local=frame(b,x,y,z,dx/14,dz/14),{span,side}=local;
  const run=[[0,0],[1,0],[13,6.8],[14,6.8]];

  // Both lanes share a single tread mesh under the central skirt. The
  // shader reads transverse metres and step number for grooves and paint.
  const steps=detailed?34:1;
  for(let i=0;i<steps;i++){
    const a=i/steps,d=(i+1)/steps;
    const p=[1+a*12,a*6.8],q=[1+d*12,(detailed?a:d)*6.8];
    span(-1.87,1.87,p,q,0x595d59,tread,[-1.87,a*34,-1.87,d*34,1.87,d*34,1.87,a*34]);
    if(detailed)span(-1.87,1.87,q,[q[0],d*6.8],0x383d3b);
  }
  for(let i=1;i<run.length;i++){
    const a=run[i-1],d=run[i],low=h=>lift(a,h),high=h=>lift(d,h);
    span(-2.1,2.1,high(-.82),low(-.82),0x636964);
    span(-.39,.39,low(.2),high(.2),steel);
    for(const s of both){
      span(1.71*s,2.1*s,low(.2),high(.2),steel);
      const panel=(u,dir,h,t,c)=>side(u*s,s*dir,[low(h),high(h),high(t),low(t)],c);
      panel(2.1,1,-.82,.2,steel);
      panel(.39,1,-.21,.2,skirt);
      panel(1.71,-1,-.21,.2,skirt);
      if(detailed){
        panel(2.105,1,-.74,-.62,0x343932);
        panel(2.105,1,.095,.163,edge);
        span(s*1.85,s*1.96,high(-.829),low(-.829),edge);
      }
    }
  }
  for(const s of both){
    const end=(v,h)=>s<0?[v,h]:[14-v,6.8+h];
    const cap=(l,r,h,t,c,k)=>span(l,r,end(0,s<0?h:t),end(0,s<0?t:h),c,k);
    cap(-2.1,2.1,-.82,0,skirt);
    cap(-.39,.39,0,.2,skirt);
    for(const j of both)cap(j*1.71,j*2.1,0,.2,skirt);
    span(-1.87,1.87,end(s<0?0:1,0),end(s<0?1:0,0),steel);
    if(!detailed)continue;
    for(const j of both){
      // Inset bronze comb, fluted threshold and the two direction lamps.
      const plate=(a,d,h,c,k,uv)=>span(j*.39,j*1.71,end(s<0?a:d,h),end(s<0?d:a,h),c,k,uv);
      plate(.23,.88,.006,0x72786f,tread,[j*.39,0,j*.39,1,j*1.71,1,j*1.71,0]);
      plate(.88,.98,.009,0xd9a751,metal);
      for(const u of [.21,1.89]){
        const [a,d]=[end(-.006,.066),end(-.006,.136)];
        span(j*(u-.093),j*(u+.093),s<0?a:d,s<0?d:a,j===s?0xe86236:0x7bdd9a,lamp);
      }
    }
  }
  handrails(local,[-1.89,-.21,.21,1.89],[[.57,0],run[1],run[2],[13.43,6.8]],detailed);
}

// One playable segment, including its cut ends. Orient the frame uphill
// even when the route traverses this ramp in the opposite direction.
export function brokenEscalator(b,s){
  const {side:alongX,y0,y1}=s.slope,dir=Math.sign(y1-y0);
  const len=alongX?s.width:s.depth,w=(alongX?s.depth:s.width)/2;
  const rise=Math.abs(y1-y0),dx=alongX?dir:0,dz=alongX?0:dir;
  const local=frame(b,s.x-dx*len/2,Math.min(y0,y1),s.z-dz*len/2,dx,dz);
  const {at,span,side}=local,point=(v,h=0)=>[v,h+rise*v/len];
  const amber=0xe7ab40,outer=w+.23;

  // Half treads at the ends meet the decks exactly. Centering the full
  // treads on the collision plane keeps each nose within 72 mm of it.
  const n=Math.ceil(Math.max(rise/.144,len/.42)),pitch=len/n,step=rise/n;
  for(let i=0;i<n;i++){
    const v=(i+.5)*pitch,h=i*step;
    span(-w,w,[v,h],[v,h+step-.014],0x3b413e);
    span(-w,w,[v,h+step-.014],[v,h+step],amber);
    if(i>0)span(-w,w,[v-pitch,h],[v,h],0x747e7b,tread,[-w,0,-w,1,w,1,w,0]);
  }
  // Yellow and black comb plates stop on the exact takeoff/landing edges.
  const count=2*Math.round(w/.157)+1;
  for(const end of both){
    const v=end<0?0:len,h=end<0?0:rise;
    const edgeAt=(i,t)=>{
      const skew=i===0||i===count?0:(t-.5)*.095;
      return at(-w+2*w*i/count+skew,[v-end*pitch*.5*t,h]);
    };
    for(let i=0;i<count;i++)
      b.face([edgeAt(i,0),edgeAt(i,1),edgeAt(i+1,1),edgeAt(i+1,0)],
        i%2?belt:amber,metal,at(0,[v,h-1]));
    const cap=(l,r,a,d,c,k)=>span(l,r,[v,h+(end<0?a:d)],[v,h+(end<0?d:a)],c,k);
    cap(-outer,outer,-.66,-.57,skirt);
    cap(-outer,outer,-.57,-.115,0x767e78);
    cap(-outer,outer,-.115,-.052,belt);
    cap(-outer,outer,-.052,0,amber);
    for(const j of both){
      cap(j*w,j*outer,0,.083,skirt);
      cap(j*w,j*outer,.083,.126,0xf6b94e,lamp);
      cap(j*w,j*outer,.126,.2,skirt);
    }
  }
  // Closed, sloping steel casing. The skirts and both belts stay beyond
  // the collision width, including the curves at the broken ends.
  span(-outer,outer,point(len,-.66),point(0,-.66),0x68736f);
  const rails=[];
  for(const sign of both){
    const u=(w+.115)*sign;
    rails.push(u);
    const band=(r,d,h,t,c)=>side(sign*r,sign*d,[point(0,h),point(len,h),point(len,t),point(0,t)],c);
    band(w,-1,-.08,.072,skirt);
    band(w,-1,.072,.109,amber);
    band(w,-1,.109,.2,steel);
    band(outer,1,-.66,-.57,skirt);
    band(outer,1,-.57,.064,steel);
    band(outer,1,.064,.12,edge);
    band(outer,1,.12,.2,skirt);
    span(sign*w,sign*outer,point(0,.2),point(len,.2),steel);
    // Slim vertical joints between successive glass panels.
    const panels=Math.ceil((len-1.14)/1.58);
    for(let i=1;i<panels;i++){
      const v=.57+(len-1.14)*i/panels;
      for(const j of both)side(u+j*.022,j,[point(v-.012,.2),point(v+.012,.2),
        point(v+.012,.87),point(v-.012,.87)],edge);
    }
  }
  handrails(local,rails,[point(.57),point(len-.57)],true);
}
