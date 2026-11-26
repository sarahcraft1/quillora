import {parseWork,type Work,MAX_BACKUP_BYTES} from './work';
export type CloudSnapshot={storageKey:string;revision:number;work:Work};
export function parseCloudSnapshot(value:unknown,storageKey:string):CloudSnapshot{
 const data=value as CloudSnapshot;
 if(!data||data.storageKey!==storageKey||!Number.isSafeInteger(data.revision)||data.revision<0)throw Error('Your account changed or the cloud response was invalid. Reload before continuing.');
 return {...data,work:parseWork(data.work)};
}
export function parseCloudWrite(value:unknown,storageKey:string){
 const data=value as {storageKey:string;revision:number;mutationId:string;work:Work};
 if(!data||data.storageKey!==storageKey)throw Error('session');
 if(typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(key=>!['storageKey','revision','mutationId','work'].includes(key)))throw Error('invalid');
 if(!Number.isSafeInteger(data.revision)||data.revision<0||data.revision>=Number.MAX_SAFE_INTEGER||typeof data.mutationId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.mutationId))throw Error('invalid');
 const work=parseWork(data.work);
 if(new TextEncoder().encode(JSON.stringify(work)).length>MAX_BACKUP_BYTES)throw Error('size');
 return {revision:data.revision,mutationId:data.mutationId,work};
}
export async function loadCloudWork(storageKey:string):Promise<CloudSnapshot>{
 const response=await fetch('/api/work',{cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('Cloud research could not be loaded. Your browser copy is unchanged. Retry by reloading; export it before changing storage.');
 return parseCloudSnapshot(await response.json(),storageKey);
}
export async function saveCloudWork(storageKey:string,revision:number,mutationId:string,work:Work):Promise<CloudSnapshot>{
 const response=await fetch('/api/work',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({storageKey,revision,mutationId,work}),cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!response.ok){
  if(response.status===409)throw Error('Cloud work changed in another tab or device. Export attempted changes, then reload and restore the file to merge safely.');
  if(response.status===429)throw Error('Too many saves. Keep this tab open and retry in one minute, or export attempted changes.');
  if(response.status===401)throw Error('Your session expired. Export attempted changes before signing in again.');
  throw Error('Cloud save could not be confirmed. Previously confirmed work is unchanged. Keep this tab open, export attempted changes or retry.');
 }
 return parseCloudSnapshot(await response.json(),storageKey);
}
