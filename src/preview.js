// Local visual checks only. This module is removed from the release.
import { Pilot } from './pilot.js';
import { DT,Runner,tune } from './physics.js';
import { Vector3 } from 'three';

// Inspect the complete skin using the very same mesh, shader and clip as
// gameplay. Kept outside the Toy build with the other local previews.
function replayRunner(page){
  const {view,player,settings}=page;
  const {body}=view,rig=body.rig;
  const mesh=rig.mesh('full',body.lower.material);
  const measure=Object.assign(new Runner(),{vz:tune.ground});
  measure.tick({forward:1});
  const game=measure.stepPhase/DT,original=2*Math.PI/rig.model.run.duration;
  const origin=new Vector3();
  mesh.position.set(1,0,-2.11);
  mesh.rotation.y=-2.03;
  view.scene.add(mesh);
  page.mode='preview';
  page.frozen=true;
  page.escape=()=>location.assign('/');
  Object.assign(player,{x:1,y:0,z:0,eye:1.1,yaw:0,pitch:-.123});
  Object.assign(settings,{limbs:false,motion:0,fov:57});
  view.blend=0;
  page.sync();
  document.getElementById('hud').hidden=true;
  const canvas=document.getElementById('world');
  canvas.style.cursor='grab';
  let paused=false,native=false,phase=0,drag;
  const panel=document.createElement('nav');
  panel.setAttribute('aria-label','跑姿预览');
  panel.style.cssText='position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;gap:clamp(14px,3vw,44px);padding:16px 4px calc(5px + var(--safeB));background:linear-gradient(transparent,#0f1413d9);font-size:clamp(13px,2vw,16px);text-shadow:0 1px 4px #111';
  panel.innerHTML='<button>暂停</button><button>游戏步频</button><button>转身</button><button>进入游戏</button>';
  const [pause,pace,rotate,play]=panel.children;
  pause.onclick=()=>{paused=!paused;pause.textContent=paused?'继续':'暂停'};
  pace.onclick=()=>{native=!native;pace.textContent=native?'动画原速':'游戏步频'};
  rotate.onclick=()=>{mesh.rotation.y+=Math.PI/2};
  play.onclick=()=>location.assign('/');
  document.body.append(panel);
  canvas.addEventListener('pointerdown',e=>{
    drag=e.clientX;canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag==null)return;
    mesh.rotation.y+=(e.clientX-drag)*.012;drag=e.clientX;
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;canvas.style.cursor='grab'});
  view.previewFrame=dt=>{
    if(!paused)phase+=dt*(native?original:game);
    rig.sample(phase);
    for(const key of rig.names)rig.blend(key,1,origin);
    for(const side of body.sides){
      side.contact.copy(rig.tracks[side.name+'ToeBase'].position)
        .applyQuaternion(mesh.quaternion).add(mesh.position);
    }
    body.brightness(player,0,view.cam,dt);
  };
}

export function preview(page){
  const query=new URLSearchParams(location.search);
  if(!query.has('qa'))return;
  const p=page.player;
  document.getElementById('shade').style.transition='none';
  page.settings.muted=true;
  page.settings.motion=.72;
  page.settings.fov=Number(query.get('fov'))||72;
  if(query.has('runner'))return replayRunner(page);
  if(query.has('touch'))page.controls.touch=true;
  if(query.has('eye')||query.has('at')||query.has('climb')||query.has('vault')||query.has('drop')||query.has('pose')){
    page.mode='preview';
    const bot=new Pilot();
    let i=0;
    if(query.has('pose')){
      // Inspect a particular point of the authored gait or a transition.
      const mode=query.get('pose'),frame=Number(query.get('frame'))||0;
      const phase=2*Math.PI*frame/page.view.body.rig.model.run.frames;
      Object.assign(p,{x:1,z:0,y:0,yaw:0,pitch:0,stepPhase:phase,stride:phase/Math.PI});
      if(mode==='run')p.vz=tune.ground;
      if(mode==='slide'){
        p.vz=tune.ground;
        for(;i<36;i++)p.tick({forward:1,crouch:true,slide:i===0});
      }
      if(mode==='ghost'){
        const yaw=Number(query.get('angle')||145)*Math.PI/180;
        const sample=[100,0,260,yaw*100,phase*100,0,0,0];
        const next=sample.slice();
        next[2]+=40;
        page.ghost.render({samples:[sample,next]},p,true);
        p.pitch=-.23;
      }
    }else if(query.has('drop')){
      // Compare the camera at the same landing and time after contact.
      // 'drop' is the incoming horizontal speed in cm/s, 'at' is in seconds.
      const vz=Math.min(20,Math.max(0,Number(query.get('drop'))||0)/100);
      const steps=Math.round(Math.sqrt(16/tune.gravity)/DT);
      Object.assign(p,{x:1,y:8,z:-1-vz*steps*DT,vz,ground:false,fallPeak:8,coyote:0,started:true});
      page.mode='run';page.settings.motion=.75;
      const crouch=!query.has('release');
      for(;i<240&&!p.ground;i++)p.tick({slide:i===0&&crouch,crouch});
      const end=Math.min(1,Number(query.get('at')??.12));
      for(i=0;i<Math.round(end/DT);i++)p.tick({crouch});
    }else if(query.has('vault')){
      const gap=Math.max(0,Math.min(4,Number(query.get('vault'))));
      Object.assign(p,{x:4.09-gap,y:-.45,floor:-.45,z:34,yaw:Math.PI/2,pitch:-.25,vx:12.6});
      page.mode='run';
      const end=Math.min(1,Number(query.get('at')??.16));
      for(;i<Math.round(end/DT);i++)p.tick({forward:1,jump:i===0});
    }else if(query.has('climb')){
      Object.assign(p,{x:-.89,z:13,yaw:-Math.PI/2});
      const end=Math.min(2,Number(query.get('climb')));
      for(;i<Math.round(end/DT);i++)p.tick({jump:i===0});
    }else if(query.has('at')){
      const end=Math.max(0,Math.min(160,Number(query.get('at'))));
      while(i++<Math.round(end/DT))p.tick(bot.drive(p));
    }else{
      const [x,y,z,yaw=0,pitch=0]=query.get('eye').split(',').map(Number);
      Object.assign(p,{x,y:y-p.eye,z,yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180});
    }
    if(query.has('pitch'))p.pitch=Number(query.get('pitch'))*Math.PI/180;
    if(query.has('touch')||query.has('hud'))page.mode='run';
    page.view.blend=0;
    page.sync();
    if(page.mode==='preview')document.getElementById('hud').hidden=true;
    page.view.draw(p,.16,false,page.settings);
    page.frozen=true;
  }
  if(query.has('stats')){
    let count=0,t=performance.now();
    const out=document.createElement('output');
    out.style='position:fixed;right:8px;bottom:2px;color:#fff;background:#0008;font:14px monospace;z-index:999';
    document.body.append(out);
    function stats(now){
      if(page.mode==='run'&&!page.frozen){out.remove();return}
      count++;
      if(now-t>1100){
        const gl=page.view.ren.info.render;
        out.textContent=Math.round(count*1000/(now-t))+' fps • '+gl.triangles+' triangles • '+gl.calls+' calls';
        count=0;t=now;
      }
      requestAnimationFrame(stats);
    }requestAnimationFrame(stats);
  }
}
