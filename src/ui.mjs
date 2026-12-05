import {scanDisplay,scanCount} from './progress.mjs';
export const HTML = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AgoraMind</title>
<style>
:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#10141b;color:#e9eff8}*{box-sizing:border-box}body{margin:0}main{max-width:720px;margin:auto;padding:32px 18px}h1{font-size:32px;letter-spacing:-1px;margin:0 0 4px}p{color:#a2b2c6;line-height:1.6;font-size:14px}input,button{font:inherit;padding:12px;border-radius:8px;border:1px solid #39495c}input{background:#18222e;width:100%;color:inherit}button{cursor:pointer;background:#70d9ee;color:#10202a;font-weight:700;flex:1}button.secondary{background:#1b2a39;color:#d2e1ef}button:disabled{opacity:.45;cursor:default}.actions{display:flex;gap:8px;margin-top:10px}.item{display:flex;gap:12px;align-items:center;background:#18222e;border:1px solid #27374a;margin:8px 0;padding:16px;border-radius:10px;color:inherit;text-decoration:none}.rank{color:#8fa3b8;width:30px}.name{flex:1;overflow-wrap:anywhere}.count{color:#70d9ee;font-size:24px;font-weight:700;white-space:nowrap}.meta{display:block;color:#a2b2c6;font-size:12px;margin-top:4px}h2{font-size:19px;margin-top:28px}#status{min-height:42px}small{color:#a2b2c6}
.scan{display:grid;justify-items:center;gap:8px;padding:24px 12px 20px;margin-top:16px;border:1px solid #27374a;border-radius:14px;background:#151e29}.scan[hidden]{display:none}.ring{width:144px;height:144px;position:relative;display:grid;place-items:center}.ring svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}.ring circle{fill:none;stroke-width:7}.track{stroke:#2c3a4c}.fill{stroke:#70d9ee;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100;transition:stroke-dashoffset .35s ease}.ring.indeterminate svg{animation:spin 1.4s linear infinite}.ring.indeterminate .fill{stroke-dashoffset:72!important}.ring.done .fill{stroke:#6ddbb0}.ring.warning .fill,.ring.error .fill{stroke:#e4ad6c}.ring-center{font-size:25px;text-align:center;line-height:1.1;font-weight:700;font-variant-numeric:tabular-nums;z-index:1}.ring-center small{display:block;font-size:11px;font-weight:500;margin-top:6px;color:#a2b2c6}.ring-center .pct{font-size:12px;color:#70d9ee;margin-top:7px}.scan-label{font-size:18px;font-weight:700}.scan-detail{color:#a2b2c6;font-size:13px}.scan-label.done{color:#6ddbb0}@keyframes spin{to{transform:rotate(270deg)}}@media(prefers-reduced-motion:reduce){.ring.indeterminate svg{animation:none}.fill{transition:none}}

[hidden]{display:none!important}.login{min-height:100dvh;display:grid;place-items:center;padding:24px}.login-card{width:min(100%,390px);background:#151e29;border:1px solid #27374a;border-radius:18px;padding:32px}.login-card h1{margin-bottom:8px}.login-card form{display:grid;gap:12px;margin-top:26px}.login-card label{font-size:14px;color:#c8d7e7}.login-card button{width:100%;margin-top:4px}.login-card p{margin:0}.login-error{min-height:24px;color:#f1b184!important}.header{display:flex;align-items:center;justify-content:space-between;gap:12px}.header button{flex:none;font-size:13px;padding:8px 12px}
</style></head><body><section class="login" id="login"><div class="login-card"><h1>AgoraMind</h1><p>掲示板キーワード検査</p><form id="login-form"><label for="token">アクセスキー</label><input type="password" id="token" autocomplete="current-password" placeholder="アプリ専用キー" required><button id="login-button" type="submit">ログイン</button><p id="login-error" class="login-error" role="status"></p></form></div></section><main id="dashboard" hidden><div class="header"><h1>AgoraMind</h1><button id="logout" class="secondary">ログアウト</button></div><p>スト高・ストップ高・S高・ロケット・🚀 が1件でもある銘柄を探す</p>
<div class="actions"><button id="run">更新</button><button id="view" class="secondary">結果を確認</button></div>
<section class="scan" id="scan" hidden aria-labelledby="scan-label"><div class="ring" id="ring" role="progressbar" aria-label="検査進捗" aria-valuemin="0" aria-valuemax="100"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="51"/><circle id="fill" class="fill" cx="60" cy="60" r="51" pathLength="100"/></svg><div class="ring-center" aria-hidden="true"><div id="ring-center"></div><small id="ring-unit"></small><small class="pct" id="ring-percent"></small></div></div><div class="scan-label" id="scan-label" role="status"></div><div class="scan-detail" id="scan-detail"></div></section>
<p id="status" role="status" aria-live="polite">1日1回（日本時間）。株価100円以下は除外。</p>
<h2>該当銘柄一覧</h2><div id="list"></div><small>前営業日15:30以降の掲示板全体のコメント検索結果を確認。検索結果に未掲載の投稿は保証できません。</small></main>
<script>
const el=id=>document.getElementById(id);
let sessionToken='';
let generation=0;
function leave(){generation++;sessionToken='';el('dashboard').hidden=true;el('login').hidden=false;el('token').value='';el('login-error').textContent='';el('login-button').disabled=false;el('run').disabled=el('view').disabled=false;el('list').replaceChildren();showScan(null);el('token').focus();}
el('login-form').onsubmit=async event=>{event.preventDefault();const key=el('token').value.trim();if(!key)return;el('login-button').disabled=true;el('login-error').textContent='認証中…';try{const response=await fetch('/api/today',{headers:{Authorization:'Bearer '+key},cache:'no-store'});const data=await response.json();if(!response.ok){el('login-error').textContent=response.status===401?'アクセスキーが正しくありません':data.error||'接続できませんでした';return;}sessionToken=key;el('token').value='';el('login-error').textContent='';el('login').hidden=true;el('dashboard').hidden=false;render(data);}catch{el('login-error').textContent='通信に失敗しました';}finally{el('login-button').disabled=false;}};
el('logout').onclick=leave;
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
 const list=el('list');list.replaceChildren();showScan(data.run);
 if(!data.run){el('status').textContent='本日の実行記録はありません';return;}
 const run=data.run;
 if(run.status!=='done'){el('status').textContent=run.status==='running'?'本日の検査は実行中、または中断状態です。':'本日の分析は失敗しました。';return;}
 const r=run.result; if(r.mode!=='presence'||r.coverage!=='search-index'){el('status').textContent='旧方式の検査結果です。次回更新から前営業日大引け以降の新方式が適用されます。';list.textContent='旧方式の集計結果は非表示です。';return;}el('status').textContent='調査時刻: '+new Date(r.asOf).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' / 確認 '+r.checked+'候補 / 取得失敗 '+r.failed+'候補 / 対象 '+r.candidates+'候補 / 該当 '+r.ranked.length+'銘柄 / 低位株除外 '+r.excludedLow+'件 / OpenAI API '+r.openaiCalls+'回 / 開始 '+new Date(r.windowStart).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+(r.unattempted?' / 未検査 '+r.unattempted+'候補':'')+(r.rankingFailures?.length?' / 候補取得失敗あり':'');
 if(r.failures?.length||r.rankingFailures?.length){const reasonLabels={ACCESS_RESTRICTED:'アクセス制限',SAFETY_CHECK:'安全確認',API_AUTH:'API認証',API_LIMIT:'API利用制限',API_ERROR:'API応答エラー',SOURCE_UNAVAILABLE:'ページ取得不可',ACTION_LIMIT:'操作上限',SEARCH_LAYOUT:'検索画面の形式未確認',SEARCH_PAGE_LIMIT:'検索ページ上限',QUOTE_UNVERIFIED:'銘柄・株価未確認',TIME_BUDGET:'処理時間上限',SEARCH_ORDER:'検索順序未確認',SEARCH_INCOMPLETE:'検索結果の一部未確認',INCOMPLETE_WINDOW:'期間全体を確認できない',NO_VERIFIED_POSTS:'期間内の投稿を確認できない',NO_CANDIDATES:'候補取得不可',TIMEOUT:'時間超過',READ_ERROR:'読み取りエラー',OTHER:'その他'};const counts={};for(const f of [...(r.failures||[]),...(r.rankingFailures||[])])counts[f.reason]=(counts[f.reason]||0)+1;el('status').textContent+=' / 失敗内訳: '+Object.entries(counts).map(([k,v])=>(reasonLabels[k]||'その他')+' '+v+'件').join('、');}
 if(!r.ranked.length){list.textContent=r.rankingFailures?.length||r.failed||r.unattempted?'検索結果を十分に取得できませんでした。該当なしとは判定できません。':'検索結果内に該当する確認済み銘柄はありません。';return;}
 r.ranked.forEach(s=>{
 const a=document.createElement('a');a.className='item';a.href='https://finance.yahoo.co.jp/quote/'+s.code+'.T/forum';a.target='_blank';a.rel='noopener noreferrer';
 const rank=document.createElement('span');rank.className='rank';rank.textContent='✓';
 const name=document.createElement('span');name.className='name';name.textContent=s.name+' ('+s.code+')';
 const m=document.createElement('small');m.className='meta';m.textContent=s.priceJpy.toLocaleString()+'円 / '+(s.keywords||[]).join('・')+' / '+new Date(s.evidenceAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'});name.append(m);
 const count=document.createElement('span');count.className='count';count.textContent='該当';count.style.fontSize='15px';
 a.append(rank,name,count);list.append(a);
 });
}
async function request(path,method){
 if(!sessionToken){leave();return;}
 const currentGeneration=generation;
 el('run').disabled=el('view').disabled=true;el('list').replaceChildren();
 const headers={Authorization:'Bearer '+sessionToken};
 let active=true,timer;
 async function poll(){
   try{const response=await fetch('/api/today',{headers,cache:'no-store'});const body=await response.json();if(active&&currentGeneration===generation&&response.ok&&body.run)render(body);}catch{}
   if(active&&currentGeneration===generation)timer=setTimeout(poll,1500);
 }
 if(method==='POST'){showScan({status:'running'});el('status').textContent='検査中';timer=setTimeout(poll,700);}else el('status').textContent='結果確認中';
 try{
   const response=await fetch(path,{method,headers,cache:'no-store'});const body=await response.json();
   active=false;clearTimeout(timer);
   if(currentGeneration!==generation)return;
   if(response.status===401){leave();el('login-error').textContent='再度ログインしてください';return;}
   if(!response.ok){
     el('status').textContent=body.error||'エラー';
     if(method==='POST') {
       showScan(response.status===409||response.status===503?null:{status:'failed'});
       if(response.status===409){try{const check=await fetch('/api/today',{headers,cache:'no-store'});if(check.ok){const existing=await check.json();if(currentGeneration===generation&&existing.run)render(existing);}}catch{}}
     }
     return;
   }
   render(body);
 }catch{active=false;clearTimeout(timer);if(currentGeneration===generation){showScan(null);el('status').textContent='通信が切断されました。結果確認から実行状態を確認してください。';}}
 finally{active=false;clearTimeout(timer);if(currentGeneration===generation)el('run').disabled=el('view').disabled=false;}
}
el('run').onclick=()=>request('/api/run','POST');el('view').onclick=()=>request('/api/today','GET');
</script></body></html>`;
