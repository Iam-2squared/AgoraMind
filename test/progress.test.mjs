import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scanDisplay,scanCount} from '../src/progress.mjs';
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
test('PIN login screen and dashboard stay hidden until session is checked',()=>{
 assert.match(HTML,/id="dashboard" hidden/);
 assert.match(HTML,/id="login-form"/);
 assert.match(HTML,/id="logout"/);
 assert.match(HTML,/\/api\/login/);
 assert.match(HTML,/X-AgoraMind-Run/);
 assert.doesNotMatch(HTML,/localStorage|sessionStorage/);
});

test('ring shows actual stock counts, including unknown totals and failed attempts',()=>{
 assert.deepEqual(scanCount({status:'running',progress:{phase:'selecting',total:null}}),{count:'0 / —',unit:'銘柄 · 対象確定中'});
 assert.equal(scanCount({status:'running',progress:{phase:'boards',completed:2,total:5,failed:2}}).count,'2 / 5');
 assert.equal(scanCount({status:'done',result:{checked:4,candidates:5,failed:1}}).count,'5 / 5');
 assert.equal(scanCount({status:'failed'}).count,'');
 assert.match(HTML,/id="ring-unit"/);
 assert.match(HTML,/id="ring-percent"/);
});

test('all keyword searches failing is a search error, not an empty result',()=>{const r={coverage:'search-index',searchCompleted:8,searchTerms:8,rankingFailures:Array.from({length:8},()=>({reason:'SEARCH_LAYOUT'})),ranked:[],checked:0,candidates:0,failed:0};assert.equal(scanDisplay({status:'done',result:r}).label,'検索失敗');});

test('page limit is partial coverage, never 100 percent',()=>{const r={coverage:'search-index',searchCompleted:8,searchTerms:8,rankingFailures:[],truncated:[{term:'S高'}],ranked:[{code:'1234'}],checked:1,candidates:1,failed:0};assert.notEqual(scanDisplay({status:'done',result:r}).percent,100);});
