import {Group,Mesh,ShaderMaterial,Vector3,Quaternion,Euler} from 'three';
import {Batch} from '../geometry.js';
import {clamp,smooth} from '../level.js';
import {fitting,poles,pinwheels} from './summer.js';

const V=(x,y,z)=>new Vector3(x,y,z);
const turn=(x,y,z,order='YXZ')=>new Quaternion().setFromEuler(new Euler(x,y,z,order));
const upright=turn(0,Math.PI/2,-Math.PI/2,'ZXY');

// The close-up is always from the front of the spindle, even when the
// player brushes a peg from the side. Do not change the actual aiming yaw.
export function focusPeg(cam,p,motion){
  const {age,slot}=p.mount;
  const pole=poles[slot+1];
  const narrow=smooth(1.04,.49,cam.aspect);
  const last=p.cp===pinwheels.length;
  const enter=motion?smooth(0,.16,age):1;
  const leave=last?0:smooth(.53,fitting.duration,age);
  const weight=motion?enter*(1-leave):1;
  const distance=2.12+.24*narrow+.16*(1-smooth(.11,.37,age))*motion;
  // Avoid a whip-pan when the player is facing away from the rack.
  const aligned=-Math.cos(p.yaw)>.51&&p.z>pole.z&&Math.abs(p.pitch)<.65;
  const mix=aligned?weight:1;
  cam.position.lerp(V(pole.x,pole.y-.094,-pole.z-fitting.offset-distance),mix);
  cam.quaternion.slerp(turn(0,-Math.PI,0),mix);
  cam.fov+=(63+14*narrow-cam.fov)*mix;
  return distance;
}

// A short lacquered spindle under the folded paper, held between the
// curled fingertips and thumb. The grip and the paper turn independently.
function spindle(material){
  const b=new Batch();
  // Eight facets keep the lacquer round in the close-up.
  for(let i=0;i<8;i++){
    const pt=(n,y)=>[.0105*Math.cos(n*Math.PI/4),y,.048+.0105*Math.sin(n*Math.PI/4)];
    b.face([pt(i,0),pt(i+1,0),pt(i+1,-.214),pt(i,-.214)],0xa56736,0,[0,-.10,.048]);
  }
  b.box(0,0,.026,.023,.024,.063,0xc28b43);
  for(let i=0;i<3;i++)b.box(0,-.06-i*.009,.048,.024,.008,.024,i===1?0xffe3a1:0xbb361a);
  for(const y of [-.014,-.212])b.box(0,y,.048,.022,.012,.022,0xf1ba52);
  return b.mesh(material,'Paper pinwheel / spindle');
}

export function carryToy(world,body,un){
  // Share the real folded geometry with the pickups. This material only
  // shades camera-space objects, so indoor light follows the runner's hand.
  const material=new ShaderMaterial({
    uniforms:{light:{value:body.light},grain:un.grain},
    vertexShader:`attribute vec4 tone;
      varying vec3 color;
      varying vec2 paper;
      void main(){
        vec3 N=normalize(normalMatrix*normal);
        float l=dot(N,vec3(.39,.73,.54));
        color=tone.rgb*(.84+.23*l);
        paper=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D grain;
      uniform vec3 light;
      varying vec3 color;
      varying vec2 paper;
      void main(){
        float fleck=texture2D(grain,paper*.52).r;
        vec3 c=color*(.965+.076*fleck)*(.65+.46*light);
        float fold=smoothstep(.2,.53,length(paper))*(1.-smoothstep(.53,1.,length(paper)));
        gl_FragColor=vec4(c+vec3(.064,.045,.021)*fold,1.);
      }`
  });
  const heads=pinwheels.map((w,i)=>world.getObjectByName('Windmill '+i).geometry);
  const root=new Group(),blade=new Mesh(heads[0],material),handle=spindle(material);
  root.name='Carried pinwheel';
  root.add(blade,handle);
  body.scene.add(root);
  return {
    dispose(){
      root.removeFromParent();
      handle.geometry.dispose();material.dispose();
    },
    pose(p,cam,t,motion,distance){
      const m=p.mount;
      const held=p.held[0];
      const age=m?.age||0,clicked=m&&p.installed[m.slot]!==-1;
      root.visible=held!=null&&!clicked;
      if(!m&&held==null)return null;
      const reach=smooth(.04,fitting.click,age);
      const push=smooth(.22,fitting.click,age);
      const open=smooth(fitting.click+.015,fitting.click+.135,age);
      const retreat=smooth(.432,.68,age);
      const lift=1-smooth(0,.225,p.time-p.carryAt+age);
      const rest=1-reach;
      const fov=Math.tan(cam.fov*Math.PI/360);
      const narrow=smooth(1.32,.45,cam.aspect);
      const breath=Math.sin(t*2.36)*.004;
      const stride=Math.sin(p.stepPhase)*p.running;
      const bob=(breath+.012*stride-.013*clamp(-p.vy*.09))*motion;
      const depth=.47+.065*push-.035*Math.sin(Math.PI*reach);
      const scale=clamp(fov/.727,.71,1.25);
      const wide=clamp(cam.aspect,.3,1.72);
      const x=.47*fov*wide*(.52-.18*narrow)+.013*stride*motion;
      const y=-.47*fov*(.245+.074*narrow)+bob;
      root.position.set(rest*x,rest*y+.047*Math.sin(reach*Math.PI)-lift*.42,-depth);
      if(m)root.position.y+=reach*depth*.094/distance;
      root.rotation.set(.055*rest,rest*(-.28+.045*stride),rest*(.205+.04*stride+lift*.49),'YXZ');
      const radius=rest*.098*scale*(1-.316*narrow)+(m?reach*depth*fitting.scale/distance:0);
      blade.geometry=heads[held]||heads[0];
      blade.rotation.z=t*2.3+.54*Math.sin(t*1.75);
      blade.scale.setScalar(radius);
      // A grip point in the Ch36 palm, in its unposed coordinate system.
      // Keep it on the spindle as the wrist turns, then peel the fingers off.
      const rotation=root.quaternion.clone().multiply(turn(-.04+.24*open,.43+.22*reach-.39*retreat,-.448+.32*open)).multiply(upright);
      const grip=V(0,-.16,-.048).applyQuaternion(root.quaternion).add(root.position);
      grip.add(V(.035*open+.21*retreat,-.028*open-.475*retreat,.031*open+.251*retreat));
      const wrist=grip.sub(V(.098,-.040,-.013).applyQuaternion(rotation));
      return {wrist,rotation,grip:.986-.80*open,reach,visible:retreat<1};
    }
  };
}
