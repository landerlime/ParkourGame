import {AdditiveBlending,DoubleSide,Mesh,PlaneGeometry,ShaderMaterial} from 'three';
import {pinwheels,poles,fitting} from './summer.js';

// Light glints travel around the edges of a free rotor. They depth-test
// against the neighbourhood, so a basement pickup cannot shine through a roof.
function shine(un){
  const plane=new PlaneGeometry(4.65,4.65);
  const light=new ShaderMaterial({
    uniforms:{time:un.time},transparent:true,side:DoubleSide,forceSinglePass:true,
    depthWrite:false,blending:AdditiveBlending,
    vertexShader:`varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 p;
      uniform float time;
      float twinkle(vec2 v){
        vec2 a=abs(v);
        float r=length(v);
        return exp(-r*13.)+exp(-a.x*55.-a.y*4.)+exp(-a.y*55.-a.x*4.);
      }
      void main(){
        float pulse=.5+.5*sin(time*4.);
        float r=length(p);
        float aura=(.065+.14*pulse)*exp(-r*r*.77);
        aura+=.13*pulse*exp(-abs(r-1.12)*17.);
        for(int i=0;i<6;i++){
          float k=float(i),a=k*2.4+time*.41;
          float w=fract(time*.67+k*.371);
          vec2 spot=vec2(cos(a),sin(a))*(.92+.57*w);
          aura+=twinkle(p-spot)*sin(3.14159*w)*.975;
        }
        gl_FragColor=vec4(1.,.897,.47,aura);
      }`
  });
  const glint=new Mesh(plane,light);
  glint.position.z=.26;
  return glint;
}

// Authored around the pivot. Collected heads move from the landmark
// to the player's inventory, then snap onto the actual peg they touch.
export function windmills(world,un){
  const wheels=poles.map((_,i)=>{
    const mesh=world.getObjectByName('Windmill '+i);
    const glint=shine(un);
    mesh.add(glint);
    return {mesh,glint,slot:-1,placed:0};
  });
  // The bare brass sockets echo the same glints once a head is carried.
  const sockets=poles.slice(1).map(({x,y,z})=>{
    const glint=shine(un);
    glint.position.set(x,y,-z);
    glint.scale.setScalar(.49);
    world.add(glint);
    return glint;
  });
  return (p,cam,t)=>{
    for(const [i,glint] of sockets.entries()){
      glint.visible=!!p.held.length&&p.installed[i]<0&&(!p.mount||i===p.mount.slot);
      if(glint.visible)glint.quaternion.copy(cam.quaternion);
    }
    for(const [i,toy] of wheels.entries()){
      const {mesh,glint}=toy;
      const slot=i===pinwheels.length?0:1+p.installed.indexOf(i);
      const free=i!==pinwheels.length&&slot===0;
      mesh.visible=!(free&&(p.pinwheels&(1<<i)));
      if(!mesh.visible)continue;
      if(free){
        const w=pinwheels[i];
        mesh.position.set(w.x,w.y+1.49+.105*Math.sin(t*2.13+i),-w.z);
        mesh.rotation.y=Math.atan2(cam.position.x-w.x,cam.position.z+w.z);
        mesh.scale.setScalar(1.04);
        glint.visible=true;
      }else{
        const pole=poles[slot];
        if(toy.slot!==slot&&slot)toy.placed=t;
        const age=t-toy.placed;
        mesh.position.set(pole.x,pole.y,-pole.z-fitting.offset);
        mesh.rotation.y=Math.PI;
        mesh.scale.setScalar(fitting.scale+(slot ? .038*Math.sin(Math.min(1,age*5.8)*Math.PI) : 0));
        glint.visible=!!slot&&age<.51;
      }
      toy.slot=slot;
    }
  };
}
