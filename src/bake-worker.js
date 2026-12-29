import {bakeScene} from './bake.js';

self.onmessage=async({data})=>{
  try{
    const {scene,buffers}=await bakeScene(data,(label,fraction)=>self.postMessage({label,fraction}));
    self.postMessage({scene},buffers);
  }catch(error){
    self.postMessage({error:error.message||String(error)});
  }
};
