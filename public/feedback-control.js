(() => {
    const inbox=document.getElementById("feedbackInbox");
    if(!inbox || document.getElementById("kcSettings")) return;

    const panel=document.createElement("div");
    panel.id="kcSettings";
    panel.className="kc-settings";

    panel.innerHTML=`
        <h3>Mon avis - Configuration</h3>

        <select id="kcEventSelect"></select>

        <label>
            <input type="checkbox" id="kcEnabled">
            Accepter les avis
        </label>

        <label>
            <input type="checkbox" id="kcVisible">
            Afficher sur la page publique
        </label>

        <button class="kc-primary" id="kcSaveSettings">
            Enregistrer
        </button>

        <h4>Lien de partage</h4>

        <input type="text" id="kcShareLink" readonly>

        <div class="kc-actions">
            <button class="kc-secondary" id="kcCopyLink">
                Copier le lien
            </button>

            <button class="kc-secondary" id="kcShareLinkButton">
                Partager
            </button>

            <button class="kc-secondary" id="kcOpenLink">
                Ouvrir
            </button>
        </div>

        <p id="kcSettingsStatus" role="status"></p>
    `;

    inbox.prepend(panel);

    const $=id=>document.getElementById(id);
    let events=[];

    async function api(body){
        const r=await fetch("/api/feedback-settings",body?{
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify(body)
        }:{cache:"no-store"});

        const data=await r.json();
        if(!r.ok) throw new Error(data.error);
        return data;
    }

    function selected(){
        return events.find(e=>e.id===$("kcEventSelect").value);
    }

    function render(){
        const event=selected();

        $("kcEnabled").checked=!!event?.feedback_enabled;
        $("kcVisible").checked=!!event?.feedback_visible;

        $("kcShareLink").value=event
            ? location.origin+"/avis.html?id="+encodeURIComponent(event.id)
            : "";

        $("kcSettingsStatus").textContent=
            event && !event.is_public
            ? "Publiez cet evenement pour activer son lien."
            : "";
    }

    async function load(){
        if(document.body.classList.contains("locked")) return;

        try{
            const data=await api();
            const previous=$("kcEventSelect").value;

            events=data.events || [];
            $("kcEventSelect").replaceChildren();

            for(const event of events){
                const option=document.createElement("option");
                option.value=event.id;
                option.textContent=event.name;
                $("kcEventSelect").append(option);
            }

            if(events.some(e=>e.id===previous))
                $("kcEventSelect").value=previous;

            render();
        }catch(e){
            $("kcSettingsStatus").textContent=e.message;
        }
    }

    $("kcEventSelect").onchange=render;

    $("kcSaveSettings").onclick=async()=>{
        const event=selected();
        if(!event) return;

        try{
            await api({
                id:event.id,
                enabled:$("kcEnabled").checked,
                visible:$("kcVisible").checked
            });

            await load();
            $("kcSettingsStatus").textContent="Configuration enregistree.";
        }catch(e){
            $("kcSettingsStatus").textContent=e.message;
        }
    };

    $("kcCopyLink").onclick=async()=>{
        const link=$("kcShareLink").value;
        if(!link) return;

        try{
            await navigator.clipboard.writeText(link);
            $("kcSettingsStatus").textContent="Lien copie.";
        }catch{
            $("kcShareLink").select();
            $("kcSettingsStatus").textContent="Copiez le lien selectionne.";
        }
    };

    $("kcShareLinkButton").onclick=async()=>{
        const url=$("kcShareLink").value;
        if(!url) return;

        const text="Partagez votre avis sur "+selected().name;

        if(navigator.share){
            try{
                await navigator.share({title:"Mon avis",text,url});
            }catch{}
        }else{
            window.open(
                "https://wa.me/?text="+encodeURIComponent(text+" "+url),
                "_blank","noopener,noreferrer"
            );
        }
    };

    $("kcOpenLink").onclick=()=>{
        const url=$("kcShareLink").value;
        if(url) window.open(url,"_blank","noopener,noreferrer");
    };

    function route(){
        if(document.body.classList.contains("locked")){
            events=[];
            $("kcEventSelect").replaceChildren();
            render();
            return;
        }

        if(location.hash==="#feedbackInbox") load();
    }

    window.addEventListener("hashchange",route);

    new MutationObserver(route).observe(document.body,{
        attributes:true,
        attributeFilter:["class"]
    });

    route();
})();
