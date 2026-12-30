import {MAX_BYTES} from './replay-codec.js';
import {DT} from './physics.js';

// Only the localStorage envelope uses Base64. Upload the original bytes.
function base64(bytes){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MAX_BYTES)throw Error('Invalid replay size');
  if(bytes.toBase64)return bytes.toBase64();
  let text='';
  for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(text);
}

// The replay codec verifies the packet checksum and the course on playback.
export function replayBytes(best){
  const text=best?.replay;
  if(text==null)return null;
  if(typeof text!=='string'||!text.length||text.length>4*Math.ceil(MAX_BYTES/3)||text.length%4)
    throw Error('Invalid stored replay');
  const raw=atob(text);
  if(!raw.length||raw.length>MAX_BYTES||btoa(raw)!==text)throw Error('Invalid stored replay');
  const bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}

const valid=run=>Number.isFinite(run?.time)&&run.time>0;

export class BestStore {
  constructor(storage){
    this.storage=storage;
    this.pending=new Map();
  }
  read(key){
    const memory=this.pending.get(key);
    const saved=this.storage.read(key);
    if(!valid(saved))return memory??null;
    // A different tab may have improved on our in-memory score.
    if(memory&&(memory.time<saved.time||
       memory.time===saved.time&&(memory.replay||!saved.replay)))return memory;
    this.pending.delete(key);
    return saved;
  }
  remove(key,expectedTicks){
    // Re-read after the confirmation dialogs. A faster run from another tab
    // belongs to a different confirmation, even on the same course.
    const best=this.read(key);
    if(!best||!Number.isSafeInteger(expectedTicks)||expectedTicks<1||
       Math.round(best.time/DT)!==expectedTicks)return false;
    if(!this.storage.remove(key))return false;
    this.pending.delete(key);
    return true;
  }
  save(key,result,bytes,old=this.read(key)){
    if(!valid(result))throw Error('Invalid result');
    if(old&&(old.time<result.time||old.time===result.time&&(old.replay||!bytes)))return old;
    const best={...result};
    if(bytes!=null)best.replay=base64(bytes);
    else delete best.replay;
    if(this.storage.save(key,best))this.pending.delete(key);
    else{
      // One key per course keeps the time and the recording in sync, even
      // when a quota error forces us to discard some data on disk.
      this.pending.set(key,best);
      if(!this.storage.save(key,{...best,samples:[]}))this.storage.save(key,{time:best.time});
    }
    return best;
  }
}
