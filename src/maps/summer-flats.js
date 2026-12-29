import {random,tint} from '../geometry.js';

// Front elevation on local z=0. A run of five bays shares one stair core.
// Each panel uses one cell of the 8 × 6 atlas, or two for a photographed bay.
const paint=72,enamel=0xd4d2c3,pipe=0xa6a195,rust=0x715345;
const story=2.95;
export function flats(b,x,y,z,q,width,floors,seed,detail=true,cores=Math.max(1,Math.min(3,Math.round(width/15)))){
  const rng=random(Math.imul(seed,17003)),pick=a=>a[Math.floor(rng()*a.length)];
  const sx=[1,0,-1,0][q],sz=[0,1,0,-1][q];
  const point=(u,h,d)=>[x+u*sx+d*sz,y+h,z+d*sx-u*sz];
  const box=(u,h,d,w,a,t,c,k=paint)=>b.box(...point(u,h,d),q%2?t:w,a,q%2?w:t,c,k);
  const beam=(a,d,w,h,c)=>b.beam(point(...a),point(...d),w,h,c,paint);
  const far=detail===0,roof=story*floors,half=width/2;
  const step=width/(5*cores);
  const plaster=pick([0xe1dcc6,0xc4c7ba,0xd8cec0,0xccc0a6,0xd1d3c8]);
  const jade=pick([0x54817b,0x608c79,0x5b8580,0x6e8e82]);
  const wall=rng()<.52?70:71,accent=pick([0xa6775f,0x9ca6a0,0x96a5a1,0xaba58b]);
  const plate=27+(Math.abs(seed)%5);
  const even=rng()<.57;
  function panel(l,d,r,e,lo,hi,index,shade=1){
    const u=(index%8+.012)/8,v=1-(Math.floor(index/8)+.988)/6;
    const a=u+((index>=32?2:1)-.024)/8,h=v+.976/6;
    b.face([point(l,lo,d),point(l,hi,d),point(r,hi,e),point(r,lo,e)],
      [shade,shade,shade],73,null,[u,v,u,h,a,h,a,v]);
  }
  const pane=(u,h,d,w,a,id,g)=>panel(u-w/2,d,u+w/2,d,h,h+a,id,g);
  const glass=(low=false)=>low?8+Math.floor(rng()*8):rng()<.24?40+Math.floor(rng()*4)*2:Math.floor(rng()*8);
  const tone=()=>.73+rng()*.33;
  // Low outdoor compressor brackets catch sunlight under the kitchen windows.
  function compressor(u,h){
    box(u,h,-.22,.82,.57,.365,0xbdbab0);
    pane(u,h-.272,-.41,.804,.545,20);
    box(u,h-.323,-.217,.86,.056,.43,rust);
  }
  function frontDoor(u,i){
    const w=Math.min(1.85,step*.67);
    pane(u,.108,-.095,w,2.28,16+(i+seed)%4,.94);
    if(!detail)return;
    for(const s of [-1,1])box(u+s*(w*.5+.074),1.25,-.114,.138,2.5,.226,jade);
    box(u,.058,-.336,w+.54,.116,.66,0x939486,70);
    box(u,2.56,-.711,w+.87,.254,1.44,tint(plaster,.89),71);
    pane(u,2.447,-1.442,.74,.226,24+i);
    box(u,2.413,-.552,.61,.061,.16,enamel);
  }
  function rack(u,h,d,w){
    // A sheet is folded over a rod. The two hanging faces differ in
    // length so there is a lip under the front hem.
    const bar=d-.34;
    beam([u-w/2,h,bar],[u+w/2,h,bar],.032,.032,rust);
    for(const s of [-1,1])
      beam([u+s*w*.44,h-.2,d],[u+s*w*.44,h,bar],.04,.04,rust);
    const left=u-w*.43,end=u+w*.12,len=.67+.54*rng(),id=21+Math.floor(rng()*3);
    panel(left,bar-.022,end,bar-.022,h-len,h,id);
    panel(end,bar+.023,left,bar+.023,h-len+.095,h,id,.83);
    pane(u+w*.29,h-.51,bar-.022,.39,.51,21+(id-20)%3);
    for(const p of [left+.06,end-.06])box(p,h-.017,bar,.039,.117,.071,0x92613a);
  }
  function balcony(u,h,w,level){
    const d=-.922,l=u-w*.5,r=u+w*.5;
    const color=level===0?jade:plaster;
    const bright=tone(),open=level!==0&&rng()<.16;
    box(u,h+.455,d*.5,w,.91,-d,color,71);
    if(open){
      pane(u,h+.21,-.032,w*.91,2.38,glass(),.6);
      box(u,h+1.065,d+.022,w,.055,.046,pipe);
      for(const i of [-1,0,1])box(u+w*.484*i,h+.968,d+.022,.045,.19,.045,rust);
    }else{
      const id=rng()<.52?32+Math.floor(rng()*4)*2:glass(level===0);
      pane(u,h+.9,d,w,1.894,id,bright);
      panel(l,0,l,d,h+.9,h+2.794,glass(),.86);
      panel(r,d,r,0,h+.9,h+2.794,glass(),.86);
    }
    // The top slab is carried by the next balcony's upstand.
    box(u,h+2.863,d*.5,w+.066,.177,-d+.063,enamel,71);
    if(level<4){
      box(u,h+.91,d,w+.039,.076,.124,0xc0bfae);
      if(level&&rng()<.21)rack(u,h+1.55,d,w*.92);
      else if(level&&rng()<.19){
        const c=pick([0x438475,0x829a84,0x467775,0x9d6958]);
        beam([u,h+2.77,d],[u,h+2.54,d-.52],w+.19,.054,c);
        box(u,h+2.51,d-.52,w+.19,.107,.045,c);
      }
    }
  }
  box(0,roof/2,5.75,width,roof,11.5,plaster,wall);
  box(0,roof+.11,5.75,width+.42,.23,11.92,enamel);
  if(!far){
    box(0,.7,5.75,width+.056,1.43,11.556,jade,70);
    box(0,.112,5.75,width+.09,.23,11.59,0x586260,70);
  }
  // Rear and end elevations are visible across the garden and from the
  // rooftop path. Their smaller openings look into kitchens and landings.
  if(!far){
    for(const side of [-1,1]){
      const a=(half+.046)*side;
      for(let level=0;level<floors;level++)for(const d of [2.55,8.95]){
        panel(a,d-side*.6,a,d+side*.6,level*story+1,level*story+2.54,glass(level===0),tone());
      }
      panel(a,5.75-side*.69,a,5.75+side*.69,roof-3.1,roof-1.85,plate);
      if(detail)box(a,roof/2,10.87,.126,roof,.118,pipe);
    }
    for(let i=0;i<cores*5;i++){
      if(!detail&&i%5===2)continue;
      const u=(i+.5)*step-half;
      for(let level=0;level<floors;level++){
        const h=level*story;
        const w=step*(i%5===2?.165:.273);
        panel(u+w,11.551,u-w,11.551,h+1.03,h+2.55,glass(level===0),tone());
      }
    }
  }

  for(let unit=0;unit<cores;unit++){
    const center=(unit*5+2.5)*step-half;
    if(!far){
      const w=step*.84;
      box(center,roof/2,-.027,w,roof,.081,accent,71);
      frontDoor(center,unit);
      if(unit===0)pane(center,roof-3.64,-.09,.684,.61,plate);
      box(center,roof+.93,2.67,w+1.16,1.63,3.63,plaster,70);
      if(detail){
        box(center,roof+1.82,2.67,w+1.33,.16,3.88,pipe);
        pane(center,roof+.65,.823,1.14,.74,2);
        for(const s of [-1,1]){
          const u=center+s*(w*.5+.121);
          box(u,roof/2,-.117,.114,roof,.121,pipe);
          for(let i=1;i<floors;i+=2)box(u,.59+story*i,-.12,.148,.094,.151,rust);
        }
      }
    }
    for(let j=-2;j<=2;j++){
      const stairs=j===0,projected=!stairs&&Math.abs(j)===(even?2:1);
      const w=step*(projected?.864:stairs?.41:.578),u=center+j*step;
      if(!detail&&projected&&!far)box(u,roof/2,-.395,w,roof,.8,plaster,71);
      for(let level=stairs&&!far?1:0;level<floors;level++){
        const h=story*level;
        if(projected&&detail){balcony(u,h,w,level);continue}
        const front=projected&&!far?-.827:stairs?-.091:-.059;
        const base=h+(stairs?.04:.951),height=projected?1.81:stairs?2.14:1.58;
        pane(u,base,front,w,height,glass(!level),tone());
        if(detail&&level<5){
          box(u,base-.05,front-.066,w+.17,.095,.244,tint(plaster,.9));
          if(!stairs&&level>0&&rng()<.45)compressor(u+Math.sign(j)*.28,h+.427);
        }
      }
    }
  }
}
