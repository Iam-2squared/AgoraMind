import {stepJob} from './scan-step.mjs';
import {newJob,progress,result,LEASE_MS,jobPaused} from './scan-state.mjs';
import {jstClock} from './ranking.mjs';
import {HTML} from './ui.mjs';
import {pwaAsset} from './pwa.mjs';
import {login,logout,checkSession} from './auth.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export default {async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(request.method==='GET'){const asset=pwaAsset(url.pathname);if(asset)return asset;}
  if(url.pathname==='/' && request.method==='GET') return new Response(HTML,{headers:{'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; manifest-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  if(!['/api/today','/api/run','/api/step','/api/login','/api/logout'].includes(url.pathname)) return json({error:'Not found'},404);
  if(!env.DB) return json({error:'D1 not configured'},503);
  const now=new Date(), {day}=jstClock(now);
  try{
    if(request.method==='POST'&&(request.headers.get('Origin')!==url.origin||request.headers.get('X-AgoraMind-Run')!=='1'))return json({error:'画面から操作してください'},403);
    if(url.pathname==='/api/login'&&request.method==='POST'){
      const r=await login(request,env);
      const response=json(r.error?{error:r.error}:{ok:true},r.status);
      if(r.cookie)response.headers.set('Set-Cookie',r.cookie);
      return response;
    }
    const session=await checkSession(request,env);
    if(!session)return json({error:'ログインが必要です'},401);
    const renew=response=>{if(session.cookie)response.headers.set('Set-Cookie',session.cookie);return response;};
    if(url.pathname==='/api/logout'&&request.method==='POST'){
      const response=json({ok:true});
      response.headers.set('Set-Cookie',await logout(request,env));
      return response;
    }
    // Expire legacy runs and abandoned leases without re-scanning.
    const latest=async()=>env.DB.prepare("SELECT day,started_at,status,result_json FROM daily_runs WHERE day=? OR status='running' ORDER BY (status='running') DESC,started_at DESC LIMIT 1").bind(day).first();
    const asRun=row=>{
      if(!row)return null;
      const saved=row.result_json?JSON.parse(row.result_json):null;
      const {job,...visible}=saved||{};
      const paused=row.status==='running'&&jobPaused(job,saved?.updatedAt);
      return {day:row.day,startedAt:row.started_at,status:paused?'paused':row.status,progress:row.status!=='done'?visible:null,result:row.status==='done'?visible:null};
    };
    let row=await latest();
    if(row?.status==='running'){
      const saved=JSON.parse(row.result_json||'{}'),job=saved.job;
      const clock=now.getTime();
      // Finish an already searched version-3 job without any further board requests.
      // A currently executing lease is left alone; compare-and-swap protects newer progress.
      if(job?.version===3&&job.phase==='boards'&&(!job.lease||clock>job.lease)){
        job.phase='done';job.lease=null;job.session=null;
        await env.DB.prepare("UPDATE daily_runs SET status='done',result_json=? WHERE day=? AND started_at=? AND status='running' AND result_json IS ?").bind(JSON.stringify(result(job)),row.day,row.started_at,row.result_json).run();
        row=await latest();
      }
      // Legacy scans cannot supply unique post IDs. Keep their saved candidates, not fabricated counts.
      if(job?.version!==3&&clock-Date.parse(row.started_at)>10*60*1000){
        await env.DB.prepare("UPDATE daily_runs SET status='failed' WHERE day=? AND started_at=? AND status='running' AND result_json IS ?").bind(row.day,row.started_at,row.result_json).run();
        row=await latest();
      }
    }
    if(url.pathname==='/api/today'&&request.method==='GET')return renew(json({day,run:asRun(row)}));
    if(request.method!=='POST'||!['/api/run','/api/step'].includes(url.pathname))return json({error:'Method not allowed'},405);
    if(env.LIVE_ACCESS_ENABLED!=='true'||!env.BROWSER)return json({error:'実データ接続が未設定です'},503);
    if(url.pathname==='/api/run'){
      const previous=row?.result_json?JSON.parse(row.result_json):null;
      if(previous?.stopReason==='BROWSER_DAILY_LIMIT'&&Date.parse(previous.retryAt)>now.getTime())return renew(json({day,run:asRun(row),error:'ブラウザの本日利用枠を使い切りました'},429));
      const job=newJob(now.toISOString());
      const initial=JSON.stringify({...progress(job),job});
      const insert=await env.DB.prepare("INSERT INTO daily_runs(day,started_at,status,result_json) SELECT ?,?,'running',? WHERE NOT EXISTS (SELECT 1 FROM daily_runs WHERE status='running' OR started_at>?) ON CONFLICT(day) DO UPDATE SET started_at=excluded.started_at,status='running',result_json=excluded.result_json").bind(day,now.toISOString(),initial,new Date(now.getTime()-60000).toISOString()).run();
      if(insert.meta.changes!==1)return renew(json({error:'検査中、または前回の開始から60秒以内です。',day,run:asRun(await latest())},409));
      return renew(json({day,run:asRun(await latest())}));
    }
    // The browser page issues one short request at a time for the same manual scan.
    if(row?.status!=='running')return renew(json({day,run:asRun(row)}));
    const saved=JSON.parse(row.result_json||'{}'),job=saved.job;
    if(job?.version!==3)return renew(json({day,run:asRun(row)},409));
    const paused=jobPaused(job,saved.updatedAt);
    if(paused&&request.headers.get('X-AgoraMind-Resume')!=='1')return renew(json({day,run:asRun(row)},409));
    if(job.lease&&!paused)return renew(json({day,run:asRun(row)},409));
    if(paused){job.lease=null;job.session=null;}
    // CAS prevents two tabs from advancing the same cursor.
    job.lease=Date.now()+LEASE_MS;
    const locked=JSON.stringify({...saved,job});
    const lock=await env.DB.prepare("UPDATE daily_runs SET result_json=? WHERE day=? AND started_at=? AND status='running' AND result_json=?").bind(locked,row.day,row.started_at,row.result_json).run();
    if(lock.meta.changes!==1)return renew(json({day,run:asRun(await latest())},409));
    await stepJob(env,job);
    job.lease=null;
    const done=job.phase==='done';
    const next=done?result(job):{...progress(job),job};
    const update=await env.DB.prepare("UPDATE daily_runs SET status=?,result_json=? WHERE day=? AND started_at=? AND status='running' AND result_json=?").bind(done?'done':'running',JSON.stringify(next),row.day,row.started_at,locked).run();
    if(update.meta.changes!==1)return renew(json({day,run:asRun(await latest())},409));
    return renew(json({day,run:asRun(await latest())}));

  }catch{return json({error:'データベースまたは処理エラー'},503);}
}};
