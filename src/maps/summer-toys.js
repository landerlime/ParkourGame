import {climbingSteps,poles,pinwheels} from './summer.js';
import {tint} from '../geometry.js';

const ivory=0xffefcb,gold=0xffb12a,red=0xe33119,iron=0x495554,wood=0xa56334;
const tau=Math.PI*2;

// A folded square of coloured paper, with a pale back and a rolled corner.
// The horizontal shaft is the origin. Each rotor has its own transform so
// the very same toy can leave the world and reappear on any empty pole.
export function rotor(m,color){
  function triangle(points,c){
    for(const s of [-1,1])m.face(points,c,[0,0,s*3],78,points.flatMap(([x,y])=>[x,y]));
  }
  for(let j=0;j<4;j++){
    const a=j*tau/4,c=Math.cos(a),s=Math.sin(a);
    const p=(u,h,d)=>[c*u-s*h,s*u+c*h,d];
    const pivot=[0,0,0],tip=p(.792,.792,.11),edge=p(.796,.064,.064);
    const mid=p(.298,.514,-.213),lip=p(-.008,.519,-.212),fold=p(-.017,.099,-.095);
    triangle([pivot,edge,tip],color);
    triangle([pivot,tip,mid],tint(color,.74));
    triangle([mid,tip,lip],j%2?gold:ivory);
    triangle([pivot,mid,lip],j%2?ivory:gold);
    triangle([fold,pivot,lip],tint(color,.88));
  }
  for(const s of [-1,1])for(let i=0;i<14;i++){
    const p=(j,r,d)=>[r*Math.cos(tau*j/14),r*Math.sin(tau*j/14),d*s];
    m.face([p(i,.123,.178),p(i+1,.123,.178),p(i+1,.076,.213),p(i,.076,.213)],ivory,[0,0,0],44);
    m.face([[0,0,.225*s],p(i,.076,.213),p(i+1,.076,.213)],red,[0,0,0],44);
  }
}

export function toys(m){
  for(const [i,{x,y,z}] of poles.entries()){
    const a=m.child(x,0,z,Math.PI);
    a.box(0,.077,0,.493,.154,.48,0x65574a,70);
    a.box(0,.178,0,.329,.096,.321,0xda9d43,36);
    a.box(0,y/2,0,.085,y,.085,wood);
    for(let n=0;n<3;n++)a.box(0,y-.184-.067*n,0,.104,.048,.097,n===1?ivory:red);
    a.box(0,y,0,.126,.129,.239,iron,36);
    for(const s of [-1,1]){
      a.box(0,y,s*.127,.138,.138,.058,gold,44);
      a.box(0,y,s*.164,.059,.055,.051,red,44);
    }
    // A brass ring embedded in the pavement is also the touch area.
    for(let j=0;j<28;j++){
      const p=n=>[Math.cos(n*tau/28),Math.sin(n*tau/28)];
      const rim=(n,r)=>[p(n)[0]*r,.018,p(n)[1]*r];
      a.face([rim(j,.637),rim(j+1,.637),rim(j+1,.715),rim(j,.715)],j%7===0?ivory:gold,[0,-1,0],i?47:35);
    }
    a.contact(.42,.635);
  }

  const paint=[0xcc6334,0x568878,0xe7ad43,0xb74935,0x428e89,0xd0a861];
  for(const [i,[l,r,a,d,h]] of climbingSteps.entries()){
    const w=r-l,len=d-a,t=m.child((l+r)/2,0,(a+d)/2);
    t.box(0,h/2,0,w-.08,h-.04,len-.08,paint[i],70);
    t.box(0,h-.058,0,w,.116,len,0xded3b8,71);
    t.box(0,h-.185,0,w-.067,.082,len-.06,ivory,70);
    for(const s of [-1,1]){
      const side=t.child(0,0,0,s>0?Math.PI:0);
      for(const e of [-1,1]){
        side.box(e*(w/2-.128),h/2,-len/2+.039,.098,h-.024,.029,0x815a3b,36);
        side.box(e*(w/2-.128),h-.285,-len/2+.008,.039,.038,.034,ivory,36);
      }
      if(h>2.4){
        for(let j=0;j<3;j++)side.pane(0,h-.43-.125*j,-len/2+.016,w*.53,.054,iron);
      }
    }
    t.contact(w*.6,.3);
  }
  // Painted playground bars on the outside of the climbing blocks.
  for(let i=0;i<9;i++){
    m.box(3.347,.35+i*.486,-21.659,.852,.054,.081,i%2?ivory:red,36);
  }
  for(const x of [2.959,3.741])m.box(x,2.19,-21.692,.074,4.34,.097,red,36);
  for(const {x,y,z} of pinwheels)m.child(x,y,z).contact(.72,.38);
}

export function galleries(m){
  // Yellow nosing on both rooftop access flights. The open steel frames
  // support the run without blocking a shortcut under the top landing.
  for(const [x,z,h] of [[39,-30,9.7],[39,-45,4.37],[99,-13.5,7.594],[79,-13.5,13.53],[65,-15,16.5]]){
    for(const d of [-1,1])m.box(x+d*1.741,(h-1.89)/2,z,.327,h+.946,.384,0x7f9489,71);
    m.box(x,h-.638,z,4.29,.304,.336,iron);
  }
  for(const [a,d] of [[[39,-1.27,-60],[39,10,-29]],[[41.5,10,-26],[51.8,16.505,-26]],[[101,7,-13.5],[69,16.505,-13.5]]]){
    const p=(t,u,v)=>[a[0]+(d[0]-a[0])*t+(a[0]===d[0]?u:0),a[1]+(d[1]-a[1])*t+v,a[2]+(d[2]-a[2])*t+(a[0]===d[0]?0:u)];
    for(const s of [-1,1]){
      m.line(p(0,s*2.28,.027),p(1,s*2.28,.027),.095,gold,77,.031);
      m.line(p(0,s*2.47,.839),p(1,s*2.47,.839),.068,0x306d64,36);
      for(let j=0;j<=8;j++)m.line(p(j/8,s*2.47,0),p(j/8,s*2.47,.849),.05,0x376e68,36);
    }
  }
  for(const x of [54,85]){
    m.box(x,18.53,-29,.088,4.08,.088,iron,36);
    m.box(x,20.33,-29,.049,.069,2.97,iron,36);
    for(let n=-3;n<=3;n++)m.box(x,20.396,-29+n*.423,1.65+n*.239,.052,.058,iron,36);
  }
}
