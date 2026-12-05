export const SESSION_SECONDS=365*24*60*60;
const RENEW_MS=24*60*60*1000;
const COOKIE='__Host-agoramind_session';
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export async function digest(value){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));}
export function sessionToken(request){
 const m=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='));
 const value=m?.slice(COOKIE.length+1);
 return /^[a-f0-9]{64}$/.test(value||'')?value:null;
}
export function sessionCookie(token,seconds=SESSION_SECONDS){return COOKIE+'='+token+'; Path=/; Max-Age='+seconds+'; HttpOnly; Secure; SameSite=Strict';}
export async function codeMatches(input,secret){
 if(typeof secret!=='string'||!/^\d{6}$/.test(secret)||typeof input!=='string'||!/^\d{6}$/.test(input))return false;
 const [a,b]=await Promise.all([digest(input),digest(secret)]);
 let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
 return diff===0;
}
export async function checkSession(request,env,now=Date.now()){
 if(!/^\d{6}$/.test(env.LOGIN_CODE||''))return null;
 const token=sessionToken(request);if(!token)return null;
 const hash=await digest(token);
 const row=await env.DB.prepare('SELECT expires_at,renewed_at FROM app_sessions WHERE token_hash=? AND expires_at>?').bind(hash,now).first();
 if(!row)return null;
 let cookie=null;
 if(now-row.renewed_at>=RENEW_MS){
  await env.DB.prepare('UPDATE app_sessions SET expires_at=?,renewed_at=? WHERE token_hash=? AND expires_at>?').bind(now+SESSION_SECONDS*1000,now,hash,now).run();
  cookie=sessionCookie(token);
 }
 return {hash,cookie};
}
export async function login(request,env,now=Date.now()){
 if(!/^\d{6}$/.test(env.LOGIN_CODE||''))return {status:503,error:'ログインコードが未設定です'};
 // Global bucket also limits distributed guessing of the short PIN.
 const window=15*60*1000;
 const attempt=await env.DB.prepare("INSERT INTO login_attempts(bucket,window_start,attempts) VALUES('global',?,1) ON CONFLICT(bucket) DO UPDATE SET window_start=CASE WHEN window_start<=? THEN excluded.window_start ELSE window_start END, attempts=CASE WHEN window_start<=? THEN 1 ELSE attempts+1 END WHERE window_start<=? OR attempts<5 RETURNING attempts").bind(now,now-window,now-window,now-window).first();
 if(!attempt)return {status:429,error:'試行回数が多すぎます。15分後にお試しください'};
 let data;try{data=await request.json();}catch{return {status:400,error:'コードが不正です'};}
 if(!(await codeMatches(data?.code,env.LOGIN_CODE)))return {status:401,error:'ログインコードが違います'};
 const token=hex(crypto.getRandomValues(new Uint8Array(32)));
 await env.DB.batch([
  env.DB.prepare('INSERT INTO app_sessions(token_hash,expires_at,renewed_at) VALUES(?,?,?)').bind(await digest(token),now+SESSION_SECONDS*1000,now),
  env.DB.prepare('DELETE FROM login_attempts WHERE bucket=?').bind('global'),
  env.DB.prepare('DELETE FROM app_sessions WHERE expires_at<=?').bind(now)
 ]);
 return {status:200,cookie:sessionCookie(token)};
}
export async function logout(request,env){
 const token=sessionToken(request);
 if(token)await env.DB.prepare('DELETE FROM app_sessions WHERE token_hash=?').bind(await digest(token)).run();
 return sessionCookie('',0);
}
