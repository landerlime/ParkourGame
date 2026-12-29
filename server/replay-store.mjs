import {DatabaseSync} from 'node:sqlite';
import {chapters} from '../src/maps/catalog.js';
import {courseKey} from '../src/replay.js';
import {MAX_BYTES} from '../src/replay-codec.js';
import {isValidScore} from './validate-replay.mjs';

const courses=new Map(Object.values(chapters).map(map=>[map.id,courseKey(map)]));
const valid=(playerId,meta)=>typeof playerId==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(playerId)&&isValidScore(meta);
const key=(playerId,meta)=>[playerId,meta.mapId,meta.course,meta.scoreTicks];

export function createReplayStore(filename){
  const db=new DatabaseSync(filename,{timeout:250});
  db.exec(`CREATE TABLE IF NOT EXISTS replay_best(
    arrival INTEGER PRIMARY KEY,
    playerId TEXT NOT NULL, mapId TEXT NOT NULL, course TEXT NOT NULL,
    scoreTicks INTEGER NOT NULL, bytes BLOB,
    UNIQUE(mapId,course,playerId)
  ) STRICT`);
  // A removed route or changed course key invalidates its old uploads.
  const versions=[...courses];
  db.prepare(`DELETE FROM replay_best WHERE (mapId,course) NOT IN
    (VALUES ${versions.map(()=>'(?,?)').join(',')})`).run(...versions.flat());

  const list=db.prepare(`SELECT playerId,mapId,course,scoreTicks,bytes IS NOT NULL AS hasReplay
    FROM replay_best WHERE mapId=? AND course=? ORDER BY scoreTicks,arrival`);
  const drop=db.prepare('DELETE FROM replay_best WHERE mapId=? AND course=? AND playerId=?');
  const insert=db.prepare('INSERT OR REPLACE INTO replay_best(playerId,mapId,course,scoreTicks) VALUES(?,?,?,?)');
  const match='playerId=? AND mapId=? AND course=? AND scoreTicks=?';
  const pending=db.prepare('SELECT 1 FROM replay_best WHERE '+match+' AND bytes IS NULL');
  const store=db.prepare('UPDATE replay_best SET bytes=? WHERE '+match+' AND bytes IS NULL');
  const load=db.prepare('SELECT bytes FROM replay_best WHERE '+match);

  // Trusted ranking service only. Replacing a personal best gives the new
  // time a fresh arrival order and disconnects any previous recording.
  function recordVerified(playerId,meta){
    if(!valid(playerId,meta))return false;
    const {mapId,course,scoreTicks}=meta;
    db.exec('BEGIN IMMEDIATE');
    try{
      const rows=list.all(mapId,course);
      const previous=rows.find(r=>r.playerId===playerId);
      const accepted=scoreTicks<(previous?.scoreTicks??rows[2]?.scoreTicks??Infinity);
      if(accepted){
        if(!previous&&rows.length===3)drop.run(mapId,course,rows[2].playerId);
        insert.run(...key(playerId,meta));
      }
      db.exec('COMMIT');
      return accepted;
    }catch(error){
      if(db.isTransaction)db.exec('ROLLBACK');
      throw error;
    }
  }
  function top(mapId){
    if(!courses.has(mapId))return [];
    return list.all(mapId,courses.get(mapId)).map((row,i)=>({...row,rank:i+1,hasReplay:!!row.hasReplay}));
  }
  function eligible(playerId,meta){
    return valid(playerId,meta)&&!!pending.get(...key(playerId,meta));
  }
  // The HTTP handler validates the packet first. A single conditional write
  // rechecks the exact score and rejects duplicate or overtaken uploads.
  function commit(playerId,meta,bytes){
    if(!valid(playerId,meta)||!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MAX_BYTES)return false;
    return store.run(bytes,...key(playerId,meta)).changes===1;
  }
  function read(playerId,meta){
    return valid(playerId,meta)?load.get(...key(playerId,meta))?.bytes??null:null;
  }
  return {recordVerified,top,eligible,commit,read,close:()=>db.close()};
}
