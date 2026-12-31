import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {arenas} from '../src/maps/catalog.js';
import {sceneInput} from '../src/level.js';
import {lightAt,roomProbe} from '../src/lighting.js';
import {isStatic} from '../src/nearby.js';

test('追逃场景在发布版烘焙器中独立加载，室内外照明与最低画质分块完整',async()=>{
  // The Node fixtures preload the village. Run the browser build of the
  // mesher to exercise its lazy imports with only the worker's snapshot.
  const {outputFiles}=await build({
    entryPoints:['src/bake.js'],bundle:true,format:'esm',target:'es2020',
    define:{__DEV__:'false'},write:false
  });
  const {bakeScene}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
  for(const map of arenas){
    const {id}=map,input=structuredClone(sceneInput(map));
    const {scene,buffers}=await bakeScene({...input,near:true},()=>{});
    const result=structuredClone(scene,{transfer:buffers});
    assert.equal(result.layouts.length,1,id);
    const [layout]=result.layouts;
    const {fixtures,atlas,water,meshes}=layout;
    assert.equal(!!atlas,id!=='city',id);
    assert.equal(!!water,id==='tag',id);
    assert.equal(!!result.light,id!=='backrooms'&&id!=='loop',id);
    const volume=result.light??roomProbe(fixtures,id==='loop');
    const [sky,artificial]=lightAt(volume,0,1.61,0);
    assert.ok(sky+artificial>0,id);
    const statics=meshes.filter(m=>isStatic(m.name));
    assert.ok(statics.length&&statics.every(m=>m.tiles.length&&m.radius>0),id);
    if(id==='city'){
      assert.ok(statics.some(m=>m.name.startsWith('Quarter ')));
      assert.ok(statics.some(m=>m.name.includes('Solar gate')));
      assert.ok(layout.lamps.length);
    }
    if(id==='dream')assert.ok(statics.some(m=>m.name.startsWith('Meadow ')));
  }
});
