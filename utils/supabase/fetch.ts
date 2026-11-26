/** Bound provider calls; never log auth requests, cookies, URLs or response bodies. */
export const providerFetch:typeof fetch=(input,init)=>{
 const deadline=AbortSignal.timeout(15000);
 return fetch(input,{...init,signal:init?.signal?AbortSignal.any([init.signal,deadline]):deadline});
};
