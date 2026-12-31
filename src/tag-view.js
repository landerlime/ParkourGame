import * as THREE from 'three';
import {Ghost} from './ghost.js';
import {bodyYaw,gaitPhase} from './character.js';
import {runnerMaterial} from './skin.js';
import {floorAt,heightAt,smooth} from './level.js';
import {tagConfig} from './tag-round.js';

const human=new THREE.Vector3(.05,.78,.91),red=new THREE.Vector3(1,.115,.055),gold=new THREE.Vector3(1,.79,.12);
// Depth-tested marks follow the runner, including when sliding or on a wall.
// Keep a small angular size at distance, but never reveal someone behind cover.
function marker(geometry,team){
  const material=new THREE.ShaderMaterial({
    uniforms:{team},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){
        v=position.xy*2.;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*clamp(-p.z*.043,0.,1.25);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 v;uniform vec3 team;
      void main(){
        float d=abs(v.x)+abs(v.y);
        if(team.x>.9&&team.y<.2)d=max(abs(v.x)*1.6-v.y*.78,v.y*1.62);
        vec3 c=mix(team+.12,vec3(.04,.12,.18),smoothstep(.58,.84,d));
        gl_FragColor=vec4(c,1.-smoothstep(.87,1.,d));
      }`
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.renderOrder=3;
  return mesh;
}
function contactShadow(geometry){
  const shadow=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){v=position.xy*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      void main(){gl_FragColor=vec4(.02,.11,.18,.46*(1.-smoothstep(.12,1.,length(v))));}`
  }));
  shadow.rotation.x=-Math.PI/2;
  shadow.scale.set(1.1,.8,1);
  return shadow;
}
function shockwave(){
  const wave=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),new THREE.ShaderMaterial({
    side:THREE.DoubleSide,transparent:true,depthWrite:false,uniforms:{fade:{value:1}},
    vertexShader:`varying vec3 n,v;varying float band;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;v=-p.xyz;band=position.y;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec3 n,v;varying float band; uniform float fade;
      void main(){
        float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.);
        float rings=smoothstep(.94,1.,cos(36.*band));
        gl_FragColor=vec4(1.,.42+.44*rim,.19+.44*rim,(.08+.48*rim+.31*rings)*fade);
      }`
  }));
  wave.visible=false;
  return wave;
}

export class TagView {
  constructor(view){
    this.group=new THREE.Group();
    view.scene.add(this.group);
    this.plane=new THREE.PlaneGeometry(1,1);
    this.wave=shockwave();
    this.group.add(this.wave);
    this.runners=Array.from({length:7},()=>{
      const team={value:human},model=view.models.pilot;
      const material=runnerMaterial(model,view.un.grain,new THREE.Vector3(1,1,1),{value:.16});
      material.defines.TAG_RUNNER=1;
      material.uniforms.team=team;
      const runner=new Ghost(this.group,model,material);
      runner.pivot.name='Chase runner';
      runner.pivot.frustumCulled=true;
      const badge=marker(this.plane,team),shadow=contactShadow(this.plane);
      this.group.add(badge,shadow);
      return {runner,team,badge,shadow};
    });
    this.reset();
  }
  reset(){
    this.group.visible=false;
    this.shockTime=-1;
  }
  shock(p,time){
    this.shockTime=time;
    this.wave.position.set(p.x,p.y+p.h*.5,-p.z);
  }
  draw(players,round,watch){
    this.group.visible=true;
    const t=(round.time-this.shockTime)/.42;
    this.wave.visible=t<1;
    if(this.wave.visible){
      this.wave.scale.setScalar(tagConfig.shockRadius*(1-(1-t)**3));
      this.wave.material.uniforms.fade.value=1-t*t;
    }
    for(let i=1;i<players.length;i++){
      const p=players[i],actor=round.actors[i];
      const {runner,team,badge,shadow}=this.runners[i-1];
      const {pivot}=runner;
      const visible=!actor.dead&&i!==watch&&!p.respawning;
      badge.visible=pivot.visible=shadow.visible=visible;
      if(!visible)continue;
      team.value=actor.ghost?red:actor.skill==='super'?gold:human;
      const low=+p.low,speed=p.speed;
      const {sole,slideSole}=runner.rig.model.fit;
      const tilt=p.wall?p.wall.side*.17:0;
      pivot.position.set(p.x,p.y+(low?slideSole:sole),-p.z);
      pivot.rotation.set(actor.lunging>0?-.31:0,-bodyYaw(p),tilt,'YXZ');
      runner.pose(gaitPhase(p),low,(1-low)*(p.ground?smooth(.15,4,speed):1),speed);
      badge.position.set(p.x,p.y+p.h+.38,-p.z);
      const ground=p.ground?p.support:floorAt(p.x,p.y,p.z);
      if(ground){
        const h=heightAt(ground,p.x,p.z);
        shadow.position.set(p.x,h+.013,-p.z);
        shadow.visible=p.y-h<2.45;
      }else shadow.visible=false;
    }
  }
  dispose(){
    this.group.removeFromParent();
    this.plane.dispose();
    this.wave.geometry.dispose();
    this.group.traverse(m=>m.material?.dispose());
    // Rig geometry, clips and textures are also used by the first-person body.
    for(const {runner} of this.runners)runner.rig.skeleton.dispose();
  }
}
