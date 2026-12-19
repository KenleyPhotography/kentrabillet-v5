(()=>{
    const inbox=document.getElementById("feedbackInbox");
    if(!inbox || document.getElementById("kpManager")) return;

    const panel=document.createElement("div");
    panel.id="kpManager";
    panel.className="kc-settings";

    panel.innerHTML=`
        <h2>Sondages et partage</h2>
        <label>Evenement</label>
        <select id="kpEvent"></select>
        <div id="kpLinks"></div>

        <h3>Nouveau sondage</h3>

        <form id="kpForm">
            <input id="kpQuestion" required minlength="5"
                maxlength="300" placeholder="Votre question">

            <textarea id="kpOptions" rows="5" required
                maxlength="1200"
                placeholder="Un choix par ligne"></textarea>

            <label>
                <input type="checkbox" id="kpVisible">
                Afficher sur la page publique
            </label>

            <button class="kc-primary">Lancer le sondage</button>
        </form>

        <p id="kpStatus" role="status"></p>

        <h3>Mes sondages</h3>

        <button id="kpRefresh" class="kc-secondary">
            Actualiser les resultats
        </button>

        <div id="kpList"></div>
    `;

    inbox.prepend(panel);

    const $=id=>document.getElementById(id);
    let events=[];
    let polls=[];
    let generation=0;

    function node(tag,text,cls){
        const el=document.createElement(tag);
        if(text) el.textContent=text;
        if(cls) el.className=cls;
        return el;
    }

    async function api(path,body){
        const r=await fetch(path,body?{
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify(body)
        }:{cache:"no-store"});

        const data=await r.json();

        if(!r.ok)
            throw new Error(data.error || "Erreur serveur");

        return data;
    }

    function shareRow(title,path){
        const url=location.origin+path;
        const row=node("div","","kp-share");

        const input=node("input");
        input.readOnly=true;
        input.value=url;

        const copy=node("button","Copier","kc-secondary");

        copy.onclick=async()=>{
            try{
                await navigator.clipboard.writeText(url);
                $("kpStatus").textContent="Lien copie.";
            }catch{
                input.select();
                $("kpStatus").textContent=
                    "Copiez le lien selectionne.";
            }
        };

        const share=node("a","WhatsApp","kc-secondary");

        share.href="https://wa.me/?text="+
            encodeURIComponent(title+" : "+url);

        share.target="_blank";
        share.rel="noopener noreferrer";

        const open=node("a","Ouvrir","kc-secondary");
        open.href=url;
        open.target="_blank";
        open.rel="noopener noreferrer";

        row.append(
            node("strong",title),
            input,copy,share,open
        );

        return row;
    }

    function render(){
        const event=events.find(
            e=>e.id===$("kpEvent").value
        );

        $("kpLinks").replaceChildren();
        $("kpList").replaceChildren();

        if(!event) return;

        $("kpLinks").append(
            shareRow(
                "Page de l'evenement",
                "/event.html?id="+event.id
            ),
            shareRow(
                "Mon avis",
                "/avis.html?id="+event.id
            )
        );

        if(!event.is_public){
            $("kpLinks").append(
                node("p",
                    "Publiez cet evenement pour activer les liens.")
            );
        }

        for(const poll of polls.filter(
            p=>p.event_id===event.id
        )){
            const card=node("article","","kp-card");
            const results=poll.results || [];
            const total=results.reduce((a,b)=>a+b,0);

            card.append(
                node("h3",poll.question),
                node("p",total+" reponse(s) | "+
                    (poll.active?"Ouvert":"Ferme"))
            );

            poll.options.forEach((option,i)=>{
                const count=results[i] || 0;

                const percent=total
                    ? Math.round(count/total*100)
                    : 0;

                const line=node("div","","kp-result");
                const progress=node("progress");

                progress.max=100;
                progress.value=percent;

                line.append(
                    node("span",
                        option+" : "+count+" ("+percent+"%)"),
                    progress
                );

                card.append(line);
            });

            card.append(shareRow(
                "Lien du sondage",
                "/sondage.html?id="+poll.id
            ));

            const active=node("input");
            active.type="checkbox";
            active.checked=poll.active;

            const visible=node("input");
            visible.type="checkbox";
            visible.checked=poll.visible;

            const a=node("label");

            a.append(
                active,
                node("span","Accepter les reponses")
            );

            const v=node("label");

            v.append(
                visible,
                node("span","Afficher sur l'evenement")
            );

            const save=node(
                "button","Enregistrer","kc-primary"
            );

            save.onclick=async()=>{
                save.disabled=true;

                try{
                    await api("/api/polls",{
                        action:"update",
                        id:poll.id,
                        active:active.checked,
                        visible:visible.checked
                    });

                    await load();

                    $("kpStatus").textContent=
                        "Configuration enregistree.";

                }catch(error){
                    $("kpStatus").textContent=error.message;
                }finally{
                    save.disabled=false;
                }
            };

            card.append(a,v,save);
            $("kpList").append(card);
        }
    }

    async function load(){
        if(document.body.classList.contains("locked"))
            return;

        const current=++generation;

        try{
            const [e,p]=await Promise.all([
                api("/api/feedback-settings"),
                api("/api/polls")
            ]);

            if(current!==generation ||
                document.body.classList.contains("locked"))
                return;

            events=e.events || [];
            polls=p.polls || [];

            const previous=$("kpEvent").value;

            $("kpEvent").replaceChildren();

            for(const event of events){
                const option=node("option",event.name);
                option.value=event.id;
                $("kpEvent").append(option);
            }

            if(events.some(e=>e.id===previous)){
                $("kpEvent").value=previous;
            }

            render();

        }catch(error){
            if(current===generation)
                $("kpStatus").textContent=error.message;
        }
    }

    $("kpEvent").onchange=render;
    $("kpRefresh").onclick=load;

    $("kpForm").onsubmit=async e=>{
        e.preventDefault();

        const form=e.currentTarget;
        const button=form.querySelector("button");

        button.disabled=true;

        try{
            await api("/api/polls",{
                event_id:$("kpEvent").value,
                question:$("kpQuestion").value,
                options:$("kpOptions").value
                    .split(/\r?\n/)
                    .map(x=>x.trim())
                    .filter(Boolean),
                visible:$("kpVisible").checked
            });

            form.reset();
            await load();

            $("kpStatus").textContent="Sondage lance.";

        }catch(error){
            $("kpStatus").textContent=error.message;
        }finally{
            button.disabled=false;
        }
    };

    function route(){
        if(document.body.classList.contains("locked")){
            generation++;
            events=[];
            polls=[];

            $("kpEvent").replaceChildren();
            $("kpForm").reset();
            $("kpStatus").textContent="";

            render();
            return;
        }

        if(location.hash==="#feedbackInbox")
            load();
    }

    window.addEventListener("hashchange",route);

    new MutationObserver(route).observe(document.body,{
        attributes:true,
        attributeFilter:["class"]
    });

    route();
})();
