import { test } from 'node:test';
import assert from 'node:assert/strict';
import {countPosts,chooseCandidates,rankResults,jstClock} from '../src/ranking.mjs';
const now='2026-12-05T23:00:00Z';
test('counts matching posts once, including duplicates and multiple keywords',()=>{
 const p={id:'1',time:'2026-12-05T22:00:00Z',text:'スト高🚀🚀 ストップ高'};
 const r=countPosts([p,p,{...p,id:'2',text:'中立'},{...p,id:'3',text:'スト高'}],now);
 assert.equal(r.inspected,3);assert.equal(r.matched,2);assert.deepEqual(r.counts,{'スト高':2,'ストップ高':1,'🚀':1});
});
test('excludes old, future and invalid timestamps and missing IDs',()=>{
 const p={id:'1',text:'🚀',time:'2026-12-04T22:59:59Z'};
 const r=countPosts([p,{...p,id:'2',time:'2026-12-06T00:00:00Z'},{...p,id:'3',time:'2026-12-05T22:00:00'},{...p,id:'',time:now}],now);
 assert.equal(r.matched,0);assert.equal(r.skipped,2);
});
test('screens and deduplicates before board reads',()=>{
 const s=(code,priceJpy,priceVerified=true)=>({code,name:code,priceJpy,priceVerified});
 assert.deepEqual(chooseCandidates([s('1234',100),s('5678',500),s('5678',500),s('2222',300,false),s('bad',500),s('123A',200)]).map(x=>x.code),['5678','123A']);
});
test('ranks observed matches only and resolves JST date',()=>{
 assert.deepEqual(rankResults([{code:'1',matched:2,status:'observed'},{code:'2',matched:9,status:'failed'},{code:'3',matched:5,status:'observed'}]).map(x=>x.code),['3','1']);
 assert.deepEqual(jstClock(new Date('2026-12-05T15:00:00Z')),{day:'2026-12-06',hour:0});
});

test('candidate limit covers up to 100 unique stocks and excludes low prices', async()=>{const {chooseCandidates, failureReason}=await import('../src/ranking.mjs'); const rows=Array.from({length:110},(_,i)=>({code:String(1000+i),name:'Stock '+i,priceJpy:101,priceVerified:true})); assert.equal(chooseCandidates(rows).length,100); assert.equal(chooseCandidates(rows.map(r=>({...r,priceJpy:100}))).length,0); assert.equal(failureReason(new Error('OpenAI request failed: 429')),'API_LIMIT'); assert.equal(failureReason(new Error('No verifiable posts in time window')),'NO_VERIFIED_POSTS');});
