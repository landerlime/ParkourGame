// The locked chapter has its own menu shot. Actual runs and replays still
// use the chapter's original material, geometry and camera.
export * from './years-view.js';
import * as THREE from 'three';
import {Batch} from '../geometry.js';
import veil from './monument-menu.glsl';

// A bevelled slab with clipped shoulders and a recessed, unlettered face.
function stele(b,x,z,top,width,angle){
  const s=Math.sin(angle),c=Math.cos(angle),r=width*.5;
  const vertex=(u,y,v)=>[x+r*(u*c-v*s),top+y*r,z+r*(u*s+v*c)];
  function rim(inset,depth){
    const w=1-inset,h=.87-inset;
    return [[-w,-10],[-w,-.16-inset],[-h,-inset],[h,-inset],[w,-.16-inset],[w,-10]]
      .map(([u,y])=>vertex(u,y,depth));
  }
  let prev=rim(0,.28);
  for(const [inset,d,tint] of [[0,-.24,0x777777],[.036,-.28,0xffffff],[.13,-.28,0xaaaaaa],[.15,-.26,0x666666]]){
    const next=rim(inset,d);
    for(let i=0;i<5;i++)
      b.face([prev[i],next[i],next[i+1],prev[i+1]],tint,1);
    prev=next;
  }
  b.face([prev[0],prev[1],prev[2],prev[3]],0x888888,1);
  b.face([prev[0],prev[3],prev[4],prev[5]],0x888888,1);
}

export function menu({grain,cementScan,patinaScan}){
  const b=new Batch();
  for(const row of [
    [0,6,2.02,1.49,-.31],
    [-3.68,9.9,.94,1.43,.32],[4.23,8.59,1.38,1.23,-.13],
    [3.25,14.68,1.64,1.28,-.43],[-9.9,11.4,.81,1.12,.25],
    [-3.69,18.3,1.93,1.27,-.24],[12.55,16.4,.79,1.66,-.21],
    [-9.70,16.3,2.36,1.51,.35],
    [7.27,21.8,1.19,1.62,-.48],
    [-24.4,19.5,1.44,1.64,.17],[22,24,1.4,1.47,-.25]
  ])stele(b,...row);
  // A single distant wall of mist fills all remaining pixels.
  b.face([[-500,-100,60],[-500,100,60],[500,100,60],[500,-100,60]],0,0);
  const clock={value:0};
  const mesh=b.mesh(new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:{grain,cementScan,patinaScan,clock},
    vertexShader:`
      attribute vec4 tone;
      varying vec3 P,N;
      varying vec2 slab;
      void main(){
        P=position;N=normal;slab=tone.ra;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:veil
  }),'Monument menu');
  const cam=new THREE.PerspectiveCamera(56,1,.1,100);
  return {mesh,
    draw(renderer,aspect,dt){
      if(aspect!==cam.view?.fullWidth){
        const narrow=THREE.MathUtils.smoothstep(1.19-aspect,0,.79);
        cam.fov=56+35*narrow;
        cam.setViewOffset(aspect,1,-aspect*(.108-.02*narrow+.031*THREE.MathUtils.smoothstep(.47-aspect,0,.07)),0,aspect,1);
      }
      clock.value+=dt;
      cam.position.x=.15*Math.min(1,aspect)*Math.sin(clock.value*.18);
      cam.position.y=.048*Math.sin(clock.value*.13);
      cam.position.z=.17*Math.sin(clock.value*.125);
      renderer.render(mesh,cam);
    },
    dispose(){mesh.geometry.dispose();mesh.material.dispose()}
  };
}
