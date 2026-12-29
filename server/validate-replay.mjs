import {inflateRawSync} from 'node:zlib';
import {chapters} from '../src/maps/catalog.js';
import {DT} from '../src/physics.js';
import {MAX_TICKS} from '../src/replay-codec.js';
import {courseKey,validateFinish} from '../src/replay.js';

// Each installation in 蝉鸣 pauses the race clock for a fixed number of
// physics steps. Bind the expansion budget to the approved run's duration.
function recordingTicks(map,scoreTicks){
  return scoreTicks+(map.pinwheels?map.pinwheels.length*Math.ceil(map.fitting.duration/DT):0);
}

export function isValidScore(score){
  if(!score||typeof score!=='object'||Array.isArray(score))return false;
  const {mapId,course,scoreTicks}=score;
  if(typeof mapId!=='string'||!Object.hasOwn(chapters,mapId))return false;
  const map=chapters[mapId];
  return course===courseKey(map)&&Number.isSafeInteger(scoreTicks)&&scoreTicks>0&&
    recordingTicks(map,scoreTicks)<=MAX_TICKS;
}

function inflate(data,size){
  // The codec bounds size by the verified number of samples before this call.
  const {buffer,engine}=inflateRawSync(data,{maxOutputLength:size,info:true});
  if(engine.bytesWritten!==data.byteLength)throw Error('Trailing data in replay');
  return buffer;
}

// The caller supplies the authenticated, approved score. Consistent frames
// and a matching finish do not establish that the player earned that score.
export function validateReplay(bytes,score){
  if(!isValidScore(score))throw Error('Invalid replay metadata');
  const map=chapters[score.mapId];
  validateFinish(bytes,map,{
    inflate,expectedTicks:recordingTicks(map,score.scoreTicks),expectedScoreTicks:score.scoreTicks
  });
}
