import {Batch, mat as M, random, tint} from './geometry.js';
import {BASE} from './level.js';

const PI=Math.PI, tau=2*PI;
const dark=0x192531, steel=0x425769, silver=0x697b82, ash=0x7e8180,
      black=0x101924, orange=0xd2dfde, cream=0xe3dac1;
let r;

// Bays vary as groups at three different scales. The fragment material fills
// in the apartment windows, keeping the skyline cheap at a distance.
function habitat(b,side,edge,z0,z1,top,large=false){
  const depth=large?76:38, mid=(z0+z1)/2, L=z1-z0;
  b.box((edge+depth*.5)*side,(top+BASE)*.5,mid,depth,top-BASE+7,L,0x374655,M.city);
  const n=Math.floor(L/(large?29:18));
  for(let i=0;i<n;i++){
    const w=L/n, z=z0+w*(i+.5), ext=1+r()*5;
    const face=(edge-ext)*side,h=top*(.82+r()*.24);
    b.box((edge-ext*.5)*side,(h+BASE)/2,z,ext,h-BASE,w-.38,tint(0x475564,.76+r()*.41),M.city);
    b.box(face-side*.29,(h+BASE)/2,z-w*.47,.9,h-BASE,1.55,0x2c3947,M.stone);
    b.box(face-side*.6,(h+BASE)/2,z+w*.37,1.7,h-BASE,.55,dark);
    if(i%3===0){
      b.box(face-side*2,h*.42,z+w*.31,4.6,h*.79,2.36,0x293949,M.stone);
      for(let a=0;a<8;a++){
        b.box(face-side*4.39,h*.1+a*7.2,z+w*.308,.13,.31,.25,orange,M.glow);
      }
    }
    for(let y=BASE+12;y<h-11;y+=32+r()*34){
      b.box(face-side*.26,y,z,1.6,1.6,w-.1,dark);
      b.box(face-side*1.07,y+.38,z,.17,.21,w-.4,steel);
      const offset=r()*w*.5;
      b.box(face-side*1.121,y-.31,z-offset*.5,.08,.127,1+r()*5,r()>.3?cream:0x9ac2d9,M.glow);
      if(r()>.6)b.box(face-side*.9,y+12,z+offset*.4,2.4,21,w*.45,0x354555,M.city);
    }
    if(i%2===0)b.box(face,72,z-w*.24,2.95,253,1.4,dark,M.vent);
  }
  b.box((edge-3)*side,BASE+5,mid,11,18,L+1.1,0x253443,M.city);
}

// Substructure fades into clouds. The staggered footings are deliberately
// lower than all accessible roofs and leave vertical air shafts in between.
function foundations(b,side,edge,z,w,height) {
  for(let i=0;i<17;i++){
    const h=height*(r()-.1)-30;
    const x=side*(edge+(r()-.45)*16),s=z+(r()-.5)*w;
    const span=3+r()*7;
    b.box(x,(h+BASE)/2,s,span,h-BASE,4+span,0x5d6b76,i%3?M.stone:M.city);
    b.box(x,h+.2,s,span+.72,.48,5+span,0x2c3842);
    b.box(x,h+2.1,s,.17,3.9,.17,steel);
    b.box(x,h+4,s,.25,.19,.25,orange,M.glow);
  }
}

function gateWall(b,side,n,z,w,h,depth){
  const x=side*(n+w*.5),y=(h+BASE)/2;
  b.box(x,y,z,w,h-BASE+5,depth,0x95938b,M.stone);
  b.box(x,y,z-depth*.5-.42,w-.9,h-BASE,1,0x72787b,M.stone);
  const N=Math.floor(w/16);
  for(let i=0;i<N;i++){
    const x2=side*(n+(i+.5)*w/N), deep=r()*5+.7;
    const a=r()*h*.27;
    b.box(x2,y-a*.52,z-depth*.5-deep*.5-.7,w/N-.24,h-BASE-a,deep,
      tint(0x868989,.86+r()*.24),M.stone);
    if(r()<.45)b.box(x2+side*5,y-a*.55,z-depth*.5-deep-1,.73,h-BASE-a,.78,steel);
  }
  b.box(side*(n+.25),y,z-depth*.5-1.2,.44,h-BASE,2.55,dark);
  b.box(side*n,y,z-depth*.5-2.5,.29,h-BASE,.17,cream,M.glow);
}

// A ruined tidal dial. Stone segments, bronze lining and suspended markers are
// separate meshes at scale, so the gate still has thickness seen from below.
function dial(b,x,y,z,radius,broken=false){
  const R=radius, unit=R/54;
  const bands=broken?18:24;
  for(let i=0;i<bands;i++){
    const t=i/bands*tau, a=t+.006, d=t+tau/bands-.006;
    if (broken&&(i===7||i===2||i===8))continue;
    const gap=i===6&&broken;
    const dz=(r()-.5)*.61;
    b.arc(x,y,z+dz,R,R+6.9*unit,12*unit,a,d,tint(0x646c72,.8+r()*.28),M.stone,6);
    b.arc(x,y,z+dz-4*unit,R-.8*unit,R+.4*unit,5.7*unit,a-.006,d+.005,dark,0,5);
    b.arc(x,y,z+dz-6.82*unit,R-.78*unit,R-.42*unit,.19*unit,a,d,0xb3aca1,M.stone,6);
    b.arc(x,y,z+dz-5.53*unit,R+5.9*unit,R+6.45*unit,1.54*unit,a+.002,d-.002,0x2b3641,0,5);
    if(!gap)b.arc(x,y,z+dz-6.05*unit,R+4.6*unit,R+4.72*unit,.15,a,d,0x333a41,0,4);
    for(let j=0;j<7;j++){
      const a2=t+tau/bands*j/7;
      const off=R+(j===0?3.05:2.2)*unit;
      const p=x+Math.cos(a2)*off, q=y+Math.sin(a2)*off;
      b.box(p,q,z-6.36*unit+dz,(j===0?5.5:1.55)*unit,(j===0?.44:.15)*unit,1.08*unit,
        j===0?dark:0x515353,0,a2);
    }
    if(i%3===0){
      const p=x+Math.cos(t)*(R+7*unit), q=y+Math.sin(t)*(R+7*unit);
      b.box(p,q,z+1.7,5.1*unit,3.1*unit,10.4*unit,steel,M.hull,t);
      b.box(p,q,z-3.76,1.8*unit,.4*unit,.51,cream,M.glow,t);
    }
  }
  for(const j of [0,1]){
    const a=j?PI+.22:.05, end=j?tau-.09:PI-.12;
    b.arc(x,y,z+10*unit,R+8.6*unit,R+9.38*unit,2*unit,a,end,0x333d47,0,76);
    b.arc(x,y,z+9*unit,R+10.12*unit,R+10.34*unit,1.12*unit,a,end,0x756657,0,76);
  }
  for(let i=0;i<32;i++){
    const t=tau*i/32;
    if(broken&&(i===10||i===11||i===3))continue;
    const d=R+9.48*unit;
    b.box(x+Math.cos(t)*d,y+Math.sin(t)*d,z+9.52*unit,3.4*unit,.5*unit,2.4*unit,steel,0,t);
  }
}

function viaduct(b,start,end,y,z,w=4.2){
  const mid=(start+end)/2, L=end-start;
  b.box(mid,y,z,L,1.55,w,steel,M.stone);
  b.box(mid,y-1.3,z,L,1.34,w*.59,0x273542);
  b.box(mid,y+.48,z-w*.51,L,.17,.18,dark);
  for(let i=start;i<end;i+=17){
    b.box(i,y-1.75,z,1.53,2.17,w*.74,dark);
    b.box(i,y+1,z,.28,.48,.28,orange,M.glow);
    if(i-start>13&&Math.abs(i)>180&&(i-start)%68<1)b.box(i,(y+BASE)/2,z,2.7,y-BASE,w*.9,0x4f5a64,M.stone);
  }
}

export function city(put){
  r=random(4381);
  let b=new Batch();
  // The instruments and the dry dock are well above the highest roof.
  // Their silhouettes can be seen from different sides of the district.
  dial(b,7,91,173,55,true);
  for(const side of [-1,1]){
    const xx=7+side*56;
    b.box(xx,82,173,10,84,18,0x777c7b,M.stone);
    b.box(xx,47,173,16,7,21,0x717578,M.stone);
    const bearing=side===1?51.5:-48;
    for(const face of [-1,1]){
      b.beam([bearing,40,173+face*5],[xx,64,173+face*5],5.6,8.2,0x737573,M.stone);
      b.beam([bearing+side*3,19,173+face*6],[xx+side*6,53,173+face*6],.77,1.75,0x423f37,M.hull);
    }
    for(let j=0;j<8;j++){
      b.box(xx+side*5.24,51+j*8.2,173,1.36,1.85,18.47,0x4e4e46,M.stone);
      b.box(xx-side*5.08,51+j*8.2,173,1.,.72,16.37,0x595957,M.stone);
    }
    b.box(xx,60,164,2.4,34,1.1,0x4e5756,M.hull);
    for(let i=0;i<4;i++){
      const t=side>0?.36+i*.23:PI-.36-i*.23;
      const x=7+Math.cos(t)*55,y=91+Math.sin(t)*55;
      b.box(x,y-12,173,.12,24,1.12,0x303a45);
    }
  }
  viaduct(b,-244,243,46,173,8);
  put(b,'Transit observatory');
  b=new Batch();
  habitat(b,-1,198,-155,98,489,true);
  habitat(b,-1,261,104,212,341);
  habitat(b,-1,203,214,477,528,true);
  habitat(b,1,210,126,257,368,true);
  habitat(b,1,276,264,412,297);
  habitat(b,1,219,-210,6,422,true);
  put(b,'Residential cliffs');
  b=new Batch();
  for(let i=0;i<17;i++){
    const x=238+r()*210,z=30+r()*123,h=132+r()*176;
    b.box(x,(h+BASE)*.5,z,24+r()*29,h-BASE,18+r()*47,0x54606e,M.city);
  }
  gateWall(b,1,182,123,274,81,41);
  gateWall(b,-1,196,146,218,156,29);
  for (let j=0;j<7;j++) {
    const x=186+j*48;
    b.box(x,5,79,30,94,16,0x898988,M.stone);
    b.box(x+22,40,83,34,17,14,0x6a737b,M.stone);
  }
  put(b,'Eastern precinct');
  b=new Batch();
  foundations(b,1,197,114,28,92);
  foundations(b,-1,193,107,42,50);
  foundations(b,1,194,184,27,49);
  foundations(b,1,213,6,39,72);
  put(b,'Lower towers');
  b=new Batch();
  // The only complete ring rises from the axial opening of the terminus.
  for(const side of [-1,1]){
    gateWall(b,side,28,446,240,side===1?67:55,36);
    for(let j=0;j<4;j++)
      b.cable([side*(55+j),132+j*2,427],[side*(166+j*9),68,405],26+j*4,.16,steel);
    b.box(side*71,60,423,14,71,15,0x737870,M.stone);
    b.box(side*71,83,413,5,92,5,dark);
  }
  dial(b,0,107,423,66);
  put(b,'Solar gate');
  b=new Batch();
  gateWall(b,-1,27,-115,215,184,28);
  gateWall(b,1,27,-115,216,184,28);
  viaduct(b,-231,252,36,-58);
  viaduct(b,-215,-45,58,74);
  b.box(-46,55.25,73,5.54,5,8,0x636761,M.stone);
  viaduct(b,39,324,56,87);
  b.box(40,54.26,87,6.5,2.18,8.25,0x616860,M.stone);
  viaduct(b,-233,-26,42,220);
  b.beam([-28,42,220],[-13,29,226],6.5,3.8,0x535751,M.stone);
  viaduct(b,68,291,82,256);
  b.box(68,80.94,255,7,2,7,0x6a7172,M.stone);
  viaduct(b,-207,236,60,315,7);
  for(let i=0;i<5;i++)
    b.cable([-208,125+i*3,59+i],[-50,71+i,169+i*1.65],16+i*1.76,i===1?.21:.105,dark,32);
  for(let i=0;i<3;i++)
    b.cable([-213,126+i*5,207],[218,119+i*6,249],11+i, .18,dark,24);
  put(b,'Transit lines');
  wreck(put);
}
// Section of an abandoned, half-dismantled dirigible in dry dock.
function wreck(put){
  const b=new Batch();
  const shell=(z)=>13.3*Math.sqrt(Math.max(.02,1-((z-264)/69)**2));
  const polar=(z,t,dr=0)=>{
    const r=shell(z)+dr;
    return [5.8+Math.cos(t)*r,11.57+Math.sin(t)*r*.93,z];
  };
  const n=28;
  for(let j=0;j<17;j++){
    const z=237+j*4.35;
    for(let i=0;i<n;i++){
      const t=tau*i/n,q=t+tau/n;
      const a=polar(z,t),c=polar(z,q),v=polar(z+4.35,q),u=polar(z+4.35,t);
      b.beam(a,c,.24,.32,0x5b4337,M.hull);
      if(j>=16)continue;
      if(i%2===0 || j>10)b.beam(a,u,.25,.18,0x665345,M.hull);
      if(i%4===0)b.beam(a,v,.135,.17,0x59463a,M.hull);
      if (r()<.15+(j>11?.29:0.) || i===1||i===11||i===13) {
        const quad=[polar(z,t,.27),polar(z,q,.27),polar(z+4.35,q,.27),polar(z+4.35,t,.27)];
        b.face(quad,tint(0x756963,.67+r()*.5),M.hull,[5.8,11.57,z]);
        b.face(quad.slice().reverse(),0x473931,M.hull,[5.8+(a[0]-5.8)*3,11.57+(a[1]-11.57)*3,z]);
      }
    }
    if(j%5===0){
      b.box(5.8,16.21,z,23,1.22,1.97,dark,M.hull);
      b.box(5.8,15.56,z,12,.22,.41,cream,M.glow);

    }
  }
  for(let i=0;i<17;i++) {
    const t=i*tau/17;
    b.cable(polar(237,t),[-115,67+17*Math.sin(t),200+12*Math.cos(t)],10+r()*6,.106,0x3c3330);
  }
  // Cradle suspended from two cantilevers on the inhabited cliffs.
  b.box(-113,67,200,112,3.82,6,0x484746,M.hull);
  b.box(-162,91,200,9,61,12,0x403e37,M.stone);
  for(let i=0;i<5;i++){
    const z=197+i*1.49;
    b.cable([-161+i,121,z],[-57-i*8,69,z],5,.12,dark,34);
    b.cable([-165+i,121,z],[-185,75,z],3,.12,dark,9);
    b.cable([-100+i*8,65,z],[-3,10,247+i*6],7,.1,0x362e28,28);
  }
  for(let i=0;i<14;i++){
    b.box(-61-i*8,65,200,1.14,1.93,6.3,0x322f29,M.hull);
    b.beam([-57-i*8,69,198],[-65-i*8,72,198],.21,.35,0x594842,M.hull);
    b.box(-65-i*8,70.6,198,.35,3,.4,0x373334,M.hull);
  }
  for(let i=0;i<b.p.length;i+=3){
    b.p[i]=b.p[i]*1.55+47;
    b.p[i+1]=b.p[i+1]*1.55+34;
    b.p[i+2]=(b.p[i+2]+264)*1.55-264;
  }
  put(b,'Whalebone dock');
}
