import puppeteer from '@cloudflare/puppeteer';
import {observe} from './computer.mjs';
import {chooseCandidates,detectPresence,previousClose,selectMatches,MAX_CANDIDATES,failureReason} from './ranking.mjs';
const origin='https://finance.yahoo.co.jp';
export async function discover(env, now, report = async () => {}) {
  const start=previousClose(now);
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
    const rankingRows=[], rankingFailures=[];
    let rankingPages=0;
    for (let pageNo=1;pageNo<=2;pageNo++) {
      try {
        await open(origin+'/stocks/ranking/bbs?market=all&term=daily&page='+pageNo);
        const found=await observe({page,env,prompt:'掲示板投稿数ランキングを画面で確認。見えた銘柄コード・銘柄名・株価（円）を読み取る。このページの最大50銘柄を、見えた範囲で漏れなく集める。東証銘柄だけを対象とする。株価が表示されない場合はnull。JSONのみ: {"rows":[{"code":"文字列","name":"銘柄名","priceJpy":数値またはnull,"priceVerified":画面に実際に株価を確認できた場合だけtrue}]}。スクリーンショットとスクロールのみ。全行を見終わったら直ちにJSONを返す。',maxCalls:12});
        if(!Array.isArray(found.rows)||!found.rows.length) throw new Error('No observed candidates');
        rankingRows.push(...found.rows.slice(0,50));
        rankingPages++;
      } catch(error) {
        const reason=failureReason(error);
        rankingFailures.push({page:pageNo,reason});
        if(['ACCESS_RESTRICTED','API_AUTH','API_LIMIT','SAFETY_CHECK','SOURCE_UNAVAILABLE'].includes(reason)) break;
      }
    }
    if(!rankingRows.length) throw new Error('No observed candidates');
    const candidates=chooseCandidates(rankingRows,MAX_CANDIDATES), rows=[];
    let stopReason=rankingFailures.find(x=>['ACCESS_RESTRICTED','API_AUTH','API_LIMIT','SAFETY_CHECK','SOURCE_UNAVAILABLE'].includes(x.reason))?.reason;
    await report({phase:'boards',completed:0,total:candidates.length,failed:0});
    for(const c of candidates) {
      if(stopReason) break;
      const url=origin+'/quote/'+c.code+'.T/forum';
      try {
        await open(url);
        const result=await observe({page,env,maxCalls:8,prompt:'対象銘柄コード '+c.code+' の掲示板を確認。検査期間は '+start+' から '+now+' まで（画面の日時は日本時間）。新着順の投稿本文に「スト高」「ストップ高」「S高」（Ｓ高・s高も含む）「ロケット」「🚀」のいずれかが1件でも含まれれば、その場でスクロールを終了し、実際に見えた投稿番号・本文・ISO日時（+09:00）をJSON {"evidence":{"id":"投稿番号","time":"ISO日時","text":"該当語を含む実際の本文"}} として返す。件数を数えない。引用や画面の他の文字は除外。該当なしの場合は、期間全体を新着順に確認し、開始時刻より古い投稿まで到達したことを確認できた場合に限り {"evidence":null,"coverageComplete":true,"oldestVisibleAt":"実際に見えた最古投稿のISO日時"}。途中までしか見えない場合は {"evidence":null,"coverageComplete":false}。日時や本文を推測しない。対象不一致、アクセス制限、ログイン、CAPTCHAは {"blocked":true}。最大8操作ラウンド。JSONのみ。'});
        const presence=detectPresence(result,start,now);
        rows.push({code:c.code,name:c.name,priceJpy:c.priceJpy,url,...presence});
      } catch(error) {const reason=failureReason(error);rows.push({code:c.code,name:c.name,priceJpy:c.priceJpy,url,status:'failed',reason});if(['ACCESS_RESTRICTED','API_AUTH','API_LIMIT','SAFETY_CHECK','SOURCE_UNAVAILABLE'].includes(reason)) stopReason=reason;}
      await report({phase:'boards',completed:rows.length,total:candidates.length,failed:rows.filter(r=>r.status==='failed').length});
    }
    await report({phase:'saving',completed:rows.length,total:candidates.length,failed:rows.filter(r=>r.status==='failed').length});
    return {ranked:selectMatches(rows),mode:'presence',windowStart:start,nonmatches:rows.filter(r=>r.status==='observed'&&r.present===false).length,checked:rows.filter(r=>r.status==='observed').length,failed:rows.filter(r=>r.status==='failed').length,candidates:candidates.length,coverage:'sample',rankingPages,rankingFailures,unattempted:candidates.length-rows.length,stopReason:stopReason||null,failures:rows.filter(r=>r.status==='failed').map(({code,reason})=>({code,reason})),asOf:now};
  } finally {await browser.close();}
}
