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

        if (encoder.encode(raw).length > (['/api/studio/generate','/api/drafts/save'].includes(path) ? 12000000 : 8192)) {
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
        check(await service.from('sessions').insert({token_hash:await hash(token),expires_at:now+28800,owner_id:profile.id}));
        return json({ok:true},200,{'Set-Cookie':cookie(token,request,28800)});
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
        return json(check(await db.rpc('kb_generate',{p_owner:owner,p_name:input.name,p_quantity:input.quantity,p_price:input.price,p_design:d})),201);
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

        return json(check(await db.rpc('kb_generate',{p_owner:owner,p_name:input.name,p_quantity:input.quantity,p_price:input.price,p_design:{}})),201);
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


