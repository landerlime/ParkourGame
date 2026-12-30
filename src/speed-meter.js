import {tune} from './physics.js';
import {Helmet} from './helmet.js';

// Listen to the simulation's one-shot contacts. A changing speed (including
// gravity, a slope or a slide) is not by itself a reward.
const windowSeconds=2.2;
const paceFloor=.85,paceGrace=.3; // sustained loss breaks a helmet combo
const shakeSpeed=23; // m/s, displayed as 2300 cm/s
const edgeStart=1800,edgeMax=2500; // cm/s
const unit=v=>Math.max(0,Math.min(1,v));
// Both displays, optical stretch and soft focus sample the same velocity.
const displaySpeed=p=>p.scramble?Math.max(0,p.vy):p.speed;
export const edgePower=(p,cm=Math.round(displaySpeed(p)*100))=>cm>=edgeStart&&!p.respawning&&!p.complete?
  Math.round(60+40*unit((cm-edgeStart)/(edgeMax-edgeStart)))/100:0;
const offset=(x,y,scale)=>'translate('+x.toFixed(4)+'em,'+y.toFixed(4)+'em) scale('+scale.toFixed(3)+')';
export class SpeedMeter {
  constructor(){
    this.blur=0;
    this.reset();
  }
  setHelmet(enabled,$){
    if(!!this.helmet===enabled)return;
    this.clearChain();
    if(enabled)this.clearPulse($);
    this.helmet=enabled?new Helmet($,edgeStart/100,shakeSpeed):null;
    $('hud').classList.toggle('helmet',enabled);
    $('vignette').hidden=enabled;
    $('speedUnit').textContent=enabled?'m/s':'cm/s';
  }
  reset(){
    this.helmet?.recenter();
    this.clearChain();
  }
  clearChain(){
    this.count=0;
    this.last=-Infinity;
    this.start=null;
    this.reward=null;
    this.peakTenths=0;
    this.slowSince=null;
    this.recovering=false;
  }
  // Sample on physics steps so a short dip or peak is independent of render FPS.
  // Compare the same tenths the player sees, including the boost on contact.
  tickChain(p,tenths=Math.round(displaySpeed(p)*10)){
    if(!this.count)return;
    if(p.time-this.last>windowSeconds+1e-8||p.ground&&p.speed<.1)return this.clearChain();
    if(!this.helmet)return;
    if(this.slowSince!==null&&p.time-this.slowSince>=paceGrace-1e-8)return this.clearChain();
    if(tenths>=this.peakTenths){
      this.peakTenths=tenths;
      this.recovering=false;
    }
    if(tenths>this.peakTenths*paceFloor){
      this.slowSince=null;
    }else{
      this.recovering=true;
      this.slowSince??=p.time;
    }
  }
  clearPulse($){
    if(!this.active)return;
    this.active=false;
    $('speedMeter').style.removeProperty('--glow');
    $('velocity').style.transform='';
    $('speedEcho').hidden=true;
    $('speedRim').hidden=true;
  }
  event(name,p){
    if(name==='fall'||name==='respawn'||name==='bump'||(name==='vault'&&p.lastVault?.grade==='miss')){
      this.clearChain();
      if(name==='respawn')this.helmet?.recenter();
      return;
    }
    if(name!=='wall'&&name!=='jet'&&
       !(p.bonus?.kind==='chain'&&name===(p.bonus.action??'jump')&&p.bonus.at===p.time)&&
       !(name==='vault'&&p.lastVault?.grade==='perfect'))return;
    const tenths=Math.round(displaySpeed(p)*10);
    this.tickChain(p,tenths);
    if(this.helmet){
      if(!tenths)return;
      // A slower reward cannot extend the timer or replay the hit animation.
      if(tenths<this.peakTenths){
        this.recovering=true;
        return;
      }
      this.peakTenths=tenths;
    }
    this.count++;
    this.last=p.time;
    // Snapshot this contact. The simulation retains its previous bonus on
    // vaults and boost pads, neither of which pays a fixed velocity delta.
    const amount=name==='wall'?tune.wallBoost:
      name==='jump'||name==='slide'?p.bonus.amount:null;
    this.reward={name,cm:amount==null?null:Math.round(amount*100)};
    // Multiple rewards before the next draw share one flash.
    this.start=null;
  }
  draw(p,settings,$,dt=0){
    // Share the rounded reading with the edge effect, even with the digits off.
    // Only a front climb uses vertical speed. Sliding down reads zero.
    const speed=displaySpeed(p);
    const cm=Math.round(speed*100);
    // The helmet retains View's optical stretch without the CSS blur layer.
    const blur=this.helmet||settings.speedBlur===false?0:edgePower(p,cm);
    if(blur!==this.blur){
      const edge=$('speedBlur');
      if(!blur||!this.blur)edge.className=blur?'active':'';
      if(blur)edge.style.setProperty('--strength',String(blur));
      this.blur=blur;
    }
    const meter=$('speedMeter');
    meter.hidden=!settings.speedometer;
    if(meter.hidden&&!this.helmet){this.reset();return}
    this.tickChain(p,Math.round(speed*10));
    // Animation uses play time, so opening the pause menu freezes the pulse.
    if(this.last!==-Infinity&&this.start===null)this.start=p.time;
    if(this.helmet){
      const remaining=unit(1-(p.time-this.last)/windowSeconds);
      return this.helmet.draw(p,dt,settings.motion,speed,this,remaining);
    }
    const value=String(cm);
    const digits=$('velocity'),echo=$('speedEcho');
    if(digits.textContent!==value)digits.textContent=value;
    const age=this.start===null?Infinity:p.time-this.start;
    // The current reading controls every amplitude, even with no fresh hit.
    const power=unit((speed-tune.ground)/(shakeSpeed-tune.ground));
    const fast=speed>=shakeSpeed&&!p.respawning;
    const duration=.32+.13*power;
    if(!fast&&age>=duration+.16)return this.clearPulse($);
    this.active=true;
    // Light the small numerals first, then draw a translucent impression
    // back into them. The two layers share the same live reading at impact.
    const u=unit((age-.035)/duration);
    const remaining=1-u*u*(3-2*u);
    const hit=Math.max(0,1-Math.abs(u-.87)/.13);
    const flash=Math.max(0,1-age/.19)**2;
    const glow=(.68+.32*power)*flash+hit*.26;
    meter.style.setProperty('--glow',glow.toFixed(3));
    echo.hidden=u===0||u===1;
    if(!echo.hidden){
      if(echo.textContent!==value)echo.textContent=value;
      const size=1+(1.05+1.52*power)*remaining;
      echo.style.opacity=(Math.min(1,u*7,(1-u)*5)*(.31+.22*power)).toFixed(3);
      echo.style.transform='translateY('+(-(.98-.26*power)*(size-1)).toFixed(3)+'em) scale('+size.toFixed(3)+')';
    }
    // A brief kick as the echo lands, over a separate continuous vibration.
    // Both follow the simulation clock, keeping the unit and camera still.
    const t=age-.035-duration*.76;
    const a=t>0&&t<.23 ? .094*power*power*(1-t/.23)**2 : 0;
    let x=a?a*Math.sin(102*t):0,y=a?a*.62*Math.sin(153*t):0;
    const pop=1+(.055+.075*power)*(flash+hit);
    const rim=$('speedRim');
    rim.hidden=!fast;
    if(fast){
      const time=p.time,extra=unit((speed-shakeSpeed)/7);
      const amplitude=.038+.026*extra;
      const dx=amplitude*(Math.sin(89*time)+.34*Math.sin(143*time));
      const dy=amplitude*(.61*Math.cos(107*time)+.19*Math.sin(53*time));
      if(rim.textContent!==value)rim.textContent=value;
      rim.style.opacity=(.39+.13*extra).toFixed(3);
      rim.style.transform=offset(x-dx*.85+.024*Math.cos(67*time),y-dy,1.045*pop);
      x+=dx;y+=dy;
    }
    digits.style.transform=offset(x,y,pop);
  }
}
