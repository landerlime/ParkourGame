import * as THREE from 'three';
import {random} from './geometry.js';

// First day of the first lunar month, as Gregorian MDD for 2000–2100.
// https://www.hko.gov.hk/sc/gts/time/conversion.htm
// Some Intl Chinese calendars put the 2027 and 2030 holidays a day off.
const lunarNewYear=[
  205,124,212,201,122,209,129,218,207,126, // 2000–2009
  214,203,123,210,131,219,208,128,216,205, // 2010–2019
  125,212,201,122,210,129,217,206,126,213, // 2020–2029
  203,123,211,131,219,208,128,215,204,124, // 2030–2039
  212,201,122,210,130,217,206,126,214,202, // 2040–2049
  123,211,201,219,208,128,215,204,124,212, // 2050–2059
  202,121,209,129,217,205,126,214,203,123, // 2060–2069
  211,131,219,207,127,215,205,124,212,202, // 2070–2079
  122,209,129,217,206,126,214,203,124,210, // 2080–2089
  130,218,207,127,215,205,125,212,201,121, // 2090–2099
  209 // 2100
];

// Use the device's civil day, including a tab left open over New Year's Eve.
// A sleeping WebView may defer its midnight timer until it is visible again.
export function watchNewYear(change){
  let timer,active=false;
  function check(){
    clearTimeout(timer);
    const now=new Date();
    const monthDay=(now.getMonth()+1)*100+now.getDate();
    const enabled=monthDay===101||monthDay===lunarNewYear[now.getFullYear()-2000];
    const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
    timer=setTimeout(check,midnight-now);
    if(enabled===active)return;
    active=enabled;
    change(enabled);
  }
  window.addEventListener('pageshow',check);
  document.addEventListener('visibilitychange',check);
  check();
  return ()=>{
    clearTimeout(timer);
    window.removeEventListener('pageshow',check);
    document.removeEventListener('visibilitychange',check);
  };
}

// Burst centres in course coordinates (x, height, z, radius). The first
// pair frames the selection camera. The rest follow the route.
const sites={
  strand:[[.1,15,48,3.9],[1.4,22,63,5.2],[-2.8,26,124,8],[11,33,194,9],
    [-79,28,164,10],[-184,36,188,11],[-162,24,88,8],[-135,27,7,8],[-171,25,-83,9]],
  nap:[[-3,21,43,6.2],[12,17,55,6],[31,34,128,10],[102,30,104,9],
    [191,38,115,9],[222,45,17,10],[104,42,52,7],[156,48,93,9]],
  summer:[[.25,12.6,-24,3.8],[-6,19,-42,6],[34,40,-60,10],
    [85,39,-116,12],[118,41,-35,12],[51,37,18,9],[-11,42,-126,11]],
  mall:[[-2.6,3.55,-4.8,.77],[2.7,3.1,-6.1,.8],[-.8,3.45,-11,.77],
    [36,10,-65,3.2],[105,16,-61,4],[166,31,-119,5],[114,27,-134,5],[97,25,16,4]],
  station:[[19.2,6.4,18,2.25],[9.5,6.6,18,1.95],[-11.2,7.3,18,1.82],
    [-7,26,65,7],[37,25,76,6],[64,23,131,8],[46,20,186,7]],
  shift:[[14.5,3.25,10,1.65],[9.55,2.55,21,1.38],[14,6,49,3],[30,6,91,4.3],
    [47,5,55,4],[89,7,45,4.5],[78,5,-8,3.5]],
  dusk:[[-5,15,40,6.4],[7,19,47,6.6],[16,21,93,8],[46,20,82,7],[82,24,122,8],[50,24,167,8]],
  monument:[[-3.6,9.85,26,3],[5.7,7,23,3],[-18,22,54,7],[13,30,96,7],[-9,31,147,8]]
};

const rays=64,indicesPerRay=12;
// One rising comet and nested shells of fine trails. Each trail has a
// bright head and a tapered tail. No per-particle updates or sprite atlas.
function geometry(){
  const g=new THREE.InstancedBufferGeometry(),dirs=[],profiles=[],indices=[];
  const rand=random(101);
  for(let i=0;i<=rays;i++){
    const start=dirs.length/3;
    const a=i*2.399963,y=2*rand()-1,r=Math.sqrt(1-y*y);
    const size=i%4?.75+.25*rand():.3+.3*rand(),seed=i?rand():-1;
    for(const t of [1,0,-1])for(const side of [-1,1]){
      dirs.push(size*r*Math.cos(a),size*y,size*r*Math.sin(a));
      profiles.push(side,t,seed);
    }
    for(const v of [start,start+2])indices.push(v,v+1,v+2,v+2,v+1,v+3);
  }
  g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(dirs,3));
  g.setAttribute('profile',new THREE.Float32BufferAttribute(profiles,3));
  const count=Math.max(...Object.values(sites).map(list=>list.length));
  g.setAttribute('burst',new THREE.InstancedBufferAttribute(new Float32Array(count*4),4));
  return g;
}

const vertexShader=`
attribute vec3 profile;
attribute vec4 burst;
uniform float time,height;
varying vec2 trail;
varying vec4 shade;
void main(){
  float slot=float(gl_InstanceID);
  float clock=time+1.17-mod(slot,2.)*1.4-floor(slot*.5)*.22;
  float age=mod(clock,2.8)-.73;
  float seed=profile.z;
  bool rocket=seed<0.;
  vec4 center=modelViewMatrix*vec4(burst.xyz,1.);
  float radius=burst.w,range=-center.z/radius;
  if(rocket!=(age<0.)||age>1.22+.58*seed||range<2.1||range>34.){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float tint=mod(floor(clock/2.8)+slot,4.);
  vec3 color=tint<1.?vec3(1.,.24,.09):tint<2.?vec3(1.,.64,.05):
              tint<3.?vec3(.06,.83,1.):vec3(1.,.21,.55);
  vec3 offset,delta;
  float alpha;
  if(rocket){
    offset=vec3(0.,age*(1.5-age),0.);
    delta=vec3(0.,.42,0.);
    alpha=smoothstep(-.73,-.55,age);
    color=vec3(1.,.71,.18);
  }else{
    // A fast radial impulse slows as the sparks spread and fall.
    float tail=max(0.,age-.12-.36*seed),t=min(age,1.1),s=min(tail,1.1);
    vec3 ray=tint<2.?position:position.zyx;
    offset=ray*t*(2.1-.95*t);
    offset.y-=.34*age*age;
    delta=ray*(t-s)*(2.1-.95*(t+s));
    delta.y-=.34*(age*age-tail*tail);
    alpha=1.-smoothstep(.67,1.22+.58*seed,age);
    color=mix(color,vec3(1.,.81,.36),step(.7,seed));
  }
  vec3 head=center.xyz+mat3(viewMatrix)*offset*radius;
  vec3 dir=mat3(viewMatrix)*delta*radius;
  vec2 axis=normalize(dir.xy+head.xy*dir.z/max(1.,-head.z)+vec2(.00001,0.));
  float pixel=-2.*head.z/(height*projectionMatrix[1][1]);
  float w=clamp(.045*radius,pixel*1.5,pixel*4.)*(rocket?1.4:.86+.28*seed);
  vec3 p=head+min(0.,profile.y)*dir;
  p.xy+=w*(profile.x*vec2(-axis.y,axis.x)*(.38+.62*step(0.,profile.y))+max(0.,profile.y)*axis);
  gl_Position=projectionMatrix*vec4(p,1.);
  trail=profile.xy;
  shade=vec4(color,alpha*smoothstep(2.1,3.8,range)*(1.-smoothstep(20.,34.,range)));
}`;
const fragmentShader=`
varying vec2 trail;
varying vec4 shade;
void main(){
  float side=1.-abs(trail.x),tip=1.-abs(trail.y);
  float core=smoothstep(.51,.96,side)*(.45+.55*tip*tip);
  vec3 hot=mix(shade.rgb,vec3(1.,1.,.83),core);
  gl_FragColor=vec4(hot,shade.a*min(1.,side*side*tip*1.65));
}`;

export class Fireworks {
  constructor({time,height}){
    const material=new THREE.ShaderMaterial({uniforms:{time,height},vertexShader,fragmentShader,
      side:THREE.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false});
    this.mesh=new THREE.Mesh(geometry(),material);
    this.mesh.frustumCulled=false;
    this.mesh.name='New Year';
    this.mesh.layers.set(1);
  }
  place(id,backdrop){
    const g=this.mesh.geometry,points=sites[id]??[];
    g.instanceCount=points.length;
    points.forEach(([x,y,z,r],i)=>g.attributes.burst.setXYZW(i,x,y,-z,r));
    g.attributes.burst.needsUpdate=true;
    this.menu?.removeFromParent();
    if(backdrop){
      // The final chapter has a separate preview camera and scene.
      this.menu??=new THREE.Mesh(g,this.mesh.material);
      this.menu.frustumCulled=false;
      backdrop.add(this.menu);
    }
  }
  quality(level){
    const count=level<0?24:level===0?40:rays;
    this.mesh.geometry.setDrawRange(0,(count+1)*indicesPerRay);
  }
  dispose(){
    this.menu?.removeFromParent();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
