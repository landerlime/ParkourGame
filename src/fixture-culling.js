import {BufferAttribute,DynamicDrawUsage,Frustum,Matrix4,Sphere,Vector3} from 'three';

// Static fixtures are authored in runs (individual drains, ladders, etc.).
// Cull small consecutive batches without changing coplanar draw order, or
// issuing one draw per object. Both cameras use the same compact index list.
export class FixtureCulling {
  constructor(geometry,ranges){
    this.groups=[];
    this.main=new Frustum();
    this.mirror=new Frustum();
    this.matrix=new Matrix4();
    this.add(geometry,ranges);
  }
  add(geometry,ranges){
    const source=geometry.index.array;
    const batches=ranges.map(({start,count,center,radius})=>({
      indices:source.subarray(start,start+count),
      bounds:new Sphere(new Vector3(...center),radius),visible:true
    }));
    // The initial sun pass still sees every fixture. Never mutate the cached bake.
    geometry.setIndex(new BufferAttribute(source.slice(),1).setUsage(DynamicDrawUsage));
    this.groups.push({geometry,batches});
  }
  update(camera,mirrorVP){
    this.main.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const mirror=mirrorVP?this.mirror.setFromProjectionMatrix(mirrorVP):null;
    for(const {geometry,batches} of this.groups){
      const bounds=geometry.boundingSphere;
      if(bounds&&!this.main.intersectsSphere(bounds)&&!mirror?.intersectsSphere(bounds))continue;
      this.compact(geometry,batches,mirror);
    }
  }
  compact(geometry,batches,mirror){
    const {index}=geometry;
    let count=0,dirty=-1;
    for(const batch of batches){
      const visible=this.main.intersectsSphere(batch.bounds)||(mirror!==null&&mirror.intersectsSphere(batch.bounds));
      if(batch.visible!==visible){
        batch.visible=visible;
        if(dirty<0)dirty=count;
      }
      if(!visible)continue;
      // Until the first change the compacted prefix is already in place.
      if(dirty>=0)index.array.set(batch.indices,count);
      count+=batch.indices.length;
    }
    if(dirty<0)return;
    geometry.setDrawRange(0,count);
    if(count>dirty){
      // Preserve a pending update if the last pass skipped this mesh.
      if(index.updateRanges.length)dirty=Math.min(dirty,index.updateRanges[0].start);
      index.clearUpdateRanges();
      index.addUpdateRange(dirty,count-dirty);
      index.needsUpdate=true;
    }
  }
}
