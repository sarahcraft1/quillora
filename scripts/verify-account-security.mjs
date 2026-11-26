// Run locally in an interactive terminal. Never pass passwords/tokens as arguments.
import assert from 'node:assert/strict';
import {createServerClient} from '@supabase/ssr';
import {createInterface} from 'node:readline/promises';
import {randomUUID} from 'node:crypto';
try{process.loadEnvFile('.env.local');}catch{}
const project=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const origin=process.env.QUILLORA_PUBLIC_ORIGIN;
if(!process.stdin.isTTY||!project||!key||!origin)throw Error('Run this from the Quillora folder in an interactive terminal with ignored .env.local configured.');
const parsed=new URL(origin);
if(parsed.protocol!=='http:'||!['localhost','127.0.0.1'].includes(parsed.hostname))throw Error('This runner is restricted to the local Quillora development server.');
const report={server:{},database:{},logout:{},cleanup:{},errors:[]};
const clients=[],createdIds=new Set();
async function secret(label){
 process.stdout.write(label);process.stdin.setRawMode(true);process.stdin.resume();let value='';
 return new Promise((resolve,reject)=>{
  const data=chunk=>{for(const char of chunk.toString('utf8')){
   if(char==='\u0003'){finish();reject(Error('Cancelled'));return;}
   if(char==='\r'||char==='\n'){finish();resolve(value);return;}
   if(char==='\u007f'||char==='\b')value=value.slice(0,-1);else if(char>=' ')value+=char;
  }};
  function finish(){process.stdin.off('data',data);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write('\n');}
  process.stdin.on('data',data);
 });
}
async function credentials(label){
 const rl=createInterface({input:process.stdin,output:process.stdout});let email;
 try{email=(await rl.question(`${label} confirmed test-account email: `)).trim();}finally{rl.close();}
 const password=await secret(`${label} password (hidden, never saved): `);return {email,password};
}
async function login(label){
 const input=await credentials(label),jar=new Map();
 const client=createServerClient(project,key,{cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>value?jar.set(name,value):jar.delete(name))},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(20000)})}});
 const {data,error}=await client.auth.signInWithPassword(input);input.password='';input.email='';
 if(error||!data.user||!data.session)throw Error(`${label}: sign-in failed. Confirm the account/email/password privately and retry.`);
 const entry={client,jar,user:data.user.id,token:data.session.access_token,refresh:data.session.refresh_token,active:true};clients.push(entry);return entry;
}
const cookie=entry=>[...entry.jar].map(([name,value])=>name+'='+value).join('; ');
async function app(entry,method='GET',body,staleCookie){
 const r=await fetch(origin+'/api/work',{method,headers:{cookie:staleCookie??cookie(entry),...(body?{'content-type':'application/json',origin}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'manual',signal:AbortSignal.timeout(20000)});
 return {status:r.status,data:await r.json()};
}
async function snapshot(entry){const r=await app(entry);assert.equal(r.status,200,'authenticated server read');assert.ok(r.data.storageKey.endsWith(entry.user));return r.data;}
async function write(entry,snapshot,work){const r=await app(entry,'PUT',{storageKey:snapshot.storageKey,revision:snapshot.revision,mutationId:randomUUID(),work});assert.equal(r.status,200,'owned server write');return r.data;}
async function cleanup(entry){
 const current=await snapshot(entry);const remaining=current.work.assignments.filter(a=>!createdIds.has(a.id));
 if(remaining.length!==current.work.assignments.length)await write(entry,current,{...current.work,assignments:remaining});
 const after=await snapshot(entry);assert.ok(after.work.assignments.every(a=>!createdIds.has(a.id)));return true;
}
console.log('Use two distinct, confirmed, empty TEST accounts. This checks the real local server and hosted RLS, then removes only its generated test assignments.');
try{
 const a=await login('Account A'),b=await login('Account B');assert.notEqual(a.user,b.user,'use two distinct accounts');
 const initialA=await snapshot(a),initialB=await snapshot(b);
 for(const state of [initialA,initialB])assert.ok(state.work.assignments.length===0&&state.work.saved.length===0,'Use empty dedicated test accounts; no personal research is modified.');
 const assignment=label=>{const id=randomUUID();createdIds.add(id);return {id,name:'Quillora security verification '+label,question:'Synthetic isolation check',rubric:'',requirements:'',notes:'Disposable automated security verification',sources:[]};};
 const currentA=await write(a,initialA,{...initialA.work,assignments:[assignment('A')]}),currentB=await write(b,initialB,{...initialB.work,assignments:[assignment('B')]});
 report.server.distinctOwnedWorkspaces=true;
 const stale=await app(a,'PUT',{storageKey:currentA.storageKey,revision:initialA.revision,mutationId:randomUUID(),work:initialA.work});assert.equal(stale.status,409);report.server.staleRevisionDenied=true;
 const forged=await app(b,'PUT',{storageKey:currentA.storageKey,revision:currentA.revision,mutationId:randomUUID(),work:currentB.work});assert.equal(forged.status,409);report.server.otherNamespaceDenied=true;
 const ownerField=await app(b,'PUT',{storageKey:currentB.storageKey,owner_id:a.user,revision:currentB.revision,mutationId:randomUUID(),work:currentB.work});assert.equal(ownerField.status,400);report.server.submittedOwnerDenied=true;
 const read=await b.client.from('research_workspaces').select('document').eq('owner_id',a.user);assert.equal(read.error,null);assert.equal(read.data.length,0);report.database.otherOwnerReadDenied=true;
 const update=await b.client.from('research_workspaces').update({last_mutation:null}).eq('owner_id',a.user).select('owner_id');assert.equal(update.error,null);assert.equal(update.data.length,0);report.database.otherOwnerUpdateDenied=true;
 const remove=await b.client.from('research_workspaces').delete().eq('owner_id',a.user).select('owner_id');assert.equal(remove.error,null);assert.equal(remove.data.length,0);report.database.otherOwnerDeleteDenied=true;
 const insert=await b.client.from('research_workspaces').insert({owner_id:a.user,document:currentB.work});assert.equal(insert.error?.code,'42501');report.database.otherOwnerInsertDenied=true;
 assert.deepEqual((await snapshot(a)).work,currentA.work,'A unchanged after B attacks');
 assert.equal((await a.client.rpc('research_session_active')).data,true);assert.equal((await b.client.rpc('research_session_active')).data,true);report.database.activeSessionsVerified=true;
 report.cleanup.accountA=await cleanup(a);report.cleanup.accountB=await cleanup(b);
 const oldCookie=cookie(a),oldToken=a.token,oldRefresh=a.refresh;
 const out=await a.client.auth.signOut({scope:'local'});assert.equal(out.error,null);a.active=false;
 assert.equal((await app(a)).status,401);report.logout.clearedBrowserSessionDenied=true;
 assert.equal((await app(a,'GET',undefined,oldCookie)).status,401);report.logout.oldCookieDeniedByServer=true;
 const revoked=await fetch(project+'/rest/v1/research_workspaces?select=owner_id',{headers:{apikey:key,authorization:'Bearer '+oldToken},signal:AbortSignal.timeout(20000)});
 const body=await revoked.json();assert.ok([401,403].includes(revoked.status)||(revoked.status===200&&Array.isArray(body)&&body.length===0));report.logout.oldBearerDeniedByDatabase=true;
 const renewed=await a.client.auth.refreshSession({refresh_token:oldRefresh});assert.ok(renewed.error);report.logout.oldRefreshTokenDenied=true;
 console.log('LIVE VERIFICATION PASSED');
}catch(error){report.errors.push(error instanceof assert.AssertionError?'A security assertion failed; see the unverified check in this report.':(error.message?.includes('sign-in failed')?error.message:'Verification stopped. No credentials or provider details are printed.'));process.exitCode=1;}
finally{
 for(let index=0;index<clients.length;index++){
  const entry=clients[index];if(entry.active){
   try{report.cleanup['account'+(index?'B':'A')]=await cleanup(entry);}catch{report.cleanup['account'+(index?'B':'A')]=false;process.exitCode=1;}
   try{await entry.client.auth.signOut({scope:'local'});}catch{}
  }
  entry.token='';entry.refresh='';entry.jar.clear();
 }
 console.log(JSON.stringify(report,null,2));
}
