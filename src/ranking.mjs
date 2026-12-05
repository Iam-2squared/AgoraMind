import { screenCandidates } from './screening.mjs';
export const KEYWORDS = ['スト高','ストップ高','S高','ロケット','🚀'];
export function jstClock(now = new Date()) {
  const shifted = new Date(now.getTime()+9*3600000).toISOString();
  return {day: shifted.slice(0,10), hour: Number(shifted.slice(11,13))};
}
export function validCode(code) { return typeof code === 'string' && /^[0-9][0-9A-Z]{3}$/.test(code); }
export const MAX_CANDIDATES = 100;
export function chooseCandidates(rows, limit=MAX_CANDIDATES) {
  const seen = new Set();
  const eligible = screenCandidates(rows.filter(r=>r && validCode(r.code) && typeof r.name==='string' && r.name.trim())).eligible;
  return eligible.filter(r=>!seen.has(r.code) && seen.add(r.code)).slice(0,limit);
}
export function countPosts(posts, now) {
  const end = new Date(now).getTime(), start = end-86400000;
  if (!Number.isFinite(end) || !Array.isArray(posts)) throw new Error('invalid input');
  const seen=new Set(), counts=Object.fromEntries(KEYWORDS.map(k=>[k,0]));
  let inspected=0, matched=0, skipped=0;
  for(const p of posts) {
    if(!p || typeof p.id!=='string' || !p.id.trim() || typeof p.text!=='string' || typeof p.time!=='string' || !/(?:Z|[+-][0-9]{2}:[0-9]{2})$/.test(p.time) || !Number.isFinite(Date.parse(p.time))) {skipped++;continue;}
    const time=Date.parse(p.time);
    if(time<start || time>end || seen.has(p.id)) continue;
    seen.add(p.id); inspected++;
    const found=KEYWORDS.filter(k=>p.text.normalize('NFKC').toUpperCase().includes(k));
    if(found.length) matched++;
    for(const k of found) counts[k]++;
  }
  return {inspected,matched,counts,skipped};
}
export function rankResults(rows) {
  return rows.filter(r=>r.status==='observed' && r.matched>0).sort((a,b)=>b.matched-a.matched||a.code.localeCompare(b.code));
}

export function failureReason(error) {
  const m=String(error?.message||'');
  if(/access restricted/i.test(m)) return 'ACCESS_RESTRICTED';
  if(/safety check/i.test(m)) return 'SAFETY_CHECK';
  if(/OpenAI request failed: (401|403)/.test(m)) return 'API_AUTH';
  if(/OpenAI request failed: (429|402)/.test(m)) return 'API_LIMIT';
  if(/OpenAI request failed/.test(m)) return 'API_ERROR';
  if(/Source unavailable|Unexpected origin/i.test(m)) return 'SOURCE_UNAVAILABLE';
  if(/budget/i.test(m)) return 'ACTION_LIMIT';
  if(/No readable posts|No verifiable posts/i.test(m)) return 'NO_VERIFIED_POSTS';
  if(/No observed candidates/i.test(m)) return 'NO_CANDIDATES';
  if(/timeout|timed out/i.test(m)) return 'TIMEOUT';
  if(error instanceof SyntaxError || /Invalid AI output|No screenshot|Incomplete AI response/i.test(m)) return 'READ_ERROR';
  return 'OTHER';
}

 // JPX cash market holiday list, verified 2026-12-05:
 // https://www.jpx.co.jp/corporate/about-jpx/calendar/index.html
const HOLIDAYS=new Set([
 '2026-01-01','2026-01-02','2026-01-03','2026-01-12','2026-02-11','2026-02-23','2026-03-20','2026-04-29','2026-05-03','2026-05-04','2026-05-05','2026-05-06','2026-07-20','2026-08-11','2026-09-21','2026-09-22','2026-09-23','2026-10-12','2026-11-03','2026-11-23','2026-12-31',
 '2027-01-01','2027-01-02','2027-01-03','2027-01-11','2027-02-11','2027-02-23','2027-03-21','2027-03-22','2027-04-29','2027-05-03','2027-05-04','2027-05-05','2027-07-19','2027-08-11','2027-09-20','2027-09-23','2027-10-11','2027-11-03','2027-11-23','2027-12-31'
]);
export function previousClose(now) {
 const end=new Date(now);
 if(!Number.isFinite(end.getTime())) throw new Error('Invalid date');
 const day=jstClock(end).day;
 const cursor=new Date(day+'T00:00:00Z');
 for(let i=0;i<15;i++){
  cursor.setUTCDate(cursor.getUTCDate()-1);
  const d=cursor.toISOString().slice(0,10);
  if(d<'2026-01-01'||d>'2027-12-31') throw new Error('JPX calendar update required');
  if(cursor.getUTCDay()!==0&&cursor.getUTCDay()!==6&&!HOLIDAYS.has(d)) return new Date(d+'T15:30:00+09:00').toISOString();
 }
 throw new Error('JPX calendar update required');
}
export function detectPresence(result,start,end){
 const from=Date.parse(start),to=Date.parse(end);
 if(!Number.isFinite(from)||!Number.isFinite(to)||from>to)throw new Error('Invalid window');
 if(!result||typeof result!=='object')throw new Error('Invalid AI output');
 const timestamp=v=>typeof v==='string'&&/(?:Z|[+-][0-9]{2}:[0-9]{2})$/.test(v)?Date.parse(v):NaN;
 const p=result.evidence;
 if(p&&typeof p.id==='string'&&p.id.trim()&&typeof p.text==='string'){
  const t=timestamp(p.time),keywords=KEYWORDS.filter(k=>p.text.normalize('NFKC').toUpperCase().includes(k));
  if(t>=from&&t<=to&&keywords.length)return {status:'observed',present:true,keywords,evidenceAt:new Date(t).toISOString()};
 }
 if(result.evidence)throw new Error('Invalid AI output: unverified evidence');
 // A bounded sample with no hit is not proof of absence.
 if(result.coverageComplete===true&&timestamp(result.oldestVisibleAt)<from)return {status:'observed',present:false};
 return {status:'failed',reason:'INCOMPLETE_WINDOW'};
}
export function selectMatches(rows){
 return rows.filter(r=>r.status==='observed'&&r.present===true).sort((a,b)=>a.code.localeCompare(b.code));
}
