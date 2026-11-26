import {activeResearchSession} from './session-policy';
import {accountCookieOptions} from './cookies';
import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';
import {providerFetch} from './fetch';
import {supabaseConfig} from './config';
export async function createClient(){
 const store=await cookies(),{url,key}=supabaseConfig();
 return createServerClient(url,key,{cookieOptions:accountCookieOptions(process.env.NODE_ENV==='production'),global:{fetch:providerFetch},cookies:{getAll:()=>store.getAll(),setAll(values){
  try{values.forEach(({name,value,options})=>store.set(name,value,options));}
  catch{/* Server Components cannot set cookies; middleware refreshes them. */}
 }}});
}
export async function verifiedUser(){
 const supabase=await createClient();
 const {data,error}=await supabase.auth.getUser();
 return {supabase,user:!error&&data.user&&await activeResearchSession(supabase,process.env)?data.user:null};
}
