function check(result) {
    if (result.error) throw new Error("Database error");
    return result.data;
}

function validId(value) {
    return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
        .test(String(value || ""));
}

export async function submitFeedback(db, body) {
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim();
    const message = String(body.message || "").trim();
    const category = String(body.category || "");

    if (!validId(body.event_id))
        return {error:"Evenement invalide"};

    if (name.length < 2 || name.length > 120)
        return {error:"Nom invalide"};

    if (email && (email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
        return {error:"Email invalide"};

    if (message.length < 5 || message.length > 2000)
        return {error:"Message invalide"};

    if (!["suggestion","reclamation",
        "appreciation","autre"].includes(category))
        return {error:"Categorie invalide"};

    const event = check(await db.from("events")
        .select("id,owner_id,kb_profiles!inner(active)")
        .eq("id",body.event_id)
        .eq("is_public",true).eq("feedback_enabled",true)
        .eq("kb_profiles.active",true)
        .maybeSingle());

    if (!event)
        return {error:"Evenement indisponible"};

    check(await db.from("kb_feedback").insert({
        event_id:event.id,
        owner_id:event.owner_id,
        customer_name:name,
        customer_email:email || null,
        category,
        message
    }));

    return {ok:true};
}

export async function feedbackInbox(db, owner) {
    return check(await db.from("kb_feedback")
        .select("*,events(name)")
        .eq("owner_id",owner)
        .order("created_at",{ascending:false})
        .limit(200));
}

export async function updateFeedback(db, owner, body) {
    if (!validId(body.id))
        return {error:"Identifiant invalide"};

    if (!["read","resolved","unread"].includes(body.status))
        return {error:"Statut invalide"};

    const row = check(await db.from("kb_feedback")
        .update({status:body.status})
        .eq("id",body.id)
        .eq("owner_id",owner)
        .select("id")
        .maybeSingle());

    return row ? {ok:true} : {error:"Message introuvable"};
}
