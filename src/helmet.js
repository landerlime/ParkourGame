import {chapter} from './level.js';

const actions={jump:'连跳奖励',slide:'滑铲奖励',wall:'接墙奖励',vault:'完美翻越',jet:'加速带'};
const yellowCombo=4,redCombo=8;
const limit=(n,max)=>Math.max(-max,Math.min(max,n));
// Separate phases keep the two instruments independent. The race clock
// stops on pause, and em offsets keep the movement small on a phone.
function signal(el,value,yellow,red,t,gain){
  const color=value>=red?'red':value>=yellow?'yellow':'blue';
  if(el.dataset.tier!==color){
    el.dataset.tier=color;
    if(color!=='red')el.style.removeProperty('--shake');
  }
  if(color!=='red')return;
  if(!gain)return el.style.removeProperty('--shake');
  const amplitude=gain*(.036+.024*Math.min(1,(value-red)/6));
  const x=amplitude*(Math.sin(83*t)+.32*Math.sin(131*t));
  const y=amplitude*(.62*Math.cos(103*t)+.21*Math.sin(47*t));
  el.style.setProperty('--shake','translate('+x.toFixed(4)+'em,'+y.toFixed(4)+'em)');
}

export class Helmet {
  constructor($,stretchSpeed,shakeSpeed){
    this.stretchSpeed=stretchSpeed;
    this.shakeSpeed=shakeSpeed;
    this.panel=$('telemetry');
    this.clock=$('elapsedTime');
    this.meter=$('speedMeter');
    this.digits=$('velocity');
    this.chain=$('chain');
    this.label=$('rewardLabel');
    this.value=$('rewardValue');
    this.combo=$('comboValue');
    $('courseName').textContent=chapter.theme;
    this.recenter();
  }
  recenter(){
    this.yaw=null;
    this.x=this.y=0;
  }
  follow(p,dt,gain){
    // Render time keeps the readouts responsive before the first step.
    // Measure the shortest turn, then let the instruments settle on their own.
    const yaw=this.yaw===null?0:p.yaw-this.yaw;
    const pitch=this.yaw===null?0:p.pitch-this.pitch;
    this.yaw=p.yaw;this.pitch=p.pitch;
    const decay=Math.exp(-dt*12);
    this.x=limit(this.x*decay-Math.atan2(Math.sin(yaw),Math.cos(yaw))*45,10);
    this.y=limit(this.y*decay+pitch*42,6);
    const x=this.x*gain,y=this.y*gain;
    const pose='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';
    if(this.pose!==pose){
      this.pose=pose;
      this.meter.style.setProperty('--pose',pose);
      this.panel.style.setProperty('--drift','translate('+(x*.6).toFixed(1)+'px,'+(y*.6).toFixed(1)+'px)');
    }
  }
  draw(p,dt,gain,speed,{reward,count,start,recovering,peakTenths},remaining){
    this.follow(p,dt,gain);
    const tick=Math.floor(p.time*100+1e-6);
    if(this.tick!==tick){
      this.tick=tick;
      this.clock.textContent=(tick/100).toFixed(2).padStart(5,'0');
    }
    const tenths=Math.round(speed*10);
    if(this.tenths!==tenths){
      this.tenths=tenths;
      this.digits.textContent=(tenths/10).toFixed(1);
      // Full bar at the 26.53 m/s peak of the narrated run.
      this.meter.style.setProperty('--drive',Math.min(1,tenths/265.3).toFixed(3));
    }
    const motion=p.respawning||p.complete?0:gain;
    signal(this.meter,tenths/10,this.stretchSpeed,this.shakeSpeed,p.time,motion);
    signal(this.chain,count,yellowCombo,redCombo,p.time*.91+.7,recovering?0:motion*.85);
    const target=recovering?peakTenths:0;
    if(this.reward!==reward||this.target!==target){
      this.reward=reward;
      this.target=target;
      this.chain.hidden=!reward;
      if(reward){
        this.label.textContent=target?'续连目标':actions[reward.name];
        this.value.textContent=target?(target/10).toFixed(1)+' m/s':
          reward.cm==null?'':reward.cm===0?'<0.01 m/s':'+'+(reward.cm/100).toFixed(2)+' m/s';
        this.combo.textContent='×'+count;
        this.chain.style.setProperty('--links',Math.min(count,14));
      }
    }
    if(!reward)return;
    // The hit and the expiry of the chain both freeze with the race clock.
    const hit=recovering?0:Math.max(0,1-(p.time-start)/.28)**2;
    this.chain.style.setProperty('--hit',(hit*gain).toFixed(3));
    this.chain.style.setProperty('--fade',Math.min(1,remaining*6).toFixed(3));
  }
}
