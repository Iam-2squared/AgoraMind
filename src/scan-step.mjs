import puppeteer from '@cloudflare/puppeteer';
import {bounded} from './checkpoints.mjs';
import {ORIGIN,safeBoard} from './search-core.mjs';
import {BATCH_PAGES,SCAN_MAX_MS,acceptSearch,acceptQuote,finishTerm,stop} from './scan-state.mjs';
async function readSearch(page){
 return bounded(()=>page.evaluate(()=>{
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
}
async function readQuote(page){
 return bounded(()=>page.evaluate(()=>{
     const heading=document.querySelector('h1');
     const text=document.body?.innerText||'';
     const cut=text.indexOf('このスレッドにコメントする');
     return {price:document.querySelector('.finance .stockChartDetail .stockPrice > p')?.textContent.trim()||'',name:heading?.innerText||'',links:[...document.querySelectorAll('a[href]')].map(a=>a.href).filter(u=>/\/quote\/[0-9][0-9A-Z]{3}\.T(?:$|[?#])/.test(u)),text:cut>=0?text.slice(0,cut):text.slice(0,1800)};
    }));
}
const reason=e=>['ACCESS_RESTRICTED','BROWSER_TIMEOUT','SOURCE_UNAVAILABLE','TIME_BUDGET'].includes(e?.message)?e.message:e?.name==='TimeoutError'?'NAV_TIMEOUT':'BROWSER_ERROR';
export async function stepJob(env,j){
 const stepStart=Date.now();
 const overBudget=()=>j.activeMs+Date.now()-stepStart>=SCAN_MAX_MS;
 if(overBudget()){stop(j,'TIME_BUDGET');return j;}
 if(j.phase==='boards'&&j.cursor>=j.hits.length){j.phase='done';return j;}
 let browser,page;
 try{
  browser=await bounded(()=>j.session?puppeteer.connect(env.BROWSER,j.session):puppeteer.launch(env.BROWSER));
  j.session=browser.sessionId();
  page=await bounded(()=>browser.newPage());
  await bounded(()=>page.setViewport({width:1440,height:900,deviceScaleFactor:1}));
  await bounded(()=>page.setRequestInterception(true));
  page.on('request',req=>{
   try{
    const u=new URL(req.url());
    if(req.method()!=='GET'||(req.isNavigationRequest()&&u.origin!==ORIGIN)||['image','font','media'].includes(req.resourceType()))return req.abort();
    return req.continue();
   }catch{return req.abort();}
  });
  for(let n=0;n<BATCH_PAGES&&j.phase!=='done';n++){
   if(overBudget()){stop(j,'TIME_BUDGET');break;}
   if(j.phase==='boards'&&j.cursor>=j.hits.length){j.phase='done';break;}
   const url=j.phase==='search'?j.url:safeBoard(j.hits[j.cursor].board);
   if(!url||new URL(url).origin!==ORIGIN){stop(j,'SOURCE_UNAVAILABLE');break;}
   const r=await bounded(()=>page.goto(url,{waitUntil:'domcontentloaded',timeout:18000}));
   if(!r)throw Error('SOURCE_UNAVAILABLE');
   if([401,403,429].includes(r.status())||new URL(page.url()).origin!==ORIGIN)throw Error('ACCESS_RESTRICTED');
   if(r.status()>=400)throw Error('SOURCE_UNAVAILABLE');
   if(/アクセス制限|アクセスが集中|CAPTCHA|認証が必要|Access Denied|Just a moment/i.test(await bounded(()=>page.title())))throw Error('ACCESS_RESTRICTED');
   if(j.phase==='search')acceptSearch(j,await readSearch(page));else acceptQuote(j,await readQuote(page));
   if(Date.now()-stepStart>10000)break;
  }
  if(j.phase==='boards'&&j.cursor>=j.hits.length)j.phase='done';
 }catch(e){stop(j,reason(e));}
 finally{
  if(browser){
   if(j.phase==='done'){try{await bounded(()=>browser.close(),5000);}catch{}j.session=null;}
   else{try{if(page)await bounded(()=>page.close(),5000);await bounded(()=>browser.disconnect(),5000);}catch{stop(j,'BROWSER_ERROR');try{await bounded(()=>browser.close(),5000);}catch{}j.session=null;}}
  }
 }
 j.activeMs+=Date.now()-stepStart;
 return j;
}
