import {SEARCH_TERMS,searchUrl,safeNext,matchCard,quoteHeader,windowFor,ORIGIN} from './search-core.mjs';
export const MAX_PAGES=16, BATCH_PAGES=3, SCAN_MAX_MS=8*60*1000, LEASE_MS=180000, PAUSE_MS=60000;
export function newJob(now){
 const {start,end}=windowFor(now);
 return {version:3,start,end,activeMs:0,phase:'search',term:0,url:searchUrl(SEARCH_TERMS[0]),page:0,pages:0,lastIndex:0,lastTime:null,ordered:true,hits:[],rows:[],cursor:0,failures:[],truncated:[],stopReason:null,session:null,lease:null};
}
export function finishTerm(j,reason=null){
 if(reason)j.failures.push({term:SEARCH_TERMS[j.term],reason});
 j.term++;j.page=0;j.lastIndex=0;j.lastTime=null;j.ordered=true;
 j.url=j.term<SEARCH_TERMS.length?searchUrl(SEARCH_TERMS[j.term]):null;
 if(!j.url)j.phase='boards';
}
export function acceptSearch(j,data){
 const term=SEARCH_TERMS[j.term];
 j.pages++;j.page++;
 if(!data.valid||(!data.zero&&!data.cards?.length)){finishTerm(j,'SEARCH_LAYOUT');return;}
 if(data.zero&&!data.cards?.length){finishTerm(j);return;}
 let old=false,ordered=j.ordered&&data.latest;
 let prior=j.lastTime===null?Infinity:j.lastTime;
 const hitMap=new Map(j.hits.map(h=>[h.board,h]));
 for(const card of data.cards){
  const m=matchCard(card,j.start,j.end);
  if(!m.valid){ordered=false;continue;}
  const t=Date.parse(m.time);if(t>prior)ordered=false;prior=t;
  if(t<Date.parse(j.start))old=true;
  if(m.hit){
   const p=hitMap.get(m.hit.board);
   const postIds=[...new Set([...(p?.postIds||[]),m.hit.postId])];
   const keywords=[...new Set([...(p?.keywords||[]),...m.hit.keywords])];
   const evidenceAt=p?.evidenceAt>m.hit.evidenceAt?p.evidenceAt:m.hit.evidenceAt;
   hitMap.set(m.hit.board,{board:m.hit.board,name:String(card.name||p?.name||'').slice(0,120),postIds,matched:postIds.length,keywords,evidenceAt});
  }
 }
 j.hits=[...hitMap.values()];j.lastTime=Number.isFinite(prior)?prior:null;j.ordered=ordered;
 if(!data.range||data.range.first!==j.lastIndex+1||data.cards.length!==data.range.last-data.range.first+1){finishTerm(j,'SEARCH_INCOMPLETE');return;}
 j.lastIndex=data.range.last;
 if((old&&ordered)||data.range.last===data.range.total){finishTerm(j,ordered?null:'SEARCH_ORDER');return;}
 if(j.page>=MAX_PAGES){
  j.truncated.push({term,reason:'SEARCH_PAGE_LIMIT'});
  finishTerm(j,ordered?null:'SEARCH_ORDER');return;
 }
 const next=safeNext(data.next,term,j.url);
 if(!next){finishTerm(j,'SEARCH_INCOMPLETE');return;}
 j.url=next;
}
export function acceptQuote(j,h){
 const hit=j.hits[j.cursor];
 const q=quoteHeader(h);
 if(!q)j.rows.push({status:'failed',reason:'QUOTE_UNVERIFIED'});
 else if(q.priceJpy<=100)j.rows.push({status:'excluded'});
 else j.rows.push({status:'observed',present:true,...q,url:ORIGIN+'/quote/'+q.code+'.T/forum',keywords:hit.keywords,evidenceAt:hit.evidenceAt,postKeys:hit.postIds.map(id=>hit.board+'?comment='+id),matched:hit.matched});
 j.cursor++;
 if(j.cursor>=j.hits.length)j.phase='done';
}
export function ranked(j){
 const by=new Map();
 for(const row of j.rows.filter(r=>r.status==='observed')){
  const r={...row,keywords:[...row.keywords],postKeys:[...row.postKeys]},p=by.get(r.code);
  if(!p)by.set(r.code,r);else{p.keywords=[...new Set([...p.keywords,...r.keywords])];if(r.evidenceAt>p.evidenceAt)p.evidenceAt=r.evidenceAt;p.postKeys=[...new Set([...p.postKeys,...r.postKeys])];p.matched=p.postKeys.length;}
 }
 return [...by.values()].map(({postKeys,...r})=>r).sort((a,b)=>b.matched-a.matched||a.code.localeCompare(b.code));
}
function pending(j){return j.hits.slice(j.cursor).map(({postIds,...r})=>r).sort((a,b)=>b.matched-a.matched||a.board.localeCompare(b.board));}
export function jobPaused(j,updatedAt,now=Date.now()){
 if(j?.version!==3)return false;
 if(j.lease)return now>j.lease;
 return now-Date.parse(updatedAt)>PAUSE_MS;
}
export function progress(j){
 const base={version:3,phase:j.phase==='search'?'search':'boards',scanType:'search-index',pages:j.pages,found:j.hits.length,limited:j.truncated.length,ranked:ranked(j),pending:pending(j),updatedAt:new Date().toISOString()};
 if(j.phase==='search')return {...base,completed:j.term,total:SEARCH_TERMS.length,failed:j.failures.length,term:SEARCH_TERMS[j.term],failures:j.failures};
 return {...base,completed:j.cursor,total:j.hits.length,failed:j.rows.filter(r=>r.status==='failed').length,searchFailures:j.failures.length};
}
export function result(j){
 const failed=j.rows.filter(r=>r.status==='failed').length;
 return {mode:'count',coverage:'search-index',windowStart:j.start,asOf:j.end,ranked:ranked(j),candidates:j.hits.length,checked:j.rows.length-failed,failed,unattempted:j.hits.length-j.cursor,excludedLow:j.rows.filter(r=>r.status==='excluded').length,excludedOther:0,searchTerms:SEARCH_TERMS.length,searchCompleted:j.term,searchPages:j.pages,rankingFailures:j.failures,truncated:j.truncated,failures:j.rows.filter(r=>r.status==='failed'),pending:pending(j),stopReason:j.stopReason,openaiCalls:0};
}
export function stop(j,reason){
 j.stopReason=reason;
 if(j.phase==='search')j.failures.push({term:SEARCH_TERMS[j.term],reason});
 else j.failures.push({term:'株価確認',reason});
 j.phase='done';
}
