import type {SupabaseClient} from '@supabase/supabase-js';
export async function activeResearchSession(supabase:SupabaseClient,env:Record<string,string|undefined>){
 const required=env.QUILLORA_REQUIRE_ACTIVE_SESSION==='true';
 // Preserve the existing local setup while the reviewed migration is awaiting application.
 // Production is refused by middleware until this check is explicitly enabled.
 if(!required)return env.NODE_ENV!=='production';
 try{const {data,error}=await supabase.rpc('research_session_active');return !error&&data===true;}catch{return false;}
}
