import test from 'node:test';
import assert from 'node:assert/strict';
import {deleteDialog} from '../src/rank-delete.js';

function setup(t){
  t.mock.timers.enable({apis:['setTimeout']});
  let now=0,open=false,active=true,removed=0;
  t.mock.method(performance,'now',()=>now);
  const parts={};
  const dialog={
    isConnected:true,setAttribute(){},hasAttribute:()=>open,
    querySelector(key){return parts[key]??={focus(){}}},
    showModal(){open=true},
    close(){open=false;this.onclose()}
  };
  globalThis.document={createElement:()=>dialog};
  t.after(()=>{delete globalThis.document});
  const ui=deleteDialog({append(){}});
  return {
    ask:()=>ui.ask({label:'综合榜',value:'100 分',scope:'范围',warning:'后果'},()=>active,()=>removed++),
    changeAccount(){active=false},
    tick(ms){now+=ms;t.mock.timers.tick(ms)},
    confirm:parts['.rankDanger'],cancel:parts['[autofocus]'],
    get removed(){return removed},get open(){return open}
  };
}

test('each deletion step waits a full three seconds and the final click runs once',t=>{
  const ui=setup(t);
  ui.ask();
  for(const label of ['继续','确认删除']){
    for(const seconds of [3,2,1]){
      assert.equal(ui.confirm.textContent,label+'（'+seconds+' 秒）');
      assert.equal(ui.confirm.disabled,true);
      ui.tick(999);
      ui.confirm.onclick();
      assert.equal(ui.removed,0);
      ui.tick(1);
    }
    assert.equal(ui.confirm.textContent,label);
    assert.equal(ui.confirm.disabled,false);
    ui.confirm.onclick();
  }
  ui.confirm.onclick();
  assert.equal(ui.removed,1);
  assert.equal(ui.open,false);
});

test('cancel at either step resets the delay and account changes invalidate an enabled confirmation',t=>{
  const ui=setup(t);
  ui.ask();
  ui.tick(2400);
  ui.cancel.onclick();
  ui.ask();
  ui.tick(600);
  assert.equal(ui.confirm.disabled,true);
  ui.tick(2400);
  ui.confirm.onclick();
  ui.tick(3000);
  ui.cancel.onclick();
  assert.equal(ui.removed,0);
  ui.ask();
  assert.equal(ui.confirm.textContent,'继续（3 秒）');
  ui.tick(3000);
  ui.confirm.onclick();
  ui.tick(3000);
  ui.changeAccount();
  ui.confirm.onclick();
  assert.equal(ui.open,false);
  assert.equal(ui.removed,0);
});
