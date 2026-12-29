// Two lateral districts. The addresses are the real openings in the central
// buildings [distance north, storey, inner end]. A block inherits the level
// of its neighbours and joins them with roof ramps and transverse streets.
const west=[
  [1,0,45],[50,2.9,49],[76,.5,52],[113,3.85,52],[149,6.36,56],[194,7.75,49],
  [238,4.5,55],[296,1.36,54],[341,8.21,51],[368,8.12,52],[394,2.7,25]
];
const east=[
  [-18,5,57],[55,1.4,53],[99,-2.4,55],[142,3.5,55],[186,4.1,55],[212,1.5,47],
  [267,2.9,55],[299,6,54],[337,5.8,52],[377,5.8,50],[398,2.7,24]
];
export function outskirts({block,slab,pier,house,light,sill,slot,ramp,arch}){
  for(const side of [-1,1]){
    const keys=side===1?east:west;
    const pref=side===1?'east':'west';
    const cols=[65,108,152];
    const terrain=side===1?
      [[0,5,9],[0,-4,-7],[0,2,7],[0,7,13],[0,7,2],[0,3,-2],[0,7,2],[0,5,11],[0,1,4],[0,-4,-4],[0,-3,-6]]:
      [[0,5,-2],[0,7,10],[0,6,6],[0,-3,1],[0,4,8],[0,7,9],[0,8,13],[0,2,-4],[0,-3,1],[0,4,7],[0,8,8]];
    const flip=(a,b)=>side===1?[a,b]:[-b,-a];
    for(let j=0;j<keys.length;j++){
      const [z,h,u]=keys[j];
      const ins=(name,lo,hi,a,b,y,w=1.43)=>slab(pref+name,...flip(lo,hi),a,b,y,w);
      ins('-return',u,58,z-2.4,z+2.4,h);
      for(let k=0;k<cols.length;k++){
        const id=pref+'-'+j+'-'+k;
        const d=cols[k],y=h+terrain[j][k];
        const form=(j*7+k*3+(side>0?4:0))%9;
        const x=(a,b)=>flip(d+a,d+b);
        const floor=(a,b,c,e,f=0,t=1.3)=>slab(id,...x(a,b),z+c,z+e,y+f,t);
        const core=(a,b,c,e,f,base)=>house(id,...x(a,b),z+c,z+e,y+f,base===undefined?undefined:base+y);
        const seat=(a,b,c,e,f=0)=>sill(id,...x(a,b),z+c,z+e,y+f);
        const archway=(a,b,c,e,f,r)=>arch(id,...x(a,b),z+c,z+e,y+f,r,true);
        const glow=(a,b,c,p=1.3)=>light(side*(d+a),y+c-.08,z+b,p,1.9,true);
        // A cross street and two displaced north/south exits frame each court.
        // Full-depth abutments leave real undersides under the projecting bays.
        floor(-7,9,-8,8,0,2.04);
        pier(id,...x(-6,6),z-6,z+6,y-2.04);
        if(form===0||form===6){
          core(-4,4,-8,-3,32);
          core(-4,4,3,8,32);
          core(-4,4,-3,3,32,4.8);
          archway(-4,4,-3,3,2,2.8);
          floor(-13,-7,-8,-2.41);
          floor(-13,-7,2.41,8);
          floor(10.5,14,2.45,8,2.9);
          core(11.6,13.6,3,7,1.6);
          glow(0,0,4.8);
          if(form===6)seat(-13,-7,2,2.65);
        } else if(form===1||form===7){
          floor(-9,10,-8,8,5.4,1.26);
          for(const a of [-4.1,1,7.3])
            for(const c of [-7,5.65])block(id,...x(a,a+1.2),z+c,z+c+1.15,y,y+4.14);
          floor(8,13,3.8,10,2.9);
          glow(-2,0,4.14);glow(6,0,4.14,.92);
          if(form===7)slot(id,...x(-1,1),z-5.65,z+5.65,y,4.14);
          else seat(-7,2,-3.4,-2.67);
        } else if(form===2||form===4){
          // A sunken trench and a back stair, with an exposed projecting eave.
          core(-3,3,-1.75,5.1,form===2?10:19);
          floor(-8,9,-11,-8);
          ramp(id,...x(5,9),z-8,z+6,y,y+3.64);
          floor(5,12,6,8,3.64);
          floor(-7,5,6,8,3.64);
          floor(-10,-7,-11,9,1.64);
          core(-10,-9,-9,-6,.34);
          floor(-10,3,6,10,6.71);
          block(id,...x(1.8,2.87),z+6,z+7.45,y+3.64,y+5.41);
        } else if(form===3||form===8){
          // The two longitudinal lanes switch sides from court to court.
          // Mirror the abutments as well so neither entrance faces a blind wall.
          const orient=(a,b)=>(j+k)%2?[-b,-a]:[a,b];
          core(...orient(3,8),3,10,22);
          core(...orient(-7,-2),-11,-3,24);
          floor(...orient(-7,3),5,8,3.45);
          floor(...orient(-2,8),-8,-5,3.45);
          core(-3,4,-8,7,22,7.4);
          seat(0,.68,-4,5);
          glow(0,0,7.4,1.66);
        } else {
          floor(-11,11,-10,11,3.75);
          for(const a of [-7,6])for(const c of [-7,5])
            block(id,...x(a,a+1.5),z+c,z+c+1.5,y,y+2.45);
          glow(4,-.7,2.45);
          floor(9,13,-2,9,1.93);
          core(11.4,13,4,8,.63);
          floor(-12,-7,-10,-3,1.93);
        }
        // Staggered lateral cuts. The end of any ramp enters the next
        // building at a full-height opening, not an invisible route trigger.
        if(k+1<cols.length&&!(j===5&&k===0&&side===1)){
          const a=y,b=h+terrain[j][k+1];
          const zz=z+((form===2||form===4)?-4.3:0);
          const next=cols[k+1];
          const [x0,x1]=flip(d+9,next-7);
          ramp(id+'-span',x0,x1,zz-2.14,zz+2.14,side===1?a:b,side===1?b:a,true);
          if((j+k)%2===0){
            const dx=(d+next)*.5;
            house(id,...flip(dx-6,dx+7),zz+2.14,zz+7,Math.max(a,b)+12+form*3);
            if(form%2)ins('-ridge',d+7,next-5,zz-1.65,zz+3,Math.max(a,b)+7.55);
          }
        }
        if(j===keys.length-1)continue;
        const [zNext,bh]=keys[j+1];
        const target=bh+terrain[j+1][k];
        const start=z+8,end=zNext-8;
        const dx=(j+k)%2===0?-5:5.6;
        const length=end-start;
        const a=d+dx-2.4,b=d+dx+2.4;
        const link=id+'-lane';
        if(length>21&&Math.abs(y-target)<Math.min(4,(length-12)*.34)&&(form===3||form===0||form===6)){
          const mid=start+length*.5;
          const wall=dx<0?b:a-4.3;
          house(id,...flip(wall,wall+4.3),start,end,Math.max(y,target)+18);
          const gap=Math.min(12,length-7);
          const low=target>y?mid-gap/2:mid+gap/2;
          if(target>y){
            ramp(link,...flip(a,b),start,low,y,Math.min(target,y+3.7));
            ins('-ledge',a,b,low+gap,end,Math.min(target,y+3.7));
          }else{
            ins('-ledge',a,b,start,low-gap,y);
            ramp(link,...flip(a,b),low,end,y,target);
          }
          // Miss the wall? A recessed walk on its other side is slower.
          const l=dx<0?wall+4.3:wall-4.1;
          ramp(link+'-low',...flip(l,l+4.1),start,end,y,target);
        }else{
          const high=Math.max(y,target);
          ramp(link,...flip(a,b),start,end,y,target);
          if(form%3){
            const x=dx>0?a-6:b;
            house(id,...flip(x,x+6),start+1,end-1,high+9+4*k);
            if(length>10&&(form===2||form===4)){
              ins('-shelf',x-3,x+9,start+3,end-3,high+5.7);
            }
          }
        }
      }
    }
  }
  // The south tip joins the two wings behind the point of departure.
  slab('s-bend',-50,-30,-22,-12,0);
  ramp('s-bend-2',-50,-45,-12,2,0,0);
}
