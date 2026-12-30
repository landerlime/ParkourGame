import test from 'node:test';
import assert from 'node:assert/strict';
import {Controls} from '../src/input.js';
import {GyroLook} from '../src/gyro-look.js';
import {TouchLook} from '../src/touch-look.js';
import {viewport} from '../src/viewport.js';

const degree=Math.PI/180;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
function camera(t,angle=0,sideways=false){
  viewport.sideways=sideways;
  const host=Object.assign(new EventTarget(),{
    screen:{orientation:{angle}},document:{hidden:false},setTimeout,clearTimeout
  });
  const player={pitch:0,yaw:0};
  const settings={gyro:true,gyroSensX:1,gyroSensY:1};
  const page={player,settings,playable:()=>!page.modal};
  const controls=Object.assign(Object.create(Controls.prototype),{page,touch:true});
  const gyro=new GyroLook(host,()=>{},(yaw,pitch)=>controls.gyroTurn(yaw,pitch),true);
  gyro.sync(true);
  t.after(()=>{gyro.disable();viewport.sideways=false});
  let time=0;
  function send(alpha,beta,dt=10,gamma=0){
    const event=Object.assign(new Event('devicemotion'),{rotationRate:{alpha,beta,gamma}});
    Object.defineProperty(event,'timeStamp',{value:time+=dt});
    host.dispatchEvent(event);
  }
  return {host,player,settings,page,controls,gyro,send};
}

test('upright, landscape and CSS-rotated screens agree on turning right and looking up',t=>{
  for(const [angle,sideways,x,y] of [
    [0,false,8,-12],[90,false,-12,-8],[0,true,-12,-8],
    [180,false,-8,12],[-90,false,12,8],[270,false,12,8]
  ]){
    const {player,send}=camera(t,angle,sideways);
    for(let i=0;i<=100;i++)send(x,y);
    close(player.yaw,12*degree);
    close(player.pitch,8*degree);
  }
});

test('sensitivity and inversion apply per axis at the sensor rate, including a disabled axis',t=>{
  for(const hz of [30,60,120]){
    const {player,settings,send}=camera(t);
    Object.assign(settings,{gyroSensX:1.5,gyroSensY:.5,invert:true});
    for(let i=0;i<=hz;i++)send(30,60,1000/hz);
    close(player.yaw,-90*degree);
    close(player.pitch,-15*degree);
    settings.gyroSensX=0;
    for(let i=0;i<hz;i++)send(210,50,1000/hz);
    close(player.yaw,-90*degree);
    close(player.pitch,-1.527);
  }
});

test('drift and roll leave wall alignment alone, deliberate turns combine with touch',t=>{
  const {player,settings,send}=camera(t);
  player.wall={manual:false,alignYaw:0,alignPitch:0};
  for(let i=0;i<500;i++)send(.5,-.5,10,90);
  assert.equal(player.wall.manual,false);
  close(player.yaw,0);close(player.pitch,0);
  send(0,-60);send(0,-60);
  close(player.yaw,1.2*degree);
  assert.equal(player.wall.manual,true);
  const thumb=new TouchLook();
  thumb.begin(0);
  thumb.move(60,0,10,600,player,{...settings,touchAccel:false});
  close(player.yaw,1.2*degree+.355);
});

test('a pause, invalid reading, time jump or change of screen angle cannot move the view on resume',t=>{
  const {host,player,send,gyro}=camera(t);
  send(0,0);
  send(10,10,0);send(10,10,-3);send(10,10,5000);
  send(null,20);send(20,10);
  host.screen.orientation.angle=90;
  send(50,25);
  gyro.sync(false);
  send(20,20);
  gyro.sync(true);
  send(50,25);
  gyro.reset();send(50,25);
  close(player.yaw,0);close(player.pitch,0);
  send(50,25);
  close(player.yaw,-.5*degree);close(player.pitch,-.25*degree);
  gyro.disable();send(50,25);
  close(player.yaw,-.5*degree);
});

test('blocked game states discard motion instead of accumulating a turn for later',t=>{
  const {page,player,controls,send}=camera(t);
  send(0,0);
  for(const [target,key] of [[player,'mount'],[player,'complete'],[player,'respawning'],[page,'modal'],[page,'frozen']]){
    target[key]=true;send(45,-25);target[key]=false;
  }
  controls.touch=false;send(45,-25);controls.touch=true;
  close(player.yaw,0);close(player.pitch,0);
  send(45,-25);
  close(player.yaw,.25*degree);close(player.pitch,.45*degree);
});
