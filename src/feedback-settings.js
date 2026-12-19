function check(r) {
    if(r.error) throw new Error("Database error");
    return r.data;
}

function validId(id) {
    return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
        .test(String(id || ""));
}

export async function publicFeedbackSettings(db,id) {
    if(!validId(id)) return {error:"Evenement invalide"};

    const event = check(await db.from("events")
        .select("id,name,feedback_enabled,feedback_visible,kb_profiles!inner(active)")
        .eq("id",id)
        .eq("is_public",true)
        .eq("kb_profiles.active",true)
        .maybeSingle());

    if(!event) return {error:"Evenement indisponible"};

    return {
        id:event.id,
        name:event.name,
        enabled:event.feedback_enabled,
        visible:event.feedback_visible
    };
}

export async function ownerFeedbackSettings(db,owner,method,body) {
    if(method==="GET") {
        return {
            events:check(await db.from("events")
                .select("id,name,is_public,feedback_enabled,feedback_visible")
                .eq("owner_id",owner)
                .order("created_at",{ascending:false}))
        };
    }

    if(!validId(body.id) ||
        typeof body.enabled!=="boolean" ||
        typeof body.visible!=="boolean") {
        return {error:"Parametres invalides"};
    }

    const event = check(await db.from("events")
        .update({
            feedback_enabled:body.enabled,
            feedback_visible:body.visible
        })
        .eq("owner_id",owner)
        .eq("id",body.id)
        .select("id")
        .maybeSingle());

    return event ? {ok:true} : {error:"Evenement introuvable"};
}
