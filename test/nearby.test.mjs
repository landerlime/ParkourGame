import test from 'node:test';
import assert from 'node:assert/strict';
import {packTiles,tileGeometry,Nearby} from '../src/nearby.js';
import {bakeScene} from '../src/bake.js';
import {sceneInput} from '../src/level.js';

function faces({attributes,index}){
  const values=[];
  for(let i=0;i<index.length;i+=3){
    const face=[];
    for(const id of index.subarray(i,i+3)){
      for(const [,array,size] of attributes){
        assert.ok(id*size+size<=array.length);
        face.push(...array.subarray(id*size,id*size+size));
      }
    }
    values.push(face.join(','));
  }
  return values.sort();
}

test('packing keeps shared vertices, winding and baked attributes on both sides of tile edges',()=>{
  const raw={name:'Fixtures',index:new Uint16Array([0,1,2,0,3,1,0,4,1,1,2,0]),attributes:[
    ['position',new Float32Array([28,1,-5,28,5,-5,25,1,-4,32,1,-5,151,2,-5]),3],
    ['uv',new Float32Array([0,1,.2,.5,.2,1,.9,.7,0,.3]),2]
  ]};
  const full=faces(raw);
  assert.equal(packTiles(raw),5*4*4);
  assert.equal(packTiles(raw),0);
  assert.equal(raw.tiles.length,3);
  assert.deepEqual(faces(raw),full);
  const parts=raw.tiles.map(tile=>tileGeometry(raw,tile));
  assert.deepEqual(parts.flatMap(faces).sort(),full);
  assert.ok(parts.every(p=>p.attributes[0][1].buffer===raw.attributes[0][1].buffer));
  assert.ok(parts.every(p=>p.attributes[0][1].length<raw.attributes[0][1].length));
});

test('moving, backing up and teleporting only create nearby buffers and retire the old ones',()=>{
  const raw={name:'Fixtures',attributes:[['position',new Float32Array([
    0,0,0, 0,1,0, 0,1,1, 150,0,0, 150,1,0, 150,1,1
  ]),3]],index:new Uint16Array([0,1,2,3,4,5])};
  packTiles(raw);
  let created=0,disposed=0,removed=0;
  const nearby=new Nearby([raw],part=>{
    created++;
    return {part,visible:true,geometry:{dispose(){disposed++}},removeFromParent(){removed++}};
  });
  const move=x=>nearby.update({x,z:0});
  const [a,b]=nearby.tiles;
  move(0);
  assert.equal(a.mesh.part.center[0],0);
  assert.equal(b.mesh,null);
  move(60);assert.equal(a.mesh.visible,true);
  move(61);assert.equal(a.mesh.visible,false);
  move(74);assert.equal(a.mesh.visible,false);
  move(60);assert.equal(a.mesh.visible,true);
  assert.equal(created,1);
  move(75);assert.equal(a.mesh,null);
  assert.equal(disposed,1);
  move(150);assert.equal(a.mesh,null);
  assert.equal(b.mesh.part.center[0],150);
  move(0);assert.equal(b.mesh,null);
  assert.deepEqual([created,disposed,removed],[3,2,2]);
});

test('a mobile worker bake transfers only the packed arrays and keeps interactive pinwheels intact',async()=>{
  const {scene,buffers}=await bakeScene({...sceneInput('summer'),near:true},()=>{},true);
  assert.equal(scene.bytes,buffers.reduce((total,b)=>total+b.byteLength,0));
  const copy=structuredClone(scene,{transfer:buffers});
  assert.ok(buffers.every(b=>b.byteLength===0));
  const {meshes}=copy.layouts[0];
  const toys=meshes.filter(m=>m.name.startsWith('Windmill '));
  assert.equal(toys.length,5);
  assert.ok(toys.every(m=>!m.tiles));
  const props=meshes.find(m=>m.name==='Fixtures');
  assert.ok(props.tiles.length>10);
  let count=0,near=0;
  const nearby=new Nearby([props],part=>{
    near+=part.index.length;
    return {visible:true};
  });
  nearby.update({x:0,z:0});
  for(const tile of props.tiles){
    const part=tileGeometry(props,tile);
    for(let i=0;i<tile.count;i++)assert.equal(part.index[i]+tile.first,props.index[i+tile.start]);
    count+=tile.count;
  }
  assert.equal(count,props.index.length);
  assert.ok(near>0&&near<count/2);
});

test('午睡远景分区与近景分块共用顶点，切换画质不漏面且包围球覆盖所有模型',async()=>{
  const {scene,buffers}=await bakeScene(sceneInput('nap'),()=>{},true);
  const {meshes}=structuredClone(scene,{transfer:buffers}).layouts[0];
  const props=meshes.find(m=>m.name==='Fixtures');
  assert.ok(meshes.reduce((sum,m)=>sum+m.index.length/3,0)<90000);
  assert.ok(props.regions.length>1&&props.regions.length<props.tiles.length);
  assert.equal(packTiles(props),0);
  const positions=props.attributes.find(([name])=>name==='position')[1];
  for(const ranges of [props.regions,props.tiles]){
    let offset=0;
    for(const range of ranges){
      const part=tileGeometry(props,range);
      const coords=part.attributes.find(([name])=>name==='position')[1];
      assert.equal(coords.buffer,positions.buffer);
      assert.equal(range.start,offset);
      const [x,y,z]=part.center;
      for(let i=0;i<coords.length;i+=3){
        assert.ok(Math.hypot(coords[i]-x,coords[i+1]-y,coords[i+2]-z)<=part.radius);
      }
      for(const index of part.index){
        assert.ok(index*3<coords.length);
        assert.equal(index+range.first,props.index[offset++]);
      }
    }
    assert.equal(offset,props.index.length);
  }
});
