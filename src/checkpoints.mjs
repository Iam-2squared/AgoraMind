// Leave room for authentication, lock acquisition and the terminal D1 write.
export const MAX_CHECKPOINT_WRITES=32;
export const CHECKPOINT_INTERVAL_MS=20000;
export function checkpointPolicy({maxWrites=MAX_CHECKPOINT_WRITES,intervalMs=CHECKPOINT_INTERVAL_MS}={}){
 let writes=0,lastAt=-Infinity,lastPhase=null,lastCompleted=-1;
 return function shouldSave(progress,now=Date.now()){
  if(writes>=maxWrites)return false;
  const phaseChanged=progress.phase!==lastPhase;
  const termCompleted=progress.phase==='search'&&progress.completed!==lastCompleted;
  // Keep two slots for phase transitions; terminal result uses a separate write.
  const due=phaseChanged||(writes<maxWrites-2&&(termCompleted||now-lastAt>=intervalMs));
  if(!due)return false;
  writes++;lastAt=now;lastPhase=progress.phase;lastCompleted=progress.completed;
  return true;
 };
}
export async function bounded(operation,ms=20000){
 let timer;
 try{return await Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('BROWSER_TIMEOUT')),ms);})]);}
 finally{clearTimeout(timer);}
}
