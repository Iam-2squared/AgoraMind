import puppeteer from '@cloudflare/puppeteer';
import {SEARCH_TERMS,ORIGIN,searchUrl,safeBoard,safeNext,matchCard,quoteHeader,windowFor} from './search-core.mjs';

const MAX_PAGES=8;
const MAX_RUNTIME_MS=8*60*1000;
const blocked=e=>['ACCESS_RESTRICTED','TIME_BUDGET'].includes(e?.message);
const safeReason=e=>['ACCESS_RESTRICTED','TIME_BUDGET','SOURCE_UNAVAILABLE','SEARCH_LAYOUT','SEARCH_PAGE_LIMIT','QUOTE_UNVERIFIED','SEARCH_ORDER','SEARCH_INCOMPLETE'].includes(e?.message)?e.message:'SOURCE_UNAVAILABLE';

// Only read the ordinary rendered search cards and the linked stock header.
// Do not fetch hidden APIs, bypass restrictions, or retain raw comments.
export async function discoverBySearch(env,now,report=async()=>{}){
 const {start,end}=windowFor(now),deadline=Date.now()+MAX_RUNTIME_MS;
 const browser=await puppeteer.launch(env.BROWSER);
 const hits=new Map(), failures=[], rows=[];
 let completedSearches=0, pages=0, excludedLow=0, excludedOther=0, stopReason=null;
 try{
  const page=await browser.newPage();
  await page.setViewport({width:1440,height:900,deviceScaleFactor:1});
  await page.setRequestInterception(true);
  page.on('request',req=>{
   try{
    const url=new URL(req.url());
    if(req.method()!=='GET'||(req.isNavigationRequest()&&url.origin!==ORIGIN))return req.abort();
    return req.continue();
   }catch{return req.abort();}
  });
  async function open(url){
   if(Date.now()>deadline)throw Error('TIME_BUDGET');
   const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000});
   if(!r)throw Error('SOURCE_UNAVAILABLE');
   if([401,403,429].includes(r.status())||new URL(page.url()).origin!==ORIGIN)throw Error('ACCESS_RESTRICTED');
   if(r.status()>=400)throw Error('SOURCE_UNAVAILABLE');
   if(/アクセス制限|アクセスが集中|CAPTCHA|認証が必要|Access Denied|Just a moment/i.test(await page.title()))throw Error('ACCESS_RESTRICTED');
  }
  await report({phase:'search',completed:0,total:SEARCH_TERMS.length,failed:0});
  for(const term of SEARCH_TERMS){
   if(stopReason)break;
   try{
    let url=searchUrl(term), finished=false;
    const visited=new Set();
    for(let i=0;i<MAX_PAGES;i++){
     if(visited.has(url))throw Error('SEARCH_INCOMPLETE');
     visited.add(url);await open(url);pages++;
     const data=await page.evaluate(()=>{
      const text=document.body?.innerText||'';
      const title=document.title||'';
      const boardPattern=/^\/cm\/message\/[0-9]+\/[a-zA-Z0-9]+\/?$/;
      const postPattern=/^\/cm\/message\/[0-9]+\/[a-zA-Z0-9]+\/[0-9]+\/?$/;
      const stamp=/\b\d{4}\/\d{1,2}\/\d{1,2}[ \t]+\d{1,2}:\d{2}(?::\d{2})?\b/;
      const cards=[];
      for(const heading of document.querySelectorAll('h2,h3')){
       const a=heading.querySelector('a[href]');
       if(!a||!postPattern.test(a.pathname))continue;
       let node=heading.parentElement;
       for(let depth=0;node&&depth<7;depth++,node=node.parentElement){
        if(node.querySelectorAll('h2,h3').length!==1)break;
        const board=[...node.querySelectorAll('a[href]')].find(x=>boardPattern.test(x.pathname)&&a.pathname.startsWith(x.pathname.replace(/\/$/,'')+'/'));
        const raw=node.innerText||'';
        const m=raw.match(stamp);
        if(board&&m){
         const body=raw.slice(m.index+m[0].length).trim();
         cards.push({board:board.href,time:m[0],body});
         break;
        }
       }
      }
      const range=text.match(/([\d,]+)\s*件中\s*([\d,]+)\s*件\s*[-－–〜～]\s*([\d,]+)\s*件を表示/);
      const num=x=>Number(x.replaceAll(',',''));
      const next=[...document.querySelectorAll('a[href]')].find(a=>/^(?:次へ|次のページ|次ページ|次の\d+件|次|›|»)$/.test(a.innerText.trim())||a.rel==='next');
      const latest=text.includes('最新の投稿順')&&![...document.querySelectorAll('a[href]')].some(a=>a.innerText.trim()==='最新の投稿順');
      return {cards,next:next?.href||null,latest,valid:/コメント検索結果/.test(title),zero:/検索結果がありません|該当する(?:コメント|投稿)がありません|0件中|0件の検索結果/.test(text),range:range?{total:num(range[1]),first:num(range[2]),last:num(range[3])}:null};
     });
     if(!data.valid)throw Error('SEARCH_LAYOUT');
     if(data.zero&&!data.cards.length){finished=true;break;}
     if(!data.cards.length)throw Error('SEARCH_LAYOUT');
     let allValid=true,old=false,previousTime=Infinity;
     for(const card of data.cards){
      const m=matchCard(card,start,end);
      if(!m.valid){allValid=false;continue;}
      const t=Date.parse(m.time);
      if(t>previousTime)allValid=false;
      previousTime=t;
      if(t<Date.parse(start))old=true;
      if(m.hit){
       const prior=hits.get(m.hit.board);
       if(!prior||m.hit.evidenceAt>prior.evidenceAt)hits.set(m.hit.board,m.hit);
      }
     }
     if(!allValid||!data.latest)throw Error('SEARCH_ORDER');
     if(!data.range||data.cards.length!==data.range.last-data.range.first+1)throw Error('SEARCH_INCOMPLETE');
     if(old||data.range.last===data.range.total){finished=true;break;}
     const next=safeNext(data.next,term,url);
     if(!next)throw Error('SEARCH_INCOMPLETE');
     url=next;
    }
    if(!finished)throw Error('SEARCH_PAGE_LIMIT');
   }catch(e){const reason=safeReason(e);failures.push({term,reason});if(blocked(e))stopReason=reason;}
   completedSearches++;
   await report({phase:'search',completed:completedSearches,total:SEARCH_TERMS.length,failed:failures.length});
  }
  const candidates=[...hits.values()];
  await report({phase:'boards',scanType:'search-index',completed:0,total:candidates.length,failed:0});
  for(const hit of candidates){
   if(stopReason)break;
   try{
    if(!safeBoard(hit.board))throw Error('QUOTE_UNVERIFIED');
    await open(hit.board);
    const h=await page.evaluate(()=>{
     const heading=document.querySelector('h1');
     const text=document.body?.innerText||'';
     const cut=text.indexOf('このスレッドにコメントする');
     return {name:heading?.innerText||'',links:[...document.querySelectorAll('a[href]')].map(a=>a.href).filter(u=>/\/quote\/[0-9][0-9A-Z]{3}\.T(?:$|[?#])/.test(u)),text:cut>=0?text.slice(0,cut):text.slice(0,1800)};
    });
    if(!h.links.length){throw Error('QUOTE_UNVERIFIED');}
    else{
     const q=quoteHeader(h);
     if(!q)throw Error('QUOTE_UNVERIFIED');
     if(q.priceJpy<=100){excludedLow++;rows.push({status:'excluded'});}
     else rows.push({status:'observed',present:true,...q,url:ORIGIN+'/quote/'+q.code+'.T/forum',keywords:hit.keywords,evidenceAt:hit.evidenceAt});
    }
   }catch(e){const reason=safeReason(e);rows.push({status:'failed',reason});if(blocked(e))stopReason=reason;}
   await report({phase:'boards',scanType:'search-index',completed:rows.length,total:candidates.length,failed:rows.filter(r=>r.status==='failed').length});
  }
  const distinct=new Map();
  for(const r of rows.filter(r=>r.status==='observed')){
   const p=distinct.get(r.code);
   if(!p)distinct.set(r.code,r);
   else{p.keywords=[...new Set([...p.keywords,...r.keywords])];if(r.evidenceAt>p.evidenceAt)p.evidenceAt=r.evidenceAt;}
  }
  const ranked=[...distinct.values()].sort((a,b)=>a.code.localeCompare(b.code));
  const failed=rows.filter(r=>r.status==='failed').length;
  await report({phase:'saving',scanType:'search-index',completed:rows.length,total:candidates.length,failed});
  return {mode:'presence',coverage:'search-index',windowStart:start,asOf:now,ranked,candidates:candidates.length,checked:rows.length-failed,failed,unattempted:candidates.length-rows.length,excludedLow,excludedOther,searchTerms:SEARCH_TERMS.length,searchCompleted:completedSearches,searchPages:pages,rankingFailures:failures,failures:rows.filter(r=>r.status==='failed').map(r=>({reason:r.reason})),stopReason,openaiCalls:0};
 }finally{await browser.close();}
}
