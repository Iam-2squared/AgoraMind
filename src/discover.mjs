import puppeteer from '@cloudflare/puppeteer';
import {observe} from './computer.mjs';
import {chooseCandidates,countPosts,rankResults} from './ranking.mjs';
const origin='https://finance.yahoo.co.jp';
export async function discover(env, now, report = async () => {}) {
  const browser=await puppeteer.launch(env.BROWSER);
  try {
    const page=await browser.newPage();
    await page.setViewport({width:1440,height:900,deviceScaleFactor:1});
    await page.setRequestInterception(true);
    page.on('request', req=>{
      try {
        const url=new URL(req.url());
        if(req.method()!=='GET'||(req.isNavigationRequest()&&url.origin!==origin)) return req.abort();
        return req.continue();
      } catch {return req.abort();}
    });
    async function open(url) {
      const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000});
      if(!response || response.status()>=400 || new URL(page.url()).origin!==origin) throw new Error('Source unavailable');
    }
    await open(origin+'/stocks/ranking/bbs?market=tokyoAll&term=daily');
    const found=await observe({page,env,prompt:'掲示板投稿数ランキングを画面で確認。見えた銘柄コード・銘柄名・株価（円）を読み取る。最大10銘柄。株価が表示されない場合はnull。JSONのみ: {"rows":[{"code":"文字列","name":"銘柄名","priceJpy":数値またはnull,"priceVerified":画面に実際に株価を確認できた場合だけtrue}]}。スクリーンショットとスクロールのみ。',maxCalls:3});
    if(!Array.isArray(found.rows)||!found.rows.length) throw new Error('No observed candidates');
    const candidates=chooseCandidates(found.rows.slice(0,10),5), rows=[];
    await report({phase:'boards',completed:0,total:candidates.length,failed:0});
    for(const c of candidates) {
      const url=origin+'/quote/'+c.code+'.T/forum';
      try {
        await open(url);
        const result=await observe({page,env,maxCalls:3,prompt:'対象銘柄コード '+c.code+' の掲示板であることを確認。画面に見える直近24時間（基準 '+now+'）の投稿の投稿番号、本文、日時を読み取る。日時は画面の日本時間をISO 8601 +09:00で記載。投稿番号・日時・本文が読めないものは省く。推測禁止、返信の引用や画面の別の文字を混ぜない。最大3回スクロール。JSONのみ: {"posts":[{"id":"投稿番号","time":"ISO日時","text":"本文"}]}。対象が異なる/取得不可なら {"blocked":true}。'});
        if(!Array.isArray(result.posts)||!result.posts.length) throw new Error('No readable posts');
        const counts=countPosts(result.posts,now);
        if(!counts.inspected) throw new Error('No verifiable posts in time window');
        rows.push({code:c.code,name:c.name,priceJpy:c.priceJpy,url,status:'observed',...counts});
      } catch {rows.push({code:c.code,name:c.name,priceJpy:c.priceJpy,url,status:'failed'});}
      await report({phase:'boards',completed:rows.length,total:candidates.length,failed:rows.filter(r=>r.status==='failed').length});
    }
    await report({phase:'saving',completed:rows.length,total:candidates.length,failed:rows.filter(r=>r.status==='failed').length});
    return {ranked:rankResults(rows),checked:rows.filter(r=>r.status==='observed').length,failed:rows.filter(r=>r.status==='failed').length,candidates:candidates.length,coverage:'sample',asOf:now};
  } finally {await browser.close();}
}
