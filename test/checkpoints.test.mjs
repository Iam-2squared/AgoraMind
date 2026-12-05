import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkpointPolicy,bounded,MAX_CHECKPOINT_WRITES} from '../src/checkpoints.mjs';
import {HTML} from '../src/ui.mjs';
test('hundreds of results do not exhaust D1 query allowance',()=>{
 const save=checkpointPolicy();let writes=0,t=0;
 const step=(phase,completed)=>{t+=1000;if(save({phase,completed},t))writes++;};
 step('selecting',0);for(let i=0;i<8;i++){for(let j=0;j<8;j++)step('search',i);step('search',i+1);}
 for(let i=0;i<640;i++)step('boards',i);
 assert.ok(save({phase:'saving',completed:640},t+1000));writes++;
 assert.ok(writes<=MAX_CHECKPOINT_WRITES);assert.ok(writes+6<50);
});
test('checkpoint every term and preserve first transition',()=>{
 const save=checkpointPolicy();assert.equal(save({phase:'search',completed:0},0),true);assert.equal(save({phase:'search',completed:0},1),false);assert.equal(save({phase:'search',completed:1},2),true);assert.equal(save({phase:'boards',completed:0},3),true);
});
test('browser operation is bounded',async()=>{
 assert.equal(await bounded(()=>Promise.resolve(42),100),42);
 await assert.rejects(bounded(()=>new Promise(()=>{}),10),/BROWSER_TIMEOUT/);
});
test('unverified candidates use a separate section',()=>{
 assert.match(HTML,/id="pending-section" hidden/);
 assert.match(HTML,/株価・銘柄種別の追加確認は行いません/);
 assert.match(HTML,/renderPending/);
});
