import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NextRequest} from 'next/server';
import {requestGate} from '../lib/access-gate';
import {configuredOrigin} from '../utils/supabase/middleware';
const env={QUILLORA_REQUIRE_ACTIVE_SESSION:'true',NODE_ENV:'production',QUILLORA_AUTH_MODE:'supabase',NEXT_PUBLIC_SUPABASE_URL:'https://synthetic.supabase.co',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_synthetic',QUILLORA_PUBLIC_ORIGIN:'https://desk.example.invalid'};
const request=(path:string,extra:Record<string,string>={},method='GET')=>new NextRequest(env.QUILLORA_PUBLIC_ORIGIN+path,{method,headers:{host:'desk.example.invalid','x-quillora-storage-key':'forged','cf-access-jwt-assertion':'forged',...extra}});
test('Supabase gate strips forged owner headers, protects pages/APIs and preserves no-store on redirects',async()=>{
 const page=await requestGate(request('/'),env);assert.equal(page.status,307);assert.equal(page.headers.get('location'),env.QUILLORA_PUBLIC_ORIGIN+'/auth');assert.equal(page.headers.get('cache-control'),'private, no-store');
 for(const path of ['/api/work','/api/session','/api/search','/api/rubric'])assert.equal((await requestGate(request(path),env)).status,401);
 const auth=await requestGate(request('/auth'),env);assert.equal(auth.status,200);assert.equal(auth.headers.get('x-middleware-request-x-quillora-storage-key'),null);
 assert.equal((await requestGate(request('/'),{...env,QUILLORA_ACCESS_MODE:'local'})).status,307,'local flag cannot bypass Supabase auth');
});
test('Supabase origin checks reject cross-site writes, alternative hosts and insecure production configuration',async()=>{
 assert.equal((await requestGate(request('/api/work',{origin:'https://attacker.invalid'},'PUT'),env)).status,403);
 assert.equal((await requestGate(request('/auth',{host:'alternate.invalid'}),env)).status,403);
 assert.equal(configuredOrigin(request('/'),{...env,QUILLORA_PUBLIC_ORIGIN:'http://localhost:3046'}),null);
 assert.equal((await requestGate(request('/'),{...env,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:''})).status,503);
});
