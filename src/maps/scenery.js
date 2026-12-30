import {Batch,random,tint} from '../geometry.js';
import {chapter,solids,decor,floorAt,heightAt,nearby} from '../level.js';
import {LightAtlas} from './lightmap.js';
// Procedural props are sizeable too. Import only those used by this course.
let meadow,poolFixture,relics,surroundings,glyphs;
export async function prepareScenery(id){
  if(typeof __DEV__==='undefined'&&id==='dream')({meadow}=await import('./village.js'));
  if(id==='strand')({poolFixture}=await import('./poolside.js'));
  if(['nap','mall','summer','station','shift','dusk','monument'].includes(id)){
    const [objects,background]=await Promise.all([import('./relics.js'),import('./surroundings.js')]);
    ({relics,glyphs}=objects);
    surroundings=background.surroundings;
    await background.prepareDetails(id);
  }
}
if(typeof __DEV__==='undefined')await Promise.all(['dream','strand','nap','mall','summer','station','shift','dusk','monument'].map(prepareScenery));

// Structural surfaces use light atlas UVs. Tints are in display space.
const finish={
  flagstone:[0xc7bcab,90],granite:[0x939e9c,90],limestone:[0xbabcb5,91],slate:[0x30383b,92],
  soil:[0x70503d,93],moss:[0x526243,94],pond:[0x536064,95],lake:[0x56767a,95],
  steel:[0x687679,96],window:[0x406069,97],coach:[0x285744,98],case:[0x844734,99],
  ballast:[0x635953,93],
  officeWall:[0xead9bb,120],acoustic:[0xe1dfd3,121],oak:[0x926343,122],
  partition:[0x898c7c,123],filing:[0xb8b6a8,124],parquet:[0xaf8662,125],
  tileLobby:[0xe5d9be,126],elevator:[0xc7c1af,127],desk:[0xe3d6b9,128],officeCarpet:[0x616d76,129],
  lacquer:[0xab432c,105],plank:[0x995b38,106],timber:[0x734935,106],
  lime:[0xe2d8bd,82],oldTile:[0xe2ded0,83],jade:[0x47867b,84],paving:[0xc7bda8,85],
  yard:[0xaca898,86],terracotta:[0xbb5b39,87],tin:[0x90aea7,88],slats:[0x91a19a,89],
  porcelain:[0xf2e8d9,84],brick:[0xbd7958,87],
  veranda:[0xeaddbc,62],concrete:[0xc9c9bc,63],
  grass:[0x93b34e,11],track:[0xb7533d,50],chalk:[0x23595a,51],schoolTile:[0xe7e3cf,52],
  sand:[0xbeba9e,53],paint:[0xc9b686,54],metal:[0x8b908d,55],
  arcade:[0xc7ba98,56],marble:[0xe0d5bd,57],sign:[0x9d3228,58],ceiling:[0xb4ae93,59],
  glass:[0x436269,60],patina:[0x9f7650,61],
  vermilion:[0xc32d22,31],lagoon:[0x88b4b0,0],
  tile:[0xe5e4d8,0],paper:[0xead288,1],carpet:[0xb69556,2],coffers:[0xd5d0b8,3],
  file:[0x9a8050,4],trim:[0x614c38,5],shutter:[0x9d9a84,6],terrazzo:[0x737c74,7],
  panels:[0x9aa997,8],well:[0x374041,9],dark:[0x50554b,10],lawn:[0x84aa43,11],
  earth:[0x696649,12],stucco:[0xe5ddc6,13],roof:[0xaf4835,14],wood:[0x67503c,15],
  carmine:[0xc13528,16],bridge:[0xdad0af,17],fence:[0xf4e4c5,18],light:[0xfff7dc,19],school:[0xeaddbc,29]
};
function walls(b,light,glass){
  const theme=chapter.style||chapter.id;
  const defaultSkin={pool:'tile',backrooms:'paper',dream:'stucco',loop:'panels',nap:'school',mall:'arcade'}[theme];
  for(const o of solids){
    const {x0:a,x1:d,z0:l,z1:r,base,top}=o;
    if(o.skin==='grille')continue;
    if(o.skin==='officeGlass'){
      // Keep the full pane in the collision model. Only the thin glazing
      // belongs in the transparent pass, with no baked occlusion of its own.
      glass.box(o.x,(base+top)/2,o.z,d-a,top-base,r-l,0x96b4cf,117);
      continue;
    }
    if(theme==='mall'&&o.slope&&o.skin==='metal')continue; // stepped casing in surroundings
    // The showcase lining stops at the soffit. Leave its supporting
    // frame open below the first jumps so the player can see the well.
    const bottom=theme==='mall'&&o.id==='entrance'?-1.12:Math.max(base,chapter.stages?-32:theme==='dream'?-26:-14);
    const center=[o.x,(bottom+heightAt(o,o.x,o.z))/2,o.z];
    const skin=o.skin||defaultSkin;
    // Turned rectangles in the finish lane retain their six lightmap islands.
    if(o.cut&&!o.finishLane){
      const {points,ix,iz}=o.cut;
      center[0]+=ix*.1;center[2]+=iz*.1;
      const cap=points.map(([x,z])=>[x,top,z]);
      const foot=points.map(([x,z])=>[x,bottom,z]);
      const [ink,kind]=finish[skin];
      // Polygon caps have no rectangular lightmap island. Keep the
      // same wet tile response as the rectangular deck they meet.
      b.face(cap,ink,theme==='nap'&&skin==='schoolTile'?32:20,center);
      if(base>-15)b.face(foot,ink,20,center);
      for(let i=0;i<points.length;i++){
        const j=(i+1)%points.length;
        light.face(b,[foot[i],foot[j],cap[j],cap[i]],ink,kind,center,o);
      }
      continue;
    }
    let upper=skin,lower=skin,side=skin;
    if(theme==='backrooms'&&(skin==='paper'||skin==='coffers')){
      if(skin==='paper')upper='carpet';
      if(skin==='coffers')side='paper';
    }
    if(skin==='gallery'){upper='carpet';lower='coffers';side='trim'}
    if(skin==='lawn'||skin==='grass'){side='earth';lower='earth'}
    if(theme==='summer'){
      if(skin==='lawn')side='brick';
      if(['lime','oldTile','terracotta','brick'].includes(skin))upper='paving';
      if(['yard','paving','tin'].includes(skin))side='oldTile';
    }
    if(skin==='roof')side='stucco';
    // Use a slightly different material value at a return wall so that its
    // silhouette remains legible against a parallel wall of the same finish.
    const shade=o.divider?.82:o.stop?.91:1;
    const face=(points,key)=>{
      const [ink,kind]=finish[key];
      light.face(b,points,shade===1?ink:tint(ink,shade),kind,center,o);
    };
    const [A,B,C,D]=o.cut?o.cut.points.map(([x,z])=>[x,bottom,z]):
      [[a,bottom,l],[d,bottom,l],[d,bottom,r],[a,bottom,r]];
    const [E,F,G,H]=o.cut?o.cut.points.map(([x,z])=>[x,top,z]):
      [[a,heightAt(o,a,l),l],[d,heightAt(o,d,l),l],[d,heightAt(o,d,r),r],[a,heightAt(o,a,r),r]];
    if(skin!=='coffers'&&skin!=='well')face([E,F,G,H],upper);
    if(base>-15)face([A,D,C,B],lower);
    face([A,E,H,D],side);face([B,C,G,F],side);
    face([A,B,F,E],side);face([D,H,G,C],side);
  }
}

function sphere(b,x,y,z,r,color,kind=20,rx=r,rz=r){
  const point=(v,a)=>[x+rx*Math.cos(a)*Math.cos(v),y+r*Math.sin(v),z+rz*Math.sin(a)*Math.cos(v)];
  for(let j=0;j<12;j++)for(let k=0;k<22;k++){
    const v=Math.PI*(j/12-.5),w=v+Math.PI/12,a=k*Math.PI/11,c=a+Math.PI/11;
    b.face([point(v,a),point(w,a),point(w,c),point(v,c)],color,kind,[x,y,z]);
  }
}

const bars=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
function digit(box,num,z,y,x,size,col){
  for(const code of bars[num]){
    const j=code.charCodeAt(0)-97;
    const vertical=j%3!==0;
    const dz=([0,1,1,0,-1,-1,0][j])*size*.28;
    const dy=([1,.5,-.5,-1,-.5,.5,0][j])*size*.52;
    box(x,y+dy,z+dz,.012,(vertical?.49:.076)*size,(vertical?.076:.53)*size,col,21);
  }
}
export function furnish(b,water,atlas,glare,add,items=decor){
  const rng=random(737);
  for(const {type,x,y,z,q,args} of items){
    if(type==='poolside'){
      const [,kind,yaw,accent]=args;
      const floor=floorAt(x,y,z);
      poolFixture(b,x,heightAt(floor,x,z),z,kind,yaw,accent,
        (u,v,r,strength)=>atlas.contact(floor,u,v,r,strength));
      continue;
    }
    const [a,d,f]=args;
    const offset=(u,v,t)=>[x+[u,t,-u,-t][q],y+v,z+[t,-u,-t,u][q]];
    const box=(u,v,t,w,h,e,c,k=20)=>b.box(...offset(u,v,t),q%2?e:w,h,q%2?w:e,c,k);
    const beam=(p,r,w,h,c,k=20)=>b.beam(offset(...p),offset(...r),w,h,c,k);
    const light=(u,v,t,power,color=0xffecc5,glow=0)=>{
      const [X,Y,Z]=offset(u,v,t);
      if(power)atlas.lights.push({x:X,y:Y,z:Z,power});
      if(glow)glare(X,Y,Z,glow,color);
    };
    if(type==='water'||type==='finish-pool'){
      water.face([[x-a/2,y,z-d/2],[x+a/2,y,z-d/2],[x+a/2,y,z+d/2],[x-a/2,y,z+d/2]],0x479ca7,type==='finish-pool'?1:0,[x,y-1,z]);
    }
    if(type==='vault'){
      // Smooth soffit, a deep return on either side, and an inset band of
      // celadon tiles. The downward tangent at the ends meets both piers.
      const [r,h,depth,top,num]=args,steps=48;
      const arc=(i,t,rim=0)=>offset((r+rim)*Math.cos(i*Math.PI/steps),(h+rim)*Math.sin(i*Math.PI/steps),t);
      const fill=0xe1e1d4,band=0x88a9a4;
      for(let i=0;i<steps;i++){
        const t=(i+.5)*Math.PI/steps;
        const center=offset(r*Math.cos(t),h+.32,depth/2);
        b.face([arc(i,0),arc(i,depth),arc(i+1,depth),arc(i+1,0)],0xcdd4c9,20,center);
        for(const v of [0,depth]){
          const p=arc(i,v),s=arc(i+1,v);
          b.face([p,s,[s[0],y+h,s[2]],[p[0],y+h,p[2]]],fill,20,center);
          const j=v===0?-.012:depth+.012;
          b.face([arc(i,j,.016),arc(i+1,j,.016),arc(i+1,j,.22),arc(i,j,.22)],band,20,center);
        }
      }
      if(num){
        const size=Math.min(1.55,(top-h)*.58),col=0x32696c;
        const label=(u,v,t,w,e,l,c)=>box(t,v,u,l,e,w,c,20);
        digit(label,0,-size*.4,h+.37+size*.58,-.017,size,col);
        digit(label,num,size*.4,h+.37+size*.58,-.017,size,col);
      }
    }
    if(type==='touchline'){
      for(let i=0;i<22;i++)for(let row=0;row<2;row++)
        box(a*((i+.5)/22-.5),.006,(row-.5)*.24,a/22,.012,.24,(i+row)%2?0x39666b:0xd4d7c9);
    }
    if(type==='drain'){
      box(0,.008,0,a,.016,.17,0x58726f);
      const count=Math.ceil(a/.059);
      for(let i=0;i<count;i++)
        box(a*((i+.5)/count-.5),.016,0,.033,.014,.155,0xb0bbb2,25);
      box(0,.009,.17,a,.018,.114,0x769c98);
    }
    if(type==='jet'||type==='springboard'){
      const spring=type==='springboard';
      box(0,.008,0,2.3,.016,2.3,0x467579);
      box(0,.016,0,2.08,.016,2.08,0x255255);
      for(let i=-7;i<=7;i++)
        box(0,.03,i*.135,2,.023,spring?.106:.069,spring?0xb1d9d1:0x7cafa6);
      if(spring){
        for(const radius of [.44,.67]){
          const rim=i=>[Math.sin(i*.2618)*radius,.05,Math.cos(i*.2618)*radius];
          for(let j=0;j<24;j++)beam(rim(j),rim(j+1),.057,.024,0x427077);
        }
      }else for(const v of [-.58,.58])box(v,.047,0,.09,.012,1.95,0xeee6cd);
    }
    if(type==='marble'){
      const ball=new Batch();
      sphere(ball,x,y,z,.34,0x923932);
      add(ball,'Porcelain '+a);
    }
    if(type==='grille'){
      for(const h of [0,-.46]){
        for(let i=0;i<=24;i++)
          box(-a/2+i*a/24,h-.02,0,.037,.04,d,0x6c5a40);
        for(let i=0;i<=18;i++)
          box(0,h-.02,-d/2+i*d/18,a,.04,.03,0x786b54);
      }
      for(let i=-2;i<=2;i++)box(i*a/4,-.25,0,.13,.5,d,0x55422d);
    }
    if(type==='panel'){
      if(y===4.2&&Math.abs(x)<5.42&&z> -3.34&&z<6.34)continue;
      if(nearby(x,z).some(o=>o.base<y-.1&&o.top>y-.5&&o.x0<x+.58&&o.x1>x-.58&&o.z0<z+.3&&o.z1>z-.3))continue;
      const off=rng()<.067;
      box(0,-.018,0,1.26,.043,.67,0x716648);
      box(0,-.041,0,1.17,.008,.577,off?0xb9ab80:0xfffbd8,off?20:22);
      for(const j of [-1,0,1])box(0,-.047,j*.184,1.13,.005,.009,0xf5eac5,off?20:21);
      if(!off)light(0,-.19,0,y>5?2.65:1.55,0xffe8a0,2.4);
    }
    if(type==='tubes'){
      box(0,-.099,0,.52,.2,a+.22,0x393d38);
      for(const u of [-.12,.12])box(u,-.24,0,.075,.09,a,0xd5f0df,21);
      light(0,-.48,0,d,0xbde6d7,2.7);
    }
    if(type==='portal'){
      const warm=chapter.id==='dream';
      box(0,d*.5,0,a,d,.06,warm?0xffefce:0xfffee8,23);
      const frame=chapter.id==='backrooms'?0x5c4332:0xa19d88;
      for(const s of [-1,1])box(s*a*.5,d*.5,.01,.1,d,.14,frame);
      box(0,d,0,a+.2,.13,.13,frame);
      light(0,d*.41,-1,17,0xffe8bf,12);
      light(0,d*.41,1,13,0xffe8bf,9);
    }
    if(type==='room'){
      const dark=0x3a332c,brass=0xc9ae73;
      box(.026,1.31,0,.085,2.62,1.51,dark);
      box(.08,1.25,0,.085,2.5,1.33,0x74523d,24);
      for(const h of [.38,1.05,1.97])box(.134,h,0,.035,h>1.1?.76:.5,.98,0x604733,24);
      box(.16,1.81,0,.033,.21,.55,0x282a27);
      digit(box,a+1,-.115,1.81,.181,.125,brass);
      digit(box,d+1,.097,1.81,.181,.125,brass);
      box(.164,1.06,-.51,.061,.3,.09,brass);
      box(.219,1.08,-.43,.1,.044,.22,brass);
      box(.06,2.39,1.16,.14,.74,.35,dark);
      box(.158,2.39,1.16,.16,.64,.26,0xffc67f,21);
      light(.4,2.4,1.16,1.23,0xffb772,1.96);
      box(.03,1.1,3.87,.065,2.2,.065,0x6a7971);
      box(.04,1.1,1.85,.1,2.2,.1,0x6a7971);
    }
    if(type==='floor-sign'){
      box(.08,.06,-.9,.13,1.42,1.2,0x252c28);
      digit(box,a,-.9,.06,.16,.74,0xf1d9a2);
      light(.4,0,-.9,.6,0xffda98,.6);
    }
    if(type==='clock'){
      for(let i=0;i<48;i++){
        const t=i*Math.PI/24,u=(i+1)*Math.PI/24;
        const p=(k,r)=>[.08,Math.cos(k)*r,Math.sin(k)*r];
        beam(p(t,.71),p(u,.71),.052,.052,0x372d26);
        b.face([offset(.08,0,0),offset(...p(t,.7)),offset(...p(u,.7))],0xd3c89b,20,offset(0,0,0));
        if(i%4===0)beam(p(t,.62),p(t,.51),.034,.026,0x2b2f28);
      }
      beam([.124,0,0],[.124,.48,-.28],.04,.03,0x272d2b);
      beam([.129,0,0],[.129,.02,.35],.065,.06,0x272d2b);
    }
    if(type==='ladder'){
      for(const s of [-.4,.4]){
        box(.32*a,-.1,s,.055,1.13,.055,0x938e7b,25);
        box(-.12*a,.27,s,.058,.54,.058,0x938e7b,25);
        beam([-.12*a,.54,s],[.32*a,.46,s],.055,.06,0x938e7b,25);
      }
      for(let j=0;j<3;j++)box(.32*a,-.07-j*.25,0,.09,.045,.8,0x938e7b,25);
    }
    if(type==='ball')sphere(b,x,y,z,a,0x9a2c21);
    if(type==='socket'){
      box(.012*a,0,0,.026,.12,.2,0xcfc2a4);
      for(const h of [-.04,.04])box(.03*a,0,h,.01,.068,.044,0x514b3c);
    }
  }
}
export function scenery(add,glare){
  const b=new Batch(),props=new Batch(),water=new Batch();
  const light=new LightAtlas();
  const glass=new Batch();
  walls(b,light,glass);
  if(glass.p.length)add(glass,'Office glazing');
  furnish(props,water,light,glare,add);
  if(chapter.stages||chapter.pinwheels){
    if(chapter.stages)surroundings(props,light,glare);
    relics(props,light,glare,add);
  }
  const atlas=light.bake();
  add(b,'Architecture');
  if(chapter.id==='dream')meadow(props,add);
  if(props.p.length)add(props,'Fixtures');
  return {atlas,water:water.p.length?water:null,fixtures:light.lights,glyphs:chapter.stages||chapter.pinwheels?glyphs:null};
}
