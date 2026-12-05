import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scanDisplay} from '../src/progress.mjs';
import {HTML} from '../src/ui.mjs';
test('unknown candidate count is indeterminate',()=>{
 const s=scanDisplay({status:'running',progress:{phase:'selecting',total:null}});
 assert.equal(s.percent,null); assert.equal(s.mode,'running');
});
test('board count drives progress; saving is below 100',()=>{
 assert.equal(scanDisplay({status:'running',progress:{phase:'boards',completed:2,total:5}}).percent,44);
 assert.equal(scanDisplay({status:'running',progress:{phase:'saving',completed:5,total:5}}).percent,95);
});
test('100 percent only after all selected boards succeed and result is saved',()=>{
 assert.deepEqual(scanDisplay({status:'done',result:{checked:5,candidates:5,failed:0}}),{label:'検査完了',detail:'5 / 5 銘柄',percent:100,mode:'done'});
 for(const result of [{checked:4,candidates:5,failed:1},{checked:0,candidates:0,failed:0},{checked:0,candidates:5,failed:5}]){
   assert.notEqual(scanDisplay({status:'done',result}).percent,100);
 }
 assert.equal(scanDisplay({status:'failed'}).mode,'error');
});
test('page contains update button and accessible circular progress and valid script',()=>{
 assert.match(HTML,/<button id="run">更新<\/button>/);
 assert.match(HTML,/role="progressbar"/);
 const script=HTML.match(/<script>([\s\S]*?)<\/script>/)[1];
 assert.doesNotThrow(()=>new Function(script));
});
test('login is shown first, dashboard hidden until server authentication succeeds',()=>{
 assert.match(HTML,/id="login"/);
 assert.match(HTML,/id="dashboard" hidden/);
 assert.match(HTML,/id="login-form"/);
 assert.match(HTML,/sessionToken=key/);
 assert.match(HTML,/id="logout"/);
 assert.ok(!HTML.includes('午前9時前に1日1回'));
});
