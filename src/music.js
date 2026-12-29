// HoliznaCC0, CC0 1.0. Sources and edit notes are listed in README.md.
// The MP3s include a repeated margin on both sides of each crossfade.
// Fixed periods keep decoder padding outside the audible loop on Safari.
const rain={key:'dreamscape',title:'DreamScape',period:84.35};
const sky={key:'waves',title:'Cosmic Waves',period:64};
const keys={key:'piano',title:'Drifting Piano',period:80};
export const score={
  strand:sky,nap:rain,mall:keys,summer:keys,station:sky,shift:rain,dusk:keys
};
const margin=.48;

// Two encodings of the same audio can differ very slightly after MP3
// decoding. Blend the last 80 ms into the exact samples before loopStart.
function joinLoop(buffer,period){
  const head=Math.round(buffer.sampleRate*margin);
  const tail=Math.round(buffer.sampleRate*(period+margin));
  const span=Math.round(buffer.sampleRate*.08);
  for(let c=0;c<buffer.numberOfChannels;c++){
    const pcm=buffer.getChannelData(c);
    for(let i=1;i<=span;i++){
      const mix=1-i/span;
      pcm[tail-i]+=(pcm[head-i]-pcm[tail-i])*mix*mix*(3-2*mix);
    }
  }
}

export class Music {
  constructor(ac,files){
    this.ac=ac;
    this.files=files;
    this.level=0;
    this.offset=0;
    // Keep only the current piece in PCM at its native sample rate.
    this.decoder=ac;
    const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
    if(Offline){
      try{this.decoder=new Offline(2,1,24000)}catch{}
    }
  }
  set(map,level){
    const song=score[map];
    if(song===this.song&&level===this.level)return;
    if(song!==this.song){
      this.stop();
      this.song=song;
      this.offset=0;
      this.buffer=null;
    }
    this.level=level;
    if(!level||!song){this.stop();return}
    if(this.voice){
      this.voice.gain.setTargetAtTime(level*.5,this.ac.currentTime,.06);
    }else this.start();
  }
  start(){
    if(this.loading||!this.song||!this.level||this.voice)return;
    if(!this.buffer){
      const song=this.song;
      this.loading=true;
      const ready=buffer=>{
        this.loading=false;
        if(song===this.song){
          if(!buffer||buffer.duration<song.period+margin)return;
          joinLoop(buffer,song.period);
          this.buffer=buffer;
        }
        // A map switch can happen during decoding. Start only the latest
        // selection, and never spin up parallel decoders for quick changes.
        this.start();
      };
      const decode=file=>{
        if(!file||song!==this.song){ready(null);return}
        try{
          // decodeAudioData detaches its input. Retain the compressed original.
          const bytes=typeof file==='string'?Uint8Array.from(atob(file),c=>c.charCodeAt(0)):file.slice();
          this.decoder.decodeAudioData(bytes.buffer,ready,()=>ready(null));
        }catch{ready(null)}
      };
      const source=this.files[song.key];
      if(source?.then)source.then(decode,()=>ready(null));
      else decode(source);
      return;
    }
    const ac=this.ac,source=ac.createBufferSource(),bus=ac.createGain();
    source.buffer=this.buffer;
    source.loop=true;
    source.loopStart=margin;
    source.loopEnd=margin+this.song.period;
    source.connect(bus);
    bus.connect(ac.destination);
    const now=ac.currentTime,gain=bus.gain;
    gain.value=0;
    gain.setTargetAtTime(this.level*.5,now,this.offset ? .27 : .87);
    source.start(now,margin+this.offset);
    this.voice={source,gain,now};
  }
  // Give checkpoint bells a moment of space without ducking on every step.
  duck(){
    if(!this.voice)return;
    const {gain}=this.voice,now=this.ac.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(this.level*.21,now,.055);
    gain.setTargetAtTime(this.level*.5,now+.67,.52);
  }
  stop(){
    if(!this.voice)return;
    const {source,gain,now}=this.voice,t=this.ac.currentTime;
    this.offset=(this.offset+t-now)%this.song.period;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(0,t,.034);
    source.stop(t+.21);
    this.voice=null;
  }
}
