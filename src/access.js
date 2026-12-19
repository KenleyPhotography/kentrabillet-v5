import {seal} from './v9-codes.js';
export async function generateWithAccess(db,env,owner,input,design){
 if(!/^[a-f0-9]{64}$/i.test(env.TICKET_ACCESS_SECRET||'')) throw new Error('Missing ticket access configuration');
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',enc.encode(env.TICKET_ACCESS_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const prefix=input.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,5).padEnd(4,'X');
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const codes=new Set();
 while(codes.size<input.quantity){
  const chars=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>alphabet[b&31]).join('');
  codes.add(prefix+'-'+chars.match(/.{4}/g).join('-'));
 }
 const access=[...codes];
 const hashes=await Promise.all(access.map(async c=>Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(c))),b=>b.toString(16).padStart(2,'0')).join('')));
 const result=await db.rpc('kb_generate_access_v9',{p_owner:owner,p_name:input.name,p_quantity:input.quantity,p_price:input.price,p_design:design,p_hashes:hashes,p_encrypted:await Promise.all(access.map((c,i)=>seal(env,c,hashes[i])))});
 if(result.error) throw new Error('Ticket generation failed');
 return {...result.data,access_codes:result.data.codes.map((ticket_code,i)=>({ticket_code,access_code:access[i]}))};
}
