import {verifiedUser} from '../../../utils/supabase/server';
import {supabaseConfig,supabaseStorageKey} from '../../../utils/supabase/config';
import {getCloudWork,putCloudWork} from '../../../lib/cloud-api';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function identity(){
 if(process.env.QUILLORA_AUTH_MODE!=='supabase')return null;
 const {supabase,user}=await verifiedUser();
 return user?{supabase,user,storageKey:supabaseStorageKey(supabaseConfig().url,user.id)}:null;
}
export async function GET(){return getCloudWork(identity);}
export async function PUT(req:Request){return putCloudWork(req,identity,process.env.QUILLORA_PUBLIC_ORIGIN);}
