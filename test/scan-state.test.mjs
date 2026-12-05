import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newJob,acceptSearch,acceptQuote,progress,result,stop,BATCH_PAGES,MAX_PAGES} from '../src/scan-state.mjs';
import {SEARCH_TERMS} from '../src/search-core.mjs';
import {HTML} from '../src/ui.mjs';
const now='2026-12-05T14:35:00.000Z';
const card=(n,time='2026/12/5 22:00')=>({board:'https://finance.yahoo.co.jp/cm/message/100'+(1000+n)+'/'+(1000+n),time,body:'スト高🚀',name:'候補'+n});
const page=(j,n,time)=>({valid:true,latest:true,cards:[card(n,time)],range:{first:j.lastIndex+1,last:j.lastIndex+1,total:1000},next:j.url.includes('&page=')?j.url.replace(/&page=\d+/,'&page='+(j.page+2)):j.url+'&page='+(j.page+2)});
test('resumable search survives more than forty pages and serializes its cursor',()=>{
 let j=newJob(now);
 for(let i=0;i<SEARCH_TERMS.length*MAX_PAGES;i++){
  acceptSearch(j,page(j,i));
  j=JSON.parse(JSON.stringify(j));
 }
 assert.equal(j.phase,'boards');assert.equal(j.pages,64);
 assert.equal(j.hits.length,64);assert.equal(j.truncated.length,8);
 assert.equal(progress(j).pending.length,64);
 for(let i=0;i<64;i++){
  const code=String(1000+i);
  acceptQuote(j,{name:'株式会社【'+code+'】',links:['https://finance.yahoo.co.jp/quote/'+code+'.T'],price:i===0?'100':'300'});
  j=JSON.parse(JSON.stringify(j));
 }
 assert.equal(j.phase,'done');assert.equal(result(j).ranked.length,63);assert.equal(result(j).excludedLow,1);assert.equal(result(j).openaiCalls,0);
 assert.ok(BATCH_PAGES<=3);
});
test('out of order pages retain positive evidence and do not stop on older posts',()=>{
 const j=newJob(now);acceptSearch(j,page(j,0,'2026/12/4 15:29'));
 // A trustworthy sorted page ends the first term; next term is deliberately out of order.
 assert.equal(j.term,1);
 const d=page(j,1);d.latest=false;d.cards=[card(1,'2026/12/4 15:29'),card(2,'2026/12/5 22:00')];d.range.last=2;
 acceptSearch(j,d);assert.equal(j.term,1);assert.equal(j.ordered,false);assert.equal(j.hits.length,1);
 stop(j,'ACCESS_RESTRICTED');assert.equal(result(j).pending.length,1);assert.equal(result(j).stopReason,'ACCESS_RESTRICTED');assert.equal(result(j).ranked.length,0);
});
test('the UI advances existing manual jobs in small requests',()=>{
 assert.match(HTML,/\/api\/step/);assert.match(HTML,/pending-section/);assert.doesNotThrow(()=>new Function(HTML.match(/<script>([\s\S]*?)<\/script>/)[1]));
});
