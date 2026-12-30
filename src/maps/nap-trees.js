import {random,tint} from '../geometry.js';

const tau=2*Math.PI,leaf=46,bark=47;
const {cos,sin}=Math;
const offset=([x,y,z],angle,rise,reach)=>[x+cos(angle)*reach,y+rise,z+sin(angle)*reach];
const colors=[0x537643,0x789049,0x6c8c50,0x63824b,0x89a45a];

// Camphors along the playing fields. Each limb has its own fork and four
// overlapping sprays. The uneven margins read against the white sky even
// from above, without billboards turning to face the runner.
export function tree({face,contact,rng},compact=false){
  const next=random(rng()*4294967296);
  const jitter=r=>(next()-.5)*r;
  const angle=next()*tau,spread=.96+jitter(.22),vigor=1+jitter(.17);
  function branch(nodes,radii,sides,paint=0){
    let last;
    const phase=next()*tau/sides;
    for(let j=0;j<nodes.length;j++){
      const ring=Array.from({length:sides},(_,i)=>
        offset(nodes[j],phase+tau*i/sides,0,radii[j]*(1+jitter(.2))));
      if(last){
        const col=j<=paint?0xdfdac2:0x615741;
        for(let i=0;i<sides;i++){
          const k=(i+1)%sides;
          face([last[i],last[k],ring[k],ring[i]],tint(col,.94+jitter(.13)),nodes[j-1],bark);
        }
      }
      last=ring;
    }
  }
  // Flared roots, an irregular band of limewash and the first crotch.
  const fork=offset([0,0,0],angle,1.94+jitter(.31),.12);
  const axis=offset(fork,angle+2.1,.83,.077);
  branch([[0,-.026,0],[.017,.24,0],[.032,1.04,.018],fork,axis],
    [.244,.154,.127,.111,.085],compact?5:8,2);
  contact(1.36,.59);

  function tuft(center,radius,base){
    const phase=next(),a=next()*tau,top=offset(center,a,radius*.82,.08);
    const low=offset(center,a+3,-radius*.69,.1);
    const ring=(step,h,r)=>Array.from({length:7},(_,i)=>
      offset(center,a+(i+step+jitter(.25))*tau/7,(h+jitter(.41))*radius,(r+jitter(.34))*radius));
    const lower=ring(0,-.28,1),upper=ring(.39,.43,.75);
    // U controls cutout coverage from the dense heart to the tips.
    // V offsets the fine grain independently on each cluster.
    const core=[.49,phase,.55,phase,.55,phase],rim=[.50,phase,.56,phase,.58,phase,.55,phase];
    const fringe=[.43,phase,.59,phase,1,phase];
    for(let i=0;i<7;i++){
      const j=(i+1)%7;
      face([low,lower[i],lower[j]],tint(base,.73+jitter(.14)),center,leaf,core);
      face([lower[i],lower[j],upper[j],upper[i]],tint(base,.94+jitter(.19)),center,leaf,rim);
      face([top,upper[i],upper[j]],tint(base,1.04+jitter(.19)),center,leaf,core);
      if(compact)continue;
      // Staggered hanging leaves break the straight edges of each tier.
      for(const [p,q,level] of [[lower[i],lower[j],.86],[upper[i],upper[j],1.07]]){
        const rise=p===upper[i]?jitter(.83):-.14-next()*.42;
        const tip=offset(p,a+(i+.8)*tau/7,radius*rise,radius*(.24+next()*.36));
        face([p,q,tip],tint(base,level+jitter(.3)),center,leaf,fringe);
      }
    }
  }

  for(let i=0;i<6;i++){
    const crown=i===5,theta=angle+i*2.4+jitter(.4);
    const length=(crown?.29:1.26+jitter(.86))*spread;
    const start=i<2?fork:axis;
    const elbow=offset(start,theta-.27,.62+jitter(.29),length*.37);
    const end=offset(start,theta,(crown?2.07:1.44)+jitter(.72),length*.9);
    branch([start,elbow,end],[.083,.058,.031],compact?3:5);
    // A single opaque crown per limb keeps the long rows of campus trees cheap.
    if(compact){
      tuft(offset(end,theta,.37,.12),1.36+jitter(.41),tint(colors[i%colors.length],vigor));
      continue;
    }
    for(let k=0;k<4;k++){
      const dir=theta+k*tau/4+jitter(.66);
      const rise=[.14,.45,.79,.38][k]+jitter(.52);
      const fan=offset(end,dir,rise,spread*(.69+jitter(.5)));
      branch([k<2?elbow:end,fan],[.032,.012],4);
      tuft(fan,.91+jitter(.25),tint(colors[Math.floor(next()*colors.length)],vigor*(.9+rise*.21)));
    }
  }
}
