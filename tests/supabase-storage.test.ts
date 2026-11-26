import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {parseCloudWrite,parseCloudSnapshot,saveCloudWork} from '../lib/cloud-work';
import {supabaseStorageKey} from '../utils/supabase/config';
const first='11111111-1111-4111-8111-111111111111',second='22222222-2222-4222-8222-222222222222';
const key=supabaseStorageKey('https://synthetic.supabase.co',first);
const empty={saved:[],assignments:[]};

test('cloud request validation binds the browser to its verified project/user and validates research',()=>{
 assert.notEqual(key,supabaseStorageKey('https://synthetic.supabase.co',second));
 assert.notEqual(key,supabaseStorageKey('https://other.supabase.co',first));
 const input={storageKey:key,revision:0,mutationId:first,work:empty};
 assert.deepEqual(parseCloudWrite(input,key).work,empty);
 for(const revision of [-1,0.5,Number.MAX_SAFE_INTEGER])assert.throws(()=>parseCloudWrite({...input,revision},key));
 assert.throws(()=>parseCloudWrite(input,'different-session'));
 assert.throws(()=>parseCloudWrite({...input,work:{saved:[],assignments:[{}]}},key));
 assert.throws(()=>parseCloudSnapshot({storageKey:'other-user',revision:1,work:empty},key));
});

test('cloud save never reports success for auth expiry, conflicts, outage or an invalid identity response',async()=>{
 const original=globalThis.fetch;
 try{for(const status of [401,409,503]){globalThis.fetch=(async()=>Response.json({error:'private provider details'},{status})) as typeof fetch;await assert.rejects(saveCloudWork(key,0,first,empty));}
 globalThis.fetch=(async()=>Response.json({storageKey:'other-user',revision:1,work:empty})) as typeof fetch;
 await assert.rejects(saveCloudWork(key,0,first,empty));
 }finally{globalThis.fetch=original;}
});

test('real PostgreSQL engine: research RLS, owner reassignment, CAS, retry and account deletion isolation',async()=>{
 // Disposable WASM PostgreSQL. Real SQL/RLS, with a synthetic Supabase auth.uid shim.
 // This is not a claim that the hosted project has this migration or Auth configured.
 const db=new PGlite();
 try{
 await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth, public to authenticated, anon;
 grant execute on function auth.uid() to authenticated, anon;
 insert into auth.users values ('${first}'),('${second}');`);
 await db.exec(readFileSync('db/migrations/002_research_workspaces.sql','utf8'));
 const asUser=async(user:string,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);await db.exec('set role '+role);};
 const save=async(revision:number,id:string,document:unknown=empty)=>(await db.query<{revision:number;document:unknown}>('select * from public.save_research_workspace($1,$2,$3::jsonb)',[revision,id,JSON.stringify(document)])).rows;
 await asUser(first);
 const saved=await save(0,first);assert.equal(Number(saved[0].revision),1);
 assert.equal(Number((await save(0,first))[0].revision),1,'retry returns original committed result');
 assert.equal((await save(0,second)).length,0,'stale write cannot overwrite');
 assert.equal((await save(1,first,{saved:[],assignments:[],classes:[]})).length,0,'same mutation id with a changed document is refused');
 await assert.rejects(db.query('insert into public.research_workspaces(owner_id) values ($1)',[second]));
 await assert.rejects(db.query('update public.research_workspaces set owner_id=$1',[second]));
 await assert.rejects(save(1,second,{saved:[]}),'database rejects malformed document');
 assert.equal(Number((await db.query<{revision:number}>('select revision from public.research_workspaces')).rows[0].revision),1);
 await asUser(second);
 assert.equal((await db.query('select * from public.research_workspaces')).rows.length,0,'B cannot read A');
 assert.equal((await db.query('update public.research_workspaces set revision=20 where owner_id=$1 returning *',[first])).rows.length,0,'B cannot update A');
 assert.equal((await db.query('delete from public.research_workspaces where owner_id=$1 returning *',[first])).rows.length,0,'B cannot delete A');
 await save(0,second);assert.equal((await db.query('select * from public.research_workspaces')).rows.length,1,'B gets only B');
 await asUser('', 'anon');
 await assert.rejects(db.query('select * from public.research_workspaces'));
 await assert.rejects(save(0,first));
 await asUser('');await assert.rejects(save(0,first),'authenticated role without user cannot write');
 await db.exec('reset role');await db.query('delete from auth.users where id=$1',[first]);
 const remaining=await db.query<{owner_id:string}>('select owner_id from public.research_workspaces');assert.deepEqual(remaining.rows.map(r=>r.owner_id),[second]);
 const policies=await db.query("select policyname from pg_policies where tablename='research_workspaces'");assert.equal(policies.rows.length,4);
 }finally{await db.close();}
});
