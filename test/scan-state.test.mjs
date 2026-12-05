import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newJob,acceptSearch,progress,result,stop,BATCH_PAGES,MAX_PAGES,jobPaused} from '../src/scan-state.mjs';
import {SEARCH_TERMS} from '../src/search-core.mjs';
import {HTML} from '../src/ui.mjs';
const now='2026-12-05T14:35:00.000Z';
const card=(n,time='2026/12/5 22:00')=>({postId:String(n+1),board:'https://finance.yahoo.co.jp/cm/message/100'+(1000+n)+'/'+(1000+n),time,body:'スト高🚀',name:'候補'+n});
const page=(j,n,time)=>({valid:true,latest:true,cards:[card(n,time)],range:{first:j.lastIndex+1,last:j.lastIndex+1,total:1000},next:j.url.includes('&page=')?j.url.replace(/&page=\d+/,'&page='+(j.page+2)):j.url+'&page='+(j.page+2)});
test('resumable search survives more than forty pages and serializes its cursor',()=>{
 let j=newJob(now);
 for(let i=0;i<SEARCH_TERMS.length*MAX_PAGES;i++){
  acceptSearch(j,page(j,i));
  j=JSON.parse(JSON.stringify(j));
 }
 assert.equal(j.phase,'done');assert.equal(j.pages,64);
 assert.equal(j.hits.length,64);assert.equal(j.truncated.length,SEARCH_TERMS.length);
 assert.equal(progress(j).pending.length,0);
 assert.equal(result(j).ranked.length,64);assert.equal(result(j).excludedLow,0);assert.equal(result(j).openaiCalls,0);
 assert.equal(result(j).searchOnly,true);assert.equal(result(j).unattempted,0);
 assert.equal(result(j).ranked[0].priceJpy,undefined);
 assert.ok(BATCH_PAGES<=3);
});
test('out of order pages retain positive evidence and do not stop on older posts',()=>{
 const j=newJob(now);acceptSearch(j,page(j,0,'2026/12/4 15:29'));
 // A trustworthy sorted page ends the first term; next term is deliberately out of order.
 assert.equal(j.term,1);
 const d=page(j,1);d.latest=false;d.cards=[card(1,'2026/12/4 15:29'),card(2,'2026/12/5 22:00')];d.range.last=2;
 acceptSearch(j,d);assert.equal(j.term,1);assert.equal(j.ordered,false);assert.equal(j.hits.length,1);
 stop(j,'ACCESS_RESTRICTED');assert.equal(result(j).pending.length,0);assert.equal(result(j).stopReason,'ACCESS_RESTRICTED');assert.equal(result(j).ranked.length,1);
});
test('the UI advances existing manual jobs in small requests',()=>{
 assert.match(HTML,/\/api\/step/);assert.match(HTML,/pending-section/);assert.doesNotThrow(()=>new Function(HTML.match(/<script>([\s\S]*?)<\/script>/)[1]));
});

test('deduplicates posts across search terms and ranks by actual matching post count',()=>{
 const j=newJob(now),a=card(1),b={...a,postId:'99',body:'S高🚀'},c=card(2);
 const apply=(cards)=>acceptSearch(j,{valid:true,latest:true,cards,range:{first:1,last:cards.length,total:cards.length},next:null});
 apply([a,b,c]);apply([a,b]);apply([b]);apply([a]);
 assert.equal(j.hits.length,2);assert.equal(j.hits[0].matched,2);
 assert.deepEqual(j.hits[0].keywords,['スト高','🚀','S高']);
 assert.equal(progress(j).ranked[0].matched,2);assert.equal(progress(j).ranked[0].postIds,undefined);
 assert.equal(j.phase,'done');
 assert.deepEqual(result(j).ranked.map(r=>r.matched),[2,1]);assert.equal(result(j).ranked[0].postKeys,undefined);
});
test('stale mobile scan pauses without dropping its cursor or evidence',()=>{
 const j=newJob(now);acceptSearch(j,page(j,0));const saved=JSON.stringify(j),ts=Date.parse(now);
 assert.equal(jobPaused(j,now,ts+1000),false);assert.equal(jobPaused(j,now,ts+61000),true);
 assert.equal(JSON.stringify(j),saved);
 j.lease=ts+180000;assert.equal(jobPaused(j,now,ts+100000),false);assert.equal(jobPaused(j,now,ts+180001),true);
});

test('ranking appears immediately after each search page without navigating to boards',()=>{const j=newJob(now);acceptSearch(j,page(j,0));assert.equal(progress(j).ranked.length,1);assert.equal(progress(j).pending.length,0);assert.equal(result(j).ranked[0].url,j.hits[0].board);assert.equal(result(j).ranked[0].priceJpy,undefined);});
