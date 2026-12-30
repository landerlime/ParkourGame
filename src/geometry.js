import * as THREE from 'three';

export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const unit = ([x,y,z])=>{const k=1/(Math.hypot(x,y,z)||1);return [x*k,y*k,z*k]};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const rgb = c=>Array.isArray(c)?c:[(c>>16)/255,(c>>8&255)/255,(c&255)/255];
export const tint=(color,v)=>rgb(color).map(c=>c*v);
export const mat={ metal:0, city:1, road:2, stone:3, glow:4, paint:5, rock:6, shade:7,
  hull:8, glass:9, fall:10, vent:11, lamp:12, house:13 };
const cubeFaces = [[0,3,2,1],[4,5,6,7],[1,2,6,5],[0,4,7,3],[3,7,6,2],[0,1,5,4]];
const uv4=[0,0, 0,1, 1,1, 1,0];

// Build indexed batches in game coordinates. Vertices are mirrored at upload.
// The supplied centre is used to orient each polygon away from the solid.
export class Batch {
  constructor(){this.p=[]; this.n=[]; this.c=[]; this.idx=[]; this.uv=[];}
  face(points, color, kind=0, center=null, uv=uv4, normal=null) {
    const [a,b,c]=points;
    let N=normal||unit(cross(sub(b,a),sub(c,a)));
    const flip=center&&dot(sub(a,center),N)<0;
    if(flip)N=N.map(n=>-n);
    const start=this.p.length/3, cc=rgb(color);
    for(let i=0;i<points.length;i++){
      const v=points[i];
      this.p.push(v[0],v[1],-v[2]);
      this.n.push(N[0],N[1],-N[2]);
      this.c.push(cc[0],cc[1],cc[2],kind);
      this.uv.push(uv[i*2],uv[i*2+1]);
      if(i>1) {
        if(flip)this.idx.push(start,start+i-1,start+i);
        else this.idx.push(start,start+i,start+i-1);
      }
    }
  }
  // An upright band around a counterclockwise XZ loop. Adjacent panels
  // share both rim vertices and smoothly interpolate their outward normals.
  sides(points,base,top,color,kind){
    const first=this.p.length/3,count=points.length,cc=rgb(color);
    for(let i=0;i<count;i++){
      const [x,z]=points[i],j=(i+1)%count;
      const [ax,az]=points[(i+count-1)%count],[bx,bz]=points[j];
      const [nx,,nz]=unit([bz-az,0,ax-bx]);
      this.p.push(x,base,-z,x,top,-z);
      this.n.push(nx,0,-nz,nx,0,-nz);
      this.c.push(...cc,kind,...cc,kind);
      this.uv.push(0,0,0,1);
      const a=first+2*i,b=first+2*j;
      this.idx.push(a,b+1,a+1,a,b,b+1);
    }
  }
  hexa(p,c,k=0) {
    const center=[0,1,2].map(i=>p.reduce((s,v)=>s+v[i]*.125,0));
    for(const f of cubeFaces)this.face(f.map(i=>p[i]),c,k,center);
  }
  box(x,y,z,w,h,d,c,k=0,angle=0) {
    const a=Math.cos(angle)*w*.5,b=Math.sin(angle)*w*.5;
    const e=Math.cos(angle)*h*.5,f=Math.sin(angle)*h*.5;
    const p=[];
    for(const s of [z-d*.5,z+d*.5])
      p.push([x-a+f,y-e-b,s],[x+a+f,y-e+b,s],[x+a-f,y+e+b,s],[x-a-f,y+e-b,s]);
    this.hexa(p,c,k);
  }
  beam(a,b,w,h,c,k=0) {
    const dir=unit(sub(b,a));
    const l=unit(cross(Math.abs(dir[1])>.995?[0,0,1]:[0,1,0],dir));
    const u=unit(cross(dir,l)), p=[];
    for(const v of [a,b])for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]])
      p.push([0,1,2].map(i=>v[i]+s*w*.5*l[i]+t*h*.5*u[i]));
    this.hexa(p,c,k);
  }
  cable(a,b,sag,width,c,segments=14){
    let v=a;
    for(let i=1;i<=segments;i++){
      const t=i/segments;
      const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*t*(1-t)*sag,a[2]+(b[2]-a[2])*t];
      this.beam(v,p,width,width,c); v=p;
    }
  }
  strip(a,b,width,c,k=0) {
    const delta=sub(b,a),L=Math.hypot(delta[0],delta[2]);
    if(!L)return;
    const x=width*.5*delta[2]/L,z=-width*.5*delta[0]/L;
    this.face([[a[0]-x,a[1],a[2]-z],[b[0]-x,b[1],b[2]-z],
       [b[0]+x,b[1],b[2]+z],[a[0]+x,a[1],a[2]+z]],c,k);
  }
  arc(x,y,z,inner,outer,d,a,b,c,k=0,N=32){
    const point=(r,ang,s)=>[x+Math.cos(ang)*r,y+Math.sin(ang)*r,s];
    for(let i=0;i<N;i++){
      const l=a+(b-a)*i/N, r=a+(b-a)*(i+1)/N;
      const verts=[];
      for(const s of [z-d*.5,z+d*.5])verts.push(point(inner,l,s),point(outer,l,s),point(outer,r,s),point(inner,r,s));
      this.hexa(verts,c,k);
    }
  }
  geometry(){
    const g=new THREE.BufferGeometry();
    for(const [n,a,s] of [['position',this.p,3],['normal',this.n,3],['tone',this.c,4],['uv',this.uv,2]])
      g.setAttribute(n,new THREE.Float32BufferAttribute(a,s));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
  mesh(material,name){
    const m=new THREE.Mesh(this.geometry(),material);
    m.name=name;
    return m;
  }
}

// A small, tileable, octave noise atlas. The two independent fine channels
// keep concrete pores, water normals and cloud strata from repeating together.
export function makeNoise() {
  const n=512, pixels=new Uint8Array(n*n*4), rand=random(896713);
  const g=new Float32Array(n*n);
  for(let i=0;i<g.length;i++)g[i]=rand()*2-1;
  const lerp=(a,b,t)=>a+(b-a)*t;
  function sample(x,y,size){
    const ix=Math.floor(x),iy=Math.floor(y);
    let a=x-ix,b=y-iy; a=a*a*(3-2*a);b=b*b*(3-2*b);
    const u=(ix+1)%size,v=((iy+1)%size)*n,s=iy*n;
    return lerp(lerp(g[s+ix],g[s+u],a),lerp(g[v+ix],g[v+u],a),b);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4;
    let a=0,b=0;
    for(let l=4;l<=256;l*=2){
      const v=sample(x*l/n,y*l/n,l);
      a+=v*Math.pow(4/l,.66);
      b+=v*Math.pow(l/256,.4);
    }
    pixels[i]=Math.max(0,Math.min(255,128+85*a));
    pixels[i+1]=Math.max(0,Math.min(255,128+68*b));
    pixels[i+2]=Math.floor(256*rand());
    pixels[i+3]=Math.floor(256*rand());
  }
  return noiseTexture(pixels);
}
export function noiseTexture(pixels){
  const tex=new THREE.DataTexture(pixels,512,512,THREE.RGBAFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipMapLinearFilter;
  tex.anisotropy=4;tex.needsUpdate=true;
  return tex;
}
