function check(result) {
    if (result.error) {
        throw new Error(result.error.code || "DATABASE_ERROR");
    }
    return result.data;
}

export async function marketplaceEvents(db) {

    const events = check(await db
        .from("events")
        .select(`
            id,
            name,
            description,
            venue,
            event_date,
            poster_url,
            owner_id,
            kb_profiles!inner(active)
        `)
        .eq("is_public",true)
        .eq("kb_profiles.active",true)
        .order("created_at",{ascending:false})
        .limit(100)
    );

    const results = [];

    for (const event of events) {

        const stock = await db
            .from("tickets")
            .select("code",{count:"exact",head:true})
            .eq("event_id",event.id)
            .eq("status","available");

        check(stock);

        const prices = check(await db
            .from("tickets")
            .select("price")
            .eq("event_id",event.id)
            .eq("status","available")
            .order("price",{ascending:true})
            .limit(1)
        );

        const methods = check(await db
            .from("kb_payment_methods")
            .select("provider,account_name,phone")
            .eq("owner_id",event.owner_id)
            .eq("active",true)
        ).filter(m =>
            ["moncash","natcash"].includes(m.provider) &&
            m.account_name?.trim() &&
            /^\+509\d{8}$/.test(m.phone)
        );

        results.push({
            id:event.id,
            name:event.name,
            description:event.description,
            venue:event.venue,
            event_date:event.event_date,
            poster_url:event.poster_url,
            price:prices[0]?.price ?? null,
            available:stock.count > 0 && methods.length > 0,
            providers:methods.map(m=>m.provider)
        });
    }

    return results;
}
