import test from 'node:test';
import assert from 'node:assert/strict';
import {getEventListeners} from 'node:events';
import {GyroLook} from '../src/gyro-look.js';

function phone(t,requestPermission){
  t.mock.timers.enable({apis:['setTimeout']});
  const host=Object.assign(new EventTarget(),{
    isSecureContext:true,DeviceMotionEvent:class {},setTimeout,clearTimeout,
    document:Object.assign(new EventTarget(),{hidden:false}),screen:{orientation:{angle:0}}
  });
  if(requestPermission)host.DeviceMotionEvent.requestPermission=requestPermission;
  const statuses=[];
  const gyro=new GyroLook(host,status=>statuses.push(status));
  const listeners=()=>getEventListeners(host,'devicemotion').length;
  let time=0;
  function send(rotationRate){
    const event=Object.assign(new Event('devicemotion'),{rotationRate,interval:16});
    Object.defineProperty(event,'timeStamp',{value:time+=16});
    host.dispatchEvent(event);
  }
  function turn(){
    for(let i=0;i<12;i++)send({alpha:18,beta:12,gamma:-6});
  }
  return {host,gyro,statuses,listeners,send,turn,expire:()=>t.mock.timers.tick(15000)};
}

test('gyro is off by default and requests permission synchronously on the enabling gesture',async t=>{
  let requests=0;
  const {gyro,statuses,listeners,turn}=phone(t,async()=>{requests++;return 'granted'});
  gyro.sync(true);gyro.sync(false);
  assert.equal(gyro.status,'off');
  assert.equal(requests,0);
  assert.equal(listeners(),0);
  const permission=gyro.enable();
  assert.equal(requests,1);
  await permission;
  assert.equal(gyro.status,'checking');
  assert.equal(listeners(),1);
  turn();
  assert.equal(statuses.at(-1),'ready');
  assert.equal(listeners(),0);
  for(let i=0;i<3;i++){
    gyro.sync(true);gyro.sync(true);
    assert.equal(listeners(),1);
    gyro.sync(false);gyro.sync(false);
    assert.equal(listeners(),0);
  }
  assert.equal(requests,1);
  gyro.sync(true);
  gyro.disable();
  assert.equal(listeners(),0);
  assert.equal(gyro.status,'off');
});

test('a WebView without a permission prompt still needs live rotation data and can retry after a timeout',async t=>{
  const {gyro,statuses,listeners,send,turn,expire}=phone(t);
  await gyro.enable();
  for(let i=0;i<12;i++){
    send(null);
    send({alpha:null,beta:null,gamma:null});
    send({alpha:NaN,beta:Infinity,gamma:-Infinity});
  }
  assert.equal(gyro.status,'checking');
  expire();
  assert.equal(statuses.at(-1),'silent');
  assert.equal(listeners(),0);
  turn();
  assert.equal(gyro.status,'silent');
  await gyro.enable();
  turn();
  expire();
  assert.equal(gyro.status,'ready');
  assert.equal(listeners(),0);
});

test('permission denial, exceptions and a missing motion API leave no sensor listener',async t=>{
  const {host,gyro,statuses,listeners,expire}=phone(t,async()=>'denied');
  await gyro.enable();
  assert.equal(gyro.status,'denied');
  assert.equal(listeners(),0);
  host.DeviceMotionEvent.requestPermission=()=>{throw new Error('blocked')};
  await gyro.enable();
  assert.equal(gyro.status,'denied');
  delete host.DeviceMotionEvent;
  await gyro.enable();
  expire();
  assert.equal(statuses.at(-1),'unavailable');
  assert.equal(listeners(),0);
});

test('zero readings cannot enable a blocked sensor but a still phone keeps an active session alive',async t=>{
  const {gyro,host,send,turn,listeners,expire}=phone(t);
  const still=()=>send({alpha:0,beta:0,gamma:0});
  host.isSecureContext=false;
  await gyro.enable();
  assert.equal(gyro.status,'insecure');
  assert.equal(listeners(),0);
  host.isSecureContext=true;
  await gyro.enable();
  still();still();expire();
  assert.equal(gyro.status,'silent');
  await gyro.enable();
  turn();gyro.sync(true);
  for(let i=0;i<3;i++){
    still();
    t.mock.timers.tick(5000);
    assert.equal(gyro.status,'ready');
  }
  gyro.sync(false);
  expire();
  assert.equal(gyro.status,'ready');
  gyro.sync(true);
  expire();
  assert.equal(gyro.status,'silent');
  assert.equal(listeners(),0);
});

test('disabling during a permission prompt or probe cancels late results and timers',async t=>{
  const pending=[];
  const {gyro,listeners,turn,expire}=phone(t,()=>new Promise(resolve=>pending.push(resolve)));
  const first=gyro.enable();
  gyro.disable();
  pending.shift()('granted');
  await first;
  assert.equal(gyro.status,'off');
  assert.equal(listeners(),0);
  const second=gyro.enable();
  gyro.disable();
  const third=gyro.enable();
  pending.pop()('granted');
  await third;
  pending.shift()('denied');
  await second;
  assert.equal(gyro.status,'checking');
  assert.equal(listeners(),1);
  gyro.disable();
  turn();expire();
  assert.equal(gyro.status,'off');
  assert.equal(listeners(),0);
});
