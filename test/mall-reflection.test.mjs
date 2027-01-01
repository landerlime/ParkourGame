import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,PerspectiveCamera,Vector3,Vector4} from 'three';
import {bakeScene} from '../src/bake.js';
import {sceneInput,selectLevel} from '../src/level.js';
import {mallReflectionRect} from '../src/mall-reflection.js';

function reflected(camera,plane){
  camera.updateMatrixWorld();
  const mirror=new PerspectiveCamera(),dir=camera.getWorldDirection(new Vector3());
  mirror.position.copy(camera.position);
  mirror.position.y=2*plane-camera.position.y;
  mirror.up.applyQuaternion(camera.quaternion);
  mirror.up.y*=-1;
  dir.y*=-1;
  mirror.lookAt(dir.add(mirror.position));
  mirror.updateMatrixWorld();
  return new Matrix4().multiplyMatrices(camera.projectionMatrix,mirror.matrixWorldInverse);
}

test('the mall scissor clips the starting hall and rejects a view above the floor',()=>{
  selectLevel('mall');
  const cam=new PerspectiveCamera(72,768/353,.054,1850),out=new Vector4();
  cam.position.set(0,1.6,0);
  cam.rotation.set(0,-Math.PI,0,'YXZ');
  const update=()=>mallReflectionRect(cam,reflected(cam,0),0,768,353,out);
  assert.equal(update(),out);
  assert.ok(out.w>0&&out.w<220);
  cam.rotation.x=1.1;
  assert.deepEqual(update().toArray(),[0,0,0,0]);
  cam.rotation.x=-1.3;
  assert.deepEqual(update().toArray(),[0,0,768,353]);
  cam.position.y=51;
  assert.deepEqual(update().toArray(),[0,0,0,0]);
});

test('mirror scissor contains all three filtered taps on the baked mall floors',async()=>{
  const {scene}=await bakeScene(sceneInput('mall'),()=>{},true);
  const planes=new Set(),out=new Vector4(),point=new Vector3();
  for(const raw of scene.layouts[0].meshes){
    const {position,normal,tone}=Object.fromEntries(raw.attributes);
    for(let i=0;i<raw.index.length;i+=3){
      const first=raw.index[i],kind=tone[4*first+3],plane=position[3*first+1];
      if((kind!==56&&kind!==57)||normal[3*first+1]<=.98||![0,12,14,18].includes(plane))continue;
      planes.add(plane);
      const [a,b,c]=Array.from(raw.index.subarray(i,i+3),v=>new Vector3().fromArray(position,v*3));
      const center=a.clone().add(b).add(c).multiplyScalar(1/3);
      for(const [width,height,rise,pitch,roll] of [[768,353,1.6,-.2,.16],[237,512,3,-1.3,-.17],[512,235,.041,-.05,0]]){
        const cam=new PerspectiveCamera(78,width/height,.054,1500);
        cam.position.copy(center);
        cam.position.y+=rise;
        cam.rotation.set(pitch,-.6,roll,'YXZ');
        const vp=reflected(cam,plane);
        mallReflectionRect(cam,vp,plane,width,height,out);
        assert.ok(out.x>=0&&out.y>=0&&out.x+out.z<=width&&out.y+out.w<=height);
        for(let j=0;j<=12;j++)for(let k=0;k<=12-j;k++){
          point.copy(a).multiplyScalar(j/12).addScaledVector(b,k/12).addScaledVector(c,(12-j-k)/12);
          const screen=point.clone().project(cam);
          if(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))>1)continue;
          point.applyMatrix4(vp);
          const u=.5+.5*point.x,v=.5+.5*point.y;
          // Grain offsets extend by .003 and .007. Plaster ranges from
          // -.638 to .362, then the outer taps add .0009 and .0065.
          const du=.003+.0009,dv=.007+.0065;
          assert.ok(out.x<=Math.max(0,Math.floor(width*(u-du)-.5)));
          assert.ok(out.y<=Math.max(0,Math.floor(height*(v-dv-.638*.04)-.5)));
          assert.ok(out.x+out.z>=Math.min(width,Math.ceil(width*(u+du)+.5)));
          assert.ok(out.y+out.w>=Math.min(height,Math.ceil(height*(v+dv+.362*.04)+.5)));
        }
      }
    }
  }
  assert.deepEqual(planes,new Set([0,12,14,18]));
});
