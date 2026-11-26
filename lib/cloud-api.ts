import {allowRequest} from './rate-limit';
import {readResearchBody,RequestInputError} from './request-body';
import {parseCloudWrite} from './cloud-work';
import {parseWork,MAX_BACKUP_BYTES} from './work';
import type {SupabaseClient,User} from '@supabase/supabase-js';
export type CloudIdentity=()=>Promise<{supabase:SupabaseClient;user:Pick<User,'id'>;storageKey:string}|null>;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{...headers,...(status===429?{'Retry-After':'60'}:{})}});
export async function getCloudWork(identity:CloudIdentity,limit=allowRequest){
 try{
  const auth=await identity();if(!auth)return json({error:'Sign in to continue.'},401);
  if(!limit('cloud-read:'+auth.user.id,240))return json({error:'Too many requests. Wait a minute and retry.'},429);
  const {data,error}=await auth.supabase.from('research_workspaces').select('document,revision').eq('owner_id',auth.user.id).maybeSingle();
  if(error)return json({error:'Cloud storage is unavailable. Check the research migration.'},503);
  return json({storageKey:auth.storageKey,revision:data?.revision||0,work:data?parseWork(data.document):{saved:[],assignments:[]}});
 }catch{return json({error:'Cloud research could not be loaded.'},503);}
}
export async function putCloudWork(req:Request,identity:CloudIdentity,origin:string|undefined,limit=allowRequest){
 try{
  // Defense in depth: never rely on middleware identity headers or a submitted owner ID.
  const auth=await identity();if(!auth)return json({error:'Sign in to continue.'},401);
  if(req.headers.get('origin')!==origin)return json({error:'Use the Quillora tab to save.'},403);
  if(!limit('cloud-write:'+auth.user.id,120))return json({error:'Too many saves. Wait a minute, then retry your attempted changes.'},429);
  const input=parseCloudWrite(await readResearchBody(req,MAX_BACKUP_BYTES+2048),auth.storageKey);
  const {data,error}=await auth.supabase.rpc('save_research_workspace',{expected_revision:input.revision,mutation_id:input.mutationId,new_document:input.work});
  if(error)return json({error:'Cloud save could not be confirmed.'},503);
  if(!data?.length)return json({error:'Research changed. Export your attempted changes and reload.'},409);
  return json({storageKey:auth.storageKey,revision:data[0].revision,work:parseWork(data[0].document)});
 }catch(error){
  if(error instanceof RequestInputError)return json({error:'Invalid research request. Nothing was replaced.'},error.status);
  const code=error instanceof Error?error.message:'';
  return json({error:code==='session'?'Your account changed. Reload before saving.':code==='size'?'Research exceeds the 10 MB cloud limit.':'Research could not be saved. Nothing was replaced.'},code==='session'?409:code==='size'?413:400);
 }
}
