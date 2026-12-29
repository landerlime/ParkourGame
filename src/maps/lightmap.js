import * as THREE from 'three';
import {solids,chapter,heightAt,clamp} from '../level.js';
import {faceGap} from '../facets.js';

// Per-face UV islands. Red stores contact/bounce, green stores the diffuse
// footprint of the actual ceiling fixtures. A texel has no dependence on the
// camera, so shadows stay attached to the walls at running speed.
const len=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
const bounds=(vs,i)=>[Math.min(...vs.map(p=>p[i])),Math.max(...vs.map(p=>p[i]))];
export class LightAtlas {
  constructor(){this.faces=[];this.lights=[];this.contacts=new Map()}
  // Bake small fixture shadows into the supporting deck only. A platform
  // above or below the same coordinates must not receive the imprint.
  contact(floor,x,z,radius,strength){
    if(!this.contacts.has(floor))this.contacts.set(floor,[]);
    this.contacts.get(floor).push({x,z,falloff:1/(radius*radius),strength});
  }
  face(batch,points,color,kind,center,o){
    const i=batch.uv.length;
    batch.face(points,color,kind,center);
    const n=batch.n.slice(-3);n[2]*=-1;
    const [x0,x1]=bounds(points,0),[y0,y1]=bounds(points,1),[z0,z1]=bounds(points,2);
    this.faces.push({batch,i,points,n,o,x0,x1,y0,y1,z0,z1});
  }
  pack(size,density){
    for(const f of this.faces){
      const [a,b,,d]=f.points;
      f.w=clamp(Math.ceil(len(a,b)*density),3,320)+1;
      f.h=clamp(Math.ceil(len(a,d)*density),3,320)+1;
    }
    this.faces.sort((a,b)=>b.h-a.h);
    let x=1,y=1,h=0;
    for(const f of this.faces){
      if(x+f.w+1>=size){y+=h+2;x=1;h=0}
      if(y+f.h+1>=size)return false;
      f.x=x;f.y=y;h=Math.max(f.h,h);x+=f.w+2;
    }
    return true;
  }
  bake(){
    const size=chapter.id==='loop'?768:1536;
    let density=chapter.id==='loop'?4:chapter.id==='backrooms'?5.5:3.5;
    while(!this.pack(size,density))density*=.84;
    const pixels=new Uint8Array(size*size*2);
    for(const f of this.faces)this.draw(f,pixels,size);
    const tex=new THREE.DataTexture(pixels,size,size,THREE.RGFormat);
    tex.magFilter=tex.minFilter=THREE.LinearFilter;
    tex.generateMipmaps=false;tex.needsUpdate=true;
    return tex;
  }
  draw(f,out,size){
    const {batch,i,points,n,o,x0,x1,y0,y1,z0,z1,x,y,w,h}=f;
    const [A,B,,D]=points;
    const [nx,ny,nz]=n;
    const contacts=ny>.7&&this.contacts.get(o);
    const edge=.56;
    const u0=(x+edge)/size,u1=(x+w-edge)/size,v0=(y+edge)/size,v1=(y+h-edge)/size;
    const st=[u0,v0,u1,v0,u1,v1,u0,v1];
    for(let j=0;j<8;j++)batch.uv[i+j]=st[j];
    const lamps=this.lights.filter(l=>l.x>x0-11&&l.x<x1+11&&l.z>z0-11&&l.z<z1+11&&l.y>y0-8&&l.y<y1+11);
    const hood=solids.filter(b=>b!==o&&(!b.beforeBell||o.beforeBell)&&
      b.x1>x0-2.8&&b.x0<x1+2.8&&b.z1>z0-2.8&&b.z0<z1+2.8&&
      b.top>y0-2.8&&b.base<y1+2.8&&
      (nx>0?b.x1-A[0]:b.x0-A[0])*nx+(ny>0?b.top-A[1]:b.base-A[1])*ny+(nz>0?b.z1-A[2]:b.z0-A[2])*nz>.015);
    const ux=(B[0]-A[0])/(w-1),uy=(B[1]-A[1])/(w-1),uz=(B[2]-A[2])/(w-1);
    const vx=(D[0]-A[0])/(h-1),vy=(D[1]-A[1])/(h-1),vz=(D[2]-A[2])/(h-1);
    for(let t=0;t<h;t++)for(let s=0;s<w;s++){
      const px=A[0]+s*ux+t*vx+nx*.036,py=A[1]+s*uy+t*vy+ny*.036,pz=A[2]+s*uz+t*vz+nz*.036;
      let contact=0,bounce=0;
      for(const b of hood){
        const dx=Math.max(0,b.x0-px,px-b.x1),dz=Math.max(0,b.z0-pz,pz-b.z1);
        if(dx*dx+dz*dz>=7.84)continue;
        const dy=Math.max(0,b.base-py,py-(b.slope?heightAt(b,px,pz):b.top));
        const plane=b.cut?Math.max(0,faceGap(b.cut,px,pz)):0;
        const d2=Math.max(plane*plane,dx*dx+dz*dz)+dy*dy;
        if(d2>7.84)continue;
        // Corners collect shadow both near the seam and across a wide penumbra.
        const shade=1/(1+d2*6)+.46/(1+d2*.74)-.075;
        contact=Math.max(contact,shade);
        bounce+=shade;
      }
      let ao=1-Math.min(.57,contact*.24+Math.min(2.6,bounce)*.065);
      if(contacts)for(const pad of contacts){
        const r=((px-pad.x)**2+(pz-pad.z)**2)*pad.falloff;
        if(r<6)ao*=1-pad.strength*Math.exp(-r);
      }
      let light=0;
      for(const l of lamps){
        const dx=l.x-px,dy=l.y-py,dz=l.z-pz;
        const dd=dx*dx+dy*dy+dz*dz;
        if(dd>121)continue;
        const facing=(dx*nx+dy*ny+dz*nz)/Math.sqrt(1+dd);
        if(facing<-.35)continue;
        const gain=(.32+.68*Math.max(0,facing))*l.power;
        light+=gain*Math.max(0,10/(dd+6)-.079);
      }
      const k=((y+t)*size+x+s)*2;
      out[k]=Math.round(ao*255);out[k+1]=Math.round(255*(1-1/(1+light)));
    }
  }
}
