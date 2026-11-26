/** Per-request nonce; never reuse cached authenticated HTML across users. */
export function securityHeaders(env:Record<string,string|undefined>,supabaseUrl?:string){
 const production=env.NODE_ENV==='production';
 const nonce=btoa(crypto.randomUUID());
 const connect=["'self'"];
 if(supabaseUrl){const url=new URL(supabaseUrl);connect.push(url.origin);}
 if(!production)connect.push('ws://localhost:*','ws://127.0.0.1:*');
 const csp=["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${production?'':" 'unsafe-eval'"}`,"style-src 'self' 'unsafe-inline'","img-src 'self' data: blob:","font-src 'self' data:",`connect-src ${connect.join(' ')}`,"frame-ancestors 'none'","object-src 'none'","base-uri 'self'","form-action 'self'"].join('; ');
 return {nonce,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()','Content-Security-Policy':csp,...(production?{'Strict-Transport-Security':'max-age=31536000'}:{})}};
}
