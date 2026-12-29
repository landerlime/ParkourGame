// A mitre closes the two adjoining walls with a single runnable face.
// The solid is a right triangle extruded vertically. Interior points are
// behind the slanted plane and inside its axis-aligned bounding rectangle.
export function bevel(box,ax,az,bx,bz,cx,cz){
  const l=Math.hypot(ax-bx,az-bz);
  let ix=(az-bz)/l,iz=(bx-ax)/l;
  if((cx-ax)*ix+(cz-az)*iz<0){ix=-ix;iz=-iz}
  const u=ix*az-iz*ax,v=ix*bz-iz*bx;
  box.cut={ix,iz,face:ix*ax+iz*az,lo:Math.min(u,v),hi:Math.max(u,v),
    points:[[ax,az],[bx,bz],[cx,cz]]};
  return box;
}
// A rotated rectangular pier has four exposed planes. Its broad-phase
// bounds never act as runnable walls. Each contact keeps a stable face
// object so a continuous climb can turn into a run on that same surface.
export function prism(box,points){
  const planes=points.map(([x,z],i)=>bevel({},x,z,...points[(i+1)%4],...points[(i+2)%4]).cut);
  box.cut={points,planes,ix:0,iz:0};
  box.faces=planes.map(cut=>({...box,cut}));
  return box;
}
const gap=(plane,x,z)=>plane.face-x*plane.ix-z*plane.iz;
function nearest(planes,x,z){
  let best=0;
  for(let i=1;i<planes.length;i++)if(gap(planes[i],x,z)>gap(planes[best],x,z))best=i;
  return best;
}
export function faceGap(cut,x,z){
  return gap(cut.planes?cut.planes[nearest(cut.planes,x,z)]:cut,x,z);
}
export const contactFace=(o,x,z)=>o.faces?o.faces[nearest(o.cut.planes,x,z)]:o;
export const alongFace=(cut,x,z)=>cut.ix*z-cut.iz*x;
export function onFace(cut,x,z,ext=0){
  const u=alongFace(cut,x,z);
  return u>=cut.lo-ext&&u<=cut.hi+ext;
}

// Thickness normal to the face, independent of the direction of travel.
export function faceDepth(b,axis){
  if(axis!=='cut')return axis==='x'?b.width:b.depth;
  const [x,z]=b.cut.points[2];
  return -faceGap(b.cut,x,z);
}

// One horizontal projection for front grabs, side plants and corner probes.
// 'into' is the cosine with the inward normal, 'along' with the tangent.
// Distances are measured from the runner's centre in world metres.
export function probeFace(b,axis,p,fx,fz,minGap,maxGap){
  const c=b.cut,other=axis==='x'?'z':'x';
  const sign=(c||p[axis]<b[axis+'0'])?1:-1;
  const face=c?c.face:b[axis+(sign>0?'0':'1')];
  const gap=c?faceGap(c,p.x,p.z):(face-p[axis])*sign;
  if(gap<minGap||gap>maxGap)return null;
  const ix=c?c.ix:axis==='x'?sign:0,iz=c?c.iz:axis==='z'?sign:0;
  const side=Math.sign(fz*ix-fx*iz),tx=-iz*side,tz=ix*side;
  const u=c?alongFace(c,p.x,p.z):p[other];
  const lo=c?c.lo:b[other+'0'],hi=c?c.hi:b[other+'1'];
  if(u<lo||u>hi)return null;
  const dir=c?side:axis==='x'?tz:tx;
  return {axis,other,sign,face,ix,iz,tx,tz,side,gap,span:hi-lo,
    remaining:dir>0?hi-u:u-lo,into:fx*ix+fz*iz,along:fx*tx+fz*tz};
}
