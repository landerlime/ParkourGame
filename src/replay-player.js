import {chapter,clamp,timeText} from './level.js';
import {DT} from './physics.js';
import {$,hud} from './interface.js';

// A spectator never owns a Runner or a recording. Seeking samples the
// absolute pose directly, without fast-forwarding inputs or playing old cues.
export class ReplayPlayer {
  constructor(page,track,rank){
    this.page=page;
    this.track=track;
    this.position=0;
    this.rate=1;
    this.paused=false;
    this.dirty=true;
    this.pose=track.at(0);
    this.settings={...page.settings};
    this.emit=(name,amount,pose)=>{
      page.meter.event(name,pose);
      page.foley.event(name,amount,pose);
    };
    $('watchSource').textContent=chapter.theme+'　·　'+(rank?'排行榜第 '+rank+' 名':'个人最佳');
    $('watchScore').textContent=timeText(track.scoreTicks*DT);
    $('watchSeek').max=track.duration;
    $('watchTotal').textContent=timeText(track.duration);
    $('watchRate').textContent='1×';
    this.updateBar();
  }
  updateBar(){
    const end=this.position===this.track.duration;
    const toggle=$('watchToggle');
    const label=end?'重播':this.paused?'播放':'暂停';
    if(toggle.textContent!==label)toggle.textContent=label;
    $('watchNow').textContent=timeText(this.position);
    const progress=$('watchSeek');
    progress.value=this.position;
    progress.style.setProperty('--played',this.position/this.track.duration*100+'%');
  }
  setPaused(value){
    if(this.paused===value)return;
    this.paused=value;
    this.page.resetClock();
    this.page.syncMusic();
    this.updateBar();
  }
  toggle(){
    if(this.position>=this.track.duration)this.seek(0);
    this.setPaused(!this.paused);
  }
  seek(t){
    this.position=clamp(t,0,this.track.duration);
    this.pose=this.track.at(this.position);
    this.page.meter.reset();
    this.page.foley.stopTrack('skid');
    this.page.foley.stopTrack('cry');
    this.page.view.body.reset();
    this.page.view.endTime=0;
    this.dirty=true;
    if(this.position===this.track.duration)this.setPaused(true);
    this.updateBar();
  }
  speed(){
    this.rate=this.rate===2?.5:this.rate*2;
    $('watchRate').textContent=this.rate+'×';
  }
  key(e){
    const key=e.code;
    if(key==='KeyM'){if(!e.repeat)this.page.mute();return}
    if(key==='ArrowLeft'||key==='ArrowRight'){
      e.preventDefault();
      this.seek(this.position+(key==='ArrowRight'?5:-5));
    }else if(key==='KeyP'||key==='Space'){
      e.preventDefault();
      if(!e.repeat)this.toggle();
    }
  }
  frame(dt){
    const {page,track}=this;
    const previous=this.position;
    if(!this.paused){
      this.position=Math.min(track.duration,previous+dt*this.rate);
      track.events(previous,this.position,this.emit);
      this.pose=track.at(this.position);
      if(this.position===track.duration)this.setPaused(true);
      this.updateBar();
    }
    const p=this.pose;
    const elapsed=this.position-previous;
    page.mix(p,elapsed,!this.paused);
    if(document.hidden||(!elapsed&&!this.dirty&&!page.needsDraw))return;
    this.settings.fov=p.fov;
    this.settings.motion=Math.min(p.motion,page.settings.motion);
    // A seek resets pose filters. Settle once, then keep the frame fixed.
    page.view.draw(p,this.dirty?.08:elapsed,false,this.settings);
    hud(page,p);
    this.dirty=page.needsDraw=false;
  }
}

export function bindReplayControls(page){
  $('watchToggle').onclick=()=>page.replay.toggle();
  $('watchSeek').oninput=e=>page.replay.seek(e.target.valueAsNumber);
  $('watchRate').onclick=()=>page.replay.speed();
  $('watchLeave').onclick=()=>page.menu();
}
