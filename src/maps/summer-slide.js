// The landing is at (6.45, 2.68, -12). Local +Z runs down the trunk.
export function slide(m){
  const {box,line,face}=m.child(6.45,0,-12);
  const green=0x43b786,jade=0x288669,mint=0x7cd699,red=0xdb3b21;
  const gold=0xffbd24,ivory=0xffedbf,ink=0x262f30;

  // Cast concrete sections, defined by the bottom and top of each profile.
  function cast(x,w,profile,color,k=70){
    let last;
    for(const [z,lo,hi] of profile){
      const ring=[[x-w,lo,z],[x+w,lo,z],[x+w,hi,z],[x-w,hi,z]];
      const center=[x,(hi+lo)/2,z];
      if(last){
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          face([last[i],last[j],ring[j],ring[i]],color,center,k);
        }
      }else face(ring,color,[x,lo,z+1],k);
      last=ring;
    }
    face(last,color,[x,0,last[0][2]-1],k);
  }
  cast(0,.692,[[-2.6,0,2.48],[-2.02,0,2.57],[-1.98,.77,2.57],
    [-1.91,1,2.57],[-1.72,1.15,2.57],[-1.56,1.2,2.57],[-1.13,1.2,2.57],
    [-.91,1.13,2.57],[-.78,.95,2.57],[-.76,.71,2.57],[-.74,0,2.57],[.02,0,2.57]],green);
  box(0,2.595,-1.3,1.32,.17,2.6,gold,72);
  // The full flat width is playable. Edges and wear strips follow the same
  // gradient as the ramp in summer.js.
  const floor=z=>2.68-2.55*z/4.2;
  cast(0,.52,[[0,2.48,2.68],[4.2,-.07,.13]],gold,72);
  cast(0,.355,[[.04,floor(.04)-.01,floor(.04)+.002],
    [4.19,floor(4.19)-.01,floor(4.19)+.002]],0xffcd47,72);
  box(0,.393,3.04,.78,.786,.23,jade,70);

  // The ladder leans slightly out from the rear of the casting.
  for(let i=1;i<=9;i++){
    const h=i*.268;
    box(0,h,-3.13+.155*h,.86,.073,.19,red,36);
  }
  for(const s of [-1,1]){
    const post=s*.424;
    line([post,0,-3.13],[post,2.68,-2.715],.077,red,36);
    box(post,2.637,-2.661,.077,.085,.188,red,36);
    const rail=[[post,0,-3.34],[post,3.21,-2.842],[s*.49,3.46,-2.65],
      [s*.58,3.52,-2.44],[s*.58,3.52,-1.71],[s*.58,3.45,-1.58],[s*.58,3.08,-1.53]];
    for(let i=1;i<rail.length;i++)line(rail[i-1],rail[i],.064,red,36);
    line([post,1.6,-3.09],[post,1.6,-2.771],.054,red,36);
    line([s*.58,2.74,-2.22],[s*.58,3.52,-2.22],.051,red,36);
    // The head and trunk form a continuous raised side to the chute.
    cast(.602*s,.113,[[-2.59,1.84,2.61],[-2.4,1.64,2.86],[-2.09,1.45,3.02],
      [-1.51,1.39,3.08],[-1.17,1.34,3.32],[-.82,1.28,3.57],[-.48,1.24,3.74],
      [-.18,1.25,3.78],[.18,1.37,3.72],[.47,1.57,3.54],[.67,1.73,3.25],
      [.82,1.81,2.8],[1.04,1.76,2.48],[1.34,1.60,2.23],[3.65,.19,.79],
      [3.92,.03,.67],[4.17,.01,.66],[4.29,.1,.57],[4.32,.23,.47]],green);
    // Rolled edge and rings on the end of the trunk.
    line([s*.603,2.211,1.34],[s*.603,.774,3.65],.241,gold,72,.089);
    for(const z of [3.26,3.46,3.66])
      line([s*.602,floor(z)-.23,z],[s*.602,floor(z)+.211,z+.051],.235,jade,72,.046);
    box(s*.602,.347,4.322,.126,.142,.012,0x24604e,72);
    cast(s*.725,.078,[[-.16,1.76,2.01],[.22,1.68,1.97],[.56,1.66,1.91],
      [.88,1.73,1.92],[1.13,1.88,2.01],[1.28,2.14,2.16]],ivory,72);

    // Painted details on the cheeks and toes. A sloping rim gives each
    // ear a rounded lip that catches sunlight from above.
    function oval(x,y,z,h,w,color,n=16,bevel=0){
      const pt=(i,r=1,d=0)=>{
        const a=i*Math.PI*2/n;
        return [(x-d)*s,y+h*r*Math.sin(a),z+w*r*Math.cos(a)];
      };
      for(let i=0;i<n;i++){
        face([[x*s,y,z],pt(i),pt(i+1)],color,[0,y,z],72);
        if(bevel)face([pt(i),pt(i+1),pt(i+1,1.14,bevel),pt(i,1.14,bevel)],jade,[0,y,z],72);
      }
    }
    oval(.835,2.52,-.887,.768,.644,mint,20,.126);
    oval(.838,2.52,-.887,.636,.514,0xed8063,20);
    // Red saddle with yellow piping and a little daisy on each side.
    const saddle=(x,z,lo,hi,color)=>face([[s*x,lo,z],[s*x,hi,z],[s*x,hi+.082,-1.551],
      [s*x,lo,-1.551]],color,[0,2.43,-2],72);
    saddle(.721,-2.397,1.95,2.84,gold);
    saddle(.725,-2.331,2.022,2.777,red);
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      oval(.729,2.43+.146*Math.cos(a),-1.993+.146*Math.sin(a),.091,.091,ivory,6);
    }
    oval(.733,2.43,-1.993,.088,.088,gold,8);
    oval(.724,2.87,.096,.247,.21,ink);
    oval(.728,2.853,.096,.213,.183,0xfff7d9);
    oval(.732,2.83,.143,.151,.121,ink,14);
    oval(.736,2.903,.18,.053,.047,0xffffff,8);
    oval(.721,2.404,.239,.091,.159,0xe5805f,12);
    for(const z of [-2.5,-2.31,-2.12,-.65,-.403,-.156])
      oval(.697,.04,z,.147,.096,ivory,8);
  }
}
