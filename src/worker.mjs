import {discover} from './discover.mjs';
import {jstClock} from './ranking.mjs';
import {HTML} from './ui.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function authorized(request,env){
  if(!env.APP_TOKEN || env.APP_TOKEN.length<24) return false;
  const actual=request.headers.get('Authorization')||'';
  const digest=async value=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
  const [a,b]=await Promise.all([digest(actual),digest('Bearer '+env.APP_TOKEN)]);
  let diff=0; for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
  return diff===0;
}
export default {async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname==='/' && request.method==='GET') return new Response(HTML,{headers:{'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  if(!['/api/today','/api/run'].includes(url.pathname)) return json({error:'Not found'},404);
  if(!(await authorized(request,env))) return json({error:'認証が必要です'},401);
  if(!env.DB) return json({error:'D1 not configured'},503);
  const now=new Date(), {day,hour}=jstClock(now);
  try{
    if(url.pathname==='/api/today' && request.method==='GET'){
      const row=await env.DB.prepare('SELECT day,started_at,status,result_json FROM daily_runs WHERE day=?').bind(day).first();
      return json({day,run:row?{day:row.day,startedAt:row.started_at,status:row.status,progress:row.status==='running'&&row.result_json?JSON.parse(row.result_json):null,result:row.status==='done'&&row.result_json?JSON.parse(row.result_json):null}:null});
    }
    if(url.pathname!=='/api/run'||request.method!=='POST') return json({error:'Method not allowed'},405);
    if(hour>=9) return json({error:'分析開始は日本時間の午前9時前に限定しています'},409);
    if(env.LIVE_ACCESS_ENABLED!=='true'||!env.OPENAI_API_KEY||!env.BROWSER) return json({error:'実データ接続が未設定です'},503);
    const insert=await env.DB.prepare("INSERT OR IGNORE INTO daily_runs(day,started_at,status) VALUES(?,?,'running')").bind(day,now.toISOString()).run();
    if(insert.meta.changes!==1) return json({error:'本日は既に実行済みです'},409);
    try{
      const report=async progress=>{await env.DB.prepare("UPDATE daily_runs SET result_json=? WHERE day=? AND status='running'").bind(JSON.stringify(progress),day).run();};
      await report({phase:'selecting',completed:0,total:null,failed:0});
      const result=await discover(env,now.toISOString(),report);
      await env.DB.prepare("UPDATE daily_runs SET status='done',result_json=? WHERE day=?").bind(JSON.stringify(result),day).run();
      return json({day,run:{day,startedAt:now.toISOString(),status:'done',result}});
    }catch{
      await env.DB.prepare("UPDATE daily_runs SET status='failed' WHERE day=?").bind(day).run();
      return json({error:'調査が完了しませんでした。本日の再実行は停止しています'},502);
    }
  }catch{return json({error:'データベースまたは処理エラー'},503);}
}};
