import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {strFromU8} from 'fflate';
import {webBundle} from '../scripts/build.mjs';
import {SceneCache,prepareScene} from '../src/scene-cache.js';
import {chapter,sceneInput,pass,selectLevel} from '../src/level.js';
import {bakeScene} from '../src/bake.js';

test('browser startup has no implicit city, and only prepares the requested course',async()=>{
  const {outputFiles}=await build({
    stdin:{contents:`
      export {maps,arenas,initialMap,prepareCourse} from './src/maps/catalog.js';
      export {solids,chapter,selectLevel,sceneInput} from './src/level.js';
    `,resolveDir:process.cwd()},
    bundle:true,format:'esm',target:'es2020',write:false,define:{__DEV__:'false'}
  });
  const mod=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
  const loaded=()=>mod.maps.filter(m=>m.build).map(m=>m.id);
  assert.deepEqual(loaded(),[]);
  assert.equal(mod.solids.length,0);
  assert.equal(mod.initialMap(null).id,'strand');
  assert.equal(mod.initialMap('invalid').id,'strand');
  assert.equal(mod.initialMap('tag').id,'tag');
  assert.deepEqual(mod.maps.map(m=>[m.id,m.number,m.theme]),[
    ['strand','壹','离岸'],['nap','贰','午睡'],['summer','叁','蝉鸣'],['mall','肆','百货'],
    ['station','伍','搭车'],['shift','陆','夜班'],['dusk','柒','散步'],['monument','捌','丰碑']
  ]);
  for(const m of mod.maps)assert.equal(mod.initialMap(m.id),m);
  assert.deepEqual(mod.arenas.map(m=>m.arena),['pool','backrooms','dream','loop','city']);
  assert.ok(mod.arenas.every(m=>!m.build));
  assert.equal(mod.initialMap('tag','invalid').id,'tag');
  await assert.rejects(mod.prepareCourse('invalid'),/Unknown map/);
  assert.throws(()=>mod.selectLevel('invalid'),/Unknown map/);
  await mod.prepareCourse('strand');
  mod.selectLevel('strand');
  const shore=mod.solids;
  assert.ok(shore.length);
  assert.equal(mod.chapter.theme,'离岸');
  assert.deepEqual(loaded(),['strand']);
  await mod.prepareCourse('mall');
  mod.selectLevel('mall');
  assert.deepEqual(loaded(),['strand','mall']);
  assert.ok(mod.chapter.stages.length);
  for(const m of mod.arenas){
    assert.equal(mod.initialMap(m.arena).id,'strand');
    assert.equal(mod.initialMap('tag',m.arena),m);
    assert.ok(!m.build);
    await mod.prepareCourse(m.id);
    const {layouts}=mod.sceneInput(m.id);
    assert.equal(layouts.length,1);
    assert.equal(mod.chapter,m);
    assert.ok(m.tag&&m.spawns.length===8&&mod.solids.length);
  }
  assert.deepEqual(loaded(),['strand','mall']);
  mod.selectLevel('strand');
  assert.equal(mod.solids,shore);
});

test('web package opens on the menu with lazy course scripts and independently cacheable media',async()=>{
  const files=await webBundle();
  const html=strFromU8(files['index.html']);
  assert.match(html,/<title>Run Your Way<\/title>/);
  assert.match(html,/<h1[^>]*>Run Your Way<\/h1>/);
  assert.doesNotMatch(html,/天隙|失落之境|mapCaption/);
  assert.ok(html.indexOf('id="boot"')>0&&html.indexOf('id="boot"')<html.indexOf('id="game"'));
  assert.match(html,/<main id="home"[^>]*>/);
  assert.doesNotMatch(html,/<(?:main|nav) id="(?:home|utilities)"[^>]*hidden/);
  assert.match(html,/<button id="start" disabled>开始游戏<\/button>/);
  assert.doesNotMatch(html,/鬼抓人/);
  assert.match(html,/<button id="tagMode" hidden>返回跑酷<\/button>/);
  assert.match(html,/<div id="loadStage" role="status">正在加载<\/div>/);
  assert.ok(html.includes('prefers-reduced-motion')&&html.includes('id="returnMenu"'));
  assert.ok(files['index.html'].length<64000);
  assert.match(html,/<select id="homeQuality" aria-label="画质"/);
  const font=html.match(/media\/relay-display-[A-Z0-9]{8}\.woff2/)?.[0];
  assert.ok(font&&files[font]?.length);
  assert.match(html,/rel="license" href="\.\/LICENSE\.txt"/);
  assert.match(strFromU8(files['LICENSE.txt']),/Three\.js[\s\S]*Permission is hereby granted[\s\S]*fflate[\s\S]*Permission is hereby granted/);
  const names=Object.keys(files);
  const initial=new Set();
  function visit(name){
    if(initial.has(name))return;
    assert.ok(files[name],name);
    initial.add(name);
    for(const [,dep] of strFromU8(files[name]).matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g))visit(dep);
  }
  for(const [,name] of html.matchAll(/(?:src|data-worker)="\.\/([^"]+\.js)"/g))visit(name);
  assert.ok([...initial].some(n=>n.startsWith('game-')));
  assert.ok([...initial].some(n=>n.startsWith('baker-')));
  for(const name of names){
    assert.doesNotMatch(name,/^(?:fixtures|media\/music-(?:time|water))-/);
  }
  for(const id of ['strand','nap','mall','summer','station','shift','dusk','monument','tag-game',
    'pool','backrooms','dream','loop','city-layout','city','city-view','track','village']){
    const file=names.find(n=>new RegExp('^'+id+'-[A-Z0-9]{8}\\.js$').test(n));
    assert.ok(file,id);
    assert.ok(!initial.has(file),'unexpected initial import '+file);
  }
  for(const prefix of ['monument-rain','nap-wall','mall-tile','summer-leaves','summer-cat','summer-laughter','strand-splash',
    'strand-cat-meow','strand-cat-pop','music-waves','music-piano','music-dreamscape']){
    assert.ok(names.some(n=>n.startsWith('media/'+prefix+'-')),prefix);
  }
  for(const file of names.filter(n=>n.endsWith('.js'))){
    const js=strFromU8(files[file]);
    for(const [,ref] of js.matchAll(/"\.\/([^"]+\.(?:js|webp|wav|mp3|bin))"/g))assert.ok(files[ref],file+' → '+ref);
    assert.doesNotMatch(js,/previewFrame|\/Users\/|跑姿预览|playtest|全图测试|测试最佳/);
  }
});

test('worker payload transfers all loop passes and reuses a cached bake on return',async()=>{
  const input=structuredClone(sceneInput('loop'));
  assert.equal(pass,0);
  assert.equal(input.layouts.length,5);
  const {scene,buffers}=await bakeScene(input,()=>{},true);
  const cached=structuredClone(scene,{transfer:buffers});
  assert.ok(buffers.every(b=>b.byteLength===0));
  assert.equal(cached.layouts.length,5);
  for(const layout of cached.layouts){
    assert.equal(layout.atlas.length,768*768*2);
    assert.ok(layout.meshes.every(m=>m.index.length&&m.radius>0));
  }
  const cache=new SceneCache(cached.bytes);
  cache.store('loop',cached);
  selectLevel('strand');
  assert.equal(await prepareScene('loop',cache,false,()=>{}),cached);
  assert.equal(chapter.id,'loop');
  assert.equal(pass,0);
  assert.equal(cache.bytes,0);
});

test('inactive scenes stay within the memory budget and evict oldest first',()=>{
  const cache=new SceneCache(100);
  cache.store('a',{bytes:60});
  cache.store('b',{bytes:30});
  cache.store('c',{bytes:50});
  assert.equal(cache.take('a'),undefined);
  assert.equal(cache.bytes,80);
  cache.store('b',{bytes:20});
  cache.store('large',{bytes:101});
  assert.equal(cache.bytes,70);
  assert.equal(cache.take('large'),undefined);
  assert.equal(cache.take('b').bytes,20);
  assert.equal(cache.take('c').bytes,50);
});
