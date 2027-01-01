import {Box3,Sphere,Vector3} from 'three';
import {selectLevel,useSceneInput} from './level.js';
import {makeNoise} from './geometry.js';
import {bakeLight} from './lighting.js';
import {packTiles} from './nearby.js';

// Preserve index order within each mesh, including the campus regions.
// Runs on the pier follow individual objects. Elsewhere the scenery also
// contains large procedural batches, split every 192 triangles.
const chunkSize=192*3;
function fixtureRanges(raw,id,starts,region){
  const box=new Box3(),sphere=new Sphere(),point=new Vector3(),ranges=[];
  const {index,attributes}=raw;
  const array=key=>attributes.find(([name])=>name===key)[1];
  const position=array('position'),tone=array('tone'),uv=array('uv');
  const first=region?.start??0,limit=first+(region?.count??index.length);
  const rotor=id==='nap'?31:id==='summer'?45:-1;
  let start=first;
  for(let i=1;start<limit;i++){
    const end=starts?(starts[i]??limit):Math.min(start+chunkSize,limit);
    if(start===end)continue;
    box.makeEmpty();
    let padding=starts ? .01 : 1;
    for(let j=start;j<end;j++){
      const v=index[j];
      box.expandByPoint(point.fromArray(position,v*3));
      // The vertex shader can swing a rotor to the opposite side of its pivot.
      if(tone[v*4+3]===rotor)padding=Math.max(padding,2*Math.hypot(uv[v*2],uv[v*2+1]));
    }
    box.getBoundingSphere(sphere);
    ranges.push({start:start-first,count:end-start,center:sphere.center.toArray(),radius:sphere.radius+padding});
    start=end;
  }
  return ranges;
}

// Prepare the typed arrays and bounding spheres off the rendering thread.
// No GPU objects cross the worker boundary and no vertex data is copied back.
export async function bakeScene({map,layouts,noise,near},progress,local=false){
  const {id}=map,indoor=id==='loop'||id==='backrooms'||id==='shift';
  const buffers=[];
  function keep(array){
    buffers.push(array.buffer);
    return array;
  }
  function mesh(batch,name){
    const g=batch.geometry(),{center,radius}=g.boundingSphere;
    const attributes=Object.entries(g.attributes).map(([key,a])=>[key,a.array,a.itemSize]);
    const raw={name,attributes,index:g.index.array,center:center.toArray(),radius};
    // The long campus sightlines use 84 m regions, with 28 m tiles
    // sharing the same buffers for the shortest draw distance.
    if(id==='nap'&&name==='Fixtures')packTiles(raw,3);
    else if(near)packTiles(raw);
    if(raw.regions){
      for(const region of raw.regions){
        if(region.count>2*chunkSize)region.fixtureRanges=fixtureRanges(raw,id,null,region);
      }
    }else if(batch.itemStarts||name==='Fixtures'&&(id==='summer'||id==='mall')){
      raw.fixtureRanges=raw.tiles??fixtureRanges(raw,id,batch.itemStarts);
    }
    for(const [,array] of raw.attributes)keep(array);
    keep(raw.index);
    return raw;
  }
  const {prepareScenery,scenery}=await import('./maps/scenery.js');
  await prepareScenery(id);
  const scene={layouts:[]};
  for(const [phase,layout] of layouts.entries()){
    if(local)selectLevel(id,phase);
    else useSceneInput(map,layout);
    if(!phase){
      await progress('正在计算光照',.3);
      if(noise)scene.noise=keep(makeNoise().image.data);
      if(!indoor)scene.light=keep(bakeLight().image.data);
    }
    await progress('正在搭建场景',.52+.23*phase/layouts.length);
    const meshes=[],lamps=[];
    const put=(b,name)=>meshes.push(mesh(b,name));
    const point=(...p)=>lamps.push(p);
    const result={meshes,lamps};
    const {atlas,water,fixtures,glyphs}=scenery(put,point);
    result.atlas=keep(atlas.image.data);
    result.fixtures=fixtures;
    if(glyphs)result.glyphs=new Map(glyphs);
    if(water)result.water=mesh(water,'Tide');
    scene.layouts.push(result);
  }
  scene.bytes=buffers.reduce((sum,b)=>sum+b.byteLength,0);
  return {scene,buffers};
}
