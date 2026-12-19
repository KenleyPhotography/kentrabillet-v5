(() => {
    const nav = document.getElementById("kbWorkspaceNav");
    const main = document.querySelector("main");

    if (!nav || !main || document.getElementById("feedbackInbox")) return;

    const link = document.createElement("a");
    link.href = "#feedbackInbox";
    link.dataset.workspace = "feedbackInbox";

    link.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" stroke-width="1.8">
            <rect x="3" y="5" width="18" height="14" rx="2"/>
            <path d="m3 6 9 7 9-7"/>
        </svg>
        <span>Messages</span>
        <small id="kcUnreadBadge"></small>
    `;

    const exit = document.getElementById("kbExit");

    if (exit && exit.parentElement === nav) {
        nav.insertBefore(link,exit);
    } else {
        nav.append(link);
    }

    const section = document.createElement("section");
    section.id = "feedbackInbox";
    section.className = "kc-inbox";

    section.innerHTML = `
        <header class="kc-inbox-header">
            <div>
                <small>RELATION CLIENT</small>
                <h2>Boite de reception</h2>
                <p>Retrouvez les messages de vos evenements.</p>
            </div>
            <button id="kcRefresh" type="button">Actualiser</button>
        </header>

        <div class="kc-stats">
            <article><strong id="kcTotal">0</strong><span>Messages</span></article>
            <article><strong id="kcUnread">0</strong><span>Non lus</span></article>
            <article><strong id="kcResolved">0</strong><span>Traites</span></article>
        </div>

        <div class="kc-filters">
            <input id="kcSearch" placeholder="Rechercher...">
            <select id="kcFilter">
                <option value="">Tous les messages</option>
                <option value="unread">Non lus</option>
                <option value="read">Lus</option>
                <option value="resolved">Traites</option>
            </select>
        </div>

        <p id="kcInboxStatus" role="status"></p>
        <div id="kcMessages"></div>
    `;

    main.append(section);

    const $ = id => document.getElementById(id);
    let messages = [];

    const categories = {
        suggestion:"Suggestion",
        reclamation:"Reclamation",
        appreciation:"Appreciation",
        autre:"Autre"
    };

    function node(tag,cls,text) {
        const el = document.createElement(tag);
        if(cls) el.className = cls;
        if(text !== undefined) el.textContent = text;
        return el;
    }

    async function api(body) {
        const response = await fetch("/api/feedback",body ? {
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify(body)
        } : {cache:"no-store"});

        const data = await response.json();
        if(!response.ok) throw new Error(data.error);
        return data;
    }

    function render() {
        const list = $("kcMessages");
        list.replaceChildren();

        const query = $("kcSearch").value.toLowerCase().trim();
        const filter = $("kcFilter").value;

        const unread = messages.filter(m=>m.status==="unread").length;

        $("kcTotal").textContent = messages.length;
        $("kcUnread").textContent = unread;
        $("kcResolved").textContent =
            messages.filter(m=>m.status==="resolved").length;

        $("kcUnreadBadge").textContent = unread || "";

        const filtered = messages.filter(m =>
            (!filter || m.status===filter) &&
            [m.customer_name,m.message,m.events?.name,m.customer_email]
                .join(" ").toLowerCase().includes(query)
        );

        if(!filtered.length) {
            list.append(node("p","kc-empty","Aucun message."));
            return;
        }

        for(const m of filtered) {
            const card = node("article","kc-message");
            card.dataset.status = m.status;

            const header = node("div","kc-message-header");
            const identity = node("div","kc-identity");

            const avatar = node("div","kc-avatar",
                m.customer_name.slice(0,2).toUpperCase());

            const info = node("div","");

            info.append(
                node("strong","",m.customer_name),
                node("small","",
                    (m.events?.name || "Evenement") +
                    " | " + (categories[m.category] || "Autre"))
            );

            identity.append(avatar,info);

            const badge = node("span","kc-badge",{
                unread:"Nouveau",
                read:"Lu",
                resolved:"Traite"
            }[m.status]);

            header.append(identity,badge);

            const text = node("p","kc-message-text",m.message);

            const date = node("small","kc-date",
                new Date(m.created_at).toLocaleString("fr-FR"));

            const actions = node("div","kc-actions");

            if(m.customer_email) {
                const reply = node("a","kc-secondary","Repondre par email");
                reply.href = "mailto:" +
                    encodeURIComponent(m.customer_email) +
                    "?subject=" +
                    encodeURIComponent("Votre message - " +
                        (m.events?.name || "Kentra Billet"));

                actions.append(reply);
            }

            const read = node("button","kc-secondary",
                m.status==="unread" ? "Marquer lu" : "Marquer non lu");

            read.onclick = () => change(
                m.id,m.status==="unread" ? "read" : "unread",read
            );

            const done = node("button","kc-primary",
                m.status==="resolved" ? "Rouvrir" : "Marquer traite");

            done.onclick = () => change(
                m.id,m.status==="resolved" ? "read" : "resolved",done
            );

            actions.append(read,done);
            card.append(header,text,date,actions);
            list.append(card);
        }
    }

    async function change(id,status,button) {
        button.disabled = true;
        try {
            await api({id,status});
            await load();
        } catch(error) {
            $("kcInboxStatus").textContent = error.message;
        } finally {
            button.disabled = false;
        }
    }

    async function load() {
        if(document.body.classList.contains("locked")) return;

        $("kcInboxStatus").textContent = "Chargement...";

        try {
            const data = await api();
            messages = data.messages || [];
            render();
            $("kcInboxStatus").textContent = "";
        } catch(error) {
            $("kcInboxStatus").textContent = error.message;
        }
    }

    function route() {
        const logged = !document.body.classList.contains("locked");
        const active = logged && location.hash==="#feedbackInbox";

        if(active) {
            document.querySelectorAll(".kb-active").forEach(
                el => el.classList.remove("kb-active")
            );
            section.classList.add("kb-active");
            nav.querySelectorAll("[data-workspace]").forEach(
                el => el.classList.toggle("active",el===link)
            );
            load();
        }

        if(!logged) {
            messages = [];
            section.classList.remove("kb-active");
            render();
        }
    }

    $("kcRefresh").onclick = load;
    $("kcSearch").oninput = render;
    $("kcFilter").onchange = render;

    window.addEventListener("hashchange",route);

    new MutationObserver(route).observe(document.body,{
        attributes:true,
        attributeFilter:["class"]
    });

    setInterval(()=>{
        if(location.hash==="#feedbackInbox" &&
            !document.body.classList.contains("locked")) load();
    },30000);

    route();
})();
