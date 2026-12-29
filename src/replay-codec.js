import {deflateSync,Inflate} from 'fflate';

// SRP v1. "SRP" + version byte, width and course length (u8), then
// ticks, scoreTicks, expanded byte count and packet byte count (u32 LE).
// ASCII course key, raw DEFLATE stream, CRC32 (u32 LE) of all preceding bytes.
const MAGIC=0x53525001,HEADER=22,TRAILER=4;
export const MAX_TICKS=15*60*120,MAX_BYTES=2*1024*1024;

function check(ok){
  if(!ok)throw Error('Invalid replay');
}
function cells(course,ticks,scoreTicks,width){
  check(typeof course==='string'&&/^[!-~]{1,48}$/.test(course));
  check(Number.isInteger(width)&&width>=1&&width<=64);
  check(Number.isInteger(ticks)&&ticks>=1&&ticks<=MAX_TICKS);
  check(Number.isInteger(scoreTicks)&&scoreTicks>=1&&scoreTicks<=ticks);
  // Sample zero, every fourth physics step, and the exact finish.
  return (Math.ceil(ticks/4)+1)*width;
}

const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);
  return n;
});
function checksum(bytes){
  let crc=-1;
  for(let i=0;i<bytes.length-TRAILER;i++)crc=(crc>>>8)^crcTable[(crc^bytes[i])&255];
  return ~crc>>>0;
}

export function encodeReplay({course,ticks,scoreTicks,width,frames}){
  const count=cells(course,ticks,scoreTicks,width);
  check(frames instanceof Int32Array&&frames.length===count);
  const raw=new Uint8Array(count*5);
  let n=0;
  // Group like signals. Each signed difference wraps at 32 bits, then
  // ZigZag maps small changes in either direction to one-byte varints.
  for(let c=0;c<width;c++){
    let prev=0;
    for(let i=c;i<count;i+=width){
      const value=frames[i],d=(value-prev)|0;
      prev=value;
      let v=((d<<1)^(d>>31))>>>0;
      while(v>=128){
        raw[n++]=(v&127)|128;
        v>>>=7;
      }
      raw[n++]=v;
    }
  }
  const compressed=deflateSync(raw.subarray(0,n));
  const size=HEADER+course.length+compressed.length+TRAILER;
  check(size<=MAX_BYTES);
  const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
  view.setUint32(0,MAGIC);
  bytes[4]=width;
  bytes[5]=course.length;
  view.setUint32(6,ticks,true);
  view.setUint32(10,scoreTicks,true);
  view.setUint32(14,n,true);
  view.setUint32(18,size,true);
  for(let i=0;i<course.length;i++)bytes[HEADER+i]=course.charCodeAt(i);
  bytes.set(compressed,HEADER+course.length);
  view.setUint32(size-TRAILER,checksum(bytes),true);
  return bytes;
}

function expand(data,size){
  const raw=new Uint8Array(size);
  let n=0;
  const stream=new Inflate(chunk=>{
    check(n+chunk.length<=size);
    raw.set(chunk,n);
    n+=chunk.length;
  });
  // Bound work between checks even when a tiny packet expands enormously.
  for(let i=0;i<data.length;i+=1024)stream.push(data.subarray(i,i+1024),i+1024>=data.length);
  check(n===size);
  return raw;
}

export function decodeReplay(bytes,course,width,{inflate=expand,expectedTicks,expectedScoreTicks}={}){
  if(bytes instanceof ArrayBuffer)bytes=new Uint8Array(bytes);
  check(bytes instanceof Uint8Array&&bytes.length>HEADER+TRAILER&&bytes.length<=MAX_BYTES);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  check(view.getUint32(0)===MAGIC&&view.getUint32(18,true)===bytes.length);
  const ticks=view.getUint32(6,true),scoreTicks=view.getUint32(10,true);
  if(expectedTicks!==undefined)check(ticks===expectedTicks);
  if(expectedScoreTicks!==undefined)check(scoreTicks===expectedScoreTicks);
  const count=cells(course,ticks,scoreTicks,width),size=view.getUint32(14,true);
  check(bytes[4]===width&&bytes[5]===course.length&&size>=count&&size<=count*5);
  const end=bytes.length-TRAILER;
  check(end>HEADER+course.length&&view.getUint32(end,true)===checksum(bytes));
  for(let i=0;i<course.length;i++)check(bytes[HEADER+i]===course.charCodeAt(i));
  const raw=inflate(bytes.subarray(HEADER+course.length,end),size);
  check(raw.length===size);
  const frames=new Int32Array(count);
  let n=0;
  for(let c=0;c<width;c++){
    let value=0;
    for(let i=c;i<count;i+=width){
      let v=0;
      for(let shift=0;;shift+=7){
        const b=raw[n++];
        check(b!==undefined&&(shift<28||b<=15));
        v|=(b&127)<<shift;
        if(b<128){
          check(!shift||b!==0);
          break;
        }
      }
      value=(value+((v>>>1)^-(v&1)))|0;
      frames[i]=value;
    }
  }
  check(n===size);
  return {course,ticks,scoreTicks,width,frames};
}
