import {View,loadRunners,loadMaterials} from './view.js';
import {lightAt} from './lighting.js';
import {Runner,DT,climbAngleDefaults,normalizeClimbAngle} from './physics.js';
import {Recording} from './ghost.js';
import {ReplayRecorder,courseKey,openReplay} from './replay.js';
import {ReplayPlayer,bindReplayControls} from './replay-player.js';
import {BestStore,replayBytes} from './replay-store.js';
import {replayBridge} from './replay-bridge.js';
import {ToyRanks,rankError} from './rank-service.js';
import {boardFor} from './rank-score.js';
import {ChapterGate} from './unlock-view.js';
import {CharacterSelect} from './character-select.js';
import {canEquip,skinNames} from './skins.js';
import {installToyDisplay} from './toy-display.js';
import {Foley,prepareAudio} from './foley.js';
import {SpeedMeter} from './speed-meter.js';
import {layoutSpeedBlur} from './speed-blur.js';
import {Controls} from './input.js';
import {loadBindings} from './key-bindings.js';
import {moveModes} from './touch-movement.js';
import {TouchLayout} from './touch-layout.js';
import {TouchHaptics} from './touch-haptics.js';
import {bindViewport,viewport} from './viewport.js';
import {clamp,rainAmount,selectLevel,chapter} from './level.js';
import {maps,arenas,chapters,defaultMap,initialMap,prepareCourse} from './maps/catalog.js';
import {$,bindHomeQuality,updateHomeQuality,displayModal,say,updateShortcuts,updateAudio,updateRecord,updateSkinOption,updateGyroOption,screenButton,hud,plungeOpacity} from './interface.js';
import {SceneCache,prepareScene} from './scene-cache.js';
import {showLoading,progress,reveal,hideLoading,failed} from './loading.js';

const cache=new SceneCache((matchMedia('(pointer: coarse)').matches?64:128)*1024*1024);
// Keep the existing storage namespace so previous runs and settings remain available.
const storage={
  read(k){try{return JSON.parse(localStorage.getItem('skyrift-courts-03-'+k))}catch{return null}},
  save(k,v){try{localStorage.setItem('skyrift-courts-03-'+k,JSON.stringify(v));return true}catch{return false}},
  remove(k){try{localStorage.removeItem('skyrift-courts-03-'+k);return true}catch{return false}}
};
const defaults={fov:72,sens:1,motion:matchMedia('(prefers-reduced-motion: reduce)').matches?0:.75,
  ...climbAngleDefaults,
  touchMoveMode:'fixed',touchSensX:1,touchSensY:.75,touchAccel:true,touchWallMode:'smart',autoRun:false,leftJump:false,haptics:false,
  gyro:false,gyroSensX:1,gyroSensY:.75,
  crosshair:true,crosshairColor:'#ffffff',wallAlign:true,speedometer:true,skin:'default',speedBlur:true,
  quality:matchMedia('(pointer: coarse)').matches?0:1,volume:.7,music:.45,muted:false,limbs:true,ghost:false,invert:false};
const settings={...defaults};
const knownSetting=key=>Object.prototype.hasOwnProperty.call(defaults,key);
const saved=storage.read('preferences')||{};
for(const [key,initial] of Object.entries(defaults)){
  const val=saved[key];
  if(key in climbAngleDefaults){settings[key]=normalizeClimbAngle(key,val);continue}
  if(key==='quality'&&![-1,0,1,2].includes(val))continue;
  if(key==='crosshairColor'&&!/^#[0-9a-f]{6}$/i.test(val))continue;
  if(key==='skin'&&!Object.prototype.hasOwnProperty.call(skinNames,val))continue;
  if(key==='touchMoveMode'&&!Object.prototype.hasOwnProperty.call(moveModes,val))continue;
  if((key==='gyroSensX'||key==='gyroSensY')&&(!Number.isFinite(val)||val<0||val>3))continue;
  if(typeof val===typeof initial)settings[key]=val;
}
// Carry the old shared sensitivity over to mobile on first use.
if(saved.touchSensX===undefined)settings.touchSensX=clamp(settings.sens,.25,3);
if(saved.touchSensY===undefined)settings.touchSensY=clamp(Math.round(settings.sens*15)/20,.25,3);
// Respect silence in preferences saved before the music fader existed.
if(saved.volume===0&&saved.music===undefined)settings.music=0;
// Migrate only the preference object. Recorded runs are stored separately.
if(Object.keys(saved).some(k=>!knownSetting(k)))storage.save('preferences',settings);
const query=new URLSearchParams(location.search);
const initial=initialMap(query.get('map'),query.get('arena'));
// The standalone development build is for offline playtesting. The dev
// server also supports normal locked play, so opt in there via the URL.
const playtest=__DEV__&&(!__WEB__||query.has('playtest'));
const progressStorage=__DEV__&&playtest?{
  read:key=>storage.read('playtest-'+key),
  save:(key,value)=>storage.save('playtest-'+key,value),
  remove:key=>storage.remove('playtest-'+key)
}:storage;
const records=new BestStore(progressStorage);
const catKey=id=>id+'-cat';
const canvas=$('world');
const page={
  layout:new TouchLayout(storage,settings),haptics:new TouchHaptics(),
  bindings:loadBindings(storage.read('keybindings')),
  setBindings(keys){
    this.bindings=keys;
    updateShortcuts(keys);
    return storage.save('keybindings',keys);
  },
  ranks:new ToyRanks(playtest?{}:window),
  localTimes(){
    const times={};
    for(const map of maps){
      const best=records.read(courseKey(map));
      if(best)times[map.id]=Math.round(best.time/DT);
    }
    return times;
  },
  deleteLocalBest(id,expectedTicks){
    const map=maps.find(m=>m.id===id);
    if(!map||!records.remove(courseKey(map),expectedTicks))return false;
    if(id===chapter.id){
      this.best=null;
      this.record=false;
      this.ghost.pivot.visible=false;
      this.showSelection(chapter,null);
      this.needsDraw=true;
    }
    return true;
  },
  mode:'menu',modal:'',settings,record:false,tag:null,course:chapters[defaultMap],
  best:null,loading:false,replay:null,capture:null,
  view:null,controls:null,player:null,tape:null,foley:new Foley(),meter:new SpeedMeter(),
  get ghost(){return this.view.ghost},
  inMenu(){return !this.loading&&this.mode==='menu'&&!this.modal},
  playable(){return !this.loading&&this.mode==='run'&&!this.modal},
  cycle(dir){
    const list=chapter.tag?arenas:maps;
    this.choose(list[(list.indexOf(chapter)+dir+list.length)%list.length]);
  },
  waitForAccess(map,retry){
    if(map.id===defaultMap||map.tag||playtest)return false;
    const pending=this.gate.beforePlay();
    if(!pending)return false;
    // A return from the App may have changed accounts. Only retry a click
    // if it still belongs to the same screen, account check and selection.
    const source=chapter,session=this.gate.access.session,screen=$('content').firstElementChild;
    const request=this.accessRequest={};
    const feedback=setTimeout(()=>{
      if(this.accessRequest===request)say('正在确认解锁状态…',8500);
    },350);
    pending.then(()=>{
      clearTimeout(feedback);
      if(this.accessRequest!==request)return;
      this.accessRequest=null;
      if($('notice').textContent==='正在确认解锁状态…')say('');
      if(!document.hidden&&!this.loading&&source===chapter&&session===this.gate.access.session&&
        screen===$('content').firstElementChild)retry();
    });
    return true;
  },
  next(){
    if(this.modal!=='result')return;
    const target=maps[maps.indexOf(chapter)+1];
    if(!target||this.waitForAccess(target,()=>this.next()))return;
    const status=this.gate.access.status(target.id);
    // Keep the completed run intact while the player reviews the tasks.
    if(status!=='playable')return this.open(status==='locked'?'unlock':'comingSoon',target);
    this.menu();
    this.choose(target);
  },
  async playUnlocked(map){
    if(this.modal!=='unlock'||map!==this.modalMap)return;
    if(this.waitForAccess(map,()=>this.playUnlocked(map)))return;
    if(this.gate.access.status(map.id)==='locked')return;
    if(map===chapter)return this.mode==='run'&&!this.player.complete?this.resume():this.start();
    if(this.gate.access.status(map.id)==='comingSoon')return this.open('comingSoon',map);
    this.menu();
    await this.choose(map);
    if(this.inMenu()&&chapter.id===map.id)this.start();
  },
  async choose(m){
    if(!this.inMenu()||this.view?.mapId===m.id)return;
    const previous=this.view?.mapId,first=!previous;
    const focusMap=document.activeElement?.closest('#mapList,#arenaList');
    this.loading=true;
    this.controls?.clear();
    say('');
    let replacing=false;
    try{
      const arena=m.tag;
      const best=arena?null:records.read(courseKey(m));
      this.showSelection(m,best);
      await showLoading(settings.motion);
      const scene=prepareCourse(m.id).then(()=>prepareScene(m.id,cache,first,progress,settings.quality<0)).then(data=>{
        progress('正在载入场景资源',.76);
        return data;
      });
      // All work must settle before a failed switch can hand control back.
      // Otherwise a late response could mutate the next selection.
      const graphics=[scene,loadMaterials(m.id),first?loadRunners():null,arena?import('./tag-game.js'):null];
      prepareAudio(m.id);
      const pending=Promise.allSettled(graphics);
      if(first&&!settings.muted&&(settings.volume||settings.music)){
        await new Promise(requestAnimationFrame);
        this.foley.prime();
      }
      const jobs=await pending;
      const problem=jobs.find(job=>job.status==='rejected');
      if(problem)throw problem.reason;
      const [data,materials,models,mode]=jobs.map(job=>job.value);
      progress('正在准备画面',.82);
      await new Promise(requestAnimationFrame);
      replacing=true;
      if(first){
        this.boot(models,data.noise);
        delete data.noise;
        await new Promise(requestAnimationFrame);
      }else{
        cache.store(previous,this.sceneData);
        this.player.newRun();
        this.ghost.pivot.visible=false;
      }
      this.sceneData=data;
      this.tag?.dispose();
      this.tag=null;
      this.view.buildWorld(data,materials);
      if(m.roofCat&&progressStorage.read(catKey(m.id))===true)this.view.foundCats.add(m.id);
      if(arena)this.tag=new mode.TagGame(this);
      else this.course=m;
      this.view.blend=1;
      this.best=best;
      this.sync();
      await new Promise(requestAnimationFrame);
      await this.view.warmUp(materials,first);
      progress('正在绘制首帧',.94);
      await new Promise(requestAnimationFrame);
      this.view.draw(this.player,0,true,settings);
      if(this.contextLost)return;
      await reveal();
      if(this.contextLost)return;
      this.loading=false;
      this.resetClock();
      focusMap?.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      if(first){
        if(__DEV__&&query.has('qa'))import('./preview.js').then(module=>module.preview(this));
        requestAnimationFrame(t=>this.frame(t));
      }
    }catch(error){
      console.error(error);
      if(previous&&!replacing){
        selectLevel(previous);
        failed('地图载入失败，请检查网络连接',()=>{
          this.loading=false;
          hideLoading();
          this.sync();
          this.resetClock();
        });
      }else failed('载入失败，请检查网络或 WebGL 2 支持');
    }
  },
  set(key,v){
    if(!knownSetting(key))return;
    if(key==='skin'&&!canEquip(this.gate.access,v))return;
    settings[key]=key in climbAngleDefaults?normalizeClimbAngle(key,v):v;
    if(key in climbAngleDefaults)this.player.setClimbAngles(settings);
    if(key==='skin')this.equip();
    if((key==='volume'||key==='music')&&v>0)settings.muted=false;
    if(key==='quality'){
      this.view.quality(v);
      updateHomeQuality(v);
    }
    if(key==='haptics'&&!v)this.haptics.stop();
    this.needsDraw=true;
    updateAudio(settings);
    this.syncMusic();
    storage.save('preferences',settings);
  },
  syncMusic(){
    this.foley.music?.set(chapter.id,(this.playable()||this.replay&&!this.replay.paused)&&!settings.muted?settings.music:0);
  },
  mute(){
    const silent=!settings.volume&&!settings.music;
    const off=settings.muted||silent;
    if(silent)this.set('volume',defaults.volume);
    this.set('muted',!off);
    if(!this.inMenu())say(off?'声音已开启':'已静音',1250);
  },
  gyroChanged(status){
    const enabled=status==='ready';
    if(settings.gyro!==enabled)this.set('gyro',enabled);
    updateGyroOption(status);
  },
  setTouch(){
    const show=this.controls.touch&&this.mode==='run';
    this.controls.gyro.sync(this.controls.touch&&this.playable());
    $('touch').hidden=!show;document.body.classList.toggle('touching',show);
    this.layout.mount(this.modal==='layout'?$('layoutArea'):show&&!this.modal?$('touch'):null);
  },
  showSelection(map,best){
    const arena=!!map.tag;
    document.body.classList.toggle('tagMode',arena);
    // Direct arena links keep a way back, without a public mode selector.
    $('tagMode').hidden=!arena;
    $('start').textContent=arena?'开始追逃':'开始游戏';
    for(const el of [$('atlas'),$('record'),$('watchBest'),document.querySelector('[data-open=ranks]')])el.hidden=arena;
    for(const b of $('mapList').children)b.setAttribute('aria-pressed',b.dataset.map===map.id);
    updateRecord(best);
    $('watchBest').classList.toggle('available',!!best?.replay);
  },
  get activeSkin(){
    // Local preferences record a choice, never proof of a Toy interaction.
    return canEquip(this.gate.access,settings.skin)?settings.skin:'default';
  },
  pendingSkins:new Set(),
  async loadSkin(id){
    this.pendingSkins.add(id);
    try{
      await this.view.prepareSkin(id);
    }catch{
      if(this.activeSkin===id){
        this.set('skin','default');
        say('角色载入失败，请重试');
      }
    }finally{
      this.pendingSkins.delete(id);
    }
    // Loading may outlive the dialog, a later choice or an account switch.
    if(this.activeSkin===id)this.equip();
    this.characters?.render(this.characters.busy);
  },
  equip(){
    if(!this.view)return;
    const id=this.activeSkin;
    const skin=this.view.models[id]?id:'default';
    if(skin!==id&&!this.pendingSkins.has(id))this.loadSkin(id);
    const changed=this.view.skin!==skin;
    if(changed)this.needsDraw=true;
    this.view.equip(skin);
    this.foley.setPilot(skin==='pilot');
    if(changed||!this.playable())this.cancelShock();
    // SRP v1 recordings have speed but no chain bonuses or full combo history.
    this.meter.setHelmet(skin==='pilot'&&this.mode==='run',$);
    if(this.modal==='options')updateSkinOption(this);
  },
  cancelShock(){
    if(this.view.speedLens.shock>=0)this.needsDraw=true;
    this.view.speedLens.resetShock(this.player);
    this.foley.stopTrack('blast');
  },
  showCharacters(root){
    this.characters=new CharacterSelect(this,root);
    this.characters.open();
  },
  sync(){
    this.accessRequest=null;
    this.syncMusic();
    const home=this.mode==='menu';
    document.body.dataset.mode=this.mode;
    $('home').hidden=!home;
    $('utilities').hidden=!home;
    $('hud').hidden=home||!!this.modal;
    $('speedBlur').toggleAttribute('data-lite',settings.quality<0);
    this.equip();
    $('watchBar').hidden=!this.replay;
    $('crosshair').hidden=!(this.playable()||this.replay)||!settings.crosshair;
    $('crosshair').style.backgroundColor=settings.crosshairColor;
    $('home').inert=$('utilities').inert=this.loading||!!this.modal;
    if(home)this.showSelection(chapter,this.best);
    $('summerStatus').hidden=!chapter.pinwheels;
    $('checkpoint').hidden=!!this.tag;
    if(home||this.replay||!plungeOpacity(this.player)){
      $('flash').classList.remove('plunge');
      $('flash').style.opacity='0';
      this.falling=false;
    }
    this.haptics.stop();
    this.characters=null;
    displayModal(this,this.modal);
    this.setTouch();
  },
  watchBest(){
    if(!this.inMenu()&&this.modal!=='result')return;
    if(!this.best)return say('通关后即可回看个人最佳');
    if(!this.best.replay)return say('这次成绩没有回放，追平或刷新最佳后即可回看');
    try{
      this.watch(openReplay(replayBytes(this.best),courseKey(),this.best.time));
    }catch{say('回放数据已损坏或版本不匹配')}
  },
  watch(track,rank){
    const replay=new ReplayPlayer(this,track,rank);
    this.mode='replay';this.modal='';this.replay=replay;
    this.controls.unlock();this.ghost.pivot.visible=false;
    this.view.blend=this.view.endTime=0;this.view.body.reset();
    this.meter.reset();this.foley.unlock();
    this.sync();say('');this.resetClock();
    $('watchToggle').focus({preventScroll:true});
  },
  menu(){
    const wasWatching=!!this.replay;
    this.replay=this.tape=this.capture=null;
    this.mode='menu';this.modal='';this.controls.unlock();this.player.newRun();
    this.tag?.reset();
    this.ghost.pivot.visible=false;
    this.sync();say('');
    if(wasWatching)$('watchBest').focus({preventScroll:true});
  },
  start() {
    if(this.loading||this.replay||this.waitForAccess(chapter,()=>this.start()))return;
    const status=this.tag?'playable':this.gate.access.status(chapter.id);
    if(status==='comingSoon')return this.open('comingSoon');
    if(status==='locked'){
      if(this.modal!=='unlock')this.open('unlock');
      return;
    }
    const home=this.mode==='menu';
    this.mode='run';this.modal='';
    this.foley.stopTrack('cry');
    this.meter.reset();this.player.newRun();this.record=false;
    this.tape=this.tag?null:new Recording();
    this.capture=this.tag?null:new ReplayRecorder();
    this.tag?.start();
    this.cancelShock();
    this.view.blend=0;this.view.body.reset();
    this.foley.unlock();
    this.controls.clear();this.sync();say('');
    if(home&&settings.motion)$('flash').animate?.([{opacity:.9},{opacity:0}],{duration:460,easing:'ease-out'});
    this.controls.lock();
    this.resetClock();
    if(!this.tag&&!playtest&&(window.toy||window.toyReady))this.ranks.enter(chapter.id);
  },
  resetClock(){
    this.last=performance.now();this.acc=0;
  },
  open(dialog,map=chapter){
    if(!dialog)return;
    if(dialog==='layout')this.layoutFrom=this.modal;
    this.modal=dialog;this.modalMap=map;this.controls.unlock();say('');
    this.sync();
  },
  pause(){
    if(this.replay){this.replay.setPaused(true);return}
    if(!this.modal && this.mode!=='menu')this.open('pause');
  },
  returnToCheckpoint(){
    if(this.tag)return;
    if(this.modal==='pause')return this.resume(true);
    if(this.playable())this.player.returnToCheckpoint();
  },
  resume(toCheckpoint=false){
    if(this.mode==='menu'||this.player.complete)return;
    if(this.waitForAccess(chapter,()=>this.resume(toCheckpoint)))return;
    if(!this.tag&&this.gate.access.status(chapter.id)!=='playable')return this.open('unlock');
    this.modal='';this.controls.clear();
    if(toCheckpoint)this.player.returnToCheckpoint();
    this.foley.unlock();this.sync();
    this.controls.lock();
    this.resetClock();
  },
  escape(){
    if(this.replay){this.menu();return}
    if(this.modal==='characters'){
      this.modal='';this.sync();
      document.querySelector('[data-open=characters]').focus({preventScroll:true});
      return;
    }
    if(this.modal==='layout')return this.open(this.layoutFrom);
    if(this.modal==='unlock'||this.modal==='comingSoon'){
      const failure=$('dialog').querySelector('.unlockFailure[open]');
      if(failure){failure.close();return}
      if(this.mode==='run'&&this.player.complete){
        this.open('result');
        $('overlay').classList.remove('reunion','epilogue');
        $('content').querySelector('[data-do=next]')?.focus({preventScroll:true});
        return;
      }
      if(this.mode!=='menu')this.menu();
      else{this.modal='';this.sync()}
      $('start').focus({preventScroll:true});
      return;
    }
    if(this.modal==='ranks'){
      const result=this.mode==='run'&&this.player.complete;
      this.modal=result?'result':'';
      this.sync();
      if(result)$('overlay').classList.remove('reunion','epilogue');
      document.querySelector(result?'[data-do=ranks]':'[data-open=ranks]')?.focus({preventScroll:true});
      return;
    }
    if(this.modal==='result'||this.modal==='tagResult'){this.menu();return}
    if(this.modal==='pause'){this.resume();return}
    if(!this.modal){this.pause();return}
    this.modal=this.mode==='menu'?'':'pause';
    this.sync();
  },
  event(name,n){
    const p=this.player;
    // Only the live runner emits this contact here, even when audio is muted.
    if(name==='catMeow'&&chapter.roofCat&&!this.view.foundCats.has(chapter.id)){
      this.view.foundCats.add(chapter.id);
      progressStorage.save(catKey(chapter.id),true);
    }
    this.capture?.event(name,n);
    this.meter.event(name,p);
    this.foley.event(name,n,p);
    if(name==='fall'||name==='respawn')this.cancelShock();
    if(this.controls?.touch&&settings.haptics&&this.playable())this.haptics.event(name,n,p);
    if(name==='save'&&chapter.checkpoints)say('已解锁复活点',1100);
    if(name==='respawn')this.controls.clear();
  },
  finish(){
    const p=this.player;
    // A second tab may have improved or deleted the best during this run.
    const key=courseKey();
    this.best=records.read(key);
    const first=this.gate.access.firstFinish(!this.best&&!maps.some(map=>records.read(courseKey(map))));
    this.record=!this.best||p.time<this.best.time;
    if(this.record||(!this.best.replay&&p.time===this.best.time)){
      let bytes=null;
      try{bytes=this.capture.finish(p)}catch(error){console.warn('回放未能保存',error)}
      this.best=records.save(key,this.tape.toResult(p),bytes,this.best);
      const detail=bridge?.metadata();
      if(detail){
        window.dispatchEvent(new CustomEvent('runyourways:best',{detail}));
        window.dispatchEvent(new CustomEvent('skyrift:best',{detail}));
      }
    }
    this.capture=this.tape=null;
    this.needsDraw=true;this.open('result');
    if(playtest)return;
    // Count the delay from the result screen, alongside score submission.
    const resultDelay=new Promise(resolve=>setTimeout(resolve,750));
    const link=$('content').querySelector('[data-do=ranks]');
    let submission;
    if(window.toy||window.toyReady){
      submission=this.ranks.submit(boardFor(chapter.id),{[chapter.id]:Math.round(p.time/DT)}).catch(error=>{
        if(link.isConnected&&error?.type!=='offline')say(rankError(error),3200);
        return {hadScore:!!error?.hadScore};
      });
    }
    // Wait for the platform's first-score consent dialog. An old result
    // must never interrupt another run or a player already choosing a map.
    Promise.all([first,submission,resultDelay]).then(([isFirst,score])=>{
      if(isFirst&&!score?.hadScore&&link.isConnected&&this.modal==='result'&&!this.gate.access.followed)
        this.gate.invite();
    });
  },
  mix(p,dt,active){
    if(!this.foley.ac)return;
    const [exposure]=lightAt(this.view.volume,p.x,p.y+p.eye,p.z);
    this.foley.mix(p,settings.muted?0:settings.volume,active,rainAmount(p.z,p.x),exposure,this.view.un.time.value+dt);
  },
  frame(now){
    if(this.loading){
      requestAnimationFrame(t=>this.frame(t));
      return;
    }
    const dt=clamp((now-this.last)/1000,0,.12);
    this.last=now;
    if(this.replay){
      this.replay.frame(dt);
      requestAnimationFrame(t=>this.frame(t));
      return;
    }
    const home=this.mode==='menu',p=this.player;
    if(!home&&!this.modal&&!this.frozen){
      this.acc+=dt;
      while(this.acc>=DT&&!this.modal){
        const phase=p.climbPhase;
        const input=this.controls.read();
        if(this.tag)this.tag.tick(input);
        else p.tick(input);
        if(this.view.skin==='pilot'){
          this.meter.tickChain(p);
          if(this.view.speedLens.tickPilot(p))this.foley.boom();
          // The climbing animation plants a new gauntlet every half cycle.
          if(p.action==='climb'&&Math.floor(2*p.climbPhase)>Math.floor(2*phase))
            this.foley.climbStep(Math.floor(2*p.climbPhase),p.time);
        }
        this.acc-=DT;
        if(this.tag){
          if(this.tag.round.phase==='over'){
            this.needsDraw=true;
            this.open('tagResult');
            break;
          }
          continue;
        }
        this.tape.tick(p);
        this.capture.tick(p,settings);
        // finish is emitted inside tick. Commit only after the terminal pose.
        if(p.complete){this.finish();break}
      }
      if(!this.tag)this.ghost.render(this.best,p,settings.ghost);
    }
    const subject=this.tag?.subject??p;
    this.mix(subject,dt,!home&&!this.modal);
    if(!document.hidden){
      if(!this.modal||this.needsDraw||home||(chapter.pinwheels||chapter.finale)&&p.complete){
        if(!home)this.tag?.draw();
        this.view.draw(subject,dt,home,settings);this.needsDraw=false;
      }
      if(!home&&!this.modal)hud(this,subject,dt);
    }
    requestAnimationFrame(t=>this.frame(t));
  },
  initMenu(){
    bindHomeQuality(this);
    for(const m of maps){
      const el=document.createElement('button');
      el.dataset.map=m.id;
      el.innerHTML='<small>'+m.number+'</small>'+m.theme;
      if(__DEV__&&playtest)el.setAttribute('aria-label',m.theme);
      el.onclick=()=>this.choose(m);
      $('mapList').append(el);
    }
    if(__DEV__&&playtest){
      // No Toy account checks, first-clear prompt or cloud writes in this mode.
      this.gate={access:{status:()=>'playable',firstFinish:()=>false,driverUnlocked:true,videoUnlocked:true}};
      document.title+=' · 全图测试';
      $('record').querySelector('span').textContent='测试最佳';
      document.querySelector('[data-open=ranks]').textContent='本机成绩';
    }else this.gate=new ChapterGate(this);
    updateAudio(settings);
    screenButton();
  },
  boot(models,noise) {
    this.view=new View(canvas,models,noise,settings.quality);
    this.equip();
    this.player=new Runner((e,n)=>this.event(e,n));
    this.player.setClimbAngles(settings);
    this.controls=new Controls(this);
    updateShortcuts(this.bindings);
    bindReplayControls(this);
    $('watchBest').onclick=()=>this.watchBest();
    $('start').onclick=()=>this.start();
    $('tagMode').onclick=()=>this.choose(this.course);
    $('audioBtn').onclick=()=>this.mute();
    $('pauseBtn').onclick=()=>this.pause();
    $('checkpoint').onclick=()=>this.returnToCheckpoint();
    $('restart').onclick=()=>this.start();
    $('close').onclick=()=>this.escape();
    $('overlay').addEventListener('click',e=>{if(e.target===$('overlay'))this.escape()});
    for(const b of document.querySelectorAll('[data-open]'))b.onclick=()=>this.open(b.dataset.open);
    $('content').addEventListener('click',e=>{
      const id=e.target.closest('[data-do]')?.dataset.do;
      if(!id)return;
      if(id==='close')this.escape();
      if(id==='defaults'){
        this.controls.gyro.disable();
        if(this.controls.touch)this.layout.reset(true);
        Object.assign(settings,defaults);
        this.player.setClimbAngles(settings);
        this.set('quality',defaults.quality);this.sync();
      }
      if(id==='layout')this.open('layout');
      if(id==='help'||id==='options'||id==='ranks')this.open(id);
      if(id==='menu')this.menu();
      if(id==='watch')this.watchBest();
      if(id==='next')this.next();
      if(id==='checkpoint')this.returnToCheckpoint();
      if(id==='restart')this.start();
      if(id==='resume')this.resume();
    });
    const layoutEdges=()=>layoutSpeedBlur($('speedBlur'),viewport.width,viewport.height);
    layoutEdges();
    display.attach(this.controls,()=>{
      this.view.resize();this.needsDraw=true;layoutEdges();this.layout.draw();
    });
    window.addEventListener('pageshow',()=>this.resetClock());
  },
};
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();
  if(page.controls)page.pause();
  page.canRestore=!!page.view&&!page.loading;
  page.contextLost=true;
  page.loading=true;
  failed('画面中断，请重新载入');
});
canvas.addEventListener('webglcontextrestored',()=>{
  if(!page.canRestore)return;
  page.contextLost=page.loading=false;
  hideLoading();
  page.sync();
  page.needsDraw=true;
  page.resetClock();
});
const bridge=playtest?null:replayBridge(page);
if(bridge){
  window.RunYourWaysReplay=bridge;
  // Existing embeds can still use the previous bridge and best-score event.
  window.SkyRiftReplay=bridge;
}
const landscapeButton=$('landscapeBtn');
const display=bindViewport(landscapeButton);
page.initMenu();
if(!playtest&&!landscapeButton.gameDisplay)installToyDisplay(window,display,$('screenBtn'));
page.choose(initial);
