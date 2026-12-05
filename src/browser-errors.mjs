// Classify provider errors without storing raw exception strings or credentials.
export function browserFailure(error,stage,now=Date.now()){
 const message=String(error?.message||'');
 const is429=Number(error?.status??error?.statusCode)===429||/\b429\b|too many requests|rate limit/i.test(message);
 if(stage==='acquire'&&/browser time limit exceeded|daily browser (?:time|usage) limit/i.test(message)){
  const next=new Date(now);next.setUTCHours(24,0,0,0);
  return {reason:'BROWSER_DAILY_LIMIT',retryAt:next.toISOString()};
 }
 if(stage==='acquire'&&is429)return {reason:'BROWSER_RATE_LIMIT'};
 if(['ACCESS_RESTRICTED','BROWSER_TIMEOUT','SOURCE_UNAVAILABLE','TIME_BUDGET'].includes(message))return {reason:message};
 if(error?.name==='TimeoutError')return {reason:'NAV_TIMEOUT'};
 return {reason:stage==='acquire'?'BROWSER_CONNECT':stage==='navigate'?'BROWSER_NAVIGATION':'BROWSER_ERROR'};
}
