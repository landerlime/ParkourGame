import {BufferAttribute,DynamicDrawUsage,Frustum,Matrix4,Sphere,Vector3} from 'three';

// Static fixtures are authored in runs (individual drains, ladders, etc.).
// Cull small consecutive batches without changing coplanar draw order, or
// issuing one draw per object. Both cameras use the same compact index list.
export class FixtureCulling {
  constructor(geometry,ranges){
    this.geometry=geometry;
    const source=geometry.index.array;
    this.batches=ranges.map(({start,count,center,radius})=>({
      indices:source.subarray(start,start+count),
      bounds:new Sphere(new Vector3(...center),radius),visible:true
    }));
    // The initial sun pass still sees every fixture. Never mutate the cached bake.
    geometry.setIndex(new BufferAttribute(source.slice(),1).setUsage(DynamicDrawUsage));
    this.main=new Frustum();
    this.mirror=new Frustum();
    this.matrix=new Matrix4();
  }
  update(camera,mirrorVP){
    this.main.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    this.mirror.setFromProjectionMatrix(mirrorVP);
    let changed=false;
    for(const batch of this.batches){
      const visible=this.main.intersectsSphere(batch.bounds)||this.mirror.intersectsSphere(batch.bounds);
      if(batch.visible!==visible){
        batch.visible=visible;
        changed=true;
      }
    }
    if(!changed)return;
    const {index}=this.geometry;
    let count=0;
    for(const {visible,indices} of this.batches){
      if(!visible)continue;
      index.array.set(indices,count);
      count+=indices.length;
    }
    this.geometry.setDrawRange(0,count);
    if(count){
      index.clearUpdateRanges();
      index.addUpdateRange(0,count);
      index.needsUpdate=true;
    }
  }
}
