import { screenCandidates } from './screening.mjs';
export const KEYWORDS = ['スト高','ストップ高','🚀'];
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
    const found=KEYWORDS.filter(k=>p.text.includes(k));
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
