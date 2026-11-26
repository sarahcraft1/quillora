import {verifiedUser} from '../../../utils/supabase/server';
import {supabaseConfig,supabaseStorageKey} from '../../../utils/supabase/config';
import {parseCloudWrite} from '../../../lib/cloud-work';
import {parseWork,MAX_BACKUP_BYTES} from '../../../lib/work';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(value:unknown,status=200)=>Response.json(value,{status,headers});
async function identity(){
 if(process.env.QUILLORA_AUTH_MODE!=='supabase')return null;
 const {supabase,user}=await verifiedUser();
 return user?{supabase,user,storageKey:supabaseStorageKey(supabaseConfig().url,user.id)}:null;
}
async function readBody(req:Request){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))throw Error('invalid');
 const reader=req.body?.getReader();if(!reader)throw Error('invalid');
 const chunks:Uint8Array[]=[];let length=0;
 for(;;){const part=await reader.read();if(part.done)break;length+=part.value.byteLength;if(length>MAX_BACKUP_BYTES+2048){await reader.cancel();throw Error('size');}chunks.push(part.value);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function GET(){
 try{
  const auth=await identity();if(!auth)return json({error:'Sign in to continue.'},401);
  const {data,error}=await auth.supabase.from('research_workspaces').select('document,revision').eq('owner_id',auth.user.id).maybeSingle();
  if(error)return json({error:'Cloud storage is unavailable. Check the research migration.'},503);
  return json({storageKey:auth.storageKey,revision:data?.revision||0,work:data?parseWork(data.document):{saved:[],assignments:[]}});
 }catch{return json({error:'Cloud research could not be loaded.'},503);}
}
export async function PUT(req:Request){
 try{
  // Defense in depth: never rely on middleware identity headers or a submitted owner ID.
  const auth=await identity();if(!auth)return json({error:'Sign in to continue.'},401);
  if(req.headers.get('origin')!==process.env.QUILLORA_PUBLIC_ORIGIN)return json({error:'Use the Quillora tab to save.'},403);
  const input=parseCloudWrite(await readBody(req),auth.storageKey);
  const {data,error}=await auth.supabase.rpc('save_research_workspace',{expected_revision:input.revision,mutation_id:input.mutationId,new_document:input.work});
  if(error)return json({error:'Cloud save could not be confirmed.'},503);
  if(!data?.length)return json({error:'Research changed. Export your attempted changes and reload.'},409);
  return json({storageKey:auth.storageKey,revision:data[0].revision,work:parseWork(data[0].document)});
 }catch(error){
  const code=error instanceof Error?error.message:'';
  return json({error:code==='session'?'Your account changed. Reload before saving.':code==='size'?'Research exceeds the 10 MB cloud limit.':'Research could not be saved. Nothing was replaced.'},code==='session'?409:code==='size'?413:400);
 }
}
