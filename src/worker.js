import {codesV9} from './v9-codes.js';
const SESSION_TTL = 30 * 24 * 60 * 60;
import { publicPolls, ownerPolls } from './polls.js';
import { publicFeedbackSettings, ownerFeedbackSettings } from './feedback-settings.js';
import { submitFeedback, feedbackInbox, updateFeedback } from './feedback.js';
import {accountPublic,changePassword} from './account-v81.js';
import {codes81} from './codes-v81.js';
import {publicPurchase,ownerPurchase} from './purchases.js';
import { marketplaceEvents } from './marketplace.js';
import { paymentMethods, publicPaymentMethods } from './payments.js';
import { scannerAdmin, scannerToken } from './scanner.js';
import { generateWithAccess } from './access.js';
import { getSupabase } from './supabase.js';

const encoder = new TextEncoder();

export const hash = async value =>
    Array.from(
        new Uint8Array(
            await crypto.subtle.digest(
                'SHA-256',
                encoder.encode(value)
            )
        ),
        x => x.toString(16).padStart(2, '0')
    ).join('');

export function validateBatch(body) {
    if (
        typeof body.name !== 'string' ||
        body.name.trim().length < 3 ||
        body.name.trim().length > 120 ||
        !Number.isInteger(body.quantity) ||
        body.quantity < 1 ||
        body.quantity > 1000 ||
        !Number.isSafeInteger(body.price) ||
        body.price < 0 ||
        body.price > 100000000
    ) {
        throw new Error(
            'Verifiez le nom, la quantite (1 a 1000) et le prix.'
        );
    }

    return {
        ...body,
        name: body.name.trim()
    };
}

function check(result) {
    if (result.error) {
        throw new Error(
            result.error.code || 'DATABASE_ERROR'
        );
    }
    return result.data;
}

function json(data, status = 200, headers = {}) {
    return Response.json(data, {
        status,
        headers: {
            'Cache-Control': 'no-store',
            ...headers
        }
    });
}

function cookie(token, request, age) {
    const secure =
        new URL(request.url).protocol === 'https:'
            ? '; Secure'
            : '';

    return `kb_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure}`;
}

async function api(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const now = Math.floor(Date.now() / 1000);

    const missing=['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','REGISTRATION_ACCESS_CODE'].filter(k=>!env[k]);
    if(missing.length){console.error('Missing bindings:',missing.join(','));return json({error:'Configuration serveur incomplete.'},503);}
    if(path==='/api/health') return json({ok:true});
    const db = getSupabase(env);

    if (!['GET', 'POST'].includes(request.method)) {
        return json({ error: 'Methode refusee.' }, 405);
    }

    if (
        request.method === 'POST' &&
        request.headers.get('Origin') !== url.origin
    ) {
        return json({ error: 'Origine refusee.' }, 403);
    }

    let body = {};

    if (request.method === 'POST') {
        if (
            !request.headers
                .get('content-type')
                ?.startsWith('application/json')
        ) {
            return json({ error: 'JSON requis.' }, 415);
        }

        const raw = await request.text();

        if (encoder.encode(raw).length > (['/api/studio/generate','/api/drafts/save','/api/v6/poster'].includes(path) ? 12000000 : 8192)) {
            return json({
                error: 'Requete trop volumineuse.'
            }, 413);
        }

        try {
            body = JSON.parse(raw);
        } catch {
            return json({ error: 'JSON invalide.' }, 400);
        }

        if (
            !body ||
            typeof body !== 'object' ||
            Array.isArray(body)
        ) {
            return json({ error: 'Requete invalide.' }, 400);
        }
    }

    if (['/api/login','/api/register'].includes(path) && request.method==='POST') {
        const ip=await hash((request.headers.get('CF-Connecting-IP')||'local')+path);
        if(check(await db.rpc('record_login_attempt',{p_ip:ip,p_now:now}))>5) return json({error:'Trop de tentatives.'},429);
        if(typeof body.password!=='string'||body.password.length<8||body.password.length>128) return json({error:'Mot de passe invalide.'},400);
        if(path==='/api/register') {
            if(typeof body.access!=='string'||await hash(body.access.trim())!==await hash(env.REGISTRATION_ACCESS_CODE.trim())) return json({error:'Code d’accès incorrect.'},403);
            const username=String(body.username||'').trim().toLowerCase(), email=String(body.email||'').trim().toLowerCase(), full_name=String(body.name||'').trim(),phone=String(body.phone||'').trim();
            if(!/^[a-z0-9_.-]{3,40}$/.test(username)||!email.includes('@')||email.length>254||!full_name||full_name.length>120||phone.length>40) return json({error:'Profil invalide.'},400);
            const created=await db.auth.admin.createUser({email,password:body.password,email_confirm:true});
            if(created.error) return json({error:'Inscription impossible.'},400);
            const id=created.data.user.id;
            const result=await db.from('kb_profiles').insert({id,username,email,full_name,phone,can_create:true});
            if(result.error){await db.auth.admin.deleteUser(id);return json({error:'Profil indisponible.'},409);}
            // Access-code gated account; email ownership is not verified.
            return json({ok:true,message:'Compte créé. Vous pouvez vous connecter.'},201);
        }
        const login=String(body.login||'').trim().toLowerCase();
        const profile=check(await db.from('kb_profiles').select('id,email,active').eq(login.includes('@')?'email':'username',login).maybeSingle());
        if(!profile?.active) return json({error:'Identifiants incorrects ou compte suspendu.'},401);
        const auth=await db.auth.signInWithPassword({email:profile.email,password:body.password});
        if(auth.error||auth.data.user?.id!==profile.id) return json({error:'Identifiants incorrects ou adresse non confirmée.'},401);
        // Use a fresh service client: signInWithPassword changes the auth client session.
        const service=getSupabase(env),token=crypto.randomUUID()+crypto.randomUUID();
        check(await service.from('sessions').insert({token_hash:await hash(token),expires_at:now+SESSION_TTL,owner_id:profile.id}));
        return json({ok:true},200,{'Set-Cookie':cookie(token,request,SESSION_TTL)});
    }
    const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
    const limited=async()=>check(await db.rpc('record_login_attempt',{p_ip:await hash((request.headers.get('CF-Connecting-IP')||'local')+path),p_now:now}))>5;
    if(path==='/api/public/event' && request.method==='GET'){
 const id=url.searchParams.get('id'); if(!uuid(id))return json({error:'Evenement invalide'},400);
 const e=check(await db.from('events').select('id,name,description,venue,event_date,poster_url,kb_profiles!inner(active)').eq('id',id).eq('is_public',true).eq('kb_profiles.active',true).maybeSingle());
 if(!e)return json({error:'Evenement indisponible'},404); delete e.kb_profiles; return json({event:e});
 }
 if(path==='/api/public/claim' && request.method==='POST'){
 if(!uuid(body.id)||typeof body.code!=='string'||! /^[A-Z]{4,5}(?:-[A-Z2-9]{4}){4}$/.test(body.code))return json({error:'Code invalide'},400);
 if(!/^[a-f0-9]{64}$/i.test(env.TICKET_ACCESS_SECRET||''))return json({error:'Configuration incomplete'},503);
 if(await limited())return json({error:'Trop de tentatives'},429);
 const key=await crypto.subtle.importKey('raw',encoder.encode(env.TICKET_ACCESS_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const h=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(body.code))),b=>b.toString(16).padStart(2,'0')).join('');
 const e=check(await db.from('events').select('name,design').eq('id',body.id).eq('is_public',true).maybeSingle()); if(!e)return json({error:'Evenement indisponible'},404);
 const r=check(await db.rpc('kb_claim_ticket',{p_event:body.id,p_hash:h})); if(!r)return json({error:'Code indisponible'},409);
 const t=check(await db.from('tickets').select('code,price').eq('code',r.ticket_code).single()); return json({ticket:{...t,name:e.name},design:e.design,payment_verified:false});
 }
 if(path.startsWith('/api/agent/')){
 const sc=(t,age)=>`kb_scanner=${t}; HttpOnly; SameSite=Strict; Path=/api/agent/; Max-Age=${age}${url.protocol==='https:'?'; Secure':''}`;
 if(path==='/api/agent/login'&&request.method==='POST'){
 if(await limited())return json({error:'Trop de tentatives'},429);
 const username=String(body.username||'').trim().toLowerCase(); if(!/^[a-z0-9_.-]{3,40}$/.test(username)||typeof body.password!=='string'||body.password.length>128)return json({error:'Identifiants invalides'},401);
 const a=check(await db.from('kb_scanner_agents').select('id,auth_user_id,active').eq('username',username).maybeSingle()); if(!a?.active)return json({error:'Identifiants invalides'},401);
 const u=await db.auth.admin.getUserById(a.auth_user_id); if(u.error)return json({error:'Identifiants invalides'},401);
 const auth=await db.auth.signInWithPassword({email:u.data.user.email,password:body.password}); if(auth.error||auth.data.user?.id!==a.auth_user_id)return json({error:'Identifiants invalides'},401);
 const service=getSupabase(env),token=scannerToken(); const ok=check(await service.rpc('kb_scanner_connect',{p_agent:a.id,p_hash:await hash(token),p_device:(request.headers.get('User-Agent')||'').slice(0,200)}));
 return ok?json({ok:true},200,{'Set-Cookie':sc(token,28800)}):json({error:'Limite de trois sessions ou compte suspendu'},409);
 }
 const token=request.headers.get('Cookie')?.match(/(?:^|;\s*)kb_scanner=([^;]+)/)?.[1]; if(!token)return json({error:'Connexion requise'},401); const h=await hash(token);
 const session=check(await db.from('kb_scanner_sessions').select('agent_id,kb_scanner_agents!inner(username,active,kb_profiles!inner(active))').eq('token_hash',h).gt('expires_at',now).eq('kb_scanner_agents.active',true).eq('kb_scanner_agents.kb_profiles.active',true).maybeSingle()); if(!session)return json({error:'Session expiree'},401);
 if(path==='/api/agent/logout'&&request.method==='POST'){check(await db.from('kb_scanner_sessions').delete().eq('token_hash',h));return json({ok:true},200,{'Set-Cookie':sc('',0)});}
 if(path==='/api/agent/me'&&request.method==='GET'){check(await db.from('kb_scanner_sessions').update({last_seen:new Date().toISOString()}).eq('token_hash',h));return json({username:session.kb_scanner_agents.username});}
 if(path==='/api/agent/stats'&&request.method==='GET'){const count=async(table,reason)=>{let q=db.from(table).select('id',{count:'exact',head:true}).eq('agent_id',session.agent_id);if(reason)q=q.eq('reason',reason);const r=await q;check(r);return r.count;};const [valid,invalid,used,unsold]=await Promise.all([count('kb_scanner_activity'),...['invalid','used','unsold'].map(x=>count('kb_scan_refusals',x))]);return json({valid,invalid,used,unsold,total:valid+invalid+used+unsold});}
 if(path==='/api/agent/entry'&&request.method==='POST'){const r=check(await db.rpc('kb_scan_v9',{p_hash:h,p_code:typeof body.code==='string'&&/^KB-[A-F0-9]{32}$/.test(body.code)?body.code:''}));return r==='valid'?json({ok:true}):json({error:({used:'Billet déjà utilisé',unsold:'Billet non vendu',invalid:'Billet invalide ou non autorisé',session:'Session expirée'})[r]||'Billet refusé'},r==='session'?401:409);}
 return json({error:'Ressource introuvable'},404);
 }
    if(path==='/api/public/payment-methods' && request.method==='GET'){
        const id=url.searchParams.get('id');
        if(!uuid(id)) return json({error:'Evenement invalide'},400);
        return json({methods:await publicPaymentMethods(db,id)});
    }
    if(path==='/api/public/events' && request.method==='GET'){
        return json({events:await marketplaceEvents(db)});
    }
    if(path.startsWith('/api/public/purchase')) { if(request.method==='POST' && await limited()) return json({error:'Trop de tentatives'},429); return publicPurchase(db,env,path,request.method,body,url,json); }
    if (['/api/account/forgot','/api/account/forgot-reset'].includes(path) && request.method==='POST'){if(await limited())return json({error:'Trop de tentatives'},429);return accountPublic(db,env,path,body,json);}
        if(path==='/api/public/feedback' && request.method==='POST'){
        if(await limited())
            return json({error:'Trop de demandes'},429);

        const result=await submitFeedback(db,body);
        return json(result,result.error?400:201);
    }
    if(path==='/api/public/feedback-settings' && request.method==='GET'){
        const result=await publicFeedbackSettings(db,url.searchParams.get('id'));
        return json(result,result.error?404:200);
    }
    if(path==='/api/public/polls'){
        if(request.method==='POST' && await limited())
            return json({error:'Trop de demandes'},429);

        const result=await publicPolls(
            db,url,request.method,body
        );

        return json(result,result.error?400:200);
    }
// VERIFICATION DE SESSION

    const token = request.headers
        .get('Cookie')
        ?.match(/(?:^|;\s*)kb_session=([^;]+)/)?.[1];

    if (!token) {
        return json({
            error: 'Connectez-vous à votre espace.'
        }, 401);
    }

    const tokenHash = await hash(token);

    const session = check(
        await db
            .from('sessions')
            .select('expires_at,owner_id')
            .eq('token_hash', tokenHash)
            .gt('expires_at', now)
            .maybeSingle()
    );

    if (!session?.owner_id) {
        return json({
            error: 'Connectez-vous à votre espace.'
        }, 401);
    }

    const owner=session.owner_id;
    const profile=check(await db.from('kb_profiles').select('full_name,active,can_create').eq('id',owner).maybeSingle());
    if(!profile?.active) return json({error:'Compte suspendu.'},401);
    if(['/api/tickets','/api/studio/generate','/api/drafts/save'].includes(path)&&!profile.can_create) return json({error:'Création non autorisée.'},403);
    if(path==='/api/drafts'&&request.method==='GET') return json({drafts:check(await db.from('kb_drafts').select('id,name,price,design').eq('owner_id',owner).order('updated_at',{ascending:false}).limit(30))});
    if(path==='/api/drafts/save'&&request.method==='POST'){
      if(typeof body.name!=='string'||body.name.length>120||!body.design||!Number.isSafeInteger(body.price)||body.price<0) return json({error:'Brouillon invalide.'},400);
      return json({draft:check(await db.from('kb_drafts').insert({owner_id:owner,name:body.name,design:body.design,price:body.price}).select('id').single())});
    }
    if(path==='/api/payment-methods'){
        const result=await paymentMethods(db,owner,request.method,body);
        return json(result,result.error?400:200);
    }
    if(path.startsWith('/api/purchases')) return ownerPurchase(db,env,owner,path,request.method,body,json);
    if(path==='/api/account/change'&&request.method==='POST'){if(await limited())return json({error:'Trop de tentatives'},429);return changePassword(db,env,owner,body,json);}
    if(path==='/api/codes-v9')return codesV9(db,env,owner,request.method,body,url,json);
    if(path==='/api/codes81')return codes81(db,env,owner,request.method,body,url,json);
        if(path==='/api/feedback' && request.method==='GET'){
        return json({messages:await feedbackInbox(db,owner)});
    }

    if(path==='/api/feedback' && request.method==='POST'){
        const result=await updateFeedback(db,owner,body);
        return json(result,result.error?400:200);
    }
    if(path==='/api/feedback-settings'){
        const result=await ownerFeedbackSettings(db,owner,request.method,body);
        return json(result,result.error?400:200);
    }
    if(path==='/api/polls'){
        const result=await ownerPolls(
            db,owner,request.method,body
        );

        return json(result,result.error?400:200);
    }
    if(path==='/api/session/renew' && request.method==='POST'){

        const renewed=check(await db.from('sessions')
            .update({expires_at:now+SESSION_TTL})
            .eq('token_hash',tokenHash)
            .eq('owner_id',owner)
            .gt('expires_at',now)
            .select('owner_id')
            .maybeSingle());

        if(!renewed){
            return json({error:'Session invalide'},401);
        }

        return json(
            {ok:true},
            200,
            {'Set-Cookie':cookie(token,request,SESSION_TTL)}
        );
    }
    // KENTRA TICKET VERIFICATION
    if(path === '/api/tickets/verify' && request.method === 'POST') {

        const code = String(body.code || '').trim().toUpperCase();

        if(!/^KB-[A-F0-9]{32}$/.test(code)){
            return json({error:'Code de billet invalide.'},400);
        }

        const ticket = check(await db.from('tickets')
            .select(`
                code,
                price,
                status,
                created_at,
                sold_at,
                used_at,
                customer_name,
                customer_phone,
                events!inner(name,owner_id)
            `)
            .eq('code',code)
            .eq('events.owner_id',owner)
            .maybeSingle());

        if(!ticket){
            return json({
                error:'Billet introuvable ou non autorisé.'
            },404);
        }

        let scanner = null;

        if(ticket.status === 'used'){
            const activity = await db.from('kb_scanner_activity')
                .select('created_at,kb_scanner_agents(username,full_name)')
                .eq('ticket_code',code)
                .order('created_at',{ascending:true})
                .limit(1)
                .maybeSingle();

            if(!activity.error){
                scanner = activity.data?.kb_scanner_agents?.full_name
                    || activity.data?.kb_scanner_agents?.username
                    || null;
            }
        }

        return json({
            ticket:{
                code:ticket.code,
                event:ticket.events.name,
                status:ticket.status,
                price:ticket.price,
                customer:ticket.customer_name,
                phone:ticket.customer_phone,
                created_at:ticket.created_at,
                sold_at:ticket.sold_at,
                used_at:ticket.used_at,
                scanner
            }
        });
    }

// DECONNEXION

    if (
        path === '/api/logout' &&
        request.method === 'POST'
    ) {
        check(
            await db
                .from('sessions')
                .delete()
                .eq('token_hash', tokenHash)
        );

        return json(
            { ok: true },
            200,
            {
                'Set-Cookie': cookie('', request, 0)
            }
        );
    }

    // DASHBOARD

    if (
        path === '/api/dashboard' &&
        request.method === 'GET'
    ) {
        const results = await Promise.all([
            db.rpc('kb_stats',{p_owner:owner}),

            db
                .from('tickets')
                .select(`
                    code,
                    price,
                    status,
                    created_at,
                    events!inner(name,owner_id)
                `)
                .eq('events.owner_id',owner).order('created_at', {
                    ascending: false
                })
                .order('code', {
                    ascending: false
                })
                .limit(100),

            db
                .from('logs')
                .select('code,action,created_at,tickets!inner(events!inner(owner_id))').eq('tickets.events.owner_id',owner)
                .order('id', {
                    ascending: false
                })
                .limit(50)
        ]);

        const stats = check(results[0]);

        const tickets = check(results[1]).map(t => ({
            code: t.code,
            price: t.price,
            status: t.status,
            name: t.events?.name || 'Evenement'
        }));

        const logs = check(results[2]).map(log => ({
            ...log,
            created_at: new Date(log.created_at).toISOString()
        }));

        return json({
            profile,stats,
            tickets,
            logs
        });
    }

    if(path==='/api/v6/poster'&&request.method==='POST'){
 if(!uuid(body.id)||typeof body.poster!=='string'||body.poster.length>800000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(body.poster))return json({error:'Image invalide'},400);
 const e=check(await db.from('events').update({poster_url:body.poster}).eq('id',body.id).eq('owner_id',owner).select('id').maybeSingle());return e?json({ok:true}):json({error:'Evenement introuvable'},404);
 }
 if(path==='/api/scanner/security'&&request.method==='GET'){
 const rows=check(await db.from('kb_scanner_sessions').select('token_hash,device,last_seen,expires_at,kb_scanner_agents!inner(username,owner_id,active)').eq('kb_scanner_agents.owner_id',owner).eq('kb_scanner_agents.active',true).gt('expires_at',now));return json({sessions:rows});
 }
 if(path==='/api/scanner/revoke'&&request.method==='POST'){
 const a=check(await db.from('kb_scanner_sessions').select('agent_id,kb_scanner_agents!inner(owner_id)').eq('token_hash',String(body.id||'')).eq('kb_scanner_agents.owner_id',owner).maybeSingle());if(!a)return json({error:'Session introuvable'},404);check(await db.from('kb_scanner_sessions').delete().eq('token_hash',body.id).eq('agent_id',a.agent_id));return json({ok:true});
 }
    if(path==='/api/scanner/agents'){
        const result=await scannerAdmin(
            db,owner,path,request.method,body
        );
        if(result){
            return json(result,result.error?400:200);
        }
    }
    if(path==='/api/v6/publish' && request.method==='POST'){
        if(
            typeof body.id !== 'string' ||
            !/^[0-9a-f-]{36}$/i.test(body.id) ||
            typeof body.publish !== 'boolean'
        ){
            return json({error:'Informations invalides.'},400);
        }

        const event=check(await db.from('events')
            .update({is_public:body.publish})
            .eq('id',body.id)
            .eq('owner_id',owner)
            .select('id,name,is_public')
            .maybeSingle());

        if(!event){
            return json({error:'Evenement introuvable.'},404);
        }

        return json({event});
    }
    if(path==='/api/v6/events' && request.method==='GET'){
      const events=check(await db.from('events').select('id,name,description,venue,is_public').eq('owner_id',owner).order('created_at',{ascending:false}).limit(100));
      return json({events});
    }
    if(path==='/api/v6/events' && request.method==='POST'){
      if(typeof body.id!=='string'||!/^[0-9a-f-]{36}$/i.test(body.id)||typeof body.description!=='string'||body.description.length>2000||typeof body.venue!=='string'||body.venue.length>200)return json({error:'Informations invalides.'},400);
      const event=check(await db.from('events').update({description:body.description,venue:body.venue}).eq('id',body.id).eq('owner_id',owner).select('id').maybeSingle());
      return event?json({ok:true}):json({error:'Evenement introuvable.'},404);
    }
    if(path==='/api/v6/counts' && request.method==='GET'){
      const events=check(await db.from('events').select('id,name').eq('owner_id',owner).order('created_at',{ascending:false}).limit(30));
      const counts=await Promise.all(events.map(async e=>{
        const total=await db.from('tickets').select('code',{count:'exact',head:true}).eq('event_id',e.id);
        const codes=await db.from('kb_access_codes').select('id,tickets!inner(event_id)',{count:'exact',head:true}).eq('tickets.event_id',e.id);
        const available=await db.from('kb_access_codes').select('id,tickets!inner(event_id,status)',{count:'exact',head:true}).eq('tickets.event_id',e.id).eq('tickets.status','available').eq('status','available');
        check(total);check(codes);check(available);return {name:e.name,total:total.count,codes:codes.count,available:available.count};
      }));return json({counts});
    }
    if (path === '/api/studio/events' && request.method === 'GET') {
        return json({events: check(await db.from('events').select('id,name').eq('owner_id',owner).order('created_at',{ascending:false}).limit(1000))});
    }
    if (path === '/api/studio/stock' && request.method === 'GET') {
        const id=url.searchParams.get('event'), page=Number(url.searchParams.get('page')||0);
        if (!/^[0-9a-f-]{36}$/i.test(id||'') || !Number.isSafeInteger(page) || page<0 || page>10000) return json({error:'Paramètres invalides.'},400);
        const event=check(await db.from('events').select('id,name,design').eq('id',id).eq('owner_id',owner).single());
        const tickets=check(await db.from('tickets').select('code,price,status,customer_name,customer_phone').eq('event_id',id).order('code').range(page*100,page*100+99));
        return json({event,tickets});
    }
    if (path === '/api/studio/generate' && request.method === 'POST') {
        let input; try { input=validateBatch(body); } catch(e){return json({error:e.message},400);}
        const d=body.design;
        if(d?.layers && (!Array.isArray(d.layers)||d.layers.length>200||!d.layers.every(l=>l&&['image','text'].includes(l.type)&&[l.x,l.y,l.size].every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&(l.type==='text'?typeof l.text==='string'&&l.text.length<=120:typeof l.src==='string'&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(l.src)))))return json({error:'Calques invalides.'},400);
        if (!d || typeof d!=='object' || !['modern','minimal','premium','imported'].includes(d.style) || !/^#[0-9a-f]{6}$/i.test(d.color) || !/^#[0-9a-f]{6}$/i.test(d.ink) || !["Montserrat", "DM Sans", "Inter", "Roboto", "Open Sans", "Lato", "Poppins", "Raleway", "Nunito", "Oswald", "Bebas Neue", "Anton", "Archivo Black", "Barlow Condensed", "Teko", "Saira Condensed", "League Spartan", "Unbounded", "Orbitron", "Rajdhani", "Exo 2", "Chakra Petch", "Audiowide", "Russo One", "Black Ops One", "Bungee", "Bungee Shade", "Monoton", "Rubik Mono One", "Righteous", "Lilita One", "Passion One", "Alfa Slab One", "Abril Fatface", "Playfair Display", "Bodoni Moda", "Cormorant Garamond", "Cinzel", "Prata", "DM Serif Display", "Libre Baskerville", "Merriweather", "Lora", "Spectral", "Fraunces", "Cardo", "Vollkorn", "Crimson Text", "EB Garamond", "Old Standard TT", "Marcellus", "Forum", "Gilda Display", "Great Vibes", "Allura", "Alex Brush", "Parisienne", "Sacramento", "Dancing Script", "Pacifico", "Satisfy", "Caveat", "Kalam", "Courgette", "Cookie", "Yellowtail", "Kaushan Script", "Marck Script", "Pinyon Script", "Tangerine", "Italianno", "Mr Dafoe", "Mrs Saint Delafield", "Nothing You Could Do", "Rock Salt", "Permanent Marker", "Sedgwick Ave", "Sedgwick Ave Display", "Rubik Spray Paint", "Rubik Wet Paint", "Rubik Glitch", "Rubik Dirt", "Rubik Burned", "Rubik Beastly", "Rubik Moonrocks", "Bangers", "Luckiest Guy", "Chewy", "Boogaloo", "Fredoka", "Baloo 2", "Comfortaa", "Quicksand", "Space Grotesk", "Manrope", "Urbanist", "Outfit", "Plus Jakarta Sans", "Syne", "Fjalla One", "Arial", "Georgia"].includes(d.font) || !['date','place','category'].every(k=>typeof d[k]==='string' && d[k].length<=120) || !['logo','background'].every(k=>typeof d[k]==='string' && d[k].length<=800000 && (!d[k] || /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(d[k]))) || !['title','logo','qr'].every(k=>Array.isArray(d[k+'Pos']) && d[k+'Pos'].length===2 && d[k+'Pos'].every(n=>Number.isFinite(n)&&n>=0&&n<=1)) || !Number.isFinite(d.qrSize)||d.qrSize<0.16||d.qrSize>0.32 || !Number.isFinite(d.logoSize)||d.logoSize<0.08||d.logoSize>0.3) return json({error:'Design invalide.'},400);
        return json(await generateWithAccess(db,env,owner,input,d),201);
    }
    if (path === '/api/studio/sell' && request.method === 'POST') {
        const codes=body.codes;
        if(typeof body.customer!=='string'||!body.customer.trim())return json({error:'Client requis.'},400);
        if (!Array.isArray(codes)||!codes.length||codes.length>100||new Set(codes).size!==codes.length||!codes.every(c=>typeof c==='string'&&/^KB-[A-F0-9]{32}$/.test(c))) return json({error:'Sélection invalide.'},400);
        const result=await db.rpc('kb_sell',{p_owner:owner,p_codes:codes,p_name:String(body.customer||'').slice(0,120),p_phone:String(body.phone||'').slice(0,40)});
        if(result.error?.code==='P0001') return json({error:'Un billet est déjà vendu. Aucune vente effectuée.'},409);
        return json({tickets:check(result)});
    }

    // GENERATION DES BILLETS

    if (
        path === '/api/tickets' &&
        request.method === 'POST'
    ) {
        let input;

        try {
            input = validateBatch(body);
        } catch (error) {
            return json({
                error: error.message
            }, 400);
        }

        return json(await generateWithAccess(db,env,owner,input,{}),201);
    }

    // VENTE ET VALIDATION

    if (
        ['/api/sell', '/api/entry'].includes(path) &&
        request.method === 'POST'
    ) {
        if (
            typeof body.code !== 'string' ||
            !/^KB-[A-F0-9]{32}$/.test(body.code)
        ) {
            return json({
                error: 'Code de billet invalide.'
            }, 400);
        }

        const sale = path === '/api/sell';
        if(sale&&(typeof body.customer!=='string'||!body.customer.trim()))return json({error:'Client requis.'},400);

        let success;
        if(sale){const r=await db.rpc('kb_sell',{p_owner:owner,p_codes:[body.code],p_name:String(body.customer||'').slice(0,120),p_phone:String(body.phone||'').slice(0,40)});if(r.error?.code==='P0001')success=false;else success=!!check(r);}
        else success=check(await db.rpc('kb_entry',{p_owner:owner,p_code:body.code}));

        if (!success) {
            return json({
                error: sale
                    ? 'Billet introuvable ou deja vendu.'
                    : 'Billet introuvable, non vendu ou deja utilise.'
            }, 409);
        }

        return json({ ok: true });
    }

    return json({
        error: 'Ressource introuvable.'
    }, 404);
}

// CLOUDFLARE WORKER

export default {
    async fetch(request, env) {
        let response;

        try {
            const url = new URL(request.url);

            response = url.pathname.startsWith('/api/')
                ? await api(request, env)
                : await env.ASSETS.fetch(request);

        } catch (error) {
            console.error(
                'Request failed:',
                error.name,
                error.message
            );

            response = json({
                error: 'Le service est momentanement indisponible.'
            }, 500);
        }

        const headers = new Headers(response.headers);

        headers.set(
            'Content-Security-Policy',
            "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; style-src-attr 'unsafe-inline'; font-src 'self' https://fonts.gstatic.com; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
        );

        headers.set(
            'X-Content-Type-Options',
            'nosniff'
        );

        headers.set(
            'Referrer-Policy',
            'strict-origin-when-cross-origin'
        );

        headers.set(
            'Permissions-Policy',
            'camera=(self), microphone=(), geolocation=()'
        );

        if (
            new URL(request.url).protocol === 'https:'
        ) {
            headers.set(
                'Strict-Transport-Security',
                'max-age=31536000'
            );
        }

        return new Response(response.body, {
            status: response.status,
            headers
        });
    }
};
