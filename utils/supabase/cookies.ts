// Browser SDK must read these cookies to refresh sessions; do not falsely label them HttpOnly.
// Restrictive CSP and HTTPS are required. Provider session expiry is a separate setting.
export function accountCookieOptions(secure:boolean){return {path:'/',sameSite:'lax' as const,secure,maxAge:7*24*60*60};}
