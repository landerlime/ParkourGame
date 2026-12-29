import * as THREE from 'three';
import {Character,bodyYaw,gaitPhase,slideLeg,slideAxis} from './character.js';
import {faceGap} from './facets.js';
import {runnerMaterial} from './skin.js';
import {lightAt} from './lighting.js';
import {clamp,smooth,floorAt,heightAt,nearby} from './level.js';

const V=(...v)=>new THREE.Vector3(...v);
const Q=(...v)=>new THREE.Quaternion(...v);
const X=V(1,0,0),Y=V(0,1,0);
const rotation=(x,y,z,order='YXZ')=>Q().setFromEuler(new THREE.Euler(x,y,z,order));

// Evaluate the heel and toes from the actual mesh. During a slide the
// contact patch moves from the ball of the foot to the back of the heel.
function sole(model,name,s){
  const ankle=model.rest[name+'Foot'];
  const toe=model.rest[name+'ToeBase'].clone().sub(ankle);
  const index=Object.keys(model.rest).indexOf(name+'ToeBase');
  const {position,skinIndex,skinWeight}=model.parts.lower.attributes;
  const points=[];
  for(let i=0;i<position.count;i++){
    if(position.getY(i)>=.105||position.getX(i)*s<=0)continue;
    const pt=V().fromBufferAttribute(position,i).sub(ankle);
    let weight=0;
    for(let j=0;j<4;j++){
      if(skinIndex.getComponent(i,j)===index)weight=skinWeight.getComponent(i,j);
    }
    points.push({pt,weight});
  }
  return {points,toe};
}

function contactPatch(side,normal,foot,flex){
  const {toe,points}=side.sole;
  // Project the terrain normal into the two joint frames once. This
  // evaluates toe flexion without skinning a second copy of the leg.
  const up=normal.clone().applyQuaternion(foot.clone().invert());
  const delta=up.clone().applyQuaternion(flex.clone().invert()).sub(up);
  const bias=delta.dot(toe);
  let low=Infinity,best;
  for(const point of points){
    const {pt,weight}=point;
    const height=up.dot(pt)+weight*(delta.dot(pt)-bias);
    if(height<low){low=height;best=point}
  }
  side.contact.copy(best.pt).sub(toe).applyQuaternion(flex).add(toe)
    .lerp(best.pt,1-best.weight);
  return low;
}

function follow(a,b,rate,dt){
  return a+(b-a)*(1-Math.exp(-rate*dt));
}

// Physics uses +z forward. Solve the pose in Ch36 space (-Z forward)
// before converting the entire rig to the first-person camera in one go.
function surface(p){
  const w=p.wall,a=p.scramble||p.vault;
  if(!w&&!a)return null;
  // Replays carry the contact in the runner's frame, not a scene object.
  const {gap,top}=(w||a).replayContact??liveContact(p,w,a);
  return {yaw:bodyYaw(p),gap,top,side:w?.side||0,
    climbing:!!(p.scramble||p.vault&&p.vault.time<p.vault.rising)};
}
function liveContact(p,w,a){
  const b=w?.body||a.o||a.body;
  const ix=w?.ix??a.dx,iz=w?.iz??a.dz;
  const gap=b.cut?faceGap(b.cut,p.x,p.z):ix?
    (b[ix>0?'x0':'x1']-p.x)*ix:(b[iz>0?'z0':'z1']-p.z)*iz;
  return {gap,top:heightAt(b,p.x+gap*ix,p.z+gap*iz)-p.y-p.eye};
}

// Two bone reach with a downward bend. A distant wall can already exert
// attraction before it is close enough for the fingertips to touch.
function bendArm(rig,name,shoulder,elbow,hand,s,side){
  const upper=rig.axes[name+'Arm'].length,lower=rig.axes[name+'ForeArm'].length;
  const dir=hand.clone().sub(shoulder);
  const d=clamp(dir.length(),.055,upper+lower-.002);
  dir.normalize();
  hand.copy(shoulder).addScaledVector(dir,d);
  const along=(d*d+upper*upper-lower*lower)/(2*d);
  const pole=V(s*(side?-.21:.49),-1,.17);
  pole.addScaledVector(dir,-dir.dot(pole)).normalize();
  elbow.copy(shoulder).addScaledVector(dir,along)
    .addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
}

// The feet can project a metre ahead of the capsule. Sweep each extended
// leg along its own line, leaving room for the heel, toes and ankle tilt.
function legRoom(p,x,z,dx,dz,reach,pad=.215){
  for(const b of nearby(x,z,p.cp)){
    if(b.base>p.y+.65||heightAt(b,x,z)<=p.y+.28)continue;
    const a=(b.x0-.09-x)/(dx||1e-10),c=(b.x1+.09-x)/(dx||1e-10);
    const d=(b.z0-.09-z)/(dz||1e-10),e=(b.z1+.09-z)/(dz||1e-10);
    const start=Math.max(Math.min(a,c),Math.min(d,e));
    const end=Math.min(Math.max(a,c),Math.max(d,e));
    if(start<end&&end>0)reach=Math.min(reach,Math.max(0,start-pad));
  }
  return reach;
}

export class Body {
  constructor(world,model,volume){
    this.scene=new THREE.Scene();
    this.camera=new THREE.PerspectiveCamera(72,1,.024,4.6);
    this.light=V(.75,.77,.76);
    this.wet={value:0};
    const m=runnerMaterial(model,world.grain,this.light,this.wet);
    const rig=this.rig=new Character(model);
    this.lower=rig.mesh('lower',m);
    this.attached=rig.mesh('wall',m);
    this.scene.add(this.lower,this.attached);
    this.sides=[-1,1].map(s=>{
      const name=s<0?'Left':'Right';
      const arm=rig.mesh(name.toLowerCase(),m);
      this.scene.add(arm);
      return {s,name,press:0,arm,sole:sole(model,name,s),
        armKeys:rig.names.filter(k=>k.startsWith(name)&&/Shoulder|Arm|Hand/.test(k)),
        contact:world[s<0?'leftFoot':'rightFoot'].value};
    });
    this.lowerKeys=rig.names.filter(k=>/Hips|Leg|Foot|Toe|Spine/.test(k));
    this.volume=volume;
    this.slider=this.running=this.runWeight=0;
  }
  brightness(p,rain,cam,dt){
    const [air,lamp,cold]=lightAt(this.volume,cam.position.x,cam.position.y-.14,-cam.position.z);
    const a=.49+.385*air-.094*rain;
    const target=cold?V(a+.21*lamp,a+.34*lamp,a+.36*lamp):
      V(a+.48*lamp-.06*rain,a+.32*lamp,a+.23*lamp+.052*rain);
    this.light.lerp(target,1-Math.exp(-13*dt));
    this.wet.value=rain;
  }
  legs(p,cam,amount,face){
    const {rig,slider,runWeight}=this;
    const eye=face?p.eye:cam.position.y-p.y;
    const crossing=p.vault&&!face.climbing;
    const bent=clamp((1.61-eye)/.79);
    const m=face?0:p.slideJump?slider:smooth(.05,.98,slider);
    const lift=p.slideJump?smooth(0,.14,p.jumpAge):0;
    // Keep the feet at their planted height through the first tick of
    // a slide jump, then let the rising camera carry them off the floor.
    const seated=p.slideJump?Math.min(eye,.79):eye;
    const seatZ=-.1;
    const yaw=Math.atan2(p.vx,p.vz)-p.yaw;
    const twist=m*clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-.49,.49);
    const heading=face?.yaw??(p.yaw+twist);
    const c=Math.cos(heading),sn=Math.sin(heading);
    const turn=face?.turn||new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(-cam.rotation.x,-twist,-cam.rotation.z,'ZXY'));
    const center=V(0,-eye+.989-.61*bent,face ? .185 : .291+.09*bent);
    center.lerp(V(.02,-seated+.217-.09*lift,seatZ+.152*lift),m);
    const offset=V(0,-eye,face ? .164 : .267);
    rig.place('Hips',center,rotation(.08+.53*bent+.53*m,0,0));
    rig.blend('Hips',runWeight,offset);
    const pelvis=V().setFromMatrixPosition(rig.matrices.Hips);
    if(face){
      // Keep the collar behind the eyes while the hips follow the stride.
      rig.place('Spine',pelvis.clone().lerp(V(0,-.26,.234),.29),rotation(.1,0,0));
      rig.place('Spine1',pelvis.clone().lerp(V(0,-.26,.234),.64),rotation(.16,0,0));
      rig.place('Spine2',V(0,-.26,.234),rotation(.22,0,0));
      rig.child('Neck','Spine2');
      rig.child('Head','Neck');
    }else{
      // Continue the lower torso behind the camera at full look-down.
      const back=Math.max(.49,-pelvis.y-.22);
      rig.place('Spine',pelvis.clone().add(V(0,.135,back*.32)),rotation(.62,0,0));
      rig.place('Spine1',pelvis.clone().add(V(0,.269,back*.71)),rotation(.87,0,0));
      // The suit's waist seam is lower than the default torso cut.
      const tuck=rig.model.fit.tuck;
      rig.place('Spine2',pelvis.clone().add(V(0,.39+tuck,back+tuck)),rotation(.96,0,0));
    }
    for(const side of this.sides){
      const {s,name,contact}=side;
      const pose=slideLeg[name],tucked=s<0;
      const wave=Math.sin(p.time*8.3+s*.95)*.019*amount;
      const hip=V().setFromMatrixPosition(rig.child(name+'UpLeg','Hips'));
      const ankle=V(.143*s,-eye+.102,.053);
      if(!p.ground){
        ankle.z-=s*.192;
        ankle.y+=s<0?.24:.085;
      }
      // Put the kick out past the camera. As the slide leaves the ground
      // the trailing heel stays back while the lead knee begins to bend.
      const [ax,ay,az]=pose.ankle;
      ankle.lerp(V(ax,-seated+ay+wave*.14+(tucked?.067:-.032)*lift,
        az+seatZ+lift*(tucked?.096:.26)),m);
      const track=rig.tracks[name+'Foot'];
      if(runWeight)ankle.lerp(track.position.clone().add(offset),runWeight);
      const ox=cam.position.x+c*ankle.x,oz=-cam.position.z-sn*ankle.x;
      const fold=!face&&ankle.z<0?-ankle.z-legRoom(p,ox,oz,sn,c,-ankle.z):0;
      ankle.z+=fold;
      const x=ox-sn*ankle.z,z=oz-c*ankle.z;
      if(p.ground){
        // With the instep turned sideways the outside of the foot rides
        // ahead of the ankle. Sample the ramp there, then project that
        // tangent back to the ankle even when it spans a change of grade.
        const reachFoot=tucked?.105*m:0;
        const u=x+sn*reachFoot,v=z+c*reachFoot;
        const top=Math.max(p.y+.29,heightAt(p.support,u,v)+.01);
        const floor=floorAt(u,top,v,.045,p.cp)||p.support;
        const slope=floor.slope;
        const grade=slope?(slope.y1-slope.y0)/(slope.side?floor.width:floor.depth):0;
        // A trailing foot can be about 0.85 m behind the eyes. Follow
        // continuous grade there without snapping to a separate ledge.
        const onSlope=floor===p.support&&slope;
        const reach=onSlope?Math.abs(grade)*(Math.abs(ankle.z)+Math.abs(ankle.x)+.32):0;
        side.gradeX=grade*(slope?.side?c:-sn);
        side.gradeZ=grade*(slope?.side?sn:c);
        side.drop=clamp(heightAt(floor,u,v)-reachFoot*side.gradeZ-p.y,-.14-.7*m-reach,.18+.4*m+reach);
      }
      const plant=p.ground?1:m*(1-lift);
      const drop=(side.drop||0)*plant;
      const normal=V(-(side.gradeX||0)*plant,1,(side.gradeZ||0)*plant).normalize();
      const soleTurn=Q().setFromUnitVectors(Y,normal);
      // Keep the taller boot below the sightline. Tip its toe back up
      // when the heel is forced toward the seat by a sill.
      const boot=rig.model.name==='Ch15'&&!tucked?-.4+.55*smooth(0,.18,fold):0;
      const foot=rotation((pose.pitch+boot-(tucked?.21:.49)*lift)*m,
        -s*.012*(1-m)+pose.yaw*m,(pose.roll+wave)*m,'ZXY');
      if(runWeight)foot.slerp(track.rotation,runWeight);
      foot.premultiply(soleTurn);
      const flex=Q();
      if(runWeight){
        const relative=track.rotation.clone().invert().multiply(rig.tracks[name+'ToeBase'].rotation);
        flex.slerp(relative,runWeight);
      }
      if(face?.side===s){
        // Roll the supporting sole onto the wall and lift it away on the
        // return stride. Measure clearance after the toe bend and roll.
        const swing=smooth(.14,.46,track.position.y);
        foot.premultiply(rotation(0,0,s*(1.04-.46*swing)));
        const low=contactPatch(side,V(-s,0,0),foot,flex);
        ankle.x=s*clamp(face.gap+low-.006-.12*swing,.045,.44);
        ankle.y+=.11;
      }else if(face?.climbing){
        const phase=(p.climbPhase+(s<0 ? .5 : 0))%1;
        const brace=p.scramble?.slip==null?0:smooth(0,.55,p.scramble.slip);
        const lift=(smooth(0,.42,phase)-smooth(.42,1,phase))*(1-brace)+.28*brace;
        const peel=Math.sin(Math.PI*clamp(phase/.42))*(1-brace);
        foot.copy(rotation(-.42+.32*lift,-s*.16,0));
        const low=contactPatch(side,V(0,0,1),foot,flex);
        ankle.set(s*(.15+.04*lift),-eye+.16+.36*lift,
          Math.max(-.37,-face.gap-low+.007+.105*peel));
      }else if(crossing){
        // Tuck the lead knee first, keeping toes on the near side of the
        // lip until the sole is above it. Then reach over and extend.
        const lead=p.vault.side===s;
        const up=smooth(-.24,-1.18,face.top);
        const over=smooth(lead?-1.15:-1.23,-1.52,face.top);
        const tuck=(lead ? .51 : .43)*up*(1-over);
        foot.copy(rotation(-.32*(1-over),-s*.11,0));
        const front=contactPatch(side,V(0,0,1),foot,flex);
        const low=contactPatch(side,Y,foot,flex);
        const y=-eye+.19+tuck+(lead ? .09 : .04);
        const z=(lead?-.17:.09)*over;
        const clear=smooth(.025,.15,y+low-face.top);
        ankle.set(.164*s,y,z+(1-clear)*Math.max(0,-face.gap-front+.012-z));
      }else{
        const low=contactPatch(side,normal,foot,flex);
        // The ninja's extended heel crosses the slope break a little sooner.
        const clearance=rig.model.name==='Ch24'?.009:.008;
        const ground=-eye+drop+(clearance-low)/normal.y;
        // The running clip includes a flight phase and a flexing toe joint.
        if(p.ground)ankle.y=ground+runWeight*Math.max(0,track.position.y+low)/normal.y;
        else ankle.y+=drop;
      }
      const dir=ankle.clone().sub(hip);
      const length=dir.length();
      dir.normalize();
      const pole=V(s*(face?.climbing||crossing?1.47:.046+.13*bent),-.085,-1);
      pole.addScaledVector(dir,-dir.dot(pole)).normalize();
      const knee=hip.clone().lerp(ankle,.505);
      knee.addScaledVector(pole,Math.sqrt(Math.max(.0025,.428**2-(length*.5)**2)));
      // Fold up in front of a sill rather than drawing through the wall.
      if(m){
        const [kx,ky,kz]=pose.knee;
        const target=V(kx,-seated+ky+wave,kz+seatZ+.112*lift);
        if(tucked){
          // The outside of the bent knee, rather than the heel, is now
          // the widest point. Leave clearance for walls and cross-slopes.
          target.z+=.75*fold;
          const x=cam.position.x-sn*target.z,z=-cam.position.z-c*target.z;
          target.x=-legRoom(p,x,z,-c,sn,-kx,.015);
          target.y+=.04*lift+.56*drop;
          if(p.ground){
            const u=x+c*target.x,v=z-sn*target.x;
            const floor=floorAt(u,p.y+.23,v,.045,p.cp);
            if(floor)target.y=Math.max(target.y,-eye+heightAt(floor,u,v)-p.y+.119);
          }
        }else{
          target.y+=.12*lift+.26*fold+.56*drop;
          target.z+=.55*fold;
        }
        knee.lerp(target,m);
      }
      if(runWeight){
        const swing=rig.tracks[name+'Leg'].position.clone().add(offset);
        swing.y+=drop*.52;
        swing.z+=fold*.55;
        knee.lerp(swing,runWeight);
      }
      if(face?.climbing||crossing&&knee.y<face.top+.105)knee.z=Math.max(knee.z,-face.gap+.11);
      if(face?.side===s)knee.x=s*Math.min(Math.abs(knee.x)+.06,face.gap-.095);
      const right=slideAxis(pose,m);
      if(runWeight)right.lerp(X.clone().applyQuaternion(rig.tracks[name+'UpLeg'].rotation),runWeight);
      rig.span(name+'UpLeg',hip,knee,right);
      if(runWeight)right.copy(X).lerp(X.clone().applyQuaternion(rig.tracks[name+'Leg'].rotation),runWeight);
      rig.span(name+'Leg',knee,ankle,right);
      rig.place(name+'Foot',ankle,foot);
      rig.child(name+'ToeBase',name+'Foot');
      if(runWeight){
        const toe=rig.matrices[name+'ToeBase'];
        const pos=V().setFromMatrixPosition(toe);
        rig.place(name+'ToeBase',pos,foot.clone().multiply(flex));
      }
      contact.applyQuaternion(foot).add(ankle).applyMatrix4(turn)
        .applyQuaternion(cam.quaternion).add(cam.position);
    }
    if(!face)for(const key of this.lowerKeys)rig.matrices[key].premultiply(turn);
  }
  hands(side,p,dt,amount,cam,face=surface(p)){
    const {s,arm,name}=side;
    const rig=this.rig,v=p.vault;
    const wall=face?.side===s;
    const nearWall=face?.climbing;
    const sideBrace=wall||face?.release?.side===s;
    const onEdge=v&&(!v.short||s===v.side);
    const active=!!(wall||onEdge||nearWall);
    const plant=v?.short&&v.grade==='perfect'?54:27;
    side.press=follow(side.press,active?1:0,active?plant:15,dt);
    const rise=p.ground?0:clamp(Math.abs(p.vy)*.088)*.65;
    const hold=side.press;
    const u=onEdge?smooth(0,1,(v.time-v.rising)/(v.dur-v.rising)):0;
    const weight=sideBrace?0:this.runWeight*(1-hold);
    arm.visible=!face&&(hold>.015||weight>.01||rise>.15);
    if(!face&&!arm.visible)return;
    const margin=face?1:clamp(cam.aspect/.94,.46,1);
    const pos=V(s*.316,-.625+.238*rise,-.208-.215*rise);
    const turn=V(.53,s*.36,-s*1.18);
    const elbow=V(s*.31,-.6,-.048);
    if(wall){
      const glide=clamp((p.time-p.wall.at)/.233);
      const move=Math.sin(p.stepPhase*.57)*amount;
      const y=Math.min(-.125-.124*glide+move*.026,Math.max(-.55,face.top-.095));
      const palm=rig.model.fit.wall;
      side.anchor=V(s*(face.gap-palm),y,-.348+glide*.064);
      side.turn=V(.41-.28*glide,s*.015,s*1.57);
    }else if(nearWall){
      // Half a cycle apart. The free hand peels off the wall, reaches up
      // and plants while the other travels down relative to the eyes.
      const phase=(p.climbPhase+(s>0?.5:0))%1;
      let lift=smooth(0,.42,phase)-smooth(.42,1,phase);
      let peel=Math.sin(Math.PI*clamp(phase/.42));
      const slip=p.scramble?.slip;
      if(slip!=null){
        // Brace both palms, let them drift up relative to the falling body,
        // then peel the fingers away just before losing contact.
        const brace=smooth(0,.54,slip);
        const release=p.scramble.held?0:smooth(.76+s*.045,1,slip);
        const drift=p.scramble.held?.027*Math.sin(p.wallTime*3.2+s*1.4):0;
        const grip=.59+s*.115+.24*smooth(.26,.96,slip)+drift;
        lift+=(grip-lift)*brace-.12*release;
        peel=peel*(1-brace)+.59*release;
      }
      const y=Math.min(-.243+.27*lift,face.top-.035);
      const palm=rig.model.fit.climb;
      side.anchor=V(s*(.213-.043*lift+.022*peel),y,-face.gap+palm+.083*peel);
      side.turn=V(1.585-.23*peel,s*(.14-.27*peel),s*(.05+.19*peel));
    }else if(onEdge){
      const y=clamp(face.top+.042,-.57,-.115);
      const target=V(s*(.195+.068*u),y,clamp(-face.gap-.044,-.41,.17));
      const rotation=V(.15-.67*u,s*(.127+.27*u),s*.124);
      if(v.rising&&side.anchor){
        const blend=1-Math.exp(-32*dt);
        side.anchor.lerp(target,blend);
        side.turn.lerp(rotation,blend);
      }else{
        side.anchor=target;
        side.turn=rotation;
      }
    }
    if(side.anchor){
      if(wall||nearWall||face?.release){
        // Bring the palm up from inside the capsule with open fingers.
        pos.set(s*(sideBrace ? .154 : .224),-.52,-.064);
        turn.copy(side.turn);
        turn.x-=.24;
      }
      pos.lerp(side.anchor,hold);
      turn.lerp(side.turn,hold);
    }
    pos.x*=margin;elbow.x*=margin;
    if(this.slider>.01&&!active)pos.y-=this.slider*.7;
    if(weight<1){
      const wrist=rotation(turn.x,turn.y,turn.z);
      const across=X.clone().applyQuaternion(wrist);
      const shoulder=V((face ? .184 : .206)*s*margin,-.194,face ? .125 : .107);
      if(face){
        bendArm(rig,name,shoulder,elbow,pos,s,sideBrace);
        rig.child(name+'Shoulder','Spine2');
      }else{
        elbow.sub(pos).setLength(rig.axes[name+'ForeArm'].length).add(pos);
        rig.place(name+'Shoulder',shoulder,Q());
      }
      rig.span(name+'Arm',shoulder,elbow,across);
      rig.span(name+'ForeArm',elbow,pos,across);
      const hand=wrist.multiply(rotation(.084,s*Math.PI/2,0,'XYZ'));
      rig.hand(name,s,pos,hand,active?0:.72*(1-hold),active?1:hold);
    }
    // The FBX's head joint lies at the base of the skull. Position its
    // arm swing relative to the eyes, independently of camera shake.
    if(weight){
      const offset=face?V(0,-.065,.117):V(s*(.012-.143*(1-margin)),-.109-.066*(1-amount),-.029);
      offset.sub(rig.tracks.Head.position);
      for(const key of side.armKeys)rig.blend(key,weight,offset);
    }
  }
  // Item poses supply the wrist constraint in eye space. Solve this arm
  // after the wall frame so a run-cycle sample cannot pull the hand off it.
  holdItem(item,face){
    const right=this.sides[1],rig=this.rig;
    right.arm.visible=!face&&item.visible;
    if(!item.visible)return;
    const {wrist,rotation,grip,reach}=item;
    const shoulder=face?V().setFromMatrixPosition(rig.matrices.RightArm):
      V(.206,-.194,.061-.122*reach);
    const elbow=V(),target=wrist.clone();
    bendArm(rig,'Right',shoulder,elbow,target,1,false);
    const roll=V(0,0,1).applyQuaternion(rotation);
    if(!face)rig.place('RightShoulder',shoulder,Q());
    rig.span('RightArm',shoulder,elbow,roll);
    rig.span('RightForeArm',elbow,wrist,roll);
    rig.hand('Right',1,wrist,rotation,grip);
  }
  reset(){
    this.running=this.slider=this.runWeight=0;
    this.lastFace=null;
    for(const set of this.sides){set.press=0;set.anchor=null;set.drop=set.gradeX=set.gradeZ=0}
  }
  prepare(cam,p,dt,settings,rain,item=null){
    for(const side of this.sides)side.contact.y=-999;
    const {camera}=this;
    camera.fov=cam.fov;camera.aspect=cam.aspect;camera.updateProjectionMatrix();
    if(!settings.limbs||(p.respawning>0&&p.plungeAt==null)){
      this.reset();
      this.attached.visible=this.lower.visible=false;
      for(const side of this.sides)side.arm.visible=false;
      return !!item;
    }
    const slide=p.slide>0?1:p.slideJump?1-smooth(.16,.38,p.jumpAge):0;
    this.slider=follow(this.slider,slide,slide>this.slider?18:39,dt);
    let face=p.mount?null:surface(p);
    const old=this.lastFace;
    // Let the palms peel away in their old wall frame on a kick. Never
    // transplant a held pose straight onto the player's new line of sight.
    if(!p.mount&&!face&&old&&!p.ground){
      const release=old.release||{yaw:old.yaw,side:old.side,age:0};
      release.age+=dt;
      const t=smooth(.035,.14,release.age),angle=p.yaw-release.yaw;
      if(t<1)face={release,yaw:release.yaw+t*Math.atan2(Math.sin(angle),Math.cos(angle))};
    }
    if(old&&!face?.release&&(!face||old.side!==face.side)){
      for(const side of this.sides){side.press=0;side.anchor=null}
    }
    if(face){
      const inverse=cam.quaternion.clone().invert();
      const origin=V(p.x,p.y+p.eye,-p.z).sub(cam.position).applyQuaternion(inverse);
      face.turn=new THREE.Matrix4().makeRotationFromQuaternion(inverse.multiply(rotation(0,-face.yaw,0)))
        .setPosition(origin);
    }
    this.lastFace=face;
    const run=p.wall?1:p.ground&&!p.low&&!face?clamp(p.speed/8.6):0;
    this.running=follow(this.running,run,run>this.running?20:25,dt);
    this.runWeight=p.scramble||p.vault?0:smooth(.032,.945,this.running)*(1-this.slider);
    if(this.runWeight>0)this.rig.sample(gaitPhase(p));
    this.attached.visible=!!face;
    this.lower.visible=!p.mount&&!face&&(this.slider>.028||p.pitch<-.38);
    this.brightness(p,rain,cam,dt);
    if(this.lower.visible||face)this.legs(p,cam,settings.motion,face);
    for(const side of this.sides){
      if(p.mount||item&&side.s===1&&!face)side.arm.visible=false;
      else this.hands(side,p,dt,settings.motion,cam,face);
    }
    if(face)for(const key of this.rig.names)this.rig.matrices[key].premultiply(face.turn);
    if(item)this.holdItem(item,face);
    return !!face||this.lower.visible||this.sides.some(x=>x.arm.visible);
  }
  draw(renderer){
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(this.scene,this.camera);
    renderer.autoClear=auto;
  }
}
