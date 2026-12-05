import {discoverBySearch} from './search-discover.mjs';
import {jstClock} from './ranking.mjs';
import {HTML} from './ui.mjs';
import {checkpointPolicy} from './checkpoints.mjs';
import {login,logout,checkSession} from './auth.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export default {async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(url.pathname==='/' && request.method==='GET') return new Response(HTML,{headers:{'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  if(!['/api/today','/api/run','/api/login','/api/logout'].includes(url.pathname)) return json({error:'Not found'},404);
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
    // A terminated scan must not permanently lock future manual updates.
    await env.DB.prepare("UPDATE daily_runs SET status='failed' WHERE status='running' AND started_at<=?").bind(new Date(now.getTime()-10*60*1000).toISOString()).run();
    if(url.pathname==='/api/today' && request.method==='GET'){
      const row=await env.DB.prepare("SELECT day,started_at,status,result_json FROM daily_runs WHERE day=? OR status='running' ORDER BY (status='running') DESC,started_at DESC LIMIT 1").bind(day).first();
      const saved=row?.result_json?JSON.parse(row.result_json):null;
      return renew(json({day,run:row?{day:row.day,startedAt:row.started_at,status:row.status,progress:row.status!=='done'?saved:null,result:row.status==='done'?saved:null}:null}));
    }
    if(url.pathname!=='/api/run'||request.method!=='POST') return json({error:'Method not allowed'},405);
    if(env.LIVE_ACCESS_ENABLED!=='true'||!env.BROWSER) return json({error:'実データ接続が未設定です'},503);
    // Atomic global exclusion plus a short manual-start cooldown; no daily quota.
    const insert=await env.DB.prepare("INSERT INTO daily_runs(day,started_at,status,result_json) SELECT ?,?,'running',NULL WHERE NOT EXISTS (SELECT 1 FROM daily_runs WHERE status='running' OR started_at>?) ON CONFLICT(day) DO UPDATE SET started_at=excluded.started_at,status='running',result_json=NULL").bind(day,now.toISOString(),new Date(now.getTime()-60*1000).toISOString()).run();
    if(insert.meta.changes!==1) return renew(json({error:'検査中、または前回の開始から60秒以内です。'},409));
    let cancelled=false;
    const encoder=new TextEncoder();
    const stream=new ReadableStream({
      start(controller){
        const send=value=>{if(!cancelled)controller.enqueue(encoder.encode(value));};
        const task=(async()=>{
          try{
            send(' ');
            const shouldSave=checkpointPolicy();
            const report=async progress=>{
              if(cancelled)throw Error('CLIENT_DISCONNECTED');
              send(' ');
              if(!shouldSave(progress))return;
              try{
                const saved=await env.DB.prepare("UPDATE daily_runs SET result_json=? WHERE day=? AND started_at=? AND status='running'").bind(JSON.stringify({...progress,updatedAt:new Date().toISOString()}),day,now.toISOString()).run();
                if(saved.meta.changes!==1)throw Error('STALE_RUN');
              }catch{throw Error('CHECKPOINT_FAILED');}
            };
            await report({phase:'selecting',completed:0,total:null,failed:0});
            const result=await discoverBySearch(env,now.toISOString(),report);
            await env.DB.prepare("UPDATE daily_runs SET status='done',result_json=? WHERE day=? AND started_at=? AND status='running'").bind(JSON.stringify(result),day,now.toISOString()).run();
            send(JSON.stringify({day,run:{day,startedAt:now.toISOString(),status:'done',result}}));
          }catch{
            try{await env.DB.prepare("UPDATE daily_runs SET status='failed' WHERE day=? AND started_at=? AND status='running'").bind(day,now.toISOString()).run();}catch{}
            send(JSON.stringify({error:'検査が中断しました。保存済みの進捗を確認してください。'}));
          }finally{if(!cancelled)controller.close();}
        })();
        ctx.waitUntil(task);
      },
      cancel(){cancelled=true;}
    });
    return renew(new Response(stream,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, no-transform','X-Content-Type-Options':'nosniff'}}));

  }catch{return json({error:'データベースまたは処理エラー'},503);}
}};
