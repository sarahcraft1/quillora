import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '../../../utils/supabase/server';
export async function GET(req:NextRequest){
 const origin=process.env.QUILLORA_PUBLIC_ORIGIN;
 if(!origin)return new Response('Account address is not configured.',{status:503});
 const code=req.nextUrl.searchParams.get('code');
 try{
  if(code&&code.length<=2048&&req.nextUrl.searchParams.getAll('code').length===1){const supabase=await createClient();const {error}=await supabase.auth.exchangeCodeForSession(code);
   if(!error)return NextResponse.redirect(new URL(req.nextUrl.searchParams.get('flow')==='recovery'?'/auth?flow=recovery':'/',origin),{headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
  }
 }catch{/* Expired, replayed, malformed or unavailable exchanges share a safe failure page. */}
 return NextResponse.redirect(new URL('/auth?error=expired',origin),{headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
}
