import path from 'node:path';
export default {poweredByHeader:false,logging:{incomingRequests:false,fetches:{fullUrl:false}},serverExternalPackages:['pdf-parse','@napi-rs/canvas'],outputFileTracingRoot:path.resolve('.'),distDir:process.env.NODE_ENV==='development'?'.next-dev':'.next'};
