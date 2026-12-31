import step0 from '../assets/step0.wav';
import step1 from '../assets/step1.wav';
import step2 from '../assets/step2.wav';
import step3 from '../assets/step3.wav';
import step4 from '../assets/step4.wav';
import step5 from '../assets/step5.wav';
import jump from '../assets/jump.wav';
import wallGrip from '../assets/wall-grip.wav';
import pilotSound from '../assets/pilot-fx.wav';
import pilotClips from './pilot-clips.json';
import slide from '../assets/slide.wav';
import gust from '../assets/sea.wav';
import pass from '../assets/pass.wav';
import catMeow from '../assets/strand-cat-meow.wav';
import catPop from '../assets/strand-cat-pop.wav';
import drizzle from '../assets/monument-rain.wav';
import splash from '../assets/strand-splash.wav';
import crowd from '../assets/mall-crowd.mp3';
import {binary} from './media.js';
import cicadas from '../assets/summer-cicadas.mp3';
import laughter from '../assets/summer-laughter.mp3';
import paper from '../assets/summer-pinwheel-paper.wav';
import snap from '../assets/summer-pinwheel-snap.wav';
import dreamscape from '../assets/music-dreamscape.mp3';
import waves from '../assets/music-waves.mp3';
import piano from '../assets/music-piano.mp3';
import {Music,score} from './music.js';
import {chapter,decor} from './level.js';

// Mono, non-musical room tones. Construct each recording on first use.
// Smooth the cut in the noise floor so the loop seam never clicks.
function atmosphere(ac,key){
  const rate=24000,tau=Math.PI*2,span=key==='bell'?3:key==='tick'?.09:key==='nap'?12:6;
  const b=ac.createBuffer(1,rate*span,rate),samples=b.getChannelData(0);
  let slow=0,fast=0;
  for(let i=0;i<samples.length;i++){
    const t=i/rate,w=t*tau,noise=Math.random()*2-1;
    slow+=(noise-slow)*.032;fast+=(noise-fast)*.54;
    let y;
    if(key==='bell'){
      // A single distant strike on a school bell.
      y=(.39*Math.sin(w*686.2)+.21*Math.sin(w*693.9)+.28*Math.sin(w*1752.5)*Math.exp(-3*t))*Math.exp(-1.98*t);
      y+=.35*fast*Math.exp(-96*t);
    }else if(key==='tick'){
      y=(noise-fast+.24*Math.sin(w*912))*Math.exp(-79*t);
    }else if(key==='nap'){
      // Two cicadas swell at different rates, briefly falling silent together.
      const swell=.38+.25*Math.sin(w/3)+.24*Math.sin(w*5/6);
      const insects=(noise-fast)*(.61+.39*Math.sin(w*43+.82*Math.sin(w/3)));
      const far=(noise-fast)*(.54+.4*Math.sin(w*31+.7*Math.sin(w/2)));
      y=.91*slow+.35*insects*swell+.074*fast+.18*far*Math.max(0,Math.sin(w*5/12));
    }else{
      const mains=.136*Math.sin(w*100)+.068*Math.sin(w*200)+.042*Math.sin(w*350);
      y=mains*(.86+.13*Math.sin(w*7/6))+slow*.58+.041*noise;
    }
    samples[i]=y*Math.min(1,t*(span<1?2300:160),(span-t)*80);
  }
  return b;
}

const clips={step0,step1,step2,step3,step4,step5,jump,wallGrip,slide,gust,pass};
// Offset, length and optional loop bounds within the cue, all in ms.
// scripts/pilot-foley.py writes the cue sheet and mono recording together.
export {pilotClips};
// An optional supplied recording is embedded in Toy and hashed on the web.
const voice={};
if(typeof __STRAND_CRY__!=='undefined'&&__STRAND_CRY__){
  try{voice.cry=require('../assets/strand-cry.wav')}catch{}
}
const catSounds={catMeow,catPop};
const effects={strand:{splash,...catSounds,...voice},nap:catSounds,monument:{monument:drizzle},dusk:{summer:cicadas},mall:{crowd},summer:{summer:cicadas,laughter,paper,snap,...catSounds}};
const songs={dreamscape,waves,piano};
const files={};
function prepareClip(key,src){
  files[key]??=binary(src,'low').catch(error=>{
    delete files[key];
    console.warn(error);
    return null;
  });
}
// Sound downloads never block the reveal. An immediate start can subscribe
// to a pending clip, including when the user is on a slow connection.
export function prepareAudio(id){
  const song=score[id]?.key;
  for(const [key,src] of Object.entries({...clips,...effects[id],...(song?{[song]:songs[song]}:{})})){
    prepareClip(key,src);
  }
}

export class Foley {
  constructor(){
    this.buffers={};this.steps=0;
  }
  // Opening the system audio device can take a frame or more. Do that
  // behind the intro, but don't start a source before the player's gesture.
  prime(){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC||this.primed||this.ac)return;
    try{
      this.primed=new AC();
      if(this.primed.state==='running')this.primed.suspend().catch(()=>{});
    }catch{
      // Some hosts only allow creation inside the start button handler.
    }
  }
  unlock() {
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC || this.failed)return;
    if(this.ac) {
      if(this.ac.state!=='running')this.ac.resume().catch(()=>{});
      this.changeRoom();
      return;
    }
    try {
      this.ac=this.primed||new AC();
      this.primed=null;
      if(this.ac.state!=='running')this.ac.resume().catch(()=>{});
      this.out=this.ac.createGain();
      this.out.gain.value=0;
      this.out.connect(this.ac.destination);
      this.music=new Music(this.ac,files);
      // Early reflections of the recorded impacts follow the baked exposure.
      this.returnBus=this.ac.createGain();
      this.returnBus.gain.value=0;
      const damping=this.ac.createBiquadFilter();
      damping.type='lowpass';damping.frequency.value=2240;
      this.returnBus.connect(damping);
      for(const [time,gain] of [[.041,.63],[.086,.47],[.153,.26],[.252,.16]]){
        const delay=this.ac.createDelay(.4),tap=this.ac.createGain();
        delay.delayTime.value=time;tap.gain.value=gain;
        damping.connect(delay);delay.connect(tap);tap.connect(this.out);
      }
      this.changeRoom();
    }catch{this.failed=true}
  }
  async load(key){
    this.buffers[key]=null;
    const src=await files[key];
    if(!src){delete this.buffers[key];return}
    this.ac.decodeAudioData(src.slice().buffer,buf=>{
      this.buffers[key]=buf;
      if(key==='gust')this.wind=this.play('gust',0,.86,true);
      if(key==='summer'&&this.room==='dusk')this.tone=this.play(key,0,.81,true);
      if((key==='summer'||key==='monument')&&this.room===key)this.tone=this.play(key,0,1,true);
    },()=>{delete this.buffers[key]});
  }
  setPilot(enabled){
    if(this.pilot!==enabled){
      this.pilot=enabled;
      this.boots=[0,1,2,3,4,5,6];
      this.pilotSteps=0;
      this.wallSteps=0;
      this.wallAt=this.gripAt=-Infinity;
      this.stopTrack('blast');
      this.stopTrack('skid');
    }
    if(!enabled)return;
    prepareClip('pilot',pilotSound);
    if(this.ac&&!this.failed&&this.buffers.pilot===undefined)this.load('pilot');
  }
  changeRoom(){
    if(this.pilot)this.setPilot(true);
    for(const key of Object.keys(clips))if(this.buffers[key]===undefined)this.load(key);
    if(chapter.roofCat)for(const name of Object.keys(effects[chapter.id])){
      if(this.buffers[name]===undefined)this.load(name);
    }
    const key=chapter.stages||chapter.pinwheels?chapter.id:'';
    if(key===this.room)return;
    this.stopTrack('tone');
    this.stopTrack('crowd');
    this.stopTrack('laughter');
    this.nextLaugh=null;
    this.room=key;this.roomLevel=-1;
    if(!key)return;
    if(key==='mall'&&this.buffers.crowd===undefined)this.load('crowd');
    if(key==='dusk'){
      if(this.buffers.summer===undefined)this.load('summer');
      this.tone=this.play('summer',0,.81,true);
      return;
    }
    if(key==='monument'){
      if(this.buffers[key]===undefined)this.load(key);
    }else if(key==='summer'){
      if(this.buffers[key]===undefined)this.load(key);
      if(this.buffers.laughter===undefined)this.load('laughter');
      if(this.buffers.paper===undefined)this.load('paper');
      if(this.buffers.snap===undefined)this.load('snap');
      // Four plane trees in the two squares, plus the planted courtyards.
      this.groves=[...chapter.cicadaTrees.map(([x,z])=>({x,z})),
        ...decor.filter(p=>p.type==='bed')];
      this.treePan=0;
    }else{
      this.buffers[key]??=atmosphere(this.ac,key);
      this.buffers.tick??=atmosphere(this.ac,'tick');
    }
    if(key==='nap'||key==='summer'||key==='shift')this.buffers.bell??=atmosphere(this.ac,'bell');
    this.tone=this.play(key,0,1,true);
    this.lastSecond=null;
  }
  play(key,volume,rate=1,loop=false,offset=0,position=null) {
    const cue=pilotClips[key];
    const buffer=this.buffers[cue?'pilot':key];
    if(!buffer || !this.ac || this.failed)return;
    const source=this.ac.createBufferSource(),gain=this.ac.createGain();
    source.buffer=buffer;source.loop=loop;source.playbackRate.value=rate;
    gain.gain.value=volume;
    let pan;
    if(key==='cry'){
      const wall=this.ac.createBiquadFilter();
      wall.type='lowpass';wall.frequency.value=1650;
      source.connect(wall);wall.connect(gain);
    }else if((key==='summer'||key==='laughter'||position!==null)&&this.ac.createStereoPanner){
      const stereo=this.ac.createStereoPanner();
      source.connect(stereo);stereo.connect(gain);pan=stereo.pan;
      if(position!==null)pan.value=position;
    }else source.connect(gain);
    gain.connect(this.out);
    if(!loop&&key!=='pass'&&key!=='crowd'&&key!=='laughter'&&key!=='pilotBoom')gain.connect(this.returnBus);
    // On long slopes sustain just the friction between the two transients.
    // Times are matched zero crossings in the local 24 kHz slide recording.
    if(key==='slide'&&loop){
      source.loopStart=6258/24000;source.loopEnd=14168/24000;
    }
    // A 14.4 s equal-power crossfade loop with 12 identical MP3 frames
    // at either edge keeps encoder padding out of the audible range.
    if(key==='summer'){
      source.loopStart=offset=.288;source.loopEnd=.288+14.4;
    }
    // Let the red pool's initial splash cut through before the finish cue.
    const delay=key==='pass'&&chapter.id==='strand' ? .18 : 0;
    if(cue&&loop){
      source.loopStart=(cue[0]+cue[2])/1000;
      source.loopEnd=(cue[0]+cue[3])/1000;
      source.start(this.ac.currentTime,cue[0]/1000);
    }else if(cue)source.start(this.ac.currentTime,cue[0]/1000,cue[1]/1000);
    else source.start(this.ac.currentTime+delay,offset);
    return {source,gain:gain.gain,rate:source.playbackRate,pan};
  }
  stopTrack(key){
    const track=this[key];
    if(!track)return;
    const now=this.ac.currentTime;
    track.gain.cancelScheduledValues(now);
    track.gain.setTargetAtTime(0,now,.018);
    track.source.stop(now+.105);
    this[key]=null;
  }
  crowdSwell(now,exposure){
    const buffer=this.buffers.crowd;
    if(!buffer||(this.crowd&&now<this.nextCrowd))return;
    // Alternate ends of the stereo ambience so consecutive groups sound different.
    const span=4.5+Math.random()*3.1,rate=.93+Math.random()*.1;
    const offset=((this.crowdTail?.7:0)+Math.random()*.3)*Math.max(0,buffer.duration-span*rate);
    this.crowdTail=!this.crowdTail;
    const level=.125+.035*exposure+.035*Math.random();
    this.crowd=this.play('crowd',0,rate,false,offset);
    this.crowd.gain.setTargetAtTime(level,now,.58);
    this.crowd.gain.setTargetAtTime(0,now+span-2,.32);
    this.crowd.source.stop(now+span);
    this.nextCrowd=now+span+2.5+Math.random()*5;
  }
  courtyard(now,p,exposure){
    if(!this.buffers.laughter)return;
    // Four groups of children running past, at their recorded pitch.
    // Each 4.32 s slot includes a quiet tail before the next group.
    this.nextLaugh??=now+2+Math.random();
    if(now>=this.nextLaugh&&p.y>-3&&exposure>.18&&!p.mount){
      const i=this.lastLaugh==null?1:(this.lastLaugh+1+Math.floor(Math.random()*3))%4;
      this.lastLaugh=i;
      const span=4.32;
      const voice=this.laughter=this.play('laughter',0,1,false,i*span);
      if(voice.pan){
        const center=this.treePan*.5,side=i%2?-.24:.24;
        voice.pan.setValueAtTime(center+side,now);
        voice.pan.linearRampToValueAtTime(center-side,now+3.4);
      }
      voice.source.stop(now+span);
      voice.source.onended=()=>{if(this.laughter===voice)this.laughter=null};
      this.nextLaugh=now+span+9+Math.random()*11;
    }
    if(this.laughter){
      const courtyard=Math.min(1,Math.max(0,(p.y+6)/6));
      const level=.117*(.26+.74*exposure)*courtyard*(p.mount?.24:1);
      if(Math.abs(level-(this.laughter.level??-1))>.002){
        this.laughter.gain.setTargetAtTime(level,now,p.mount?.07:.18);
        this.laughter.level=level;
      }
    }
  }
  cicadaLevel(p,exposure,now){
    // Blend nearby colonies so crossing between two trees never flips the pan.
    const rightX=Math.cos(p.yaw),rightZ=-Math.sin(p.yaw);
    let weight=0,side=0;
    for(const tree of this.groves){
      const x=tree.x-p.x,z=tree.z-p.z,d=Math.hypot(x,z,6);
      if(d>=32)continue;
      const w=(1-d/32)**2;
      weight+=w;side+=w*(x*rightX+z*rightZ)/d;
    }
    const pan=.32*side/(.25+weight);
    if(this.tone.pan&&Math.abs(pan-this.treePan)>.01){
      this.tone.pan.setTargetAtTime(pan,now,.14);
      this.treePan=pan;
    }
    return (.085+.068*Math.min(1,weight*1.55))*(.42+.58*exposure);
  }
  mix(p,volume,active,rain,exposure,sceneTime) {
    if(!this.ac||this.failed)return;
    const now=this.ac.currentTime;
    if(this.skid&&(!p.slide||!active))this.stopTrack('skid');
    if(this.skid){
      this.skid.rate.setTargetAtTime(.78+Math.min(.52,p.speed*.016),now,.09);
      this.skid.gain.setTargetAtTime(p.ground?(this.skid.level??.48):.025,now,.045);
    }
    if(this.vol!==volume){this.out.gain.setTargetAtTime(volume,now,.045);this.vol=volume}
    const mall=this.room==='mall',summer=this.room==='summer',rainy=this.room==='monument';
    if(this.cry&&!active&&!p.complete)this.stopTrack('cry');
    if(this.catVoice&&(!active||p.catAt==null))this.stopTrack('catVoice');
    if(mall&&active&&volume>0)this.crowdSwell(now,exposure);
    else if(this.crowd)this.stopTrack('crowd');
    if(summer&&active&&volume>0&&!p.complete)this.courtyard(now,p,exposure);
    else if(this.nextLaugh!=null){
      this.stopTrack('laughter');
      this.nextLaugh=null;
    }
    if(this.tone){
      const field=mall?1:Math.min(1,Math.max(0,(p.y+21)/14));
      let level=0;
      if(rainy)level=active?.35:p.complete?.19:0;
      else if(active){
        if(summer)level=this.cicadaLevel(p,exposure,now)*field;
        else if(this.room==='dusk')level=.024+.034*Math.max(0,1-Math.abs(144-p.z)/22);
        else if(mall)level=.092+.042*(1-exposure);
        else level=(.081+.082*exposure)*field;
      }
      if(Math.abs(level-this.roomLevel)>.004||(!level&&this.roomLevel)){
        this.tone.gain.setTargetAtTime(level,now,active?.27:.039);this.roomLevel=level;
      }
      const second=Math.floor(sceneTime);
      if(active&&(mall||this.room==='nap')&&this.lastSecond!=null&&second!==this.lastSecond){
        const distance=mall?Math.hypot(p.x-48,p.z+16):
          Math.min(Math.hypot(p.x+23.5,p.z-56),Math.hypot(p.x-130,p.z-69.4)*2,
            p.cp<chapter.bellAt?Infinity:Math.hypot(p.x-chapter.gate[0],p.z-chapter.gate[2])*2.8);
        if(distance<77)this.play('tick',.14*field*(1-distance/77),mall?.71:.84);
      }
      this.lastSecond=second;
    }
    const send=active?.072+(1-exposure)*.211+(mall?.09:0):0;
    if(Math.abs(send-(this.send??-1))>.009){
      this.returnBus.gain.setTargetAtTime(send,now,.063);this.send=send;
    }
    if(!this.wind)return;
    const force=Math.min(1.4,(p.speed+Math.abs(p.vy)*.6)/15);
    const v=active?(.088+force*.278+rain*.101)*(.5+.5*exposure)*(rainy?.23:mall?.47:summer?.36:1):0;
    if(Math.abs(v-(this.air??-1))>.007 || (!active&&this.air!==0)){
      this.wind.gain.setTargetAtTime(v,now,.16);
      this.wind.rate.setTargetAtTime(.83+force*.49,now,.24);
      this.air=v;
    }
  }
  boom(){
    if(!this.pilot)return;
    const blast=this.blast=this.play('pilotBoom',.39);
    if(blast)blast.source.onended=()=>{if(this.blast===blast)this.blast=null};
  }
  climbStep(phase,time){
    // A tall ledge can start its pull-over on the very same hand plant.
    if(time>=this.gripAt&&time-this.gripAt<.075)return;
    if(this.pilot&&this.buffers.pilot)
      this.play(phase%2?'pilotBrace':'pilotGrip',.187,.96+Math.random()*.06);
  }
  nextBoot(){
    const bag=this.boots;
    const index=this.pilotSteps%bag.length;
    if(index===0){
      // After the first shuffle a boot can move forward by at most three
      // slots, so there are always at least three other steps between plays.
      const span=this.pilotSteps===0?bag.length:4;
      for(let i=0;i<bag.length-1;i++){
        const j=i+Math.floor(Math.random()*Math.min(span,bag.length-i));
        [bag[i],bag[j]]=[bag[j],bag[i]];
      }
    }
    this.pilotSteps++;
    return bag[index];
  }
  pilotEvent(name,amount,p){
    switch(name){
      case 'step': {
        // The first wall stride can be emitted in the same tick as contact.
        if(p.wall&&p.time>=this.wallAt&&p.time-this.wallAt<.075)break;
        const force=Math.min(1.15,amount/9);
        const rate=.984+.032*Math.random();
        if(p.wall)this.play('pilotWall'+(this.wallSteps++%4),.178*force,rate);
        else this.play('pilotStep'+this.nextBoot(),.213*force,rate);
        break;
      }
      case 'land':this.play('pilotLand',Math.min(.285,amount*.022),.98);break;
      case 'jump':this.play('pilotJump',.142,1);break;
      case 'vault':this.play('pilotGrip',p.vault?.grade==='perfect'?.161:.215,1.04);break;
      case 'mantle':this.play('pilotBrace',.224,.91);break;
      case 'climb':this.gripAt=p.time;this.play('pilotGrip',.208,.94);break;
      case 'wall': {
        // A fast transfer between faces is another stride, not a new heavy plant.
        const transfer=p.time>=this.wallAt&&p.time-this.wallAt<.56;
        this.wallAt=p.time;
        if(transfer)this.play('pilotWall'+(this.wallSteps++%4),.205,.9+Math.random()*.06);
        else this.play('pilotPlant',.17,.95+Math.random()*.09);
        break;
      }
      case 'kick':{
        const quick=p.time>=this.wallAt&&p.time-this.wallAt<.075;
        this.play('pilotKick',quick?.112:.171,.96+Math.random()*.06);
        break;
      }
      case 'slide':
        this.stopTrack('skid');
        this.skid=this.play('pilotSlide',.19,1,true);
        if(this.skid)this.skid.level=.157;
        break;
      default:return false;
    }
    return true;
  }
  event(name,amount,p){
    if(this.pilot&&this.buffers.pilot&&this.pilotEvent(name,amount,p))return;
    switch(name){
      case 'split':
        this.music?.duck();
        if(this.room==='nap')this.play('bell',.116,.94);
        if(this.room==='mall')this.play('tick',.27,.43);
        if(this.room==='station')this.play('tick',.2,.69);
        if(this.room==='shift')this.play('tick',.31,.38);
        break;
      case 'lastLeap':
        this.music?.duck();
        if(this.buffers.cry)this.cry=this.play('cry',.09);
        break;
      case 'catMeow':this.catVoice=this.play('catMeow',.39);break;
      case 'catPop':this.play('catPop',.32);break;
      case 'pinwheel':
        this.music?.duck();
        this.play('bell',.155,1.38+.1*p.held.length);
        break;
      // The hand can pause mid-reach. Wait for actual contact to play
      // the latch, independently of the rustle at the start of the reach.
      case 'mount':
        this.music?.duck();
        this.play('paper',.109,.97+.018*p.cp);
        break;
      case 'install':
        this.play('snap',.45,.952+.019*p.cp);
        break;
      case 'step': {
        const index=[0,1,2,3,4,1,0,3,2,1,4,5][this.steps++%12];
        this.play('step'+index,(p.wall?.27:.215)*(index===5?.69:1)*Math.min(1.25,amount/9),.9+Math.random()*.15+(p.wall?.17:0));break;
      }
      case 'land':
        this.play('step5',Math.min(.63,amount*.042),.78);
        if(amount>8.4)this.play('step2',.21,.72);
        break;
      case 'splash': {
        const force=Math.min(1,amount/26);
        this.play('splash',.38+.32*force,1.04-.19*force);
        break;
      }
      case 'jump':this.play('jump',.28,1.22);this.play('step0',.16);break;
      case 'vault':
        if(p.vault.grade==='perfect')this.play('step2',.14,1.26);
        else if(p.vault.grade==='normal')this.play('step2',.32,.98);
        else this.play('step5',.44,.83);
        break;
      case 'mantle':this.play('step2',.21,1.15);this.play('jump',.23,1.42);break;
      case 'climb':this.play('slide',.26,1.81);this.play('step1',.22,1.1);break;
      // A jump can plant on the wall in the same tick. Play only the shoe
      // contact here so the takeoff sound doesn't double up.
      case 'wall':this.play('wallGrip',.36);break;
      case 'kick':this.play('step3',.37,.96);this.play('jump',.28,1.23);break;
      case 'slide':this.stopTrack('skid');this.skid=this.play('slide',.51,1,true);break;
      case 'respawn':this.stopTrack('cry');this.play('jump',.16,.92);break;
      case 'finish':
        if(chapter.id==='shift')this.play('bell',.235,1.29);
        else if(!chapter.finale)this.play('pass',chapter.id==='strand'?.14:.51);
        break;
    }
  }
}
