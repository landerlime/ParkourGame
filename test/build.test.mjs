import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {unzipSync,strFromU8} from 'fflate';
import {bundle,webBundle,toyBundle,pack} from '../scripts/build.mjs';
import {maps} from '../src/maps/catalog.js';
import {unsupported} from './support.mjs';
import {solids,arches,BASE} from '../src/level.js';
import {track} from '../src/track.js';
import {city} from '../src/city.js';

test('every playable solid has structural support back to the cloud layer',()=>{
  assert.deepEqual(unsupported(solids,o=>o.base===BASE),[]);
});

test('arch intrados, shell and distant landmarks have valid indexed geometry',()=>{
  let tris=0,arcs=0;
  const check=(b,name)=>{
    const n=b.p.length/3;
    assert.ok(n&&b.p.every(Number.isFinite),name);
    assert.ok(b.n.every(Number.isFinite)&&b.uv.every(Number.isFinite)&&b.c.every(Number.isFinite),name);
    assert.equal(b.n.length,3*n);assert.equal(b.c.length,4*n);assert.equal(b.uv.length,2*n);
    assert.ok(b.idx.every(i=>i>=0&&i<n&&Number.isInteger(i)));
    assert.equal(b.idx.length%3,0);
    tris+=b.idx.length/3;
    if(name.startsWith('Quarter ')){
      for(let j=1;j<b.n.length;j+=3)if(b.n[j]<-.001&&b.n[j]>-.999999)arcs++;
    }
  };
  track(check,()=>{});city(check);
  assert.ok(arcs>=arches.length*28*4);
  assert.ok(tris>0&&tris<200000,'unexpected scene size '+tris);
});

test('Toy starts the optional SDK asynchronously only on HTTPS and tolerates failures',async()=>{
  const head=(await bundle()).split('</head>',1)[0];
  const loader=head.match(/<script>([\s\S]*?)<\/script>/)[1];
  function load(protocol,toy){
    const env={location:{protocol},window:{toy},clearTimeout,
      setTimeout(fn,ms){env.expire=fn;env.delay=ms},
      document:{createElement:tag=>({tag}),head:{append(script){env.script=script}}}};
    runInNewContext(loader,env);
    return env;
  }
  for(const env of [load('file:'),load('http:'),load('https:',{})]){
    assert.equal(env.script,undefined);
    assert.equal(env.window.toyReady,undefined);
  }
  for(const outcome of ['onload','onerror','timeout']){
    const env=load('https:');
    assert.equal(env.script.tag,'script');
    assert.equal(env.script.src,'//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js');
    assert.equal(env.script.async,true);
    assert.equal(env.delay,4000);
    assert.equal(typeof env.window.toyReady.then,'function');
    if(outcome==='timeout')env.expire();
    else env.script[outcome]();
    await env.window.toyReady;
  }
  const web=await webBundle();
  assert.doesNotMatch(strFromU8(web['index.html']),/toy-sdk\.js/);
});

test('production bundle embeds all game assets and strips visual debug tools',async()=>{
  const {offline:html,files:toy}=await toyBundle();
  assert.doesNotMatch(html,/playtest|全图测试|测试最佳/);
  assert.ok(html.includes('Three.js')&&html.includes('Permission is hereby granted'));
  assert.match(html,/<title>Run Your Way<\/title>/);
  assert.match(html,/<h1[^>]*>Run Your Way<\/h1>/);
  assert.doesNotMatch(html,/天隙|失落之境|mapCaption/);
  assert.deepEqual([...html.matchAll(/<select name="([^"]+)"/g)].map(match=>match[1]),['touchMoveMode','touchWallMode','skin','quality']);
  for(const name of ['固定摇杆','浮动摇杆','四向键'])assert.ok(html.includes(name));
  for(const name of ['角色皮肤','驾驶员','忍者','游侠','点赞或投币'])assert.ok(html.includes(name));
  assert.ok(html.includes('选择角色')&&html.includes('默认角色')&&html.includes('验证并选用'));
  assert.doesNotMatch(html,/portrait-default/);
  assert.ok(html.includes('智能跑墙')&&html.includes('经典跑墙'));
  for(const label of ['陀螺仪转向','陀螺仪水平灵敏度','陀螺仪垂直灵敏度'])assert.ok(html.includes(label));
  assert.ok(html.includes('跑墙视角回正')&&html.includes('操作按键'));
  for(const label of ['攀爬时禁用跳跃','垂直攀爬触发角度','蹬墙换墙','平地攀爬','重置角度'])assert.ok(html.includes(label));
  assert.ok(html.includes('>视角</text>'));
  assert.ok(html.includes('恢复默认按键')&&html.includes('下蹲 / 滑铲')&&html.includes('左 Shift'));
  assert.match(html,/["']ShiftLeft["']/);
  assert.doesNotMatch(html,/操作指南|C \/ Ctrl/);
  assert.ok(!/同墙连跑|空中保速|完美滑铲|右侧拖动转向|跑墙基础速度/.test(html));
  assert.ok(html.includes('id="checkpoint"')&&html.includes('aria-label="回到检查点"'));
  assert.ok(html.includes('id="restart"')&&html.includes('aria-label="重新开始"'));
  assert.doesNotMatch(html,/重新开始 R|<kbd>R<\/kbd><\/dt><dd>重新开始/);
  assert.doesNotMatch(html,/["']KeyF["']|重试本段|暂停重试|主动重试|按 F 重试/);
  assert.doesNotMatch(html,/小区导览|summer-guide|estate-map/);
  assert.doesNotMatch(html,/跑酷演示|结束演示|返回安全落点|计时与动作|动作提示|方位指引|id="(?:demo|leaveDemo|timings|hint|target|retry)"|["']Key[HT]["']/);
  assert.doesNotMatch(html,/\/\*(?:GAME|STYLE)\*\/|<script[^>]+\bsrc=|<link[^>]+href="https?:|\?qa=|fps • |<iframe/i);
  assert.equal(html.match(/<\/script>/g)?.length,2);
  for(const {theme} of maps)assert.ok(html.includes(theme));
  assert.doesNotMatch(html,/id="(?:subtitle|loadTitle)"|白潮尽头|午睡以后|蝉鸣里|单程票|午夜电梯|末班厂车|长椅那头|松柏无言/);
  for(const title of ['回水赛道','退潮以后','零层来信','星期八','无限回廊','云上环城'])assert.ok(!html.includes(title),title);
  assert.doesNotMatch(html,/RouteAtlas|CourseGuide|\/Users\/|(?:map-lines|check-motion|analyze-maps|profile-replays|wall-sections)\.mjs|换墙近景|脚本缓存版本/);
  assert.match(html,/UklGR/);
  assert.doesNotMatch(html,/跑姿预览|游戏步频|动画原速|previewFrame|\.fbx\b|\/Downloads\//i);
  for(const name of ['ch36.bin','running.bin','ch36-diffuse.webp','ch36-normal.webp',
        'strand-cat.bin','strand-cat.webp','nap-cat.bin','nap-cat.webp','summer-cat.bin','summer-cat.webp',
        'mall-cat.bin','mall-cat.webp','strand-cat-meow.wav','strand-cat-pop.wav',
        'ch15.bin','ch15-diffuse.webp','ch15-emissive.webp','portrait-driver.webp',
        'ch24.bin','ch24-diffuse.webp','portrait-ch24.webp',
        'akai.bin','akai-diffuse.webp','portrait-akai.webp',
        'wall-grip.wav','pilot-fx.wav','strand-splash.wav','monument-rain.wav','mall-crowd.mp3','mall-tile.webp','mall-plaster.webp','mall-towers.webp',
        'summer-cicadas.mp3','summer-laughter.mp3','summer-flats.webp','summer-leaves.webp','summer-asphalt.webp',
        'summer-brick.webp','summer-cement.webp','summer-pinwheel-paper.wav','summer-pinwheel-snap.wav',
        'music-dreamscape.mp3','music-waves.mp3','music-piano.mp3']){
    const encoded=(await readFile('assets/'+name)).toString('base64');
    assert.ok(html.includes(encoded),'missing inline asset '+name);
    assert.equal(html.indexOf(encoded),html.lastIndexOf(encoded),'duplicate asset '+name);
  }
  const files=unzipSync(pack(toy));
  const entry=strFromU8(files['index.html']);
  assert.ok(files['index.html'].length<1_000_000);
  const game=entry.match(/<script id="game" defer src="\.\/(game-[A-Z0-9]{8}\.js)"><\/script>/)?.[1];
  assert.ok(game);
  assert.deepEqual(Object.keys(files),['index.html',game]);
  assert.match(entry,/\/toy\/app\/sdk\/toy-sdk\.js/);
  const loading=entry.slice(0,entry.indexOf('<script id="game"'));
  for(const api of ['onContainerChange','setContainerMode','immersive','landscape'])
    assert.ok(loading.includes(api),'Toy startup must handle '+api+' before the game downloads');
  assert.match(entry,/name="unlock-author-mid" content="[1-9]\d*"/);
  assert.match(entry,/name="unlock-video-bvid" content="BV[0-9A-Za-z]{10}"/);
  assert.doesNotMatch(entry,/\/\*(?:GAME|STYLE)\*\/|playtest|全图测试/);
  const js=strFromU8(files[game]);
  assert.ok(js.includes('Three.js')&&js.includes('Arjun Barrett'));
  assert.ok(html.includes(js.replace(/<\/script/gi,'<\\/script')));
});

test('packaged movement and gate sounds use local PCM files with natural tails',async()=>{
  const keys=['step0','step1','step2','step3','step4','step5','jump','wall-grip','pass','sea','slide','strand-splash',
    'strand-cat-meow','strand-cat-pop','summer-pinwheel-paper','summer-pinwheel-snap','pilot-fx'];
  for(const key of keys){
    const source=await readFile('assets/'+key+'.wav');
    assert.equal(source.subarray(0,4).toString(),'RIFF');
    assert.equal(source.readUInt16LE(22),1);
    assert.equal(source.readUInt32LE(24),24000);
    assert.equal(source.readUInt16LE(34),16);
    assert.equal(source.readUInt32LE(40),source.length-44);
    if(key!=='sea')assert.ok(Math.abs(source.readInt16LE(-2+source.length))<12);
  }
});
