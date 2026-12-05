import {KEYWORDS, validCode, previousClose} from './ranking.mjs';
export const SEARCH_TERMS=['スト高','ストップ高','S高','🚀'];
export const ORIGIN='https://finance.yahoo.co.jp';
export function searchUrl(term){return ORIGIN+'/cm/search?'+new URLSearchParams({query:term,type:'comment'});}
export function safeBoard(url){
 try{const u=new URL(url,ORIGIN);return u.origin===ORIGIN&&/^\/cm\/message\/[0-9]+\/[a-zA-Z0-9]+\/?$/.test(u.pathname)?u.origin+u.pathname.replace(/\/$/,''):null;}catch{return null;}
}
export function jstPostTime(value){
 const m=String(value||'').match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
 if(!m)return null;
 const [y,mo,d,h,mi,s]=m.slice(1).map(x=>Number(x||0));
 if(mo<1||mo>12||d<1||d>31||h>23||mi>59||s>59)return null;
 const t=Date.UTC(y,mo-1,d,h,mi,s)-9*3600000;
 const local=new Date(t+9*3600000);
 if(local.getUTCFullYear()!==y||local.getUTCMonth()!==mo-1||local.getUTCDate()!==d)return null;
 return new Date(t).toISOString();
}
export function matchCard(card,start,end){
 const board=safeBoard(card?.board),time=jstPostTime(card?.time),postId=String(card?.postId||'');
 if(!board||!time||!/^\d+$/.test(postId)||typeof card?.body!=='string'||!card.body.trim())return {valid:false};
 const keywords=KEYWORDS.filter(k=>card.body.normalize('NFKC').toUpperCase().includes(k));
 const inWindow=Date.parse(time)>=Date.parse(start)&&Date.parse(time)<=Date.parse(end);
 return {valid:true,time,hit:inWindow&&keywords.length>0?{board,postId,keywords,evidenceAt:time}:null};
}
export function quoteHeader(header){
 const name=String(header?.name||'').trim();
 const codeMatch=name.match(/[〖【（(]([0-9][0-9A-Z]{3})[〗】）)]/);
 const code=codeMatch?.[1];
 const links=Array.isArray(header?.links)?header.links:[];
 if(!validCode(code)||!links.some(x=>{try{const u=new URL(x,ORIGIN);return u.origin===ORIGIN&&u.pathname==='/quote/'+code+'.T';}catch{return false;}}))return null;
 const raw=String(header?.text||'');
 // Old board header shows the displayed quote directly above the daily change and previous close.
 const p=raw.match(/(?:^|\n)[ \t]*([\d,]+(?:\.\d+)?)[ \t]*\n[ \t]*[+−\-±]?\s*[\d,.]+\s*\([+−\-±]?\s*[\d,.]+%\)[ \t]*\n[ \t]*前日終値/);
 const displayed=String(header?.price||'').trim();
 const price=displayed?(/^[\d,]+(?:\.\d+)?$/.test(displayed)?Number(displayed.replaceAll(',','')):NaN):p?Number(p[1].replaceAll(',','')):NaN;
 if(!Number.isFinite(price)||price<=0)return null;
 return {code,name:name.slice(0,codeMatch.index).trim(),priceJpy:price};
}
export function safeNext(url,term,current){
 try{const u=new URL(url,ORIGIN);return u.origin===ORIGIN&&u.pathname==='/cm/search'&&u.searchParams.get('query')===term&&u.searchParams.get('type')==='comment'&&u.href!==current?u.href:null;}catch{return null;}
}
export function windowFor(now){return {start:previousClose(now),end:now};}
