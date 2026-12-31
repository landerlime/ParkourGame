import {BufferAttribute,BufferGeometry,CircleGeometry,Float32BufferAttribute,Mesh,
  MeshBasicMaterial,OrthographicCamera,Quaternion,Scene,SRGBColorSpace,Vector3} from 'three';
import {clamp,smooth} from '../level.js';
import {binary} from '../media.js';

// Keep the costumes in their respective lazy map bundles.
export function catLoader(model,color){
  return async texture=>{
    const [bytes,map]=await Promise.all([binary(model),texture(color)]);
    map.colorSpace=SRGBColorSpace;
    return (world,spot)=>new RoofCat(world,spot,bytes,map);
  };
}

export const catDuration=1.85;
const turn=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;

function catGeometry(bytes){
  const data=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
  const pos=[],uv=[],color=[],bow=[],tilt=[];
  const vertex=new Vector3(),axisX=new Vector3(1,0,0),axisZ=new Vector3(0,0,1);
  for(let i=1;i<1+6*data[0];i+=6){
    const x=data[i]/65535-.5,y=data[i+1]/65535,z=data[i+2]/65535-.5;
    pos.push(x,y-.5,z);
    uv.push(data[i+3]/65535,data[i+4]/65535);
    const light=data[i+5]/65535*1.1;
    color.push(light,light,light);
    // Two neck poses for the rigid FBX. Feather the join under the hood
    // and keep the seated paws, jacket and tail still during the greeting.
    vertex.set(x,y-.405,z-.08);
    const weight=smooth(.34,.495,y);
    for(const [target,axis,angle] of [[bow,axisX,.43],[tilt,axisZ,.29]]){
      const offset=vertex.clone().applyAxisAngle(axis,angle).sub(vertex).multiplyScalar(weight);
      target.push(offset.x,offset.y,offset.z);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new Float32BufferAttribute(color,3));
  geo.setIndex(new BufferAttribute(data.subarray(1+6*data[0]),1));
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[bow,tilt].map(v=>new Float32BufferAttribute(v,3));
  return geo;
}

function contactShadow(){
  const geo=new CircleGeometry(.49,32);
  const rgba=new Float32Array(4*geo.attributes.position.count);
  rgba[3]=.58;
  geo.setAttribute('color',new BufferAttribute(rgba,4));
  const mesh=new Mesh(geo,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  mesh.rotation.x=-Math.PI/2;
  return mesh;
}

// One batch of four-point glints and red paper diamonds. A small ring opens
// on arrival and a second scatter follows the cat as it vanishes.
function confetti(){
  const geo=new BufferGeometry(),indices=[],colors=[],points=[];
  const palette=[[1,.57,.045],[1,.93,.55],[1,.06,.023]];
  for(let i=0;i<26;i++){
    const base=points.length/3;
    for(let j=0;j<9;j++){
      points.push(0,0,0);
      colors.push(...palette[i%3]);
      if(j)indices.push(base,base+j,base+j%8+1);
    }
  }
  const positions=new Float32BufferAttribute(points,3);
  geo.setAttribute('position',positions);
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  const mesh=new Mesh(geo,new MeshBasicMaterial({vertexColors:true,depthWrite:false}));
  mesh.frustumCulled=false;
  mesh.position.z=-.25;
  mesh.updateBurst=(time,x,y,motion)=>{
    for(let i=0;i<26;i++){
      const end=i>=10,red=i%3===2;
      const t=clamp((time-(end?1.39:.3)-.025*(i%5))/(end?.36:.7));
      const a=i*2.4,spread=(end?.21:.1)*motion*(1-(1-t)**2)+(end?.01:.122);
      const cx=x+Math.cos(a)*spread,cy=y+Math.sin(a)*spread+motion*(.12*t-.17*t*t);
      const r=(red?.011:.021)*Math.sin(Math.PI*t);
      const start=i*9;
      positions.setXYZ(start,cx,cy,0);
      for(let j=0;j<8;j++){
        const angle=j*turn/8+(red?a+t*4:.2*t);
        const length=j%2?r*(red?.65:.27):r;
        positions.setXYZ(start+j+1,cx+.77*length*Math.cos(angle),cy+length*Math.sin(angle),0);
      }
    }
    positions.needsUpdate=true;
  };
  return mesh;
}

export class RoofCat {
  constructor(world,spot,bytes,map){
    this.cat=new Mesh(catGeometry(bytes),new MeshBasicMaterial({map,vertexColors:true}));
    const {x,y,z,height}=spot;
    this.cat.position.set(x,y+height*.5,-z);
    this.cat.scale.setScalar(height);
    this.cat.rotation.y=spot.turn;
    this.popAt=spot.popAt;
    this.preview=spot.preview;
    this.shadow=contactShadow();
    this.shadow.scale.setScalar(height);
    this.shadow.position.set(x,y+.009,-z);
    // The menu platform is in the same scene. Share the model and texture
    // without moving the rooftop pickup or its flight origin.
    this.guest=this.cat.clone();
    this.guestShadow=this.shadow.clone();
    this.guest.visible=this.guestShadow.visible=false;
    world.add(this.shadow,this.cat,this.guestShadow,this.guest);
    this.camera=new OrthographicCamera(-1,1,1,-1,.01,6);
    this.camera.position.z=2;
    this.overlay=new Scene();
    this.flyer=this.cat.clone();
    this.burst=confetti();
    this.overlay.add(this.flyer,this.burst);
    this.start=new Vector3();
    this.orientation=new Quaternion();
  }
  update(p,cam,home,motion,found=false,time=0){
    this.guest.visible=this.guestShadow.visible=home&&found;
    if(this.guest.visible){
      // Stay on the starting platform, clear of the landscape map row
      // and between the two columns of the portrait menu.
      const wide=cam.aspect>1.2;
      const place=wide?this.preview.wide:this.preview.narrow;
      // The summer camera retreats on narrow screens to fit all five poles.
      const x=place.x,z=place.z??(-cam.position.z-place.distance);
      const size=wide?.82:.68;
      this.guest.position.set(x,size/2,-z);
      this.guest.rotation.set(0,Math.atan2(cam.position.x-x,cam.position.z+z),0);
      this.guestShadow.position.set(x,.009,-z);
      this.guest.scale.setScalar(size);
      this.guestShadow.scale.setScalar(size);
      this.guest.morphTargetInfluences[0]=motion*.12*(1+Math.sin(time*2.4));
      this.guest.morphTargetInfluences[1]=motion*.43*Math.sin(time*1.8);
    }
    const elapsed=p.catAt==null?-1:p.time-p.catAt;
    this.active=!home&&!p.complete&&elapsed>=0&&elapsed<catDuration;
    // Replay poses have no pickup state. Only the live runner owns this visit.
    this.cat.visible=this.shadow.visible=!home&&!found&&p.catAt===null;
    if(this.cat.visible){
      this.trigger=null;
      this.cat.morphTargetInfluences[0]=motion*.1*(1+Math.sin(p.time*3));
      this.cat.morphTargetInfluences[1]=motion*.27*Math.sin(p.time*2.3);
    }
    if(!this.active)return;

    // Project the launch point once, then use short-side units so a fast
    // turn, changing FOV or a portrait screen won't throw the cat offscreen.
    const w=Math.max(1,cam.aspect),h=Math.max(1,1/cam.aspect);
    const view=this.camera;
    view.left=-w/2;view.right=w/2;view.top=h/2;view.bottom=-h/2;
    view.updateProjectionMatrix();
    if(this.trigger!==p.catAt){
      this.trigger=p.catAt;
      // Leave the runner's right hand clear when carrying a pinwheel.
      this.side=p.held?.length?-1:1;
      const start=this.start.copy(this.cat.position).applyMatrix4(cam.matrixWorldInverse);
      const depth=-start.z;
      if(depth>.05){
        start.applyMatrix4(cam.projectionMatrix);
        start.x=clamp(start.x*w/2,-w/2-.12,w/2+.12);
        start.y=clamp(start.y*h/2,-h/2-.12,h/2+.12);
        start.z=clamp(this.cat.scale.y*cam.projectionMatrix.elements[5]*h/(2*depth),.12,.48);
      }else start.set(0,-h/2-.12,.22);
      this.orientation.copy(cam.quaternion).invert().multiply(this.cat.quaternion);
    }
    const t=elapsed,flight=smooth(0,.48,t),exit=smooth(1.39,this.popAt,t);
    const arc=Math.sin(flight*Math.PI),x=this.side*.248,y=.065;
    const nod=Math.sin(turn*clamp((t-.5)/.82))**2;
    const bounce=Math.sin(Math.PI*clamp((t-.4)/.27));
    const cat=this.flyer;
    cat.position.set(mix(this.start.x,x,flight)+this.side*motion*.075*arc,
      mix(this.start.y,y,flight)+motion*(.19*arc+.026*bounce-.014*nod+.067*exit),0);
    cat.scale.setScalar(mix(this.start.z,.294,flight)*(1+motion*(.085*bounce+.1*arc))*(1-exit));
    cat.visible=exit<1;
    cat.rotation.set(0,motion*.33*Math.sin(turn*(t-.46)),motion*(.22*arc-.42*exit));
    cat.quaternion.slerp(this.orientation,1-flight);
    cat.morphTargetInfluences[0]=nod*(.4+.6*motion);
    cat.morphTargetInfluences[1]=motion*(smooth(.7,1.25,t)-.45*arc);
    this.burst.updateBurst(t,x,y,motion);
  }
  draw(renderer){
    if(!this.active)return;
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    try{
      renderer.clearDepth();
      renderer.render(this.overlay,this.camera);
    }finally{renderer.autoClear=auto}
  }
  dispose(){
    // The flying copy shares the world mesh's geometry and material.
    this.cat.material.map.dispose();
    this.burst.geometry.dispose();
    this.burst.material.dispose();
  }
}
