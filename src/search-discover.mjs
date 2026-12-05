import puppeteer from '@cloudflare/puppeteer';
import {SEARCH_TERMS,ORIGIN,searchUrl,safeBoard,safeNext,matchCard,quoteHeader,windowFor} from './search-core.mjs';

import {bounded} from './checkpoints.mjs';

const MAX_PAGES=8;
const MAX_RUNTIME_MS=8*60*1000;
const blocked=e=>['ACCESS_RESTRICTED','TIME_BUDGET','BROWSER_TIMEOUT'].includes(e?.message);
const safeReason=e=>e?.name==='TimeoutError'?'NAV_TIMEOUT':['BROWSER_TIMEOUT','ACCESS_RESTRICTED','TIME_BUDGET','SOURCE_UNAVAILABLE','SEARCH_LAYOUT','SEARCH_PAGE_LIMIT','QUOTE_UNVERIFIED','SEARCH_ORDER','SEARCH_INCOMPLETE'].includes(e?.message)?e.message:'SOURCE_UNAVAILABLE';

// Only read the ordinary rendered search cards and the linked stock header.
// Do not fetch hidden APIs, bypass restrictions, or retain raw comments.
export async function discoverBySearch(env,now,report=async()=>{}){
 const {start,end}=windowFor(now),deadline=Date.now()+MAX_RUNTIME_MS;
 const browser=await bounded(()=>puppeteer.launch(env.BROWSER));
 const hits=new Map(), failures=[], rows=[];
 const truncated=[];
 let completedSearches=0, pages=0, excludedLow=0, excludedOther=0, stopReason=null;
 try{
  const page=await bounded(()=>browser.newPage());
  await bounded(()=>page.setViewport({width:1440,height:900,deviceScaleFactor:1}));
  await bounded(()=>page.setRequestInterception(true));
  page.on('request',req=>{
   try{
    const url=new URL(req.url());
    if(req.method()!=='GET'||(req.isNavigationRequest()&&url.origin!==ORIGIN)||['image','font','media'].includes(req.resourceType()))return req.abort();
    return req.continue();
   }catch{return req.abort();}
  });
  async function open(url){
   if(Date.now()>deadline)throw Error('TIME_BUDGET');
   const r=await bounded(()=>page.goto(url,{waitUntil:'domcontentloaded',timeout:18000}));
   if(!r)throw Error('SOURCE_UNAVAILABLE');
   if([401,403,429].includes(r.status())||new URL(page.url()).origin!==ORIGIN)throw Error('ACCESS_RESTRICTED');
   if(r.status()>=400)throw Error('SOURCE_UNAVAILABLE');
   if(/アクセス制限|アクセスが集中|CAPTCHA|認証が必要|Access Denied|Just a moment/i.test(await bounded(()=>page.title())))throw Error('ACCESS_RESTRICTED');
  }
  const reportSearch=async term=>report({phase:'search',completed:completedSearches,total:SEARCH_TERMS.length,failed:failures.length,limited:truncated.length,pages,found:hits.size,term,failures:[...failures],pending:[...hits.values()]});
  await reportSearch(null);
  for(const term of SEARCH_TERMS){
   if(stopReason)break;
   try{
    let url=searchUrl(term), finished=false, lastTime=Infinity,lastIndex=0;
    const visited=new Set();
    for(let i=0;i<MAX_PAGES;i++){
     if(visited.has(url))throw Error('SEARCH_INCOMPLETE');
     visited.add(url);await open(url);pages++;
     const data=await bounded(()=>page.evaluate(()=>{
      const text=document.body?.innerText||'';
      const title=document.title||'';
      const cards=[...document.querySelectorAll('.cCommentList li.commentBox')].map(node=>{
       const post=node.querySelector('.commentTitleArea a[href]');
       const board=[...node.querySelectorAll('.breadcrumbs a[href]')].find(a=>post&&a.origin===location.origin&&a.pathname===post.pathname);
       const validPost=post&&post.origin===location.origin&&/^\d+$/.test(new URL(post.href).searchParams.get('comment')||'');
       const time=node.querySelector('.postDate')?.textContent.trim();
       const body=[...node.querySelectorAll('.hideDetail .detail p')].map(p=>p.textContent).join('\n');
       return {postId:validPost?new URL(post.href).searchParams.get('comment'):null,board:validPost?board?.href:null,name:board?.textContent.trim().slice(0,120),time,body};
      });
      const range=text.match(/([\d,]+)\s*件中\s*([\d,]+)\s*件\s*[-－–〜～]\s*([\d,]+)\s*件を表示/);
      const num=x=>Number(x.replaceAll(',',''));
      const next=document.querySelector('#botnav .btnNext a[href], #topnav .btnNext a[href]');
      const latest=[...document.querySelectorAll('.cSortNav li.bold')].some(a=>a.textContent.trim()==='最新の投稿順');
      return {cards,next:next?.href||null,latest,valid:/コメント検索結果/.test(title),zero:/検索結果がありません|該当する(?:コメント|投稿)がありません|0件中|0件の検索結果/.test(text),range:range?{total:num(range[1]),first:num(range[2]),last:num(range[3])}:null};
     }));
     if(!data.valid)throw Error('SEARCH_LAYOUT');
     if(data.zero&&!data.cards.length){finished=true;break;}
     if(!data.cards.length)throw Error('SEARCH_LAYOUT');
     let allValid=true,old=false,previousTime=lastTime;
     for(const card of data.cards){
      const m=matchCard(card,start,end);
      if(!m.valid){allValid=false;continue;}
      const t=Date.parse(m.time);
      if(t>previousTime)allValid=false;
      previousTime=t;
      if(t<Date.parse(start))old=true;
      if(m.hit){
       const prior=hits.get(m.hit.board);
       if(!prior||m.hit.evidenceAt>prior.evidenceAt)hits.set(m.hit.board,{...m.hit,name:card.name||''});
      }
     }
     if(!allValid||!data.latest)throw Error('SEARCH_ORDER');
     if(!data.range||data.range.first!==lastIndex+1||data.cards.length!==data.range.last-data.range.first+1)throw Error('SEARCH_INCOMPLETE');
     lastIndex=data.range.last;lastTime=previousTime;
     await reportSearch(term);
     if(old||data.range.last===data.range.total){finished=true;break;}
     const next=safeNext(data.next,term,url);
     if(!next)throw Error('SEARCH_INCOMPLETE');
     url=next;
    }
    if(!finished)truncated.push({term,reason:'SEARCH_PAGE_LIMIT'});
   }catch(e){if(['CHECKPOINT_FAILED','CLIENT_DISCONNECTED'].includes(e?.message))throw e;const reason=safeReason(e);failures.push({term,reason});if(blocked(e))stopReason=reason;}
   completedSearches++;
   await reportSearch(term);
  }
  const candidates=[...hits.values()];
  await report({phase:'boards',scanType:'search-index',completed:0,total:candidates.length,failed:0,limited:truncated.length,searchFailures:failures.length,ranked:[],pending:candidates});
  for(const hit of candidates){
   if(stopReason)break;
   try{
    if(!safeBoard(hit.board))throw Error('QUOTE_UNVERIFIED');
    await open(hit.board);
    const h=await bounded(()=>page.evaluate(()=>{
     const heading=document.querySelector('h1');
     const text=document.body?.innerText||'';
     const cut=text.indexOf('このスレッドにコメントする');
     return {price:document.querySelector('.finance .stockChartDetail .stockPrice > p')?.textContent.trim()||'',name:heading?.innerText||'',links:[...document.querySelectorAll('a[href]')].map(a=>a.href).filter(u=>/\/quote\/[0-9][0-9A-Z]{3}\.T(?:$|[?#])/.test(u)),text:cut>=0?text.slice(0,cut):text.slice(0,1800)};
    }));
    if(!h.links.length){throw Error('QUOTE_UNVERIFIED');}
    else{
     const q=quoteHeader(h);
     if(!q)throw Error('QUOTE_UNVERIFIED');
     if(q.priceJpy<=100){excludedLow++;rows.push({status:'excluded'});}
     else rows.push({status:'observed',present:true,...q,url:ORIGIN+'/quote/'+q.code+'.T/forum',keywords:hit.keywords,evidenceAt:hit.evidenceAt});
    }
   }catch(e){const reason=safeReason(e);rows.push({status:'failed',reason});if(blocked(e))stopReason=reason;}
   await report({phase:'boards',scanType:'search-index',completed:rows.length,total:candidates.length,failed:rows.filter(r=>r.status==='failed').length,limited:truncated.length,searchFailures:failures.length,ranked:rows.filter(r=>r.status==='observed').sort((a,b)=>a.code.localeCompare(b.code)),pending:candidates.slice(rows.length)});
  }
  const distinct=new Map();
  for(const r of rows.filter(r=>r.status==='observed')){
   const p=distinct.get(r.code);
   if(!p)distinct.set(r.code,r);
   else{p.keywords=[...new Set([...p.keywords,...r.keywords])];if(r.evidenceAt>p.evidenceAt)p.evidenceAt=r.evidenceAt;}
  }
  const ranked=[...distinct.values()].sort((a,b)=>a.code.localeCompare(b.code));
  const failed=rows.filter(r=>r.status==='failed').length;
  await report({phase:'saving',scanType:'search-index',completed:rows.length,total:candidates.length,failed,ranked,pending:candidates.slice(rows.length)});
  return {mode:'presence',coverage:'search-index',windowStart:start,asOf:now,ranked,candidates:candidates.length,checked:rows.length-failed,failed,unattempted:candidates.length-rows.length,excludedLow,excludedOther,searchTerms:SEARCH_TERMS.length,searchCompleted:completedSearches,searchPages:pages,rankingFailures:failures,truncated,failures:rows.filter(r=>r.status==='failed').map(r=>({reason:r.reason})),pending:candidates.slice(rows.length),stopReason,openaiCalls:0};
 }finally{try{await bounded(()=>browser.close(),5000);}catch{}}
}
