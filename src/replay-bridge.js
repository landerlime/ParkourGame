import {chapter} from './level.js';
import {DT} from './physics.js';
import {courseKey,openReplay} from './replay.js';
import {replayBytes} from './replay-store.js';
import {MAX_BYTES} from './replay-codec.js';

// The host owns authentication, ranking and transport. No requests or
// transfers of the ghost, page state or player identity on the list path.
export function replayBridge(page){
  function metadata(){
    if(!page.best?.replay||page.loading)return null;
    return {mapId:chapter.id,course:courseKey(),scoreTicks:Math.round(page.best.time/DT)};
  }
  function exportBest(expected){
    const meta=metadata();
    // A rank check can finish after the player switches maps or improves.
    if(!meta||expected&&(meta.mapId!==expected.mapId||meta.course!==expected.course||
       meta.scoreTicks!==expected.scoreTicks))return null;
    const bytes=replayBytes(page.best);
    openReplay(bytes,meta.course,meta.scoreTicks*DT);
    return {...meta,bytes};
  }
  function play({mapId,course,scoreTicks,bytes,rank}){
    if(!page.inMenu()||mapId!==chapter.id||course!==courseKey())throw Error('请先选中对应地图');
    if(!Number.isInteger(scoreTicks)||scoreTicks<1||![1,2,3].includes(rank))throw Error('无效的排行榜记录');
    const track=openReplay(bytes,course,scoreTicks*DT);
    page.watch(track,rank);
  }
  return Object.freeze({metadata,exportBest,play,maxBytes:MAX_BYTES});
}
