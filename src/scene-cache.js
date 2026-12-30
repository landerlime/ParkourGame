import {sceneInput,selectLevel} from './level.js';

// Keep the expensive bakes, not a WebGL scene and its shadow targets per map.
// Layouts, downloaded modules and media have independent caches.
export class SceneCache {
  constructor(limit){
    this.limit=limit;
    this.entries=new Map();
    this.bytes=0;
  }
  take(id){
    const scene=this.entries.get(id);
    if(scene){
      this.entries.delete(id);
      this.bytes-=scene.bytes;
    }
    return scene;
  }
  store(id,scene){
    this.take(id);
    if(scene.bytes>this.limit)return;
    while(this.bytes+scene.bytes>this.limit)this.take(this.entries.keys().next().value);
    this.entries.set(id,scene);
    this.bytes+=scene.bytes;
  }
}

let worker,unavailable=false;
function startWorker(){
  if(__WEB__)return new Worker(document.getElementById('game').dataset.worker,{type:'module'});
  const url=URL.createObjectURL(new Blob([__BAKER__],{type:'text/javascript'}));
  try{return new Worker(url)}finally{URL.revokeObjectURL(url)}
}
async function bake(input,progress){
  // Some embedded players block workers. Use the same mesher locally,
  // yielding at each stage, and restore the first lap even after a failure.
  if(!unavailable){
    try{worker??=startWorker()}catch{unavailable=true}
    if(worker){
      const scene=await new Promise((resolve,reject)=>{
        worker.onmessage=({data})=>{
          if(data.error)reject(Error(data.error));
          else if(data.scene)resolve(data.scene);
          else progress(data.label,data.fraction);
        };
        worker.onerror=worker.onmessageerror=e=>{
          e.preventDefault();
          worker.terminate();worker=null;unavailable=true;
          resolve(null);
        };
        worker.postMessage(input);
      });
      if(scene)return scene;
    }
  }
  const {bakeScene}=await import('./bake.js');
  try{
    const result=await bakeScene(input,async(...stage)=>{
      progress(...stage);
      await new Promise(requestAnimationFrame);
    },true);
    return result.scene;
  }finally{selectLevel(input.map.id)}
}

export async function prepareScene(id,cache,noise,progress,near=false){
  const cached=cache.take(id);
  if(cached){
    selectLevel(id);
    progress('正在还原场景',.74);
    return cached;
  }
  return bake({...sceneInput(id),noise,near},progress);
}
