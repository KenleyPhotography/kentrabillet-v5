function check(r){
    if(r.error) throw new Error("Database error");
    return r.data;
}

function validId(id){
    return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
        .test(String(id || ""));
}

export async function publicPolls(db,url,method,body){

    if(method==="POST"){
        if(!validId(body.id) ||
            typeof body.name!=="string" ||
            !Number.isInteger(body.answer)){
            return {error:"Reponse invalide"};
        }

        return check(await db.rpc("kb_submit_vote",{
            p_poll:body.id,
            p_name:body.name.trim(),
            p_answer:body.answer
        }));
    }

    const id=url.searchParams.get("id");
    const eventId=url.searchParams.get("event");

    if(!validId(id || eventId))
        return {error:"Identifiant invalide"};

    let query=db.from("kb_polls")
        .select("id,event_id,question,options,events!inner(name,is_public,kb_profiles!inner(active))")
        .eq("active",true)
        .eq("events.is_public",true)
        .eq("events.kb_profiles.active",true);

    if(id){
        query=query.eq("id",id);
    }else{
        query=query.eq("event_id",eventId)
            .eq("visible",true);
    }

    return {polls:check(await query.limit(30))};
}

export async function ownerPolls(db,owner,method,body){

    if(method==="GET"){
        const polls=check(await db.from("kb_polls")
            .select("*,events(name,is_public)")
            .eq("owner_id",owner)
            .order("created_at",{ascending:false})
            .limit(100));

        for(const poll of polls){
            poll.results=[];

            for(let i=0;i<poll.options.length;i++){
                const r=await db.from("kb_poll_votes")
                    .select("id",{count:"exact",head:true})
                    .eq("poll_id",poll.id)
                    .eq("answer",i);

                if(r.error) throw new Error("Statistiques indisponibles");
                poll.results.push(r.count || 0);
            }
        }

        return {polls};
    }

    if(body.action==="update"){
        if(!validId(body.id) ||
            typeof body.active!=="boolean" ||
            typeof body.visible!=="boolean"){
            return {error:"Parametres invalides"};
        }

        const row=check(await db.from("kb_polls")
            .update({
                active:body.active,
                visible:body.visible
            })
            .eq("id",body.id)
            .eq("owner_id",owner)
            .select("id").maybeSingle());

        return row ? {ok:true} : {error:"Sondage introuvable"};
    }

    const question=String(body.question || "").trim();

    const options=Array.isArray(body.options)
        ? body.options.map(x=>String(x).trim())
        : [];

    if(!validId(body.event_id) ||
        question.length<5 || question.length>300 ||
        options.length<2 || options.length>8 ||
        options.some(x=>!x || x.length>150) ||
        new Set(options.map(x=>x.toLowerCase())).size!==options.length){
        return {error:"Question ou choix invalides"};
    }

    const event=check(await db.from("events")
        .select("id")
        .eq("id",body.event_id)
        .eq("owner_id",owner)
        .maybeSingle());

    if(!event) return {error:"Evenement introuvable"};

    const poll=check(await db.from("kb_polls")
        .insert({
            event_id:event.id,
            owner_id:owner,
            question,
            options,
            active:true,
            visible:body.visible===true
        })
        .select("id").single());

    return {ok:true,id:poll.id};
}
