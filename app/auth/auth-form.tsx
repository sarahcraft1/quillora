'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Feather} from 'lucide-react';
import {announceAccountChange} from '../../lib/account-events';
import {createClient} from '../../utils/supabase/client';
type Mode='login'|'signup'|'recover'|'password';
export default function AuthForm({signedIn,cacheKey}:{signedIn:boolean;cacheKey?:string}){
 const [confirmClear,setConfirmClear]=useState(false);
 const [mode,setMode]=useState<Mode>('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);
 useEffect(()=>{if(new URLSearchParams(window.location.search).get('flow')==='recovery')setMode('password');if(new URLSearchParams(window.location.search).has('error')){setFailed(true);setMessage('That sign-in link is invalid or expired. Request a new one.');}},[]);
 function switchMode(next:Mode){setMode(next);setPassword('');setMessage('');setFailed(false);}
 async function submit(e:React.FormEvent){
  e.preventDefault();if(busy)return;setBusy(true);setMessage('');setFailed(false);
  try{
   const supabase=createClient(),redirectTo=window.location.origin+'/auth/callback';
   if(mode==='login'){
    const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
    if(error)throw Error('Sign-in failed. Check your email/password and confirm your email if requested.');
    announceAccountChange();window.location.assign('/');return;
   }
   if(mode==='signup'){
    const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:redirectTo}});
    if(error)throw Error('Account creation could not be completed. Try later or contact the organizer.');
    if(data.session){announceAccountChange();window.location.assign('/');return;}
    setMessage('Check your email to confirm your account. Email delivery depends on the project mail configuration.');
   }else if(mode==='recover'){
    const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:redirectTo+'?flow=recovery'});
    if(error)throw Error('Recovery email could not be requested. Try again later.');
    setMessage('If this address has an account, a recovery link will arrive shortly.');
   }else{
    const {error}=await supabase.auth.updateUser({password});
    if(error)throw Error('Password could not be updated. Request a fresh recovery link.');
    setMessage('Password updated. You can return to your research.');
   }
   setPassword('');
  }catch(error){setFailed(true);setMessage(error instanceof Error?error.message:'Account request failed. Try again.');}
  finally{setBusy(false);}
 }
 async function signOut(){
  setBusy(true);setMessage('');
  try{const {error}=await createClient().auth.signOut({scope:'local'});if(error)throw error;announceAccountChange();window.location.assign('/auth');}
  catch{setFailed(true);setMessage('Sign-out could not be confirmed. Try again.');setBusy(false);}
 }
 return <main className="account-page"><section className="modal account-card" aria-labelledby="account-title"><div className="eyebrow"><Feather size={20}/> QUILLORA <small className="beta-label">Beta</small></div><h1 id="account-title">{signedIn&&mode!=='password'?'Your account.':mode==='signup'?'A place for your research.':mode==='recover'?'Find your way back.':mode==='password'?'Choose a new password.':'Welcome to your desk.'}</h1>
 <p>Assignments, sources, notes and requirements stay with your account. Import earlier browser work from a backup only when it belongs to you.</p>
 {message&&<p role={failed?'alert':'status'} className="notice">{message}</p>}
 {signedIn&&mode!=='password'?<div className="account-actions"><Link className="outline" href="/">Back to my desk</Link><button className="outline" disabled={busy} onClick={()=>switchMode('recover')}>Send password recovery email</button><button className="primary" disabled={busy} onClick={signOut}>Sign out on this device</button><p className="muted">Signing out keeps this account’s browser cache. Use separate browser profiles on shared devices. Quick Notes and appearance preferences are saved only in this browser.</p>{cacheKey&&<><button className="text-button" disabled={busy} onClick={()=>setConfirmClear(true)}>Remove browser research copy</button>{confirmClear&&<div role="group" aria-label="Remove browser research copy"><p>Remove this account’s research recovery copy from this browser? Your cloud research, Quick Notes and appearance preferences are unchanged. Keep a file backup if you need the older browser copy.</p><button className="outline" onClick={()=>{try{localStorage.removeItem(cacheKey);setFailed(false);setMessage('Browser research copy removed. Cloud research, Quick Notes and appearance preferences are unchanged.');setConfirmClear(false);}catch{setFailed(true);setMessage('The browser copy could not be removed. Nothing was changed.');}}}>Confirm remove browser research copy</button><button className="text-button" onClick={()=>setConfirmClear(false)}>Keep browser copy</button></div>}</>}{mode==='recover'&&<form onSubmit={submit}><label htmlFor="account-email">Account email<input id="account-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label><button className="outline" disabled={busy}>Send recovery link</button></form>}</div>:
 <><form onSubmit={submit}>
 {mode!=='password'&&<label htmlFor="account-email">Email<input id="account-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>}
 {mode!=='recover'&&<label htmlFor="account-password">Password<input id="account-password" type="password" autoComplete={mode==='login'?'current-password':'new-password'} required minLength={mode==='login'?1:12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
 {(mode==='signup'||mode==='password')&&<p className="muted">Use at least 12 characters.</p>}
 <button className="primary" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in':mode==='signup'?'Create account':mode==='recover'?'Send recovery link':'Save new password'}</button>
 </form><div className="account-actions">{mode!=='login'&&<button className="text-button" disabled={busy} onClick={()=>switchMode('login')}>Back to sign in</button>}{mode==='login'&&<><button className="text-button" disabled={busy} onClick={()=>switchMode('signup')}>Create an account</button><button className="text-button" disabled={busy} onClick={()=>switchMode('recover')}>Forgot password?</button></>}{signedIn&&<Link href="/">Back to my desk</Link>}</div></>}
 </section></main>;
}
