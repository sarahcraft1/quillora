import {test} from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {JSDOM} from 'jsdom';
import AuthForm from '../app/auth/auth-form';

test('account recovery-copy removal requires confirmation and preserves other private stores',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/auth'}),originals=new Map<string,PropertyDescriptor|undefined>();
 const key='quillora-work:supabase:synthetic:owner',storage=dom.window.localStorage;
 const preserved=[key+':quick-notes',key+':preferences','quillora-work:supabase:synthetic:other'];
 storage.setItem(key,'recovery bytes');for(const name of preserved)storage.setItem(name,'preserved bytes');
 for(const [name,value] of Object.entries({window:dom.window,self:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,localStorage:storage,React,IS_REACT_ACT_ENVIRONMENT:true})){originals.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});}
 const {createRoot}=await import('react-dom/client'),container=dom.window.document.getElementById('root')!,root=createRoot(container);
 const click=async(name:string)=>{const button=Array.from(container.querySelectorAll('button')).find(b=>b.textContent===name);assert.ok(button,name);await act(async()=>button.click());};
 try{
  await act(async()=>root.render(React.createElement(AuthForm,{signedIn:true,cacheKey:key})));
  await click('Remove browser research copy');assert.equal(storage.getItem(key),'recovery bytes');
  await click('Keep browser copy');assert.equal(storage.getItem(key),'recovery bytes');assert.equal(container.querySelector('[role="group"]'),null);
  await click('Remove browser research copy');await click('Confirm remove browser research copy');
  assert.equal(storage.getItem(key),null);for(const name of preserved)assert.equal(storage.getItem(name),'preserved bytes');
  assert.match(container.querySelector('[role="status"]')!.textContent!,/Browser research copy removed/);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const [name,value] of originals){if(value)Object.defineProperty(globalThis,name,value);else Reflect.deleteProperty(globalThis,name);}}
});

