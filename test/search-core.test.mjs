import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchCard,jstPostTime,quoteHeader,searchUrl,safeNext,SEARCH_TERMS,windowFor} from '../src/search-core.mjs';
const start='2026-12-04T06:30:00Z',end='2026-12-06T23:00:00Z';
const board='https://finance.yahoo.co.jp/cm/message/1835700/abcdef123';
test('exact literal match, previous close inclusive, and no AI calls required',()=>{
 const c={board,postId:'123',time:'2026/12/4 15:30',body:'ｓ高🚀'};
 assert.deepEqual(matchCard(c,start,end).hit.keywords,['S高','🚀']);
 assert.equal(matchCard({...c,time:'2026/12/4 15:29'},start,end).hit,null);
 assert.equal(matchCard({...c,body:'上がる'},start,end).hit,null);
 assert.equal(matchCard({...c,body:'ロケット'},start,end).hit,null);
 assert.equal(matchCard({...c,postId:null},start,end).valid,false);
 assert.equal(matchCard({...c,time:'2026/12/7 8:01'},start,end).hit,null);
 assert.equal(matchCard({...c,board:'https://example.com/cm/message/1835700/abc'},start,end).valid,false);
 assert.equal(jstPostTime('2026/2/30 10:00'),null);
 assert.equal(windowFor('2026-12-06T23:00:00Z').start,'2026-12-04T06:30:00.000Z');
});
test('verify only same stock quote link and valid price',()=>{
 const h={name:'架空株式会社〖1234〗の掲示板',links:['https://finance.yahoo.co.jp/quote/1234.T'],text:'詳細\n1,234.5\n+11(4.09%)\n前日終値\n1,223.5'};
 assert.deepEqual(quoteHeader(h),{code:'1234',name:'架空株式会社',priceJpy:1234.5});
 assert.equal(quoteHeader({...h,links:['https://finance.yahoo.co.jp/quote/5678.T']}),null);
 assert.equal(quoteHeader({...h,text:'不明'}),null);
});
test('pagination cannot follow unrelated search or external URL',()=>{
 const u=searchUrl('🚀');
 assert.equal(SEARCH_TERMS.length,4);
 assert.equal(safeNext(u+'&page=2','🚀',u),u+'&page=2');
 assert.equal(safeNext(u,'🚀',u),null);
 assert.equal(safeNext(searchUrl('S高'),'🚀',u),null);
 assert.equal(safeNext('https://example.com','🚀',u),null);
});

test('direct quote price selector takes precedence and rejects malformed values',()=>{const h={name:'架空株式会社【1234】の掲示板',links:['https://finance.yahoo.co.jp/quote/1234.T'],price:'449',text:'不明'};assert.equal(quoteHeader(h).priceJpy,449);assert.equal(quoteHeader({...h,price:'---'}),null);});
