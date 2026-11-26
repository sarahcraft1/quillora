import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import path from 'node:path';
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const matches=[];let sourceCount=0,clientCount=0;
function scan(file,client=false){
 let text;try{const bytes=readFileSync(file);if(bytes.includes(0)||bytes.length>20000000)return;text=bytes.toString('utf8');if(client)clientCount++;else sourceCount++;}catch{return;}
 for(const [kind,pattern] of [['private-key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],['supabase-privileged-key',/sb_secret_[A-Za-z0-9_-]{20,}/g],['provider-secret',/sk-(?:proj-)?[A-Za-z0-9_-]{30,}/g]]){
  for(const hit of text.matchAll(pattern))matches.push({file,kind,client,line:text.slice(0,hit.index).split('\n').length});
 }
 for(const token of text.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g)){
  try{const claims=JSON.parse(Buffer.from(token[0].split('.')[1],'base64url').toString('utf8'));if(claims.role==='service_role')matches.push({file,kind:'service-role-jwt',client});}catch{}
 }
}
files.forEach(file=>scan(file));
function walk(dir){try{for(const entry of readdirSync(dir)){const file=path.join(dir,entry);if(statSync(file).isDirectory())walk(file);else if(file.endsWith('.js'))scan(file,true);}}catch{}}
walk('.next/static');
if(sourceCount<20)throw Error('Source inventory did not scan enough files.');
const result={scannedSourceFiles:sourceCount,scannedClientFiles:clientCount,trackedEnvironmentFiles:files.filter(p=>/(^|\/)\.env(?:\.|$)/.test(p)&&p!=='.env.example'),privilegedSecretMatches:matches,scope:'Current eligible source and existing browser JS build only; no full history or remote/provider secret inventory claim.'};
console.log(JSON.stringify(result,null,2));if(result.trackedEnvironmentFiles.length||matches.length)process.exitCode=1;
