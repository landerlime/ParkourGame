import {mkdir,writeFile} from 'node:fs/promises';
import {bundle} from './build.mjs';
import {chapter} from '../src/level.js';
import {DT} from '../src/physics.js';
import {courseKey} from '../src/replay.js';
import {recordRoute,replayMaps} from '../test/replay-routes.mjs';

// Standalone spectator demo. Use the same public binary playback path as
// another player's run. Keep all example bytes out of the shipping bundles.
const examples={};
for(const id of replayMaps){
  const {runner,bytes}=recordRoute(id);
  examples[id]={theme:chapter.theme,course:courseKey(),scoreTicks:Math.round(runner.time/DT),
    packet:Buffer.from(bytes).toString('base64')};
}

function demo(runs){
  const $=id=>document.getElementById(id);
  document.title='Run Your Way · 八图回看示例';
  $('start').textContent='观看示例';
  function watch(e){
    e.preventDefault();
    e.stopImmediatePropagation();
    const selected=$('mapList').querySelector('[aria-pressed=true]');
    if(!selected||!$('boot').hidden||$('home').hidden||$('home').inert||e.repeat)return;
    const mapId=selected.dataset.map;
    const {theme,course,scoreTicks,packet}=runs[mapId];
    const bytes=Uint8Array.from(atob(packet),c=>c.charCodeAt(0));
    window.RunYourWaysReplay.play({mapId,course,scoreTicks,bytes,rank:1});
    $('watchSource').textContent=theme+'　·　模拟跑线';
  }
  $('start').addEventListener('click',watch,true);
  document.addEventListener('keydown',e=>{
    if(document.body.dataset.mode!=='menu'||$('home').inert||e.metaKey||e.altKey)return;
    if((e.code==='Enter'||e.code==='Space')&&
       (!e.target.closest('button,input,select')||e.target.closest('#mapList [aria-pressed=true]')))watch(e);
  },true);
}
const html=(await bundle()).replace('</head>','<style>#record,#watchBest{display:none}</style></head>')
  .replace('</body>',()=>'<script>('+demo.toString()+')('+JSON.stringify(examples)+');</script></body>');
await mkdir('previews',{recursive:true});
await writeFile('previews/first-person.html',html);
console.log('Built previews/first-person.html with '+replayMaps.length+' simulated runs');
