import {createServerClient} from '@supabase/ssr';
import {NextRequest,NextResponse} from 'next/server';
import {supabaseConfig,supabaseStorageKey} from './config';
export function configuredOrigin(req:NextRequest,env:Record<string,string|undefined>){
 try{
  const value=env.QUILLORA_PUBLIC_ORIGIN;if(!value)return null;
  const url=new URL(value);
  if(url.origin!==value||url.username||url.password)return null;
  if(url.protocol==='https:')return value;
  if(env.NODE_ENV==='development'&&url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))return value;
 }catch{}return null;
}
export async function updateSession(req:NextRequest,env:Record<string,string|undefined>=process.env){
 const headers=new Headers(req.headers);headers.delete('x-quillora-storage-key');
 const origin=configuredOrigin(req,env);
 const responseHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"};
 const deny=(status:number,error:string)=>NextResponse.json({error},{status,headers:responseHeaders});
 let config:ReturnType<typeof supabaseConfig>;
 try{config=supabaseConfig(env);}catch{return deny(503,'Account access is not configured.');}
 if(!origin)return deny(503,'The Quillora website address is not configured.');
 if(req.headers.get('host')?.toLowerCase()!==new URL(origin).host.toLowerCase())return deny(403,'Open Quillora through its configured website address.');
 if(!['GET','HEAD'].includes(req.method)&&req.headers.get('origin')!==origin)return deny(403,'Retry this action from the Quillora tab.');
 const pending:Array<{name:string;value:string;options:any}>=[];
 const supabase=createServerClient(config.url,config.key,{cookies:{getAll:()=>req.cookies.getAll(),setAll(values){
  values.forEach(value=>{req.cookies.set(value.name,value.value);pending.push(value);});
 }}});
 let user;
 try{const result=await supabase.auth.getUser();if(!result.error)user=result.data.user;}catch{}
 const publicPage=['/auth','/auth/callback'].includes(req.nextUrl.pathname);
 let response:NextResponse;
 if(!user&&!publicPage){
  response=req.nextUrl.pathname.startsWith('/api/')?deny(401,'Sign in to continue.'):NextResponse.redirect(new URL('/auth',origin));
 }else{
  if(user)headers.set('x-quillora-storage-key',supabaseStorageKey(config.url,user.id));
  // Refresh both the downstream request cookie and the browser cookie.
  headers.set('cookie',req.cookies.toString());
  response=NextResponse.next({request:{headers}});
 }
 pending.forEach(({name,value,options})=>response.cookies.set(name,value,options));
 for(const [name,value] of Object.entries(responseHeaders))response.headers.set(name,value);
 return response;
}
