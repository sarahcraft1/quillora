import {test} from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';
import Home from '../app/home';
import type {Work} from '../lib/work';
const storageKey='quillora-work:supabase:synthetic:11111111-1111-4111-8111-111111111111';
const empty:Work={saved:[],assignments:[]};
async function mount(server:{work:Work;revision:number;last?:string;fail?:boolean;loseReply?:boolean;sessionChanged?:boolean},cache:string|null=null){
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/'}),originals=new Map<string,PropertyDescriptor|undefined>();let raw=cache,failCache=false;
 const legacy=JSON.stringify({saved:[],assignments:[{id:'old',name:'Unassigned legacy research',question:'',rubric:'',requirements:'',sources:[]}]});
 const storage={getItem:(key:string)=>key===storageKey?raw:key==='quillora-work'?legacy:null,setItem:(key:string,value:string)=>{if(key===storageKey){if(failCache)throw new DOMException('Full','QuotaExceededError');raw=value;}}};
 const fetcher=async(input:any,init?:any)=>{
  const url=String(input);
  if(url==='/api/canvas')return Response.json({storageKey,available:false,connected:false,institutions:[],snapshot:null});
  if(url==='/api/session')return Response.json({storageKey:server.sessionChanged?'other-user':storageKey});
  assert.equal(url,'/api/work');
  if(server.fail)return Response.json({error:'unavailable'},{status:503});
  if(init?.method==='PUT'){
   const body=JSON.parse(init.body);
   if(body.mutationId!==server.last){if(body.revision!==server.revision)return Response.json({error:'conflict'},{status:409});server.work=body.work;server.revision++;server.last=body.mutationId;}
   if(server.loseReply){server.loseReply=false;throw Error('Synthetic lost reply');}
  }
  return Response.json({storageKey,work:server.work,revision:server.revision});
 };
 for(const [key,value] of Object.entries({window:dom.window,self:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,React,IS_REACT_ACT_ENVIRONMENT:true,localStorage:storage,fetch:fetcher})){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});}
 const {createRoot}=await import('react-dom/client');const root=createRoot(dom.window.document.getElementById('root')!),container=dom.window.document.getElementById('root')!;
 await act(async()=>{root.render(React.createElement(Home,{storageKey,verifySession:true,cloud:true}));await new Promise(r=>setTimeout(r,15));});
 const click=async(name:string)=>{const buttons=Array.from(container.querySelectorAll('button')) as HTMLButtonElement[];const button=buttons.find(b=>b.textContent?.trim()===name)||buttons.find(b=>b.getAttribute('aria-label')===name);assert.ok(button,'Missing '+name);await act(async()=>button.click());};
 const create=async()=>{await click('New assignment');const input=container.querySelector<HTMLInputElement>('#assignment-name')!;await act(async()=>{Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value')!.set!.call(input,'Cloud assignment');input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));});await click('Create assignment');};
 return {container,click,create,storage,get raw(){return raw;},set failCache(value:boolean){failCache=value;},async close(){await act(async()=>root.unmount());dom.window.close();for(const [key,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}}};
}
test('account research starts from cloud, never adopts legacy data, and loads on a fresh browser',async()=>{
 const server={work:empty,revision:0};const app=await mount(server);
 try{assert.ok(!app.container.textContent!.includes('Unassigned legacy research'));await app.create();assert.equal(server.revision,1);assert.equal(server.work.assignments[0].name,'Cloud assignment');assert.equal(JSON.parse(app.raw!).assignments.length,1);assert.match(app.container.textContent!,/Saved to your account/);}finally{await app.close();}
 const fresh=await mount(server);try{assert.match(fresh.container.textContent!,/Cloud assignment/);assert.equal(fresh.raw,null,'hydration never overwrites a local cache');}finally{await fresh.close();}
});
test('a lost cloud-save response retries the same mutation without duplicate writes',async()=>{
 const server={work:empty,revision:0,loseReply:true};const app=await mount(server);
 try{await app.create();assert.equal(server.revision,1);assert.equal(app.raw,null);assert.match(app.container.textContent!,/Export attempted changes/);await app.click('Cancel assignment');await app.click('Retry save');assert.equal(server.revision,1);assert.equal(JSON.parse(app.raw!).assignments.length,1);assert.match(app.container.textContent!,/Saved to your account/);}finally{await app.close();}
});
test('cloud conflict preserves remote work and local bytes; confirmed cloud saves survive cache quota failure',async()=>{
 const server={work:empty,revision:0};const app=await mount(server,JSON.stringify(empty));
 try{server.revision=1;const before=app.raw;await app.create();assert.equal(app.raw,before);assert.equal(server.work.assignments.length,0);assert.match(app.container.textContent!,/Cloud work changed/);}finally{await app.close();}
 const next={work:empty,revision:0};const full=await mount(next);
 try{full.failCache=true;await full.create();assert.equal(next.revision,1);assert.equal(full.raw,null);assert.match(full.container.textContent!,/Saved to your account, but the browser recovery copy/);assert.ok(!full.container.textContent!.includes('Export attempted changes'));}finally{await full.close();}
});
test('failed initial cloud read blocks edits and retains the cached research',async()=>{
 const raw=JSON.stringify(empty),app=await mount({work:empty,revision:0,fail:true},raw);
 try{assert.equal(app.raw,raw);await app.click('New assignment');assert.equal(app.container.querySelector('[role="dialog"]'),null);assert.equal(app.raw,raw);assert.match(app.container.textContent!,/Nothing was overwritten/);}finally{await app.close();}
});


test('a changed account session refuses the write and keeps an explicit attempted-change export',async()=>{
 const server={work:empty,revision:0,sessionChanged:false};const app=await mount(server);
 try{server.sessionChanged=true;await app.create();assert.equal(server.revision,0);assert.equal(app.raw,null);assert.match(app.container.textContent!,/account session changed/);assert.match(app.container.textContent!,/Export attempted changes/);assert.equal(app.container.querySelector('.shell'),null);}finally{await app.close();}
});
