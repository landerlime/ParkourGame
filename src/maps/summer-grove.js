import {random,tint} from '../geometry.js';

// Each quadrant is a different spray of twigs carrying leaves sampled
// from Poly Haven Tree Small 02 (CC0), https://polyhaven.com/a/tree_small_02.
const tau=2*Math.PI,golden=Math.PI*(3-Math.sqrt(5));
const along=(p,a,r,h)=>[p[0]+Math.cos(a)*r,p[1]+h,p[2]+Math.sin(a)*r];

// Join tapering rings. Keeping the first ring of each fork inside the
// larger limb avoids exposed end caps at the branch collars.
function wood(b,path,radii,sides,rng,white=0){
  const phase=rng()*tau,end=path[path.length-1],start=path[0];
  const a=Math.atan2(end[2]-start[2],end[0]-start[0]);
  const tilt=Math.atan2(Math.hypot(end[0]-start[0],end[2]-start[2]),end[1]-start[1]);
  let last,offset=0;
  for(let j=0;j<path.length;j++){
    const p=path[j],r=radii[j],ring=[];
    for(let i=0;i<sides;i++){
      const angle=phase+i*tau/sides,w=r*(.88+rng()*.23);
      const v=w*Math.cos(angle),u=w*Math.sin(angle);
      const edge=white&&j===white?(rng()-.5)*.07:0;
      ring.push(along(along(p,a,v*Math.cos(tilt),edge-v*Math.sin(tilt)),a+Math.PI/2,u,0));
    }
    if(last){
      const [x,y,z]=path[j-1],v=offset+Math.hypot(p[0]-x,p[1]-y,p[2]-z);
      const tone=j<=white?0xd1cec1:0x675749;
      for(let i=0;i<sides;i++){
        const k=(i+1)%sides,s=i*tau*radii[0]/sides,t=(i+1)*tau*radii[0]/sides;
        b.face([last[i],ring[i],ring[k],last[k]],tint(tone,.9+rng()*.13),74,p,
          [s,offset,s,v,t,v,t,offset]);
      }
      offset=v;
    }
    last=ring;
  }
}

// The stem of every spray emerges from the tip of a real limb. Roll
// around the growth direction so the crown also reads from underneath.
function spray(b,p,a,angle,roll,length,tile,color,rng){
  const w=length*(.50+.14*rng()),x=Math.cos(a),z=Math.sin(a);
  const c=Math.cos(angle),s=Math.sin(angle),u=w*Math.cos(roll),v=w*Math.sin(roll);
  const point=(side,t)=>[
    p[0]+t*c*x-side*(u*z+v*s*x),
    p[1]+t*s+side*v*c,
    p[2]+t*c*z+side*(u*x-v*s*z)
  ];
  const l=tile%2*.5,r=l+.5,y=tile<2?.5:0,first=b.p.length/3;
  const [i,j]=rng()<.5?[l,r]:[r,l],start=-.025*length;
  b.face([point(-1,start),point(-1,length),point(1,length),point(1,start)],
    color,75,null,[i,y,i,y+.5,j,y+.5,j,y]);
  // Two-sided foliage, one copy of the four vertices.
  b.idx.push(first,first+1,first+2,first,first+2,first+3);
}

export function tree(b,x,y,z,size,seed,detail=true){
  const rng=random(Math.imul(seed,2246822519)),a0=rng()*tau;
  const spread=.88+rng()*.27,lean=(rng()-.5)*.16;
  const origin=[x,y,z],base=h=>along(origin,a0,h*h*lean*size,h*size);
  const trunk=detail?[0,.033,.11,.26,.35,.44,.57]:[0,.11,.36,.56];
  const r=detail?[.032,.021,.019,.017,.015,.009,.004]:[.023,.017,.014,.004];
  const path=trunk.map((h,i)=>along(base(h),a0+i*golden,h*rng()*.054*size,0));
  wood(b,path,r.map(k=>k*size),detail?8:4,rng,detail?2:1);

  const tintBase=rng()<.4?[.86,.92,1.02]:[.99,.94,.97];
  function cluster(p,a,count,length,rise){
    let roll,angle,dir;
    for(let i=0;i<count;i++){
      if(i%2===0){
        dir=a+golden*(i/2)+rng()*.53-.265;
        angle=rise+(i===0?-.21:rng()*.93);
        roll=rng()*Math.PI;
      }else{
        dir+=rng()*.42-.21;
        angle+=rng()*.35-.09;
        roll+=Math.PI*.5;
      }
      const extent=length*(.9+rng()*.21);
      const side=(.52*Math.cos(dir)+.38*Math.sin(dir))*extent/size;
      const sun=.56+.49*(p[1]-y+Math.sin(angle)*extent)/size+.28*side;
      const tile=detail?Math.floor(rng()*4):rng()<.5?1:3;
      spray(b,p,dir,angle,roll,extent,tile,tint(tintBase,sun*(.86+rng()*.24)),rng);
    }
  }
  const arms=detail?8:5;
  for(let i=0;i<arms;i++){
    const f=i/(arms-1),a=a0+golden*i+rng()*.47;
    const root=detail?path[3+Math.floor(i/2)]:path[i<4?2:3];
    const reach=spread*size*(.215-.115*f*f)*(.84+rng()*.25);
    const top=along(root,a,reach,(.137+rng()*.074)*size);
    if(detail){
      const elbow=along(root,a+(rng()-.5)*1.05,reach*(.28+rng()*.39),size*(.07+rng()*.086));
      wood(b,[root,elbow,top],[.009,.006,.0023].map(n=>n*size*(1-.53*f)),4,rng);
      for(const side of [-1,1,0]){
        const dir=a+side*(.7+rng()*.56),length=(.061+rng()*.064)*size;
        const start=side===1?elbow:top;
        const tip=along(start,dir,length*spread,(.019+rng()*.062)*size);
        wood(b,[start,tip],[.0034*size,.0011*size],3,rng);
        cluster(tip,dir,5,size*(.229-.04*f),side===1?.47:.15);
      }
    }else{
      wood(b,[root,top],[.009*size,.0019*size],3,rng);
      cluster(top,a,5,size*(.395-.145*f),.28);
    }
  }
  const tip=path[path.length-1];
  if(detail)cluster(tip,a0,6,.318*size,.58);
  else cluster(tip,a0,3,.36*size,.63);
}

export function bush(b,x,y,z,size,seed){
  const rng=random(Math.imul(seed,2246822519)),a=rng()*tau;
  for(let i=0;i<9;i++){
    const dir=a+golden*i,t=i/8;
    const base=along([x,y,z],dir,size*.19*t,-size*.07);
    const tintValue=.94-.38*t+rng()*.14;
    spray(b,base,dir,1.54-1.11*t,rng()*Math.PI,(1.08-.23*t)*size,
      i<3?1:i%2?3:2,tint(0xe8efd2,tintValue),rng);
  }
}
