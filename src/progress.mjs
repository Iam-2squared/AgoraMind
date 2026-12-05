export function scanDisplay(run) {
  if (!run) return {label:'検査待機中',detail:'',percent:null,mode:'idle'};
  if (run.status==='paused') return {label:'一時停止中',detail:'再開ボタンで保存位置から続けられます',percent:null,mode:'warning'};
  if (run.status==='running') {
    const p=run.progress;
    if(!p || p.phase==='selecting' || !Number.isInteger(p.total) || p.total<0) return {label:'銘柄確認中',detail:'対象銘柄を確認しています',percent:null,mode:'running'};
    const completed=Math.max(0,Math.min(p.total,Number(p.completed)||0));
    if(p.phase==='search')return {label:'キーワード検索中',detail:completed+' / '+p.total+' 検索語'+(p.pages?' / '+p.pages+'ページ':'')+(p.found?' / 候補 '+p.found:'')+(p.limited?' / 一部のみ '+p.limited:'')+(p.failed?' / 取得失敗 '+p.failed:''),percent:Math.round((p.searchOnly?99:40)*completed/Math.max(p.total,1)),mode:'running'};
    const percent=p.phase==='saving'||p.total===0?95:Math.round(p.scanType==='search-index'?40+55*completed/p.total:10+85*completed/p.total);
    return {label:p.phase==='saving'?'結果保存中':'検査中',detail:completed+' / '+p.total+' 銘柄'+(p.failed?'（取得失敗 '+p.failed+'）':''),percent,mode:'running'};
  }
  if(run.status==='done' && run.result) {
    const r=run.result;
    if(r.searchOnly){
      if(r.stopReason==='BROWSER_DAILY_LIMIT')return {label:'本日のブラウザ利用枠に到達',detail:'次回利用可能時刻: '+new Date(r.retryAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}),percent:null,mode:'warning'};
      if(r.stopReason==='BROWSER_RATE_LIMIT')return {label:'ブラウザ利用制限',detail:'Cloudflareの一時的な制限。連続更新は避けてください',percent:null,mode:'warning'};
      const partial=r.stopReason||r.rankingFailures?.length||r.truncated?.length||r.searchCompleted!==r.searchTerms;
      if(partial)return {label:r.ranked.length?'検索終了（一部取得）':'検索結果未確認',detail:'該当 '+r.ranked.length+'件・取得範囲のみ',percent:null,mode:'warning'};
      return {label:'検索完了',detail:'該当 '+r.ranked.length+'件',percent:100,mode:'done'};
    }
    if(r.coverage==='search-index' && r.rankingFailures?.length && r.ranked.length===0 && r.checked===0) return {label:'検索失敗',detail:'検索結果を確認できませんでした（該当なしではありません）',percent:null,mode:'error'};
    if(r.coverage==='search-index' && r.searchCompleted===r.searchTerms && !r.rankingFailures?.length && !r.truncated?.length && !r.unattempted && !r.failed && r.checked===r.candidates) return {label:'検索完了',detail:'確認 '+r.checked+' / '+r.candidates+' 候補・該当 '+r.ranked.length+' 銘柄',percent:100,mode:'done'};
    if(r.coverage!=='search-index' && r.candidates>0 && r.checked===r.candidates && r.failed===0 && !r.unattempted && !r.rankingFailures?.length) return {label:'検査完了',detail:r.checked+' / '+r.candidates+' 銘柄',percent:100,mode:'done'};
    return {label:r.checked>0?'検査終了（一部取得失敗）':r.failed>0||r.unattempted>0?'検査失敗（正常取得なし）':'検査終了（集計対象なし）',detail:'確認 '+r.checked+' / '+r.candidates+' 銘柄・取得失敗 '+r.failed+(r.unattempted?'・未検査 '+r.unattempted:'')+(r.rankingFailures?.length?'・候補取得失敗あり':'')+(r.truncated?.length?'・期間全体未確認 '+r.truncated.length+'検索語':''),percent:null,mode:'warning'};
  }
  return {label:'検査失敗',detail:'本日の実行状態を確認してください',percent:null,mode:'error'};
}

export function scanCount(run) {
  if (run?.status==='running'||run?.status==='paused') {
    const p=run.progress;
    if (!p || p.phase==='selecting' || !Number.isInteger(p.total) || p.total<0) return {count:'0 / —',unit:'銘柄 · 対象確定中'};
    const completed=Math.max(0,Math.min(p.total,Number(p.completed)||0));
    return {count:completed+' / '+p.total,unit:p.phase==='search'?'検索語':p.scanType==='search-index'?'候補':'銘柄'};
  }
  if (run?.status==='done' && run.result) {
    const r=run.result;
    if(r.searchOnly)return {count:r.searchCompleted+' / '+r.searchTerms,unit:'検索語'};
    return {count:Math.min(r.candidates,r.checked+r.failed)+' / '+r.candidates,unit:r.coverage==='search-index'?'候補':'銘柄'};
  }
  return {count:'',unit:''};
}
