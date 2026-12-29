import * as THREE from 'three';
import {heightAt,solids,lamps,clamp,nearby,chapter} from './level.js';
import {faceGap} from './facets.js';

// A metre-scale volume of diffuse skylight and warm bounced light. Unlike a
// height fog this distinguishes an open balcony from the passage below it.
// X is contiguous, then north, then height. All components are 8-bit.
export function bakeLight() {
  const nx=352,nz=480,ny=48,offY=16;
  const estate=chapter.stages||chapter.pinwheels,south=chapter.id==='strand';
  const offX=estate?64:south?232:176,offZ=estate?244:south?120:40;
  const pitch=nx*2,plane=pitch*nz;
  const field=new Uint8Array(plane*ny);
  // The outdoor school has no indoor lamps. Reuse that channel for
  // skylight through the classroom gate when it opens.
  function sky(channel){
    for(let j=channel;j<field.length;j+=2)field[j]=255;
    for(const o of solids){
      if(o.id==='boundary'||(channel&&o.beforeBell))continue;
      const a=clamp(Math.round(o.x0)+offX,0,nx-1),b=clamp(Math.round(o.x1)+offX,a+1,nx);
      const c=clamp(Math.round(o.z0)+offZ,0,nz-1),d=clamp(Math.round(o.z1)+offZ,c+1,nz);
      const bottom=Math.max(0,Math.round(o.base)+offY);
      if(bottom>=ny)continue;
      for(let k=c;k<d;k++)for(let i=a;i<b;i++){
        if(o.cut&&faceGap(o.cut,i-offX+.5,k-offZ+.5)>0)continue;
        const top=clamp(Math.round(heightAt(o,i-offX+.5,k-offZ+.5))+offY,bottom+1,ny);
        let n=k*pitch+i*2+bottom*plane+channel;
        for(let j=bottom;j<top;j++,n+=plane)field[n]=0;
      }
    }
    for(let j=ny-2;j>=0;j--){
      const begin=j*plane+pitch+2+channel,end=(j+1)*plane-pitch-2+channel;
      for(let i=begin;i<end;i+=2){
        if(!field[i])continue;
        const u=i+plane;
        field[i]=Math.max(1,(field[u]*4+field[u-2]+field[u+2]+field[u-pitch]+field[u+pitch])>>3);
      }
      // Sky light enters through lateral openings. Surfaces stop the sweep.
      for(let i=begin;i<end;i+=2){
        if(field[i])field[i]=Math.max(field[i],Math.max(field[i-2],field[i-pitch])*.81);
      }
      for(let i=end-2;i>=begin;i-=2){
        if(field[i])field[i]=Math.max(field[i],Math.max(field[i+2],field[i+pitch])*.81);
      }
    }
  }
  sky(0);
  if(chapter.bellAt!=null)sky(1);
  for(const l of lamps){
    const cx=l.x+offX,cz=l.z+offZ,cy=l.y+offY-.79;
    for(let j=Math.max(0,Math.floor(cy)-8);j<Math.min(ny,cy+3);j++)
      for(let k=Math.max(0,Math.floor(cz)-8);k<Math.min(nz,cz+8);k++)
        for(let i=Math.max(0,Math.floor(cx)-8);i<Math.min(nx,cx+8);i++){
          const n=j*plane+k*pitch+i*2;
          if(!field[n])continue;
          const r=(i+.5-cx)**2+(k+.5-cz)**2+(j+.5-cy)**2*.73;
          const power=Math.max(0,9/(8+r)-.116)*l.power;
          field[n+1]=Math.min(255,field[n+1]+power*244);
        }
  }
  const f=new THREE.Data3DTexture(field,nx,nz,ny);
  f.format=THREE.RGFormat;f.type=THREE.UnsignedByteType;
  f.magFilter=f.minFilter=THREE.LinearFilter;f.unpackAlignment=1;
  f.needsUpdate=true;
  return f;
}

// A ceiling light in the southern sorting hall can be more than a hundred
// metres behind the origin. Indoor levels do not sample the exterior sky
// volume. Look up the actual fixtures instead, bounded by the floor above.
export function roomProbe(lights,cold=false){
  const cells=new Map(),key=(i,j)=>i*256+j;
  for(const l of lights){
    for(let i=Math.floor((l.x-14)/10);i<=Math.floor((l.x+14)/10);i++)
      for(let j=Math.floor((l.z-14)/10);j<=Math.floor((l.z+14)/10);j++){
        const id=key(i,j);
        if(!cells.has(id))cells.set(id,[]);
        cells.get(id).push(l);
      }
  }
  return (x,y,z)=>{
    let limit=y+16,power=0;
    for(const o of nearby(x,z)){
      if(o.x0>x||o.x1<x||o.z0>z||o.z1<z)continue;
      if(o.base>y+.06)limit=Math.min(limit,o.base);
    }
    for(const l of cells.get(key(Math.floor(x/10),Math.floor(z/10)))||[]){
      if(l.y>limit+.05||l.y<y-2.5)continue;
      const r=(x-l.x)**2+(z-l.z)**2+.62*(y-l.y)**2;
      power+=Math.max(0,10/(10+r)-.052)*l.power;
    }
    return [clamp((limit-y)*.012,0,.15),.72*power/(1+power),cold];
  };
}
export function lightAt(data,x,y,z,afterBell=false){
  if(typeof data==='function')return data(x,y,z);
  const estate=chapter.stages||chapter.pinwheels,south=chapter.id==='strand';
  const i=Math.floor(x+(estate?64:south?232:176)),j=Math.floor(z+(estate?244:south?120:40)),k=Math.floor(y+16);
  if(i<0||j<0||k<0||i>=352||j>=480||k>=48)return [1,0];
  const t=(i+j*352+k*352*480)*2;
  if(chapter.bellAt!=null)return [data[t+Number(afterBell)]/255,0];
  return [data[t]/255,data[t+1]/255];
}

export function castSun(renderer,scene,uniforms,compact=false,target=null){
  const size=2048;
  const map=target??new THREE.WebGLRenderTarget(size,size,{depthTexture:new THREE.DepthTexture(size,size,THREE.UnsignedIntType)});
  const south=chapter.id==='strand';
  const eye=south?new THREE.Vector3(-78,10,-54):chapter.id==='race'?new THREE.Vector3(-78,10,-85):new THREE.Vector3(0,6,compact?-158:-196);
  if(chapter.stages)eye.set(104,6,chapter.id==='mall'?73:-57);
  const summer=chapter.id==='summer';
  if(chapter.id==='monument')eye.set(0,4,-73);
  if(chapter.id==='station'||chapter.id==='dusk')eye.set(28,4,-77);
  if(summer)eye.set(64,6,76);
  const camera=summer?new THREE.OrthographicCamera(-121,121,117,-117,1,970):
    chapter.stages?new THREE.OrthographicCamera(-164,164,158,-158,1,970):
    south?new THREE.OrthographicCamera(-199,199,193,-193,1,970):
    compact?new THREE.OrthographicCamera(-191,191,138,-138,1,970):
    new THREE.OrthographicCamera(-306,306,242,-242,1,970);
  const sun=uniforms.directLight.value;
  if(chapter.id==='dusk')sun.set(.48,.24,-.84).normalize();
  else if(chapter.id==='station')sun.set(-.54,.45,-.7).normalize();
  else if(chapter.id==='nap')sun.set(.58,.73,-.37).normalize();
  else if(summer)sun.set(.52,.88,-.38).normalize();
  else if(chapter.id==='mall')sun.set(-.43,.84,.33).normalize();
  else if(chapter.waterline!=null)sun.set(-.26,.92,-.30).normalize();
  else sun.set(.62,.68,-.4);
  camera.position.copy(eye).addScaledVector(sun,492);
  camera.lookAt(eye);camera.updateMatrixWorld();
  const previous=renderer.getRenderTarget();
  // Only opaque pixels in the branch photographs shade the path.
  const depth=summer||chapter.id==='monument'?new THREE.ShaderMaterial({
    uniforms:{leaves:uniforms.leaves},side:THREE.DoubleSide,
    vertexShader:`attribute vec4 tone;varying vec3 leaf;
      void main(){leaf=vec3(uv,tone.w);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D leaves;varying vec3 leaf;
      void main(){if(abs(leaf.z-75.)<.1&&texture2D(leaves,leaf.xy).a<.38)discard;gl_FragColor=vec4(1.);}`
  }):new THREE.MeshDepthMaterial({side:THREE.DoubleSide});
  depth.colorWrite=false;
  scene.overrideMaterial=depth;
  renderer.setRenderTarget(map);
  renderer.clear();
  renderer.render(scene,camera);
  renderer.setRenderTarget(previous);
  scene.overrideMaterial=null;
  depth.dispose();
  uniforms.castMap.value=map.depthTexture;
  uniforms.sunView.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  return map;
}
