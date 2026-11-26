export const ACCOUNT_SESSION_EVENT='quillora-account-session-changed';
/** Only a revalidation hint; this event never establishes identity or grants access. */
export function announceAccountChange(){
 if(typeof BroadcastChannel==='undefined')return;
 const channel=new BroadcastChannel(ACCOUNT_SESSION_EVENT);
 channel.postMessage({changed:true});channel.close();
}
export function watchAccountChanges(revalidate:()=>void){
 if(typeof BroadcastChannel==='undefined')return()=>{};
 const channel=new BroadcastChannel(ACCOUNT_SESSION_EVENT);
 channel.onmessage=()=>revalidate();
 return()=>channel.close();
}
