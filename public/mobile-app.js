(() => {
    "use strict";

    const nav = document.getElementById("kbWorkspaceNav");

    if (!nav || document.getElementById("kbMobileBar")) return;

    const icons = {
        dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
        design: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 17 6-6 4 4 3-3 5 5"/>',
        multiply: '<rect x="3" y="3" width="13" height="13" rx="2"/><path d="M8 21h11a2 2 0 0 0 2-2V8M6 9h7M9.5 6v6"/>',
        inventory: '<path d="M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM15 5v3m0 3v2m0 3v3"/>',
        sales: '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 10h18M15 15h3"/>',
        print: '<path d="M6 9V3h12v6M6 17H3V9h18v8h-3"/><rect x="6" y="14" width="12" height="7"/>',
        scanner: '<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M3 12h18"/>',
        history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
        publicEvents: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 15h2m4 0h2"/>',
        accessCodes: '<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-4-4 3-3"/>',
        scannerAgents: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-4a6 6 0 0 1 12 0v4M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5"/>',
        security: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6"/>',
        paymentMethods: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>',
        more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
        logout: '<path d="M10 3H4v18h6M10 12h11m-4-4 4 4-4 4"/>',
        close: '<path d="m6 6 12 12M18 6 6 18"/>'
    };

    function icon(name) {
        return '<svg aria-hidden="true" viewBox="0 0 24 24">' +
            (icons[name] || icons.dashboard) + '</svg>';
    }

    const primary = [
        ["dashboard", "Accueil"],
        ["design", "Studio"],
        ["inventory", "Billets"],
        ["scanner", "Scanner"],
        ["more", "Plus"]
    ];

    const bar = document.createElement("div");
    bar.id = "kbMobileBar";
    bar.setAttribute("role", "navigation");
    bar.setAttribute("aria-label", "Navigation mobile");

    const sheet = document.createElement("div");
    sheet.id = "kbMobileSheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-label", "Toutes les fonctions");
    sheet.setAttribute("aria-modal", "true");

    sheet.innerHTML = `
        <div class="kb-sheet">
            <div class="kb-sheet-head">
                <strong>Mon espace</strong>
                <button type="button" class="kb-close"
                    aria-label="Fermer">${icon("close")}</button>
            </div>
            <div class="kb-mobile-grid"></div>
            <button type="button" class="kb-logout">
                ${icon("logout")} Deconnexion
            </button>
        </div>`;

    document.body.append(bar, sheet);

    function closeSheet() {
        const wasOpen = sheet.classList.contains("open");
        sheet.classList.remove("open");

        if (wasOpen) {
            bar.querySelector('[data-mobile="more"]').focus();
        }
    }

    function go(route) {
        closeSheet();

        const link = Array.from(
            nav.querySelectorAll("[data-workspace]")
        ).find(a => a.dataset.workspace === route);

        if (link) link.click();
    }

    function makeButton(route, label, className) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.dataset.mobile = route;
        button.innerHTML = icon(route);

        const span = document.createElement("span");
        span.textContent = label;
        button.append(span);

        button.addEventListener("click", () => {
            if (route === "more") openSheet();
            else go(route);
        });

        return button;
    }

    function openSheet() {
        const grid = sheet.querySelector(".kb-mobile-grid");
        grid.replaceChildren();

        nav.querySelectorAll("[data-workspace]").forEach(link => {
            const route = link.dataset.workspace;
            const label = link.querySelector("span")?.textContent
                || link.textContent.trim();

            grid.append(makeButton(route, label, "kb-menu-item"));
        });

        const publicLink=document.createElement('a');publicLink.href='/';publicLink.className='kb-menu-item';publicLink.innerHTML=icon('dashboard')+'<span>Accueil public</span>';grid.append(publicLink);
        sheet.classList.add("open");
        sheet.querySelector(".kb-close").focus();
    }

    primary.forEach(([route, label]) => {
        bar.append(makeButton(route, label, "kb-tab"));
    });

    function update() {
        const route = location.hash.slice(1) || "dashboard";
        const mainRoutes = primary.slice(0, 4).map(x => x[0]);
        const selected = mainRoutes.includes(route) ? route : "more";

        bar.querySelectorAll("button").forEach(button => {
            const active = button.dataset.mobile === selected;
            button.classList.toggle("active", active);

            if (active) button.setAttribute("aria-current", "page");
            else button.removeAttribute("aria-current");
        });

        if (document.body.classList.contains("locked")) {
            closeSheet();
        }
    }

    sheet.querySelector(".kb-close").onclick = closeSheet;

    sheet.querySelector(".kb-logout").onclick = () => {
        closeSheet();
        document.getElementById("kbExit")?.click();
    };

    sheet.addEventListener("click", e => {
        if (e.target === sheet) closeSheet();
    });

    document.addEventListener("keydown", e => {
        if (e.key === "Escape") closeSheet();
    });

    window.addEventListener("hashchange", update);

    new MutationObserver(update).observe(document.body, {
        attributes: true,
        attributeFilter: ["class"]
    });

    function desktopIcons(){
        nav.querySelectorAll('a[data-workspace],a[href="/"]').forEach(a=>{
            const route=a.dataset.workspace || 'dashboard';
            const old=a.querySelector('svg');
            const holder=document.createElement('span');holder.innerHTML=icon(route);
            const svg=holder.firstElementChild;
            if(old)old.replaceWith(svg);else a.prepend(svg);
        });
        const exit=document.getElementById('kbExit');
        if(exit&&!exit.querySelector('svg'))exit.insertAdjacentHTML('afterbegin',icon('logout'));
    }
    desktopIcons();
    new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&n.matches("a"))))desktopIcons()}).observe(nav,{childList:true,subtree:true});
    document.body.classList.add('kb-mobile-ready');
    matchMedia('(max-width:900px)').addEventListener('change',e=>{if(!e.matches)closeSheet()});
    update();
})();