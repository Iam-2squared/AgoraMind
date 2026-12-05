import { test } from 'node:test';
import assert from 'node:assert/strict';
import {countPosts,chooseCandidates,rankResults,jstClock,previousClose,detectPresence,selectMatches} from '../src/ranking.mjs';
const now='2026-12-05T23:00:00Z';
test('counts matching posts once, including duplicates and multiple keywords',()=>{
 const p={id:'1',time:'2026-12-05T22:00:00Z',text:'スト高🚀🚀 ストップ高'};
 const r=countPosts([p,p,{...p,id:'2',text:'中立'},{...p,id:'3',text:'スト高'}],now);
 assert.equal(r.inspected,3);assert.equal(r.matched,2);assert.deepEqual(r.counts,{'スト高':2,'ストップ高':1,'S高':0,'ロケット':0,'🚀':1});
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

test('previous close respects weekends, JPX holidays and year end',()=>{
 assert.equal(previousClose('2026-12-06T23:00:00Z'),'2026-12-04T06:30:00.000Z');
 assert.equal(previousClose('2026-12-05T13:00:00Z'),'2026-12-04T06:30:00.000Z');
 assert.equal(previousClose('2026-09-23T23:00:00Z'),'2026-09-18T06:30:00.000Z');
 assert.equal(previousClose('2027-01-03T23:00:00Z'),'2026-12-30T06:30:00.000Z');
});
test('presence is binary, validates evidence and never treats incomplete scan as no match',()=>{
 const start='2026-12-04T06:30:00Z',end='2026-12-06T23:00:00Z';
 const p={id:'123',time:start,text:'ロケット'};
 assert.equal(detectPresence({evidence:p},start,end).present,true);
 assert.throws(()=>detectPresence({evidence:{...p,time:'2026-12-04T06:29:59Z'}},start,end));
 assert.throws(()=>detectPresence({evidence:{...p,time:'2026-12-07T00:00:00Z'}},start,end));
 assert.equal(detectPresence({evidence:null,coverageComplete:false},start,end).status,'failed');
 assert.equal(detectPresence({evidence:null,coverageComplete:true,oldestVisibleAt:'2026-12-04T06:29:59Z'},start,end).present,false);
 assert.equal(detectPresence({evidence:null,coverageComplete:true,oldestVisibleAt:start},start,end).status,'failed');
 assert.deepEqual(selectMatches([{code:'2000',status:'observed',present:true},{code:'1000',status:'observed',present:true},{code:'3000',status:'observed',present:false}]).map(x=>x.code),['1000','2000']);
});

test('S高 and width/case variants are binary keyword hits',()=>{const start='2026-12-04T06:30:00Z',end='2026-12-06T23:00:00Z';for(const text of ['S高','Ｓ高','s高','ｓ高'])assert.deepEqual(detectPresence({evidence:{id:'1',time:start,text}},start,end).keywords,['S高']);});
