const $=id=>document.getElementById(id);
const boot=$('boot');
const frame=()=>new Promise(requestAnimationFrame);
export function progress(label,fraction){
  $('loadFill').style.transform='scaleX('+fraction+')';
  $('loadProgress').setAttribute('aria-valuenow',Math.round(fraction*100));
  $('loadProgress').setAttribute('aria-valuetext',label);
}
function setBusy(busy){
  $('start').disabled=busy;
  $('home').inert=$('utilities').inert=busy;
  boot.hidden=!busy;
}
export async function showLoading(motion){
  boot.classList.toggle('still',!motion||matchMedia('(prefers-reduced-motion: reduce)').matches);
  boot.classList.remove('failed');
  $('loadStage').textContent='正在加载';
  $('loadError').hidden=true;
  progress('正在载入地图',.1);
  setBusy(true);
  // Paint the black backdrop and disabled start button before synchronous setup.
  await frame();
  await frame();
}
export async function reveal(){
  progress('载入完成',1);
  await frame();
  await frame();
  if(!boot.classList.contains('still')&&boot.animate){
    await boot.animate([{opacity:1},{opacity:0}],{duration:180,easing:'ease-out'}).finished;
  }
  if(!boot.classList.contains('failed'))hideLoading();
}
export function hideLoading(){
  setBusy(false);
}
export function failed(message,back){
  setBusy(true);
  boot.classList.add('failed');
  $('loadStage').textContent=message;
  $('loadError').hidden=false;
  $('reload').onclick=()=>location.reload();
  $('returnMenu').hidden=!back;
  $('returnMenu').onclick=back||null;
  $(back?'returnMenu':'reload').focus();
}
