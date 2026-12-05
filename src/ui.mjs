export const HTML = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AgoraMind</title>
<style>
:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#10141b;color:#e9eff8}*{box-sizing:border-box}body{margin:0}main{max-width:720px;margin:auto;padding:32px 18px}h1{font-size:32px;letter-spacing:-1px;margin:0 0 4px}p{color:#a2b2c6;line-height:1.6;font-size:14px}input,button{font:inherit;padding:12px;border-radius:8px;border:1px solid #39495c}input{background:#18222e;width:100%;color:inherit}button{cursor:pointer;background:#70d9ee;color:#10202a;font-weight:700;flex:1}button.secondary{background:#1b2a39;color:#d2e1ef}button:disabled{opacity:.45;cursor:default}.actions{display:flex;gap:8px;margin-top:10px}.item{display:flex;gap:12px;align-items:center;background:#18222e;border:1px solid #27374a;margin:8px 0;padding:16px;border-radius:10px;color:inherit;text-decoration:none}.rank{color:#8fa3b8;width:30px}.name{flex:1;overflow-wrap:anywhere}.count{color:#70d9ee;font-size:24px;font-weight:700;white-space:nowrap}.meta{display:block;color:#a2b2c6;font-size:12px;margin-top:4px}h2{font-size:19px;margin-top:28px}#status{min-height:42px}small{color:#a2b2c6}
</style></head><body><main><h1>AgoraMind</h1><p>🚀 スト高・ストップ高・🚀 の投稿が多い銘柄を探す</p><label for="token">アクセスキー</label><input type="password" id="token" autocomplete="off" placeholder="アプリ専用キー">
<div class="actions"><button id="run">本日の分析を開始</button><button id="view" class="secondary">結果を確認</button></div>
<p id="status" role="status" aria-live="polite">日本時間の午前9時前に1日1回。株価100円以下は除外。</p>
<h2>注目銘柄ランキング</h2><div id="list"></div><small>直近24時間の確認可能な投稿を集計。全投稿・全銘柄を網羅するものではありません。AIによる読み取り誤差があります。</small></main>
<script>
const el=id=>document.getElementById(id);
function render(data){
 const list=el('list');list.replaceChildren();
 if(!data.run){el('status').textContent='本日の実行記録はありません';return;}
 const run=data.run;
 if(run.status!=='done'){el('status').textContent=run.status==='running'?'分析実行中または中断状態。再実行はできません。':'本日の分析は失敗しました。';return;}
 const r=run.result;el('status').textContent='調査時刻: '+new Date(r.asOf).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' / 確認 '+r.checked+'銘柄 / 取得失敗 '+r.failed+'銘柄 / 対象 '+r.candidates+'銘柄';
 if(!r.ranked.length){list.textContent=r.checked===0?'集計可能な銘柄がありません。投稿数0件を意味しません。':'確認した範囲に該当投稿がありません。未取得銘柄は含みません。';return;}
 r.ranked.forEach((s,i)=>{
 const a=document.createElement('a');a.className='item';a.href='https://finance.yahoo.co.jp/quote/'+s.code+'.T/forum';a.target='_blank';a.rel='noopener noreferrer';
 const rank=document.createElement('span');rank.className='rank';rank.textContent=String(i+1).padStart(2,'0');
 const name=document.createElement('span');name.className='name';name.textContent=s.name+' ('+s.code+')';
 const m=document.createElement('small');m.className='meta';m.textContent=s.priceJpy.toLocaleString()+'円 / 確認 '+s.inspected+'投稿';name.append(m);
 const count=document.createElement('span');count.className='count';count.textContent=s.matched+'件';
 a.append(rank,name,count);list.append(a);
 });
}
async function request(path,method){
 if(!el('token').value){el('status').textContent='アクセスキーを入力してください';return;}
 el('run').disabled=el('view').disabled=true;el('list').replaceChildren();el('status').textContent=method==='POST'?'分析中。画面を閉じずにお待ちください。':'結果確認中';
 try{const response=await fetch(path,{method,headers:{Authorization:'Bearer '+el('token').value},cache:'no-store'});const body=await response.json();if(!response.ok){el('status').textContent=body.error||'エラー';return;}render(body);}catch{el('status').textContent='通信に失敗しました。結果確認から実行状態を確認してください。';}finally{el('run').disabled=el('view').disabled=false;}
}
el('run').onclick=()=>request('/api/run','POST');el('view').onclick=()=>request('/api/today','GET');
</script></body></html>`;
