import { screenCandidates } from './screening.mjs';
export const KEYWORDS = ['スト高','ストップ高','🚀'];
export function jstClock(now = new Date()) {
  const shifted = new Date(now.getTime()+9*3600000).toISOString();
  return {day: shifted.slice(0,10), hour: Number(shifted.slice(11,13))};
}
export function validCode(code) { return typeof code === 'string' && /^[0-9][0-9A-Z]{3}$/.test(code); }
export function chooseCandidates(rows, limit=10) {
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
