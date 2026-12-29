import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {model as base,testBody} from './character.mjs';
import {decodeRunner} from '../src/character.js';
import {canEquip,skinNames} from '../src/skins.js';

const asset=name=>readFileSync(new URL('../assets/'+name,import.meta.url));
const run=asset('running.bin');
test('skin choices require the matching interaction and reject unrecognized local preferences',()=>{
  for(const [videoUnlocked,driverUnlocked,expected] of [
    [false,false,['default']],
    [true,false,['default','ch24','akai']],
    [true,true,['default','pilot','ch24','akai']]
  ]){
    const access={videoUnlocked,driverUnlocked};
    assert.deepEqual(Object.keys(skinNames).filter(id=>canEquip(access,id)),expected);
    assert.equal(canEquip(access,'unknown'),false);
  }
});

for(const [id,limit] of [['ch24',9500],['akai',8000]]){
  test(id+' uses a compact mesh, shared motion and a single color map',()=>{
    const bytes=asset(id+'.bin'),texture=asset(id+'-diffuse.webp');
    assert.ok(bytes.length+texture.length<256*1024);
    const model=decodeRunner(bytes,run);
    const {left,right,lower,wall,full}=model.parts;
    assert.deepEqual(Object.keys(model.rest),Object.keys(base.rest));
    assert.equal(model.run.samples.buffer,run.buffer);
    assert.ok(full.drawRange.count/3<=limit);
    assert.ok(full.index.array instanceof Uint16Array);
    const {position,skinWeight,skinIndex,tangent}=full.attributes;
    assert.ok(position.count<6000);
    assert.equal(tangent,undefined);
    assert.ok(full.index.array.every(i=>i<position.count));
    let end=0;
    for(const part of [left,right,lower,wall]){
      assert.equal(part.attributes.position,position);
      assert.equal(part.index,full.index);
      assert.equal(part.drawRange.start,part===wall?0:end);
      assert.ok(part.drawRange.count>0&&part.drawRange.count%3===0);
      end=part.drawRange.start+part.drawRange.count;
    }
    assert.ok(end<full.index.count);
    assert.ok(skinIndex.array.every(id=>id<52));
    for(let i=0;i<skinWeight.array.length;i+=4){
      const w=skinWeight.array;
      assert.equal(w[i]+w[i+1]+w[i+2]+w[i+3],255);
    }
    const body=testBody(model);
    const mat=body.lower.material;
    assert.equal(mat,body.sides[0].arm.material);
    assert.equal(mat,body.attached.material);
    assert.equal(mat.defines.COLOR_ONLY,true);
    assert.equal(mat.defines.FLIGHT_SUIT,false);
  });
}
