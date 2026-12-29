import * as THREE from 'three';

// The footstep counter and its fractional progress also drive the sound.
// A landing resets the fractional stride but leaves wall-sway time intact.
export const gaitPhase=p=>(p.foot+p.stride)*Math.PI;

// Slide targets relative to the seat on flat ground, in Ch36 axes.
// The right heel leads. Roll the left thigh, shin and instep out together
// so that flexion brings the foot in sideways, below the line of sight.
export const slideLeg={
  Left: {knee:[-.423,.146,-.303],ankle:[-.027,.089,-.316],pitch:.117,yaw:-.04,roll:1.4},
  Right:{knee:[.16,.176,-.437],ankle:[.196,.088,-.86],pitch:1.01,yaw:-.055,roll:-.21}
};
export function slideAxis(pose,weight){
  const roll=pose.roll*weight;
  return new THREE.Vector3(Math.cos(roll),Math.sin(roll),0);
}

// The runner faces down the supporting tangent, or into the surface
// during a climb. Looking around only changes the camera.
export function bodyYaw(p){
  if(p.wall)return Math.atan2(p.wall.tx,p.wall.tz);
  const front=p.scramble||p.vault;
  return front?Math.atan2(front.dx,front.dz):p.yaw;
}

// Metres, facing -Z, Y up. The two color-only skins omit the tangent stream.
// Palm thickness, the waist cut and sole heights vary with the outfit.
// These visual offsets never affect the controller or a recorded route.
const fits={
  CH36:{name:'Ch36',wall:.030,climb:.027,tuck:0,sole:0,slideSole:0},
  CH15:{name:'Ch15',wall:.044,climb:.036,tuck:.15,sole:.029,slideSole:.038},
  CH24:{name:'Ch24',wall:.040,climb:.037,tuck:.06,sole:.007,slideSole:0},
  AKAI:{name:'Akai',wall:.049,climb:.039,tuck:.15,sole:.004,slideSole:.004}
};
// Separate draw ranges share the same buffers and never split a joint.
export function decodeRunner(bytes,motion){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const fit=fits[String.fromCharCode(...bytes.subarray(0,4))];
  if(!fit)throw Error('Unknown character mesh');
  const {name}=fit;
  const pilot=name==='Ch15';
  let offset=8+view.getUint32(4,true);
  const {vertices,joints,ranges}=JSON.parse(new TextDecoder().decode(bytes.subarray(8,offset)));
  function take(Type,count){
    const array=new Type(bytes.buffer,bytes.byteOffset+offset,count);
    offset+=array.byteLength;
    return array;
  }
  const coords=take(Int16Array,vertices*3);
  const attributes={
    position:new THREE.BufferAttribute(Float32Array.from(coords,v=>v/16384),3),
    uv:new THREE.BufferAttribute(take(Uint16Array,vertices*2),2,true),
    normal:new THREE.BufferAttribute(take(Int8Array,vertices*3),3,true),
    ...(pilot||name==='Ch36'?{tangent:new THREE.BufferAttribute(take(Int8Array,vertices*4),4,true)}:{}),
    skinIndex:new THREE.BufferAttribute(take(Uint8Array,vertices*4),4),
    skinWeight:new THREE.BufferAttribute(take(Uint8Array,vertices*4),4,true),
  };
  offset+=offset%2;
  const count=Object.values(ranges).reduce((a,b)=>a+b,0);
  const index=new THREE.BufferAttribute(take(Uint16Array,count),1);
  if(offset!==bytes.length)throw Error('Incomplete character mesh');
  function geometry(start,length){
    const g=new THREE.BufferGeometry();
    for(const [key,attr] of Object.entries(attributes))g.setAttribute(key,attr);
    g.setIndex(index);
    g.setDrawRange(start,length);
    return g;
  }
  const parts={full:geometry(0,count)};
  let first=0;
  for(const [name,length] of Object.entries(ranges)){
    if(name!=='upper'&&name!=='torso')parts[name]=geometry(first,length);
    first+=length;
  }
  // On a wall the player can look straight back at a shoulder. Keep the
  // original continuous binding across both armpits and the waist, cutting
  // only at the neck. Reuse the same vertex streams and animation data.
  if(ranges.torso){
    // Headgear and other first-person obstructions follow the torso.
    parts.wall=geometry(0,count-ranges.upper);
  }else{
    const wallIndices=[],pos=attributes.position;
    const head=i=>pos.getY(i)>1.504&&Math.abs(pos.getX(i))<.092;
    for(let i=0;i<count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
      if(!head(a)&&!head(b)&&!head(c))wallIndices.push(a,b,c);
    }
    parts.wall=geometry(0,wallIndices.length).setIndex(wallIndices);
  }
  const rest={};
  for(const [name,point] of Object.entries(joints))rest[name]=new THREE.Vector3(...point);
  // The FBX blends the armpits across the shoulder and chest. In the
  // first-person pass those are solved in different coordinate frames.
  // Reassign only the crossing influences at the cuts, retaining their
  // weights and the original full-body binding for replays.
  const names=Object.keys(joints);
  const local=attributes.skinIndex.clone();
  const chest=names.indexOf('Spine2');
  const shoulders=[names.indexOf('LeftShoulder'),names.indexOf('RightShoulder')];
  const armpit=pilot?1.30:1.34;
  for(let i=0;i<vertices;i++){
    const y=attributes.position.getY(i);
    // Keep each waist cut behind the camera when looking straight down.
    // Only the independent leg pass uses these reassigned influences.
    if(pilot&&y>=1.11&&y<1.17)local.setXYZW(i,chest,chest,chest,chest);
    if((name==='Akai'||name==='Ch24')&&y>=1.17&&y<1.34&&Math.abs(attributes.position.getX(i))<.25)
      local.setXYZW(i,chest,chest,chest,chest);
    if(y<1.17)continue;
    const shoulder=shoulders[+(attributes.position.getX(i)>0)];
    for(let j=0;j<4;j++){
      const key=names[local.getComponent(i,j)];
      if(y<armpit&&/Shoulder|Arm/.test(key))local.setComponent(i,j,chest);
      if(y>=armpit&&key.startsWith('Spine'))local.setComponent(i,j,shoulder);
    }
  }
  for(const g of [parts.left,parts.right,parts.lower])g.setAttribute('skinIndex',local);
  const header=new DataView(motion.buffer,motion.byteOffset,motion.byteLength);
  const frames=header.getUint16(4,true),size=header.getUint16(6,true);
  const duration=header.getFloat32(8,true);
  if(header.getUint32(0)!==0x52554e31||size!==Object.keys(rest).length||
      motion.byteLength!==12+frames*size*14)throw Error('Running clip does not match skeleton');
  const samples=new Int16Array(motion.buffer,motion.byteOffset+12,frames*size*7);
  return {name,fit,parts,rest,run:{frames,duration,samples,size}};
}

const xDir=new THREE.Vector3(1,0,0),zDir=new THREE.Vector3(0,0,1);
const up=new THREE.Vector3(0,1,0),unit=new THREE.Matrix4();
const a=new THREE.Vector3(),b=new THREE.Vector3(),d=new THREE.Vector3();
const shift=new THREE.Matrix4(),spin=new THREE.Matrix4();
const q=new THREE.Quaternion(),scale=new THREE.Vector3(),p=new THREE.Vector3();
const digits=['Thumb','Index','Middle','Ring','Pinky'];
const flex=[.55,.88,.98,1.06,1.12],spread=[.12,.05,.01,-.026,-.094];

// Orient -Z along a limb. A transverse reference fixes the roll even when
// the elbow points straight up or a heel swings through vertical.
function basis(out,start,end,right,length=1){
  d.subVectors(start,end).normalize();
  b.crossVectors(d,right);
  if(b.lengthSq()<1e-8)b.crossVectors(d,Math.abs(d.y)<.9?up:zDir);
  b.normalize();
  a.crossVectors(b,d);
  return out.makeBasis(a,b,d.multiplyScalar(length));
}

export class Character {
  constructor(model){
    this.model=model;
    this.rest=model.rest;
    this.matrices={};
    this.axes={};
    this.tracks={};
    const bones=[];
    // These are absolute constraints. The camera, two palms and two feet
    // move independently, so bone transforms are solved in the same frame.
    for(const [key,point] of Object.entries(this.rest)){
      const bone=new THREE.Bone();
      bone.name=key;
      this.matrices[key]=bone.matrixWorld.makeTranslation(point);
      this.tracks[key]={position:new THREE.Vector3(),rotation:new THREE.Quaternion()};
      bones.push(bone);
    }
    this.skeleton=new THREE.Skeleton(bones);
    this.names=Object.keys(this.rest);
    for(const side of ['Left','Right']){
      const outside=new THREE.Vector3(0,0,side==='Left'?-1:1);
      for(const [from,to,right] of [['UpLeg','Leg',xDir],['Leg','Foot',xDir],
                                    ['Arm','ForeArm',outside],['ForeArm','Hand',outside]]){
        const root=this.rest[side+from],tip=this.rest[side+to];
        this.axes[side+from]={inverse:basis(new THREE.Matrix4(),root,tip,right).transpose(),
          length:root.distanceTo(tip)};
      }
    }
  }
  // One source loop contains two footfalls. A full turn of stepPhase also
  // covers two steps, regardless of display FPS or the current speed.
  sample(phase){
    const {samples:data,frames,size}=this.model.run;
    // The right sole first touches at sample 27, the left half a loop later.
    const cursor=(phase/(2*Math.PI)*frames+27)%frames;
    const frame=Math.floor(cursor),mix=cursor-frame;
    let i=frame*size*7,j=((frame+1)%frames)*size*7;
    for(const key of this.names){
      const {position,rotation}=this.tracks[key];
      position.fromArray(data,i).lerp(p.fromArray(data,j),mix).multiplyScalar(1/16384);
      rotation.fromArray(data,i+3).normalize().slerp(q.fromArray(data,j+3).normalize(),mix);
      i+=7;j+=7;
    }
  }
  blend(key,weight,offset){
    if(weight<=0)return;
    const m=this.matrices[key],track=this.tracks[key];
    if(weight>=1){
      m.makeRotationFromQuaternion(track.rotation).setPosition(p.copy(track.position).add(offset));
    }else{
      m.decompose(a,q,scale);
      a.lerp(p.copy(track.position).add(offset),weight);
      q.slerp(track.rotation,weight);
      scale.lerp(b.set(1,1,1),weight);
      m.compose(a,q,scale);
    }
  }
  mesh(part,material){
    const mesh=new THREE.SkinnedMesh(this.model.parts[part],material);
    mesh.name=this.model.name+' / '+part;
    // View-space poses are already culled by the controller. A fixed
    // sorting bound avoids CPU-skinning every vertex on the first draw.
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,part==='full'?.9:0,0),2.8);
    mesh.frustumCulled=false;
    mesh.bindMode=THREE.DetachedBindMode;
    mesh.bind(this.skeleton,unit);
    return mesh;
  }
  place(name,point,rotation){
    this.matrices[name].makeRotationFromQuaternion(rotation).setPosition(point);
  }
  // Follow the parent's actual rotation and the original joint spacing.
  child(name,parent){
    const delta=a.subVectors(this.rest[name],this.rest[parent]);
    return this.matrices[name].multiplyMatrices(this.matrices[parent],shift.makeTranslation(delta));
  }
  span(name,from,to,right){
    const {inverse,length}=this.axes[name];
    const m=this.matrices[name];
    basis(m,from,to,right,from.distanceTo(to)/length).multiply(inverse).setPosition(from);
  }
  // The original T-pose puts each fingertip along +/-X. Curl the three
  // phalanges independently and retain a wider thumb-to-index opening.
  hand(side,s,point,rotation,grip,flat=0){
    const name=side+'Hand';
    this.place(name,point,rotation);
    for(let i=0;i<digits.length;i++){
      const finger=name+digits[i];
      let parent=name;
      for(let j=1;j<=3;j++){
        const child=finger+j;
        const m=this.child(child,parent);
        if(j===1){
          const angle=spread[i]*(1-grip)-(i===0?.54*grip:0);
          m.multiply(spin.makeRotationY(s*angle));
        }
        // Extend the thumb out of the contact plane when the palm opens.
        const curl=flex[i]*grip*(j===1?.95:j===2?1.13:.59)-(j===1?.038:0)
          -(i===0&&j===1 ? .46*flat : 0);
        m.multiply(spin.makeRotationZ(-s*curl));
        parent=child;
      }
    }
  }
}
