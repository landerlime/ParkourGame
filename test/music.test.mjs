import test from 'node:test';
import assert from 'node:assert/strict';
import {maps} from '../src/maps/catalog.js';
import {Music,score} from '../src/music.js';

function rig(){
  const queue=[],voices=[],levels=[];
  const ac={
    currentTime:0,destination:{},
    decodeAudioData(bytes,ready,fail){queue.push({ready,fail})},
    createBufferSource(){
      const voice={connect(){},start(t,offset){this.offset=offset},stop(t){this.until=t}};
      voices.push(voice);
      return voice;
    },
    createGain(){return {connect(){},gain:{cancelScheduledValues(){},setTargetAtTime(v){levels.push(v)}}}}
  };
  const files=Object.fromEntries(Object.values(score).map(s=>[s.key,'QQ==']));
  function decoded(){
    const pcm=new Float32Array(9000).fill(.25);
    pcm.fill(-.5,8000);
    queue.shift().ready({duration:90,sampleRate:100,numberOfChannels:1,getChannelData:()=>pcm});
    return pcm;
  }
  return {ac,music:new Music(ac,files),voices,queue,levels,decoded};
}

test('the courses share three scores, decoded only while needed',()=>{
  assert.deepEqual(Object.keys(score).sort(),maps.filter(m=>!m.finale).map(m=>m.id).sort());
  assert.equal(new Set(Object.values(score)).size,3);
  const {music,voices,queue,decoded}=rig();
  music.set('nap',0);
  assert.equal(queue.length,0);
  music.set('nap',.45);
  music.set('nap',.45);
  music.set('mall',.45);
  music.set('summer',.45);
  assert.equal(queue.length,1);
  decoded();
  assert.equal(voices.length,0);
  assert.equal(queue.length,1);
  music.set('summer',0);
  decoded();
  assert.equal(voices.length,0);
  music.set('summer',.45);
  assert.equal(queue.length,0);
  assert.equal(voices.length,1);
  assert.equal(voices[0].loopEnd-voices[0].loopStart,score.summer.period);
});

test('restart preserves a loop, pause saves wrapped position, changing songs releases the cache',()=>{
  const {music,ac,decoded,voices,levels}=rig();
  music.set('nap',.45);
  const buf=decoded(),voice=voices[0];
  assert.ok(voice.loop);
  assert.ok(buf[Math.round(voice.loopEnd*100)-1]>.19);
  ac.currentTime=score.nap.period+1.5;
  music.set('nap',.45);
  assert.equal(voices.length,1);
  music.duck();
  assert.ok(levels.at(-2)<levels.at(-1));
  music.set('nap',0);
  assert.equal(levels.at(-1),0);
  assert.ok(voice.until>ac.currentTime);
  ac.currentTime+=18;
  music.set('nap',.45);
  assert.equal(voices[1].offset,voice.loopStart+1.5);
  music.set('mall',0);
  assert.equal(music.buffer,null);
  music.set('mall',.5);
  decoded();
  assert.equal(voices[2].offset,voice.loopStart);
});
