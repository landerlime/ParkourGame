import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {updateRecord} from '../src/interface.js';

test('the menu shows the current best inline and clears it on an unplayed map',t=>{
  const html=readFileSync(new URL('../src/page.html',import.meta.url),'utf8');
  const utilities=html.match(/<nav id="utilities"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.match(utilities,/<div id="record"[^>]*>[\s\S]*?个人最佳[\s\S]*?id="best"/);
  assert.doesNotMatch(utilities,/data-open="record"/);
  const output={};
  const old=globalThis.document;
  globalThis.document={getElementById:id=>id==='best'?output:null};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
  for(const [best,expected] of [[{time:73.25},'01:13.25'],[null,'暂无成绩'],[{time:50.09},'00:50.09']]){
    updateRecord(best);
    assert.equal(output.textContent,expected);
  }
});
