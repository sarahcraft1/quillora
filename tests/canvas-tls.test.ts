import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {rootCertificates} from 'node:tls';
import {createCanvasPool} from '../lib/canvas/postgres';

test('Canvas pool loads an explicit trusted CA without weakening TLS',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'quillora-tls-'));
 try{
  const path=join(dir,'root CA.pem');writeFileSync(path,rootCertificates[0]);
  const url=new URL('postgresql://runtime:synthetic@pooler.example.invalid/postgres');
  url.searchParams.set('sslmode','verify-full');url.searchParams.set('sslrootcert',path);
  const pool=createCanvasPool(url.href);
  try{assert.deepEqual(pool.options.ssl,{rejectUnauthorized:true,ca:rootCertificates[0]});assert.equal(pool.options.host,'pooler.example.invalid');}finally{await pool.end();}
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('Canvas TLS fails closed on insecure, unsupported, duplicate or unreadable URL settings',()=>{
 for(const query of ['sslmode=disable','sslmode=prefer','sslmode=require','sslmode=verify-ca','ssl=false','sslrootcert=system','sslrootcert=missing.pem','sslmode=verify-full&sslmode=disable','options=-c%20row_security%3Doff']){
  assert.throws(()=>createCanvasPool('postgresql://runtime:synthetic@pooler.example.invalid/postgres?'+query),{code:'setup_required'});
 }
});

test('Canvas defaults verify remote TLS and explicit verify-full also protects development loopback',async()=>{
 for(const [url,production,expected] of [
  ['postgresql://runtime@pooler.example.invalid/postgres',false,{rejectUnauthorized:true}],
  ['postgresql://runtime@localhost/postgres?sslmode=verify-full',false,{rejectUnauthorized:true}],
  ['postgresql://runtime@localhost/postgres',true,{rejectUnauthorized:true}],
  ['postgresql://runtime@localhost/postgres',false,false],
 ] as const){const pool=createCanvasPool(url,production);try{assert.deepEqual(pool.options.ssl,expected);}finally{await pool.end();}}
});
