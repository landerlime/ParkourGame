import {selectLevel,useSceneInput} from './level.js';
import {makeNoise} from './geometry.js';
import {bakeLight} from './lighting.js';
import {packTiles} from './nearby.js';

// The original city has its own road and skyline meshers. Its concrete
// shader samples the light volume directly, without a per-face atlas.
async function sceneryFor(id){
  if(id==='city'){
    const [{track},{city}]=await Promise.all([import('./track.js'),import('./city.js')]);
    return (add,point)=>{
      track(add,point);
      city((batch,name)=>add(batch,'City '+name));
      return {};
    };
  }
  const {prepareScenery,scenery}=await import('./maps/scenery.js');
  await prepareScenery(id);
  return scenery;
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
    for(const [,array] of raw.attributes)keep(array);
    keep(raw.index);
    return raw;
  }
  const scenery=await sceneryFor(id);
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
    if(atlas)result.atlas=keep(atlas.image.data);
    result.fixtures=fixtures;
    if(glyphs)result.glyphs=new Map(glyphs);
    if(water)result.water=mesh(water,'Tide');
    scene.layouts.push(result);
  }
  scene.bytes=buffers.reduce((sum,b)=>sum+b.byteLength,0);
  return {scene,buffers};
}
