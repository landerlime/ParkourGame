import {Vector4} from 'three';
import {solids} from './level.js';

// A rectangle clipped against four half-spaces has at most eight vertices.
// Keep the homogeneous coordinates until clipping is complete. A landing
// under the camera will often have two corners behind the eye.
const polygon=()=>Array.from({length:8},()=>new Vector4());
const a=polygon(),b=polygon();
function clip(input,output,count,axis,sign,limit){
  if(!count)return 0;
  let prev=input[count-1],d=limit*prev.w+sign*prev[axis],n=0;
  for(let i=0;i<count;i++){
    const p=input[i],next=limit*p.w+sign*p[axis];
    if((d<0)!==(next<0))output[n++].lerpVectors(prev,p,d/(d-next));
    if(next>=0)output[n++].copy(p);
    prev=p;d=next;
  }
  return n;
}

// mall.glsl samples the mirror only on nearby arcade and marble tops.
// The 50 m cutoff applies to the tiles, never to what they reflect.
export function mallReflectionRect(camera,mirrorVP,plane,width,height,out){
  const {x,y,z}=camera.position;
  // Grain distortion, plaster and both displaced taps reach .0039 in U
  // and .03902 in V. Include bilinear filtering and rounding at the edges.
  const padX=.004+2/width,padY=.04+2/height;
  let left=1,right=0,bottom=1,top=0;
  for(const s of solids){
    if(Math.abs(s.top-plane)>=.01||s.skin&&s.skin!=='arcade'&&s.skin!=='marble')continue;
    const dx=Math.max(s.x0-x,0,x-s.x1),dz=Math.max(s.z0+z,0,-z-s.z1);
    if(dx*dx+dz*dz+(y-s.top)**2>50.01**2)continue;
    a[0].set(s.x0,s.top,-s.z0,1).applyMatrix4(mirrorVP);
    a[1].set(s.x1,s.top,-s.z0,1).applyMatrix4(mirrorVP);
    a[2].set(s.x1,s.top,-s.z1,1).applyMatrix4(mirrorVP);
    a[3].set(s.x0,s.top,-s.z1,1).applyMatrix4(mirrorVP);
    let n=clip(a,b,4,'x',1,1+2*padX);
    n=clip(b,a,n,'x',-1,1+2*padX);
    n=clip(a,b,n,'y',1,1+2*padY);
    n=clip(b,a,n,'y',-1,1+2*padY);
    for(let i=0;i<n;i++){
      const p=a[i],u=.5+.5*p.x/p.w,v=.5+.5*p.y/p.w;
      left=Math.min(left,u);right=Math.max(right,u);
      bottom=Math.min(bottom,v);top=Math.max(top,v);
    }
  }
  if(left>right)return out.set(0,0,0,0);
  const x0=Math.max(0,Math.floor((left-padX)*width));
  const y0=Math.max(0,Math.floor((bottom-padY)*height));
  const x1=Math.min(width,Math.ceil((right+padX)*width));
  const y1=Math.min(height,Math.ceil((top+padY)*height));
  return out.set(x0,y0,x1-x0,y1-y0);
}
