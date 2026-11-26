export function supabaseConfig(env:Record<string,string|undefined>=process.env){
 const url=env.NEXT_PUBLIC_SUPABASE_URL,key=env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)throw Error('Supabase is not configured.');
 const parsed=new URL(url);
 if(parsed.protocol!=='https:'||parsed.origin!==url||!parsed.hostname.endsWith('.supabase.co')||!key.startsWith('sb_publishable_'))throw Error('Supabase configuration is invalid.');
 return {url,key};
}
export function supabaseStorageKey(url:string,userId:string){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId))throw Error('Invalid user identity.');
 return 'quillora-work:supabase:'+new URL(url).hostname.split('.')[0]+':'+userId;
}
