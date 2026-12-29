import {SphereGeometry,TorusGeometry} from 'three';
import {tint} from '../geometry.js';

const ivory=0xf5e7c8, teak=0x9b623f, bronze=0x614b3e, enamel=0xe2d9bd;
const TAU=Math.PI*2;

// Keep smooth vinyl normals and panel UVs in the same draw as the furniture.
// Three primitives are already in renderer coordinates (+Z faces the player).
function vinyl(b,g,x,y,z,yaw,kind){
  g.rotateY(-yaw).translate(x,y,-z);
  const base=b.p.length/3;
  for(const i of g.index.array)b.idx.push(base+i);
  for(let i=0;i<g.attributes.position.count;i++)b.c.push(1,1,1,kind);
  b.p.push(...g.attributes.position.array);
  b.n.push(...g.attributes.normal.array);
  b.uv.push(...g.attributes.uv.array);
  g.dispose();
}

export function poolFixture(b,x,y,z,kind,yaw,accent,contact){
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const at=(u,h,v)=>[x+c*u+s*v,y+h,z+c*v-s*u];
  const beam=(a,d,w,h,color)=>b.beam(at(...a),at(...d),w,h,color,32);
  const rail=(a,d,w,color)=>beam(a,d,w,w,color);
  const cross=(h,v,w,r,color)=>rail([-w,h,v],[w,h,v],r,color);

  if(kind==='ball'){
    contact(x,z,.32,.66);
    const ball=new SphereGeometry(.405,36,18);
    ball.rotateX(.91).rotateZ(-.48);
    vinyl(b,ball,x,y+.402,z,yaw,33);
    return;
  }

  if(kind==='chair'){
    // The sling dips at the hip. Keep the stripe seams continuous over the bend.
    const sling=[[-.96,.37],[-.32,.405],[.25,.335],[.83,1.07]];
    for(let j=1;j<sling.length;j++){
      const [v0,h0]=sling[j-1],[v1,h1]=sling[j];
      for(let i=-4;i<=4;i++)
        beam([i*.08,h0,v0],[i*.08,h1,v1],.08,.029,i%2?ivory:accent);
      for(const u of [-.384,.384])
        beam([u,h0,v0],[u,h1,v1],.05,.062,teak);
    }
    for(const u of [-.365,.365]){
      for(const side of [-1,1])
        rail([u,.021,side*.73],[u,.368,-side*.47],.046,teak);
      rail([u,.021,.73],[u,.72,.55],.04,teak);
      rail([u,.31,-.46],[u,.57,-.32],.038,teak);
      beam([u,.57,-.45],[u,.61,.47],.077,.043,teak);
      rail([u,.34,.25],[u*1.16,.34,.25],.044,bronze);
    }
    for(const side of [-1,1]){
      cross(.036,side*.73,.398,.069,bronze);
      for(const u of [-.29,0,.29]){
        const [X,,Z]=at(u,0,side*.73);
        contact(X,Z,.24,.43);
      }
    }
    contact(x,z,.68,.21);
    cross(.364,-.96,.41,.053,teak);
    cross(1.07,.83,.41,.053,teak);
    beam([0,.833,.565],[0,.959,.664],.52,.099,ivory);
    return;
  }

  // Weighted stand and socket for the pool rescue equipment and parasols.
  contact(x,z,.42,.64);
  beam([0,.049,-.314],[0,.049,.314],.47,.098,0x897f6e);
  beam([0,.117,-.228],[0,.117,.228],.355,.038,enamel);
  rail([0,.13,0],[0,.29,0],.121,bronze);
  if(kind==='ring'){
    rail([0,.24,0],[0,1.58,0],.063,enamel);
    cross(1.24,0,.335,.054,bronze);
    for(const u of [-.288,.288])rail([u,1.24,0],[u,1.24,-.154],.043,bronze);
    const h=1.085;
    vinyl(b,new TorusGeometry(.36,.1,12,40),...at(0,h,-.139),yaw,34);
    // Four loose loops of grab line between the canvas straps.
    const rope=i=>{
      const a=TAU*i/32+Math.PI/4,r=.443+.103*Math.sin(Math.PI*(i%8)/8);
      return [r*Math.cos(a),h+r*Math.sin(a),-.139];
    };
    for(let i=0;i<32;i++)rail(rope(i),rope(i+1),.019,ivory);
    return;
  }

  if(kind==='shade'){
    rail([0,.25,0],[0,2.65,0],.055,teak);
    rail([0,2.54,0],[0,2.69,0],.094,bronze);
    rail([0,1.79,0],[0,1.97,0],.088,enamel);
    const top=at(0,2.58,0),rim=(i,r,h)=>at(r*Math.cos(i*TAU/48),h,r*Math.sin(i*TAU/48));
    // A thin double-sided canopy with a scalloped valance and exposed ribs.
    const cloth=(points,color)=>{
      b.face(points,color,32);
      b.face(points.reverse(),color,32);
    };
    for(let i=0;i<48;i++){
      const panel=j=>[rim(j,.65,2.433),rim(j,1.29,2.09),rim(j,1.29,1.988-.104*Math.sin(j%4*Math.PI/4))];
      const [a,d,e]=panel(i),[f,g,h]=panel(i+1),color=Math.floor(i/4)%2?ivory:accent;
      cloth([top,a,f],color);
      cloth([a,d,g,f],color);
      cloth([d,e,h,g],color);
      b.beam(e,h,.014,.022,ivory,32);
      if(i%4===0){
        b.beam(at(0,1.88,0),a,.019,.019,teak,32);
        b.beam(at(0,2.545,0),a,.026,.026,bronze,32);
        b.beam(a,d,.022,.022,bronze,32);
        b.beam(d,e,.017,.017,tint(color,.74),32);
      }
    }
  }
}
