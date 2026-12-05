import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browserFailure} from '../src/browser-errors.mjs';
import {scanDisplay} from '../src/progress.mjs';
test('daily quota has an exact UTC reset time, not a source access error',()=>{
 const now=Date.parse('2026-12-05T22:45:00Z');
 const r=browserFailure(new Error('Unable to create new browser: code: 429: message: Browser time limit exceeded for today'),'acquire',now);
 assert.deepEqual(r,{reason:'BROWSER_DAILY_LIMIT',retryAt:'2026-12-06T00:00:00.000Z'});
 assert.equal(scanDisplay({status:'done',result:{searchOnly:true,stopReason:r.reason,retryAt:r.retryAt,ranked:[]}}).label,'本日のブラウザ利用枠に到達');
});
test('generic 429 does not falsely claim a daily limit; Yahoo restriction remains terminal',()=>{
 assert.deepEqual(browserFailure(new Error('429 Too many requests'),'acquire'),{reason:'BROWSER_RATE_LIMIT'});
 assert.deepEqual(browserFailure(new Error('ACCESS_RESTRICTED'),'navigate'),{reason:'ACCESS_RESTRICTED'});
 assert.deepEqual(browserFailure(new Error('socket closed'),'acquire'),{reason:'BROWSER_CONNECT'});
});
