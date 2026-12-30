// Permanent Toy board order, independent of menu order and translated names.
// A route change incompatible with courseKey() also needs a new scoreNote ID.
// Existing Toy scores survive note changes, so migrate the affected boards too.
export const RANK_MAPS=Object.freeze([
  'strand','mall','summer','nap','station','shift','dusk','monument'
]);

export function boardFor(mapId){
  const i=RANK_MAPS.indexOf(mapId);
  return i>=0&&i<4?i+1:5;
}

// Toy keeps the highest score. Its minimum is below every valid finish
// (-1,999,999 or higher), even if another device finishes during entry.
export const ENTRY_SCORE=-16_777_216;

// Rank is one-based and includes the runner. Only those strictly behind
// them count, including entrants who haven't finished yet.
export function passedPercent(rank,total){
  if(!Number.isSafeInteger(total)||!Number.isSafeInteger(rank)||rank<1||rank>total)return null;
  const tenths=Math.round((total-rank)/total*1000);
  if(tenths===1000)return '>99.9%';
  if(!tenths&&rank<total)return '<0.1%';
  return tenths/10+'%';
}

// t1 stores integer physics ticks (120 Hz). Eight completed courses can earn
// at most 15,999,992 points, below Toy's integer ceiling of 16,777,215.
const format='t1',credit=2_000_000;
const valid=ticks=>Number.isInteger(ticks)&&ticks>0&&ticks<credit;

export function mergeTimes(...sources){
  const best={};
  for(const id of RANK_MAPS){
    for(const times of sources){
      if(!times||!Object.prototype.hasOwnProperty.call(times,id))continue;
      const ticks=times[id];
      if(valid(ticks)&&ticks<(best[id]??Infinity))best[id]=ticks;
    }
  }
  return best;
}

export function encodeTimes(times){
  const fields=[format];
  for(const [id,ticks] of Object.entries(mergeTimes(times)))fields.push(id+':'+ticks);
  return fields.join('|');
}

export function decodeTimes(note){
  if(typeof note!=='string'||note.length>200)return {};
  const [version,...fields]=note.split('|');
  if(version!==format)return {};
  const times={};
  for(const field of fields){
    const pair=/^([a-z0-9_-]+):([1-9]\d{0,6})$/.exec(field);
    if(!pair||!RANK_MAPS.includes(pair[1]))continue;
    const id=pair[1],ticks=Number(pair[2]);
    if(valid(ticks)&&ticks<(times[id]??Infinity))times[id]=ticks;
  }
  return times;
}

export function scoreFor(board,times){
  if(!Number.isInteger(board)||board<1||board>5)return null;
  const best=mergeTimes(times);
  if(board<5){
    const ticks=best[RANK_MAPS[board-1]];
    return ticks?-ticks:null;
  }
  let total=0;
  for(const ticks of Object.values(best))total+=credit-ticks;
  return total||null;
}
