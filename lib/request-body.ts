export class RequestInputError extends Error{constructor(public status:number){super('Invalid research request.');}}
export async function readResearchBody(req:Request,maxBytes:number,timeoutMs=15000){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))throw new RequestInputError(415);
 const declared=Number(req.headers.get('content-length')||0);
 if(!Number.isFinite(declared)||declared<0)throw new RequestInputError(400);
 if(declared>maxBytes)throw new RequestInputError(413);
 const reader=req.body?.getReader();if(!reader)throw new RequestInputError(400);
 const chunks:Uint8Array[]=[];let length=0;
 let timer:ReturnType<typeof setTimeout>;
 const deadline=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new RequestInputError(408)),timeoutMs);});
 async function read(){
  for(;;){const part=await reader.read();if(part.done)break;length+=part.value.byteLength;if(length>maxBytes)throw new RequestInputError(413);chunks.push(part.value);}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
 }
 try{return await Promise.race([read(),deadline]);}
 catch(error){void reader.cancel().catch(()=>{});if(error instanceof RequestInputError)throw error;throw new RequestInputError(400);}
 finally{clearTimeout(timer!);reader.releaseLock();}
}
