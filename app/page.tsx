import {headers} from 'next/headers';
import Home from './home';
import {verifiedUser} from '../utils/supabase/server';
import {supabaseConfig,supabaseStorageKey} from '../utils/supabase/config';
import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function Page(){if(process.env.QUILLORA_AUTH_MODE==='supabase'){const {user}=await verifiedUser();if(!user)redirect('/auth');const key=supabaseStorageKey(supabaseConfig().url,user.id);return <Home key={key} storageKey={key} verifySession cloud/>;}const key=(await headers()).get('x-quillora-storage-key');if(!key)return <p>Private access could not be verified. Please reopen your invitation link.</p>;return <Home key={key} storageKey={key} verifySession/>;}
