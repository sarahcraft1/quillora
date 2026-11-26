import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://127.0.0.1:3019';
const canonical=process.env.TEST_CANONICAL_ORIGIN||'https://quillora.example.invalid';
const headers={host:new URL(canonical).host,'x-quillora-storage-key':'forged','x-middleware-subrequest':'middleware:middleware:middleware:middleware:middleware'};
const page=await fetch(base+'/',{headers,redirect:'manual'});
assert.equal(page.status,307);assert.equal(page.headers.get('location'),canonical+'/auth');assert.equal(page.headers.get('cache-control'),'private, no-store');
for(const path of ['/api/work','/api/session','/api/search?q=synthetic','/api/rubric','/api/canvas']){
 const response=await fetch(base+path,{headers,redirect:'manual'});assert.equal(response.status,401,path);assert.ok(!(await response.text()).includes('forged'));assert.equal(response.headers.get('cache-control'),'private, no-store');
}
assert.equal((await fetch(base+'/api/work',{method:'PUT',headers:{...headers,origin:'https://attacker.invalid'},body:'{}'})).status,403);
assert.equal((await fetch(base+'/api/session',{headers:{...headers,host:'alternate.invalid'}})).status,403);
const auth=await fetch(base+'/auth',{headers});assert.equal(auth.status,200);assert.match(await auth.text(),/Welcome to your desk/);
assert.equal((await fetch(base+'/api/health')).status,200);
console.log('Supabase production access: protected pages/APIs reject anonymous/spoofed identity; auth is accessible; foreign origins/alternate hosts fail.');
