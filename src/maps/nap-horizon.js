import {bevel} from '../facets.js';

// The scenery pass draws these actual solids with their original distant
// palette. The grille skin opts them out of the generic atlas wall batch.
export function horizon(g){
  const ivory=0xe7debb,rail=0x446865;
  // Plain background paint skips the weathering scans used on nearby props.
  function shell(id,x0,x1,z0,z1,base,top,color,kind=28){
    const o=g.box('horizon-'+id,x0,x1,z0,z1,base,top,'grille');
    o.exterior={color,kind};
    return o;
  }
  const box=(id,x,y,z,w,h,d,c,k)=>shell(id,x-w/2,x+w/2,z-d/2,z+d/2,y-h/2,y+h/2,c,k);

  // One convex hull per terrace. Using the same support planes as the
  // angled music-room walls keeps every outer edge available for kicks.
  function drum(id,x,z,rx,rz,base,top,c,kind,angle=0){
    const points=Array.from({length:24},(_,i)=>{
      const a=angle+i*Math.PI/12;
      return [x+rx*Math.cos(a),z+rz*Math.sin(a)];
    });
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    const o=shell(id,Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),base,top,c,kind);
    const planes=points.map((p,i)=>bevel({},...p,...points[(i+1)%points.length],x,z).cut);
    o.cut={points,planes,ix:0,iz:0};
    o.faces=planes.map(cut=>({...o,cut}));
    return o;
  }

  // Wide grass steps preserve the round silhouette. Every rim, the
  // opening through the jambs and the red door leaf are reachable.
  function island(x,y,z,r,depth){
    const a=(x+z)*.041;
    const ledge=(scale,low,high,color)=>drum('island',x,z,r*scale,depth*scale,y+low,y+high,color,45,a);
    ledge(1,-82,-12,0xb7aca0);
    ledge(.95,-12,-5.2,0xa5b362);
    ledge(.85,-5.2,-1.6,0x99aa52);
    ledge(.75,-1.6,-.8,0xa0b351);
    ledge(.65,-.8,0,0x9bad54);
    const s=Math.min(3,r/7);
    for(const d of [-1,1])box('jamb',x+d*s,y+1.98*s,z,.24*s,4*s,.34*s,ivory);
    box('header',x,y+4*s,z,2.24*s,.26*s,.34*s,ivory);
    box('door',x-.93*s,y+1.94*s,z+.95*s,.16*s,3.9*s,1.9*s,0xba4b38);
  }
  for(const args of [[-59,1,24,24,31],[-38,-7,109,23,22],[46,11,184,34,29],
      [245,8,141,23,26],
      [174,-3,-50,40,32],[77,1,-52,31,24],[-31,-9,-51,39,32]])island(...args);

  function wing(x,y,z,w,stories,turn=false){
    const put=(id,u,h,v,l,t,d,c,k)=>turn?box(id,x+v,y+h,z+u,d,t,l,c,k):box(id,x+u,y+h,z+v,l,t,d,c,k);
    const tall=stories*4.4;
    put('wing',0,(tall-y-34)/2,0,w,tall+y+34,9,ivory);
    for(const side of [-1,1]){
      for(let f=0;f<stories;f++){
        const h=f*4.4;
        put('glass',0,h+2.29,side*4.58,w-2,2.62,.16,0x557977,44);
        put('sill',0,h+.7,side*4.67,w,.44,.36,0x43877e);
        put('balcony',0,h+.29,side*5.4,w+.35,.27,2,0xd6d3bf);
        put('rail',0,h+1.37,side*6.27,w,.085,.09,rail);
      }
      for(let u=-w/2;u<=w/2;u+=6.3)put('column',u,tall/2,side*6,.37,tall,.52,ivory);
    }
    put('roof',0,tall+.2,0,w+1,.44,13,0xc6c2a6);
    put('stairwell',w*.25,tall+1.73,0,7,3.45,5.4,ivory);
    for(let u=-w/2;u<w/2;u+=1.6)put('post',u,tall+1.1,5,.047,1.47,.057,rail);
    put('rail',0,tall+1.81,5,w,.065,.06,rail);
  }
  wing(-86,-9,90,63,6,true);
  wing(4,-5,158,69,5);
  wing(137,-20,153,75,12);
  wing(243,-11,77,69,9,true);
  wing(129,-10,-26,75,5);
  wing(13,-15,-68,51,7);

  // Replace the decorative diagonal struts with horizontal maintenance
  // beams, leaving space to run between the four legs below the tank.
  for(const [x,y,z] of [[-64,0,60],[183,8,59],[83,5,138]]){
    for(const s of [-2.25,2.25]){
      for(const d of [-2.25,2.25])box('leg',x+d,y+1.5,z+s,.51,45,.51,0xcfc3a5);
      for(let i=1;i<=3;i++){
        box('tie',x,y+i*7,z+s,4.5,.31,.29,ivory);
        box('tie',x+s,y+i*7,z,.29,.31,4.5,ivory);
      }
    }
    const tiers=[[3.4,24,25,0xc8c6ad],[4.4,25,26,0xc8c6ad],
      [5.4,26,30,ivory],[5.4,30,31,0xa65242],[5.4,31,32,ivory],
      [5.4,32,32.4,rail],[3.2,32.4,33,rail]];
    for(const [i,[r,low,high,c]] of tiers.entries()){
      const {exterior}=drum('tank',x,z,r,r,y+low,y+high,c);
      // Only a change in radius exposes a horizontal lip between tiers.
      exterior.bottom=r>(tiers[i-1]?.[0]??0);
      exterior.lid=r>(tiers[i+1]?.[0]??0);
    }
  }
}
