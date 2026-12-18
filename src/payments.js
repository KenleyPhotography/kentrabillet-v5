export async function paymentMethods(db, owner, method, body) {

    if (method === "GET") {

        const result = await db
            .from("kb_payment_methods")
            .select("id,provider,account_name,phone,active")
            .eq("owner_id", owner);

        if (result.error) {
            throw new Error("Chargement impossible");
        }

        return result.data;
    }

    if (method === "POST") {

        const provider = String(body.provider || "");
        const account_name = String(
            body.account_name || ""
        ).trim();

        let phone = String(body.phone || "")
            .replace(/[\s()-]/g, "");

        phone = phone.replace(/^(\+509|509)/, "");

        if (!["moncash","natcash"].includes(provider)) {
            return {error:"Moyen de paiement invalide"};
        }

        if (account_name.length < 3 ||
            account_name.length > 120) {
            return {error:"Nom du titulaire invalide"};
        }

        if (!/^\d{8}$/.test(phone)) {
            return {error:"Numero invalide"};
        }

        const result = await db
            .from("kb_payment_methods")
            .upsert({
                owner_id: owner,
                provider,
                account_name,
                phone: "+509"+phone,
                active: body.active === true
            },{
                onConflict:"owner_id,provider"
            })
            .select("id,provider,account_name,phone,active")
            .single();

        if (result.error) {
            throw new Error("Enregistrement impossible");
        }

        return result.data;
    }

    return {error:"Methode invalide"};
}

export async function publicPaymentMethods(db,eventId) {
    const event = await db.from('events')
        .select('owner_id,kb_profiles!inner(active)')
        .eq('id',eventId).eq('is_public',true)
        .eq('kb_profiles.active',true).maybeSingle();
    if(event.error) throw new Error('Evenement indisponible');
    if(!event.data) return [];
    const stock = await db.from('tickets').select('code',{count:'exact',head:true})
        .eq('event_id',eventId).eq('status','available');
    if(stock.error) throw new Error('Stock indisponible');
    if(!stock.count) return [];
    const result = await db.from('kb_payment_methods')
        .select('provider,account_name,phone')
        .eq('owner_id',event.data.owner_id).eq('active',true);
    if(result.error) throw new Error('Paiements indisponibles');
    return result.data.filter(m=>['moncash','natcash'].includes(m.provider)
        && /^\+509\d{8}$/.test(m.phone) && m.account_name?.trim().length>=3);
}