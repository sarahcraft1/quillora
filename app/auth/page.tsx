import {redirect} from 'next/navigation';
import {verifiedUser} from '../../utils/supabase/server';
import {supabaseConfig,supabaseStorageKey} from '../../utils/supabase/config';
import AuthForm from './auth-form';
export const dynamic='force-dynamic';
export default async function AuthPage(){
 if(process.env.QUILLORA_AUTH_MODE!=='supabase')redirect('/');
 const {user}=await verifiedUser();
 return <AuthForm signedIn={!!user} cacheKey={user?supabaseStorageKey(supabaseConfig().url,user.id):undefined}/>;
}
