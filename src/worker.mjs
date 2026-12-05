import {discoverBySearch} from './search-discover.mjs';
import {jstClock} from './ranking.mjs';
import {HTML} from './ui.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export default {async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(url.pathname==='/' && request.method==='GET') return new Response(HTML,{headers:{'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  if(!['/api/today','/api/run'].includes(url.pathname)) return json({error:'Not found'},404);
  if(!env.DB) return json({error:'D1 not configured'},503);
  const now=new Date(), {day}=jstClock(now);
  try{
    if(url.pathname==='/api/today' && request.method==='GET'){
      const row=await env.DB.prepare('SELECT day,started_at,status,result_json FROM daily_runs WHERE day=?').bind(day).first();
      if(row?.status==='running'&&now.getTime()-Date.parse(row.started_at)>10*60*1000){await env.DB.prepare("UPDATE daily_runs SET status='failed' WHERE day=? AND started_at=? AND status='running'").bind(day,row.started_at).run();row.status='failed';}
      const saved=row?.result_json?JSON.parse(row.result_json):null;
      return json({day,run:row?{day:row.day,startedAt:row.started_at,status:row.status,progress:row.status!=='done'?saved:null,result:row.status==='done'?saved:null}:null});
    }
    if(url.pathname!=='/api/run'||request.method!=='POST') return json({error:'Method not allowed'},405);
    if(request.headers.get('Origin')!==url.origin||request.headers.get('X-AgoraMind-Run')!=='1')return json({error:'画面から更新してください'},403);
    if(env.LIVE_ACCESS_ENABLED!=='true'||!env.BROWSER) return json({error:'実データ接続が未設定です'},503);
    const insert=await env.DB.prepare("INSERT OR IGNORE INTO daily_runs(day,started_at,status) VALUES(?,?,'running')").bind(day,now.toISOString()).run();
    if(insert.meta.changes!==1) return json({error:'本日は既に実行済みです'},409);
    let cancelled=false;
    const encoder=new TextEncoder();
    const stream=new ReadableStream({
      start(controller){
        const send=value=>{if(!cancelled)controller.enqueue(encoder.encode(value));};
        const task=(async()=>{
          try{
            send(' ');
            const report=async progress=>{
              await env.DB.prepare("UPDATE daily_runs SET result_json=? WHERE day=? AND started_at=? AND status='running'").bind(JSON.stringify({...progress,updatedAt:new Date().toISOString()}),day,now.toISOString()).run();
              if(cancelled)throw Error('CLIENT_DISCONNECTED');
              send(' ');
            };
            await report({phase:'selecting',completed:0,total:null,failed:0});
            const result=await discoverBySearch(env,now.toISOString(),report);
            await env.DB.prepare("UPDATE daily_runs SET status='done',result_json=? WHERE day=? AND started_at=? AND status='running'").bind(JSON.stringify(result),day,now.toISOString()).run();
            send(JSON.stringify({day,run:{day,startedAt:now.toISOString(),status:'done',result}}));
          }catch{
            await env.DB.prepare("UPDATE daily_runs SET status='failed' WHERE day=? AND started_at=? AND status='running'").bind(day,now.toISOString()).run();
            send(JSON.stringify({error:'検査が中断しました。保存済みの進捗を確認してください。'}));
          }finally{if(!cancelled)controller.close();}
        })();
        ctx.waitUntil(task);
      },
      cancel(){cancelled=true;}
    });
    return new Response(stream,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, no-transform','X-Content-Type-Options':'nosniff'}});

  }catch{return json({error:'データベースまたは処理エラー'},503);}
}};
