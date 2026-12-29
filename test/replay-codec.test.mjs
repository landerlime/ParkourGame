import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32,deflateRawSync,inflateRawSync} from 'node:zlib';
import {encodeReplay,decodeReplay,MAX_TICKS,MAX_BYTES} from '../src/replay-codec.js';

const course='best-nap-high-gate-14';
function sample(ticks=13,width=4){
  const frames=new Int32Array((Math.ceil(ticks/4)+1)*width);
  return {course,width,ticks,scoreTicks:Math.max(1,ticks-4),frames};
}
function seal(bytes){
  bytes.writeUInt32LE(bytes.length,18);
  bytes.writeUInt32LE(crc32(bytes.subarray(0,-4)),bytes.length-4);
  return bytes;
}

test('SRP1 preserves partial final intervals, distinct clocks and signed delta overflow',()=>{
  for(const ticks of [1,2,3,4,5,12,13,14,15]){
    const input=sample(ticks,3);
    input.frames.set([-2147483648,2147483647,-1,2147483647,-2147483648,0]);
    const packet=encodeReplay(input);
    assert.ok(packet instanceof Uint8Array);
    assert.deepEqual(decodeReplay(packet.buffer,course,3),input);
    const padded=Buffer.concat([Buffer.alloc(7),packet,Buffer.alloc(4)]);
    assert.deepEqual(decodeReplay(padded.subarray(7,-4),course,3),input);
  }
  const tiny=sample(4,2);
  tiny.frames.set([10,-3,12,-5]);
  const packet=encodeReplay(tiny);
  assert.deepEqual([...packet.slice(0,6)],[83,82,80,1,2,course.length]);
  assert.equal(crc32(packet.subarray(0,-4)),new DataView(packet.buffer).getUint32(packet.length-4,true));
  assert.deepEqual([...inflateRawSync(packet.subarray(22+course.length,-4))],[20,4,5,3]);
});

test('a long track decodes across streaming chunks and stays compact',()=>{
  const input=sample(120*90,32);
  for(let i=0;i<input.frames.length;i++){
    const col=i%input.width,row=Math.floor(i/input.width);
    input.frames[i]=col<5?Math.round(Math.sin(row*.05+col)*5000):col===5?row*100:col;
  }
  const packet=encodeReplay(input);
  assert.ok(packet.length>1024&&packet.length<input.frames.byteLength/8);
  assert.deepEqual(decodeReplay(packet,course,input.width),input);
  const max=sample(MAX_TICKS,64);
  max.course='x'.repeat(48);
  assert.deepEqual(decodeReplay(encodeReplay(max),max.course,64),max);
});

test('invalid shape, map revision, time, checksum and size are rejected',()=>{
  const input=sample(),packet=encodeReplay(input);
  for(const patch of [{ticks:0},{ticks:1.5},{ticks:MAX_TICKS+1},{scoreTicks:14},{scoreTicks:0},
      {width:0},{width:65},{course:''},{course:'午睡'},{course:'x'.repeat(49)},
      {frames:[...input.frames]},{frames:input.frames.slice(1)}]){
    assert.throws(()=>encodeReplay({...input,...patch}));
  }
  assert.throws(()=>decodeReplay(packet,course,5));
  assert.throws(()=>decodeReplay(packet,'x'+course.slice(1),4));
  for(let i=0;i<packet.length;i++){
    const broken=packet.slice();
    broken[i]^=1;
    assert.throws(()=>decodeReplay(broken,course,4));
    assert.throws(()=>decodeReplay(packet.subarray(0,i),course,4));
  }
  assert.throws(()=>decodeReplay(new Uint8Array(MAX_BYTES+1),course,4));
  for(const [offset,n] of [[6,MAX_TICKS+1],[10,0],[10,14],[14,0xffffffff]]){
    const bad=Buffer.from(packet);
    bad.writeUInt32LE(n,offset);
    assert.throws(()=>decodeReplay(seal(bad),course,4));
  }
});

test('even checksummed packets cannot exceed their expansion budget or smuggle bad varints',()=>{
  const input=sample(1,1),packet=encodeReplay(input);
  function payload(raw,size=raw.length){
    const bytes=Buffer.concat([packet.subarray(0,22+course.length),deflateRawSync(Buffer.from(raw)),Buffer.alloc(4)]);
    bytes.writeUInt32LE(size,14);
    return seal(bytes);
  }
  for(const bytes of [
    payload([0,0x80]),payload([0x81,0,0]),payload([0,0,0]),
    payload([0xff,0xff,0xff,0xff,0x10,0]),payload([0,0],3),
    payload(Buffer.alloc(2*1024*1024),2)
  ])assert.throws(()=>decodeReplay(bytes,course,1));
});
