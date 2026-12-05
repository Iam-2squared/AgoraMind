import {scanDisplay,scanCount} from './progress.mjs';
export const HTML = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AgoraMind</title><meta name="theme-color" content="#10141b"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="AgoraMind"><meta name="apple-mobile-web-app-status-bar-style" content="default"><link rel="manifest" href="/manifest.webmanifest?v=2"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2"><link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2">
<style>
:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#10141b;color:#e9eff8}*{box-sizing:border-box}body{margin:0}main{max-width:720px;margin:auto;padding:32px 18px}h1{font-size:32px;letter-spacing:-1px;margin:0 0 4px}p{color:#a2b2c6;line-height:1.6;font-size:14px}input,button{font:inherit;padding:12px;border-radius:8px;border:1px solid #39495c}input{background:#18222e;width:100%;color:inherit}button{cursor:pointer;background:#70d9ee;color:#10202a;font-weight:700;flex:1}button.secondary{background:#1b2a39;color:#d2e1ef}button:disabled{opacity:.45;cursor:default}.actions{display:flex;gap:8px;margin-top:10px}.item{display:flex;gap:12px;align-items:center;background:#18222e;border:1px solid #27374a;margin:8px 0;padding:16px;border-radius:10px;color:inherit;text-decoration:none}.rank{color:#8fa3b8;width:30px}.name{flex:1;overflow-wrap:anywhere}.count{color:#70d9ee;font-size:24px;font-weight:700;white-space:nowrap}.meta{display:block;color:#a2b2c6;font-size:12px;margin-top:4px}h2{font-size:19px;margin-top:28px}#status{min-height:42px}small{color:#a2b2c6}
.scan{display:grid;justify-items:center;gap:8px;padding:24px 12px 20px;margin-top:16px;border:1px solid #27374a;border-radius:14px;background:#151e29}.scan[hidden]{display:none}.ring{width:144px;height:144px;position:relative;display:grid;place-items:center}.ring svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}.ring circle{fill:none;stroke-width:7}.track{stroke:#2c3a4c}.fill{stroke:#70d9ee;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100;transition:stroke-dashoffset .35s ease}.ring.indeterminate svg{animation:spin 1.4s linear infinite}.ring.indeterminate .fill{stroke-dashoffset:72!important}.ring.done .fill{stroke:#6ddbb0}.ring.warning .fill,.ring.error .fill{stroke:#e4ad6c}.ring-center{font-size:25px;text-align:center;line-height:1.1;font-weight:700;font-variant-numeric:tabular-nums;z-index:1}.ring-center small{display:block;font-size:11px;font-weight:500;margin-top:6px;color:#a2b2c6}.ring-center .pct{font-size:12px;color:#70d9ee;margin-top:7px}.scan-label{font-size:18px;font-weight:700}.scan-detail{color:#a2b2c6;font-size:13px}.scan-label.done{color:#6ddbb0}@keyframes spin{to{transform:rotate(270deg)}}@media(prefers-reduced-motion:reduce){.ring.indeterminate svg{animation:none}.fill{transition:none}}

[hidden]{display:none!important}.login{min-height:100dvh;display:grid;place-items:center;padding:24px}.login-card{width:min(100%,390px);padding:32px;border:1px solid #27374a;background:#151e29;border-radius:18px}.login-card form{display:grid;gap:12px;margin-top:24px}.login-card button{width:100%}.login-error{min-height:24px;color:#e4ad6c}.header{display:flex;align-items:center;justify-content:space-between;gap:12px}.header button{flex:none;padding:8px 12px;font-size:13px}
</style></head><body><section id="login" class="login" hidden><div class="login-card"><h1>AgoraMind</h1><p>ログインコードを入力してください</p><form id="login-form"><label for="code">ログインコード</label><input id="code" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="current-password" required><button id="login-button" type="submit">ログイン</button><p id="login-error" class="login-error" role="status"></p></form></div></section><main id="dashboard" hidden><div class="header"><h1>AgoraMind</h1><button id="logout" class="secondary">ログアウト</button></div><p>スト高・ストップ高・S高・🚀 の該当投稿数で銘柄を表示</p>
<div class="actions"><button id="run">更新</button><button id="view" class="secondary">結果を確認</button></div>
<section class="scan" id="scan" hidden aria-labelledby="scan-label"><div class="ring" id="ring" role="progressbar" aria-label="検査進捗" aria-valuemin="0" aria-valuemax="100"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="51"/><circle id="fill" class="fill" cx="60" cy="60" r="51" pathLength="100"/></svg><div class="ring-center" aria-hidden="true"><div id="ring-center"></div><small id="ring-unit"></small><small class="pct" id="ring-percent"></small></div></div><div class="scan-label" id="scan-label" role="status"></div><div class="scan-detail" id="scan-detail"></div></section>
<p id="status" role="status" aria-live="polite">必要な時に手動更新。株価による除外なし。</p>
<h2>該当銘柄ランキング</h2><div id="list"></div><section id="pending-section" hidden><h2>発見済み・株価未確認の候補</h2><p>以前の検索で保存された候補です。</p><div id="pending-list"></div></section><small>前営業日15:30以降の掲示板全体のコメント検索結果を集計。株価・銘柄種別の追加確認は行いません。件数は取得済みの投稿数（同一投稿は1件）。検索結果に未掲載・未取得の投稿は含みません。</small></main>
<script>
const el=id=>document.getElementById(id);

const scanDisplay=${scanDisplay.toString()};
const scanCount=${scanCount.toString()};
function showScan(run){
 const s=scanDisplay(run);el('scan').hidden=s.mode==='idle';const ring=el('ring');
 ring.className='ring '+s.mode+(s.mode==='running'&&s.percent===null?' indeterminate':'');
 el('scan-label').className='scan-label '+s.mode;el('scan-label').textContent=s.label;el('scan-detail').textContent=s.detail;
 el('fill').style.strokeDashoffset=String(100-(s.percent??0));
 const c=scanCount(run);
 el('ring-center').textContent=c.count||(s.mode==='idle'?'':'!');
 el('ring-unit').textContent=c.unit;
 el('ring-percent').textContent=s.percent!==null?s.percent+'%':'';
 ring.setAttribute('aria-valuetext',s.label+' '+c.count+' '+c.unit+' '+s.detail);
 if(s.percent===null)ring.removeAttribute('aria-valuenow');else ring.setAttribute('aria-valuenow',String(s.percent));
}
function render(data){
 const list=el('list');list.replaceChildren();renderPending([]);showScan(data.run);
 if(!data.run){el('status').textContent='本日の実行記録はありません';return;}
 const run=data.run;
 if(run.status!=='done'){const p=run.progress;el('status').textContent=(run.status==='running'?'検索中':run.status==='paused'?'一時停止中・再開できます':'検索が中断しました')+(p?.term?' / 検索語: '+p.term:'')+(p?.found?' / 発見候補 '+p.found+'件':'')+(p?.failures?.length?' / 取得エラー: '+p.failures.map(f=>f.term+' '+(reasonLabel(f.reason))).join('、'):'')+(p?.updatedAt?' / 最終進捗 '+new Date(p.updatedAt).toLocaleTimeString('ja-JP',{timeZone:'Asia/Tokyo'}):'');if(p?.ranked?.length)renderStocks(p.ranked);renderPending(p?.pending||[]);return;}
 const r=run.result; if(r.mode!=='count'||r.coverage!=='search-index'){el('status').textContent='旧方式の検査結果です。次回更新から前営業日大引け以降の新方式が適用されます。';list.textContent='旧方式では件数未集計。更新すると新しいランキングを表示します。';renderPending(r.pending||[]);return;}el('status').textContent='調査時刻: '+new Date(r.asOf).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' / 該当 '+r.ranked.length+'件 / OpenAI API '+r.openaiCalls+'回 / 開始 '+new Date(r.windowStart).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+(r.unattempted?' / 未検査 '+r.unattempted+'候補':'')+(r.rankingFailures?.length?' / 候補取得失敗あり':'')+(r.truncated?.length?' / 検索ページ上限 '+r.truncated.length+'語（部分結果）':'')+(r.stopReason?' / 中断: '+reasonLabel(r.stopReason):'')+(r.retryAt?' / 再開可能時刻: '+new Date(r.retryAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}):'');
 if(r.failures?.length||r.rankingFailures?.length){const reasonLabels={ACCESS_RESTRICTED:'アクセス制限',SAFETY_CHECK:'安全確認',API_AUTH:'API認証',API_LIMIT:'API利用制限',API_ERROR:'API応答エラー',SCAN_INTERRUPTED:'処理中断',BROWSER_DAILY_LIMIT:'Cloudflareの1日利用枠に到達',BROWSER_RATE_LIMIT:'Cloudflareの一時的な利用制限',BROWSER_CONNECT:'ブラウザ起動・接続失敗',BROWSER_NAVIGATION:'ページ接続失敗',BROWSER_ERROR:'ブラウザ接続エラー',BROWSER_TIMEOUT:'ブラウザ処理時間超過',NAV_TIMEOUT:'ページ取得時間超過',SOURCE_UNAVAILABLE:'ページ取得不可',ACTION_LIMIT:'操作上限',SEARCH_LAYOUT:'検索画面の形式未確認',SEARCH_PAGE_LIMIT:'検索ページ上限',QUOTE_UNVERIFIED:'銘柄・株価未確認',TIME_BUDGET:'処理時間上限',SEARCH_ORDER:'検索順序未確認',SEARCH_INCOMPLETE:'検索結果の一部未確認',INCOMPLETE_WINDOW:'期間全体を確認できない',NO_VERIFIED_POSTS:'期間内の投稿を確認できない',NO_CANDIDATES:'候補取得不可',TIMEOUT:'時間超過',READ_ERROR:'読み取りエラー',OTHER:'その他'};const counts={};for(const f of [...(r.failures||[]),...(r.rankingFailures||[])])counts[f.reason]=(counts[f.reason]||0)+1;el('status').textContent+=' / 失敗内訳: '+Object.entries(counts).map(([k,v])=>(reasonLabels[k]||'その他')+' '+v+'件').join('、');}
 renderPending(r.pending||[]);
 if(!r.ranked.length){list.textContent=r.rankingFailures?.length||r.truncated?.length||r.failed||r.unattempted?'検索結果を十分に取得できませんでした。該当なしとは判定できません。':'取得した検索結果に該当する投稿はありません。';return;}
 renderStocks(r.ranked);
}
function reasonLabel(reason){return ({SEARCH_LAYOUT:'画面形式',SEARCH_ORDER:'投稿順',SEARCH_INCOMPLETE:'ページ欠落',ACCESS_RESTRICTED:'アクセス制限',SCAN_INTERRUPTED:'処理中断',BROWSER_DAILY_LIMIT:'Cloudflareの1日利用枠に到達',BROWSER_RATE_LIMIT:'Cloudflareの一時的な利用制限',BROWSER_CONNECT:'ブラウザ起動・接続失敗',BROWSER_NAVIGATION:'ページ接続失敗',BROWSER_ERROR:'ブラウザ接続エラー',BROWSER_TIMEOUT:'ブラウザ時間超過',NAV_TIMEOUT:'時間超過',TIME_BUDGET:'処理時間上限',SOURCE_UNAVAILABLE:'ページ取得不可'})[reason]||reason;}
function renderPending(items){
 const list=el('pending-list');list.replaceChildren();
 for(const item of [...items].sort((a,b)=>(b.matched||0)-(a.matched||0)||String(a.board).localeCompare(String(b.board)))){
  let u;try{u=new URL(item.board);}catch{continue;}
  if(u.origin!=='https://finance.yahoo.co.jp'||!/^\\/cm\\/message\\/[0-9]+\\/[a-zA-Z0-9]+$/.test(u.pathname))continue;
  const a=document.createElement('a');a.className='item';a.href=u.origin+u.pathname;a.target='_blank';a.rel='noopener noreferrer';
  const name=document.createElement('span');name.className='name';name.textContent=item.name||'掲示板候補';
  const m=document.createElement('small');m.className='meta';m.textContent=(item.keywords||[]).join('・')+' / '+new Date(item.evidenceAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' / 株価未確認';name.append(m);const count=document.createElement('span');count.className='count';count.textContent=Number.isInteger(item.matched)?item.matched+'件':'未集計';count.style.fontSize='18px';a.append(name,count);list.append(a);
 }
 el('pending-section').hidden=!list.children.length;
}
function renderStocks(stocks){
 const list=el('list');const unique=new Map();
 for(const s of stocks){
  let url;try{url=new URL(s.board||s.url);}catch{continue;}
  if(url.origin!=='https://finance.yahoo.co.jp'||!(/^[0-9A-Z]{4}\\.T$/.test(url.pathname.split('/')[2]||'')&&url.pathname.startsWith('/quote/')&&url.pathname.endsWith('/forum'))&&!/^\\/cm\\/message\\/[0-9]+\\/[a-zA-Z0-9]+$/.test(url.pathname))continue;
  unique.set(url.origin+url.pathname,{...s,url:url.origin+url.pathname});
 }
 [...unique.values()].sort((a,b)=>b.matched-a.matched||a.url.localeCompare(b.url)).forEach((s,i)=>{
 const a=document.createElement('a');a.className='item';a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';
 const rank=document.createElement('span');rank.className='rank';rank.textContent=String(i+1);
 const name=document.createElement('span');name.className='name';name.textContent=s.name+(s.code?' ('+s.code+')':'');
 const m=document.createElement('small');m.className='meta';m.textContent=(s.keywords||[]).join('・')+' / '+new Date(s.evidenceAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'});name.append(m);
 const count=document.createElement('span');count.className='count';count.textContent=Number.isInteger(s.matched)?s.matched+'件':'未集計';count.style.fontSize='20px';
 a.append(rank,name,count);list.append(a);
 });
}
let timer=null,busy=false,generation=0,driving=false,resumable=false;
function showLogin(message=''){
 generation++;clearTimeout(timer);busy=false;driving=false;resumable=false;
 el('dashboard').hidden=true;el('login').hidden=false;
 el('code').value='';el('login-error').textContent=message;el('login-button').disabled=false;
 el('list').replaceChildren();renderPending([]);showScan(null);
}
function showDashboard(){el('login').hidden=true;el('dashboard').hidden=false;}
function schedule(run){
 clearTimeout(timer);
 resumable=run?.status==='paused';el('run').textContent=resumable?'再開':'更新';
 el('run').disabled=run?.status==='running';
 if(run?.status==='running'){
  // Continue the already-started manual scan, never start a new one automatically.
  timer=setTimeout(run.progress?.version===3&&driving?advance:refresh,run.progress?.version===3&&driving?600:4000);
 }
}
async function refresh(){
 const g=generation;
 try{
  const response=await fetch('/api/today',{cache:'no-store'});
  const data=await response.json();
  if(g!==generation)return;
  if(response.status===401){showLogin();return;}
  if(!response.ok)throw Error(data.error||'接続エラー');
  showDashboard();render(data);
  el('run').disabled=data.run?.status==='running'||busy;
  if(data.run?.status==='running'&&data.run.progress?.version===3)driving=true;
  schedule(data.run);
 }catch{if(g===generation){if(el('dashboard').hidden)showLogin('接続できません。再試行してください。');else el('status').textContent='状態確認に失敗しました。結果を確認してください。';}}
}
async function advance(resume=false){
 if(busy){timer=setTimeout(refresh,1500);return;}
 const g=generation;busy=true;
 try{
  const response=await fetch('/api/step',{method:'POST',headers:{'X-AgoraMind-Run':'1',...(resume?{'X-AgoraMind-Resume':'1'}:{})},cache:'no-store'});
  const data=await response.json();
  if(g!==generation)return;
  if(response.status===401){showLogin();return;}
  if(!response.ok&&response.status!==409)throw Error(data.error||'検査中断');
  render(data);el('run').disabled=data.run?.status==='running';
  if(data.run?.status!=='running')driving=false;
  if(response.status===409&&data.run?.status==='running'){clearTimeout(timer);timer=setTimeout(refresh,4000);}
  else schedule(data.run);
 }catch{if(g===generation){driving=false;el('status').textContent='通信が中断しました。保存済み結果を確認してください。';timer=setTimeout(refresh,4000);}}
 finally{if(g===generation)busy=false;}
}
async function start(){
 if(busy)return;
 if(resumable){driving=true;el('run').disabled=true;return advance(true);}
 const g=generation;busy=true;driving=true;clearTimeout(timer);el('run').disabled=true;showScan({status:'running'});el('status').textContent='検査開始中';
 try{
  const response=await fetch('/api/run',{method:'POST',headers:{'X-AgoraMind-Run':'1'},cache:'no-store'});
  const data=await response.json();
  if(g!==generation)return;
  if(response.status===401){showLogin();return;}
  if(response.ok&&data.run){render(data);schedule(data.run);}
  else{el('status').textContent=data.error||'検査開始に失敗しました';timer=setTimeout(refresh,1500);}
 }catch{if(g===generation){el('status').textContent='通信が中断しました。保存済みの進捗を確認します。';timer=setTimeout(refresh,1500);}}
 finally{if(g===generation)busy=false;}
}
el('login-form').onsubmit=async event=>{
 event.preventDefault();el('login-button').disabled=true;el('login-error').textContent='認証中…';
 try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-AgoraMind-Run':'1'},body:JSON.stringify({code:el('code').value}),cache:'no-store'});
  const data=await response.json();
  if(!response.ok){el('login-error').textContent=data.error||'認証できません';return;}
  el('code').value='';generation++;await refresh();
 }catch{el('login-error').textContent='通信に失敗しました';}
 finally{el('login-button').disabled=false;}
};
el('logout').onclick=async()=>{
 try{const r=await fetch('/api/logout',{method:'POST',headers:{'X-AgoraMind-Run':'1'}});if(!r.ok&&r.status!==401)throw Error('logout');showLogin();}
 catch{el('status').textContent='ログアウトできませんでした。再試行してください。';}
};
el('run').onclick=start;
el('view').onclick=()=>{clearTimeout(timer);refresh();};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy&&!el('dashboard').hidden){clearTimeout(timer);refresh();}});
refresh();
</script></body></html>`;
