import assert from 'node:assert/strict';
import {Batch} from '../src/geometry.js';
import {surroundings} from '../src/maps/surroundings.js';
import {relics} from '../src/maps/relics.js';
import {Box3,Triangle,Vector3} from 'three';

// Decorative meshes are drawn separately from the physics hull. Test that
// the moving eye never passes through a facade, prop or sign along the run.
export function sightline(){
  const b=new Batch(),batches=[b],lamp={lights:[],contact(){}},noop=()=>{};
  surroundings(b,lamp,noop);
  relics(b,lamp,noop,words=>batches.push(words));
  const cell=(x,z)=>Math.floor(x/4)*1000+Math.floor(z/4);
  const bins=new Map();
  for(const {p,idx} of batches){
    const v=i=>new Vector3(p[i*3],p[i*3+1],-p[i*3+2]);
    const box=new Box3();
    for(let i=0;i<idx.length;i+=3){
      const tri=new Triangle(v(idx[i]),v(idx[i+1]),v(idx[i+2]));
      box.setFromPoints([tri.a,tri.b,tri.c]).expandByScalar(.08);
      for(let x=Math.floor(box.min.x/4);x<=Math.floor(box.max.x/4);x++)
        for(let z=Math.floor(box.min.z/4);z<=Math.floor(box.max.z/4);z++){
          const id=x*1000+z;
          if(!bins.has(id))bins.set(id,[]);
          bins.get(id).push(tri);
        }
    }
  }
  const point=new Vector3(),q=new Vector3();
  return p=>{
    point.set(p.x,p.y+p.eye+p.raise+.75*(p.cameraLift-.145*p.lean),p.z);
    for(const tri of bins.get(cell(p.x,p.z))||[]){
      if(tri.closestPointToPoint(point,q).distanceToSquared(point)<.055**2)
        assert.fail('装饰穿过镜头 '+[p.cp,point.toArray(),tri.a.toArray()]);
    }
  };
}
