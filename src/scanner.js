const encoder = new TextEncoder();

export async function scannerHash(value) {
    const buffer = await crypto.subtle.digest(
        'SHA-256', encoder.encode(value)
    );
    return Array.from(new Uint8Array(buffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

export function scannerToken() {
    return Array.from(
        crypto.getRandomValues(new Uint8Array(32))
    ).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function scannerAdmin(db, owner, path, method, body) {
    if (path === '/api/scanner/agents' && method === 'GET') {
        const result = await db.from('kb_scanner_agents')
            .select('id,username,full_name,active,created_at')
            .eq('owner_id', owner);

        if (result.error) throw result.error;
        return { agents: result.data };
    }

    if (path === '/api/scanner/agents' && method === 'POST') {
        const username = String(body.username || '').trim().toLowerCase();
        const password = String(body.password || '');
        const name = String(body.name || '').trim();
        const events = body.events;

        if (!/^[a-z0-9_.-]{3,40}$/.test(username) ||
            password.length < 12 || password.length > 128 ||
            !name || name.length > 120 ||
            !Array.isArray(events) || !events.length ||
            events.length > 100 ||
            new Set(events).size !== events.length ||
            !events.every(id => typeof id === 'string' &&
                /^[0-9a-f-]{36}$/i.test(id))) {
            return { error: 'Informations invalides.' };
        }

        const owned = await db.from('events')
            .select('id')
            .eq('owner_id', owner)
            .in('id', events);

        if (owned.error || owned.data.length !== events.length) {
            return { error: 'Evenements non autorises.' };
        }

        const email = `scanner-${crypto.randomUUID()}@scanner.invalid`;

        const auth = await db.auth.admin.createUser({
            email,
            password,
            email_confirm: true
        });

        if (auth.error) {
            return { error: 'Creation du compte impossible.' };
        }

        const agent = await db.from('kb_scanner_agents')
            .insert({
                owner_id: owner,
                username,
                full_name: name,
                auth_user_id: auth.data.user.id
            })
            .select('id,username,full_name,active')
            .single();

        if (agent.error) {
            await db.auth.admin.deleteUser(auth.data.user.id);
            return { error: 'Creation impossible ou identifiant deja utilise.' };
        }

        const assigned = await db.from('kb_scanner_events')
            .insert(events.map(id => ({
                agent_id: agent.data.id,
                event_id: id
            })));

        if (assigned.error) {
            await db.from('kb_scanner_agents')
                .delete().eq('id', agent.data.id);
            await db.auth.admin.deleteUser(auth.data.user.id);
            return { error: 'Attribution des evenements impossible.' };
        }

        return { agent: agent.data };
    }

    return null;
}
