import * as THREE from 'three';
import {chapter,smooth} from './level.js';
import {Character,bodyYaw,gaitPhase,slideLeg,slideAxis} from './character.js';

// Store five physics steps per sample at 24 Hz. A run remains independent of
// display rate, browser focus and the currently selected FOV.
const rate=24;
export class Recording {
  constructor(){
    this.samples=[];
    this.next=0;
  }
  tick(p) {
    if(p.time+1e-6<this.next || p.time>600)return;
    this.samples.push([p.x,p.y,p.z,bodyYaw(p),gaitPhase(p),p.low?1:0,
        p.ground?0:p.wall?p.wall.side*2:p.vault?3:1,p.respawning>0?1:0,p.lap||0].map(v=>Math.round(v*100)));
    this.next=this.samples.length/rate;
  }
  toResult(p){
    return {time:p.time,splits:p.splits.slice(),samples:p.time>600?[]:this.samples,falls:p.falls,peak:p.peak};
  }
}

// Personal-best playback shares the equipped skin's buffers and running clip.
// Only the live camera trims the head and chest. The replay has its own
// independent skeleton, so it can play at a different point in the gait.
const ghostVertex=`
  #include <skinning_pars_vertex>
  varying vec3 n;
  varying float height;
  void main(){
    vec3 transformed=position;
    vec3 objectNormal=normal;
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    n=normalMatrix*objectNormal;
    height=position.y;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
  }`;
const ghostFragment=`
  uniform float opacity;
  varying vec3 n;
  varying float height;
  void main(){
    vec3 N=normalize(n);
    float edge=pow(1.-abs(N.z),2.);
    #ifdef CLOTHED
    float cloth=0.;
    #else
    float cloth=smoothstep(.78,.80,height)*(1.-smoothstep(1.01,1.02,height));
    #endif
    vec3 c=mix(vec3(.71,.75,.70),vec3(.96,.934,.88),cloth);
    gl_FragColor=vec4(c*(.88+.12*N.y+.16*edge),opacity*(.25+.23*edge+.18*cloth));
  }`;
const V=(...v)=>new THREE.Vector3(...v);
const rot=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ'));
const zero=V();

export class Ghost {
  constructor(scene,model,skin) {
    const material=skin??new THREE.ShaderMaterial({vertexShader:ghostVertex,fragmentShader:ghostFragment,
      defines:{CLOTHED:model.name!=='Ch36'},
      uniforms:{opacity:{value:0}},transparent:true,depthWrite:false});
    this.rig=new Character(model);
    this.pivot=this.rig.mesh('full',material);
    this.pivot.name='Personal best / '+model.name;
    this.pivot.visible=false;
    scene.add(this.pivot);
  }
  stance(low,slide){
    const rig=this.rig;
    rig.place('Hips',V(0,.994-.56*low-.2*slide,0),rot(.42*slide-.3*(low-slide),0,0));
    for(const [key,parent] of [['Spine','Hips'],['Spine1','Spine'],['Spine2','Spine1'],
      ['Neck','Spine2'],['Head','Neck']])rig.child(key,parent);
    for(const s of [-1,1]){
      const side=s<0?'Left':'Right';
      const joint=(key,parent)=>V().setFromMatrixPosition(rig.child(side+key,parent));
      const hip=joint('UpLeg','Hips');
      const pose=slideLeg[side];
      const knee=V(s*.144,.52-.16*low,.002-.381*low).lerp(V(...pose.knee),slide);
      const foot=V(s*.152,.105,.032).lerp(V(...pose.ankle),slide);
      const right=slideAxis(pose,slide);
      rig.span(side+'UpLeg',hip,knee,right);
      rig.span(side+'Leg',knee,foot,right);
      rig.place(side+'Foot',foot,new THREE.Quaternion().setFromEuler(
        new THREE.Euler(pose.pitch*slide,pose.yaw*slide,pose.roll*slide,'ZXY')));
      rig.child(side+'ToeBase',side+'Foot');
      rig.child(side+'Shoulder','Spine2');
      const shoulder=joint('Arm',side+'Shoulder');
      rig.place(side+'Arm',shoulder,rot(-.08,0,-s*1.35));
      const elbow=joint('ForeArm',side+'Arm');
      rig.place(side+'ForeArm',elbow,rot(.28+.95*low,0,-s*1.54));
      rig.hand(side,s,joint('Hand',side+'ForeArm'),rot(.35+.94*low,0,-s*1.55),.35);
    }
  }
  pose(phase,low,weight,speed){
    if(weight<1)this.stance(low,low*smooth(4,8,speed));
    if(weight>0){
      this.rig.sample(phase);
      for(const key of this.rig.names)this.rig.blend(key,weight,zero);
    }
  }
  render(run,p,show){
    const samples=run?.samples;
    const t=p.time*rate;
    this.pivot.visible=false;
    if(!show || !samples?.length || t+1>=samples.length)return;
    // A direct school gate finish has no classroom split.
    const bell=run.splits?.[chapter.bellAt];
    if(p.cp<chapter.bellAt&&bell!=null&&p.time>=bell)return;
    const i=Math.floor(t), A=samples[i], B=samples[i+1];
    if(!A||!B||A[7]||B[7]||(A[8]||0)!==(p.lap||0)*100||(B[8]||0)!==(A[8]||0))return;
    const get=k=>(A[k]+(B[k]-A[k])*(t-i))*.01;
    const x=get(0),y=get(1),z=get(2),phase=get(4),low=get(5),kind=A[6]*.01;
    const dist=Math.hypot(p.x-x,p.y-y,p.z-z);
    const f=smooth(.58,2.2,dist)*(1-smooth(50,90,dist));
    if(f<.01)return;
    this.pivot.visible=true;
    // The boots extend below the barefoot animation's ankle reference.
    // In first person Body solves the sole contact against the terrain.
    const {sole,slideSole}=this.rig.model.fit;
    const lift=sole+(slideSole-sole)*low;
    this.pivot.position.set(x,y+lift,-z);
    const turn=(B[3]-A[3])*.01;
    this.pivot.rotation.y=-A[3]*.01-Math.atan2(Math.sin(turn),Math.cos(turn))*(t-i);
    this.pivot.material.uniforms.opacity.value=f;
    // Lean away from the supporting wall so the shoulder stays outside it.
    this.pivot.rotation.z=Math.abs(kind)===2 ? .17*Math.sign(kind) : 0;
    const speed=Math.hypot(B[0]-A[0],B[2]-A[2])*rate*.01;
    const weight=(1-low)*(kind===0?smooth(.15,4,speed):1);
    this.pose(phase,low,weight,speed);
  }
}
