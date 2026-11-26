import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeResearchSession} from '../utils/supabase/session-policy';
import {securityHeaders} from '../lib/security-headers';
import {accountCookieOptions} from '../utils/supabase/cookies';
import {getCloudWork,putCloudWork,type CloudIdentity} from '../lib/cloud-api';
import {readResearchBody,RequestInputError} from '../lib/request-body';
import {watchAccountChanges,announceAccountChange} from '../lib/account-events';
const origin='https://desk.example.invalid',owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const storageKey='quillora-work:supabase:synthetic:'+owner;
const payload={storageKey,revision:0,mutationId:owner,work:{saved:[],assignments:[]}};
function mockIdentity(){
 let queriedOwner='',rpcCalls=0;
 const supabase={from:(table:string)=>{assert.equal(table,'research_workspaces');return {select:()=>({eq:(field:string,value:string)=>{assert.equal(field,'owner_id');queriedOwner=value;return {maybeSingle:async()=>({data:{document:payload.work,revision:1},error:null})};}})};},rpc:async(name:string,args:any)=>{rpcCalls++;assert.equal(name,'save_research_workspace');assert.deepEqual(Object.keys(args).sort(),['expected_revision','mutation_id','new_document']);return {data:[{document:args.new_document,revision:1}],error:null};}};
 return {identity:(async()=>({supabase,user:{id:owner},storageKey})) as unknown as CloudIdentity,get queriedOwner(){return queriedOwner;},get rpcCalls(){return rpcCalls;}};
}
const request=(body:unknown=payload,headers:Record<string,string>={})=>new Request(origin+'/api/work',{method:'PUT',headers:{origin,'content-type':'application/json','x-quillora-storage-key':'forged',...headers},body:JSON.stringify(body)});

test('server cloud handlers independently bind database reads/writes to verified identity',async()=>{
 const auth=mockIdentity();const result=await getCloudWork(auth.identity);assert.equal(result.status,200);assert.equal(auth.queriedOwner,owner);
 assert.equal((await putCloudWork(request({...payload,storageKey:'quillora-work:supabase:synthetic:'+other}),auth.identity,origin)).status,409);
 assert.equal((await putCloudWork(request({...payload,owner_id:other}),auth.identity,origin)).status,400);
 assert.equal((await putCloudWork(request(payload,{origin:'https://foreign.invalid'}),auth.identity,origin)).status,403);
 assert.equal(auth.rpcCalls,0);
 assert.equal((await putCloudWork(request(),auth.identity,origin)).status,200);assert.equal(auth.rpcCalls,1);
 assert.equal((await getCloudWork(async()=>null)).status,401);
 assert.equal((await putCloudWork(request(),async()=>null,origin)).status,401);
});
test('cloud rate limits are per verified owner and refuse before database calls',async()=>{
 const auth=mockIdentity();const observed:string[]=[];const limit=(key:string)=>{observed.push(key);return false;};
 const write=await putCloudWork(request(),auth.identity,origin,limit);assert.equal(write.status,429);assert.equal(write.headers.get('retry-after'),'60');assert.match(write.headers.get('cache-control')!,/no-store/);
 assert.equal((await getCloudWork(auth.identity,limit)).status,429);assert.deepEqual(observed,['cloud-write:'+owner,'cloud-read:'+owner]);assert.equal(auth.rpcCalls,0);assert.equal(auth.queriedOwner,'');
});
test('streaming research input bounds length, content type, JSON, encoding and slow bodies',async()=>{
 const expectStatus=async(req:Request,size:number,status:number)=>assert.rejects(readResearchBody(req,size,20),(error:unknown)=>error instanceof RequestInputError&&error.status===status);
 await expectStatus(request(payload,{'content-type':'text/plain'}),1000,415);
 await expectStatus(request(payload,{'content-length':'10001'}),1000,413);
 await expectStatus(request(payload),10,413);
 await expectStatus(new Request(origin,{method:'PUT',headers:{'content-type':'application/json'},body:'{bad'}),1000,400);
 await expectStatus(new Request(origin,{method:'PUT',headers:{'content-type':'application/json'},body:new Uint8Array([0xff])}),1000,400);
 const stalled=new ReadableStream({start(){}});
 await expectStatus(new Request(origin,{method:'PUT',headers:{'content-type':'application/json'},body:stalled,duplex:'half'} as any),1000,408);
 assert.deepEqual(await readResearchBody(request(),10000),payload);
});
test('production CSP uses unique nonces, no script unsafe-inline/eval and HTTPS cookie/security headers',()=>{
 const first=securityHeaders({NODE_ENV:'production'},'https://synthetic.supabase.co'),second=securityHeaders({NODE_ENV:'production'},'https://synthetic.supabase.co');
 assert.notEqual(first.nonce,second.nonce);const policy=first.headers['Content-Security-Policy'];const scripts=policy.split('; ').find(p=>p.startsWith('script-src'))!;
 assert.match(scripts,new RegExp(first.nonce));assert.ok(!scripts.includes('unsafe-inline'));assert.ok(!scripts.includes('unsafe-eval'));assert.match(policy,/connect-src 'self' https:\/\/synthetic.supabase.co/);assert.ok(!policy.includes('https: *'));assert.equal(first.headers['X-Frame-Options'],'DENY');assert.match(first.headers['Strict-Transport-Security'],/max-age/);
 assert.equal(accountCookieOptions(true).secure,true);assert.equal(accountCookieOptions(true).sameSite,'lax');assert.equal(accountCookieOptions(true).maxAge,604800);assert.equal(accountCookieOptions(false).secure,false);
 assert.ok(!securityHeaders({NODE_ENV:'development'}).headers['Strict-Transport-Security']);
});
test('account broadcast contains no identity/data and triggers revalidation only',async()=>{
 const channels:any[]=[];const original=globalThis.BroadcastChannel;
 class Channel{onmessage:any=null;closed=false;constructor(public name:string){channels.push(this);}postMessage(value:unknown){assert.deepEqual(value,{changed:true});channels.filter(c=>c!==this&&!c.closed).forEach(c=>c.onmessage?.({data:value}));}close(){this.closed=true;}}
 globalThis.BroadcastChannel=Channel as any;
 try{let checks=0;const close=watchAccountChanges(()=>checks++);announceAccountChange();assert.equal(checks,1);close();announceAccountChange();assert.equal(checks,1);assert.ok(channels.every(c=>c.closed));}finally{globalThis.BroadcastChannel=original;}
});


test('server session policy fails closed on revoked sessions, missing migration, and provider failure',async()=>{
 for(const outcome of [{data:false,error:null},{data:null,error:{code:'PGRST202'}},{data:'true',error:null}])assert.equal(await activeResearchSession({rpc:async()=>outcome} as any,{NODE_ENV:'production',QUILLORA_REQUIRE_ACTIVE_SESSION:'true'}),false);
 assert.equal(await activeResearchSession({rpc:async()=>({data:true,error:null})} as any,{NODE_ENV:'production',QUILLORA_REQUIRE_ACTIVE_SESSION:'true'}),true);
 assert.equal(await activeResearchSession({rpc:async()=>{throw Error('private detail');}} as any,{NODE_ENV:'production',QUILLORA_REQUIRE_ACTIVE_SESSION:'true'}),false);
 assert.equal(await activeResearchSession({} as any,{NODE_ENV:'production'}),false);
});
