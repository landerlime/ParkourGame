import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {SpeedLens} from '../src/speed-blur.js';
import {DT} from '../src/physics.js';

test('one pilot boom per high-speed crossing, with 90 ticks of glow independent of frame rate',()=>{
  const lens=new SpeedLens({matches:false});
  const p={time:48,started:true,speed:17.99};
  assert.equal(lens.tickPilot(p),false);
  p.speed=18;
  assert.equal(lens.tickPilot(p),true);
  assert.equal(lens.shock,0);
  for(let i=1;i<=160;i++){
    p.time+=DT;
    p.speed=i%2?17.86:23;
    assert.equal(lens.tickPilot(p),false);
    if(i<90)assert.ok(Math.abs(lens.shock-i/90)<1e-8);
    else assert.equal(lens.shock,-1);
  }
  p.speed=16.99;
  assert.equal(lens.tickPilot(p),false);
  p.speed=21;
  assert.equal(lens.tickPilot(p),true);
  lens.resetShock(p);
  assert.equal(lens.shock,-1);
  assert.equal(lens.tickPilot(p),false);
});

test('falling, restarting and a finish clear the wave, and a short dip cannot overlap a playing boom',()=>{
  for(const stop of [{started:false},{complete:true},{respawning:.3}]){
    const lens=new SpeedLens({matches:false});
    const p={speed:21,time:1,started:true};
    assert.ok(lens.tickPilot(p));
    p.speed=13;p.time+=.2;
    assert.equal(lens.tickPilot(p),false);
    p.speed=20;p.time+=.2;
    assert.equal(lens.tickPilot(p),false);
    assert.ok(Math.abs(lens.shock-.4/.75)<1e-8);
    assert.equal(lens.tickPilot({...p,...stop}),false);
    assert.equal(lens.shock,-1);
  }
});

test('the pilot glow stays in the outer 2.8% of the short side with a soft fade and no frame copy',()=>{
  const reduced={matches:false},lens=new SpeedLens(reduced);
  let renders=0;
  const renderer={autoClear:true,domElement:{width:844,height:390},render(mesh){
    renders++;
    assert.equal(this.autoClear,false);
    assert.equal(mesh.geometry,lens.mesh.geometry);
    assert.equal(mesh.material.transparent,true);
    const {width,height}=this.domElement;
    const {band,strength}=mesh.material.uniforms;
    const widthPx=Math.min(width,height)*.028;
    assert.ok(Math.abs(band.value.x*width/2-widthPx)<1e-6);
    assert.ok(Math.abs(band.value.y*height/2-widthPx)<1e-6);
    assert.ok(strength.value>=0&&strength.value<=.13);
  }};
  lens.drawShock(renderer,null);
  assert.equal(renders,0);
  const p={speed:19,started:true,time:1};
  lens.tickPilot(p);
  lens.drawShock(renderer,null);
  const mesh=lens.glow;
  const level=mesh.material.uniforms.strength;
  assert.equal(level.value,0);
  p.time=1.18;
  lens.tickPilot(p);
  lens.drawShock(renderer,null);
  assert.ok(Math.abs(level.value-.13)<1e-6);
  reduced.matches=true;
  renderer.domElement={width:390,height:844};
  lens.drawShock(renderer,null);
  assert.equal(lens.glow,mesh);
  assert.ok(Math.abs(level.value-.065)<1e-6);
  p.time=1.66;
  lens.tickPilot(p);
  lens.drawShock(renderer,null);
  assert.ok(level.value>0&&level.value<.01);
  p.time=1.75;
  lens.tickPilot(p);
  lens.drawShock(renderer,null);
  assert.equal(renders,4);
  assert.equal(renderer.autoClear,true);
});

// Resolve the normal asset imports without opening a browser or audio device.
const {outputFiles}=await build({entryPoints:['src/foley.js'],write:false,
  format:'esm',bundle:true,loader:{'.wav':'file','.mp3':'file'},outdir:'out',
  define:{__WEB__:'false',__STRAND_CRY__:'false',__DEV__:'false'}});
const js=outputFiles.find(f=>f.path.endsWith('foley.js'));
const {Foley,pilotClips}=await import('data:text/javascript;base64,'+Buffer.from(js.contents).toString('base64'));

test('all ten short sound regions fit exactly in a single mono file and the boom lasts 750 ms',()=>{
  const bytes=readFileSync(new URL('../assets/pilot-fx.wav',import.meta.url));
  const rate=bytes.readUInt32LE(24);
  assert.equal(rate,24000);
  assert.equal(bytes.readUInt16LE(22),1);
  assert.equal(Object.keys(pilotClips).length,10);
  let end=0;
  for(const [key,[offset,duration]] of Object.entries(pilotClips)){
    assert.equal(offset,end);
    end=offset+duration;
    const samples=new Int16Array(bytes.buffer,bytes.byteOffset+44+offset*48,duration*24);
    assert.equal(samples[0],0);
    assert.equal(samples.at(-1),0);
    assert.ok(samples.some(v=>Math.abs(v)>12000),key);
    assert.ok(samples.every(v=>Math.abs(v)<22500),key);
  }
  assert.equal(end*48,bytes.length-44);
  assert.equal(pilotClips.pilotBoom[1],750);
});

test('pilot cues follow contacts and never replace a regular runner or stack on the wall entry step',()=>{
  const rig=new Foley();
  const p={time:1,speed:8,wall:null};
  const cues=[];
  rig.play=key=>{cues.push(key)};
  rig.setPilot(true);
  rig.event('step',8,p);
  assert.equal(cues.pop(),'step0'); // ordinary fallback during decode
  rig.buffers.pilot={};
  for(let i=0;i<3;i++)rig.event('step',8,p);
  rig.event('climb',0,p);
  rig.climbStep(2,p.time);
  rig.climbStep(1,p.time+.18);
  rig.climbStep(2,p.time+.36);
  p.wall={};
  rig.event('wall',0,p);
  rig.event('step',12,p);
  p.time+=.18;
  rig.event('step',12,p);
  rig.event('kick',0,p);
  rig.event('land',11,p);
  rig.boom();
  assert.deepEqual(cues,['pilotStep0','pilotStep1','pilotStep2','pilotGrip','pilotBrace','pilotGrip',
    'pilotWall0','pilotWall1','pilotBrace','pilotJet','pilotLand','pilotBoom']);
  cues.length=0;
  rig.setPilot(false);
  rig.event('wall',0,p);
  rig.event('step',12,p);
  rig.climbStep(1,2);
  rig.boom();
  assert.deepEqual(cues,['wallGrip','step1']);
});

test('the boom uses the normal effects volume without extending into room reflections',()=>{
  const rig=new Foley();
  const calls=[],destinations=[];
  rig.ac={currentTime:2,createBufferSource:()=>({playbackRate:{},connect(){},start(...args){calls.push(args)}}),
    createGain:()=>({gain:{},connect(node){destinations.push(node)}})};
  rig.out={};rig.returnBus={};rig.buffers.pilot={};
  rig.setPilot(true);
  rig.boom();
  assert.deepEqual(calls,[[2,2.465,.75]]);
  assert.equal(rig.blast.gain.value,.31);
  assert.equal(destinations.length,1);
  assert.equal(destinations[0],rig.out);
  rig.blast.source.onended();
  assert.equal(rig.blast,null);
});
