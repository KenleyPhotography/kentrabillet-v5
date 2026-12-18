(() => {

    const nav = document.querySelector("#kbWorkspaceNav nav")
        || document.getElementById("kbWorkspaceNav");

    const main = document.querySelector("main");

    if (!nav || !main) {
        console.error("Workspace introuvable");
        return;
    }

    if (document.getElementById("paymentMethods")) return;

    const link = document.createElement("a");

    link.href = "#paymentMethods";
    link.dataset.workspace = "paymentMethods";
    link.textContent = "Moyens de paiement";

    nav.append(link);

    const page = document.createElement("section");

    page.id = "paymentMethods";
    page.className = "v6-page";

    page.innerHTML = `
        <h2>Moyens de paiement</h2>
        <p>Configurez vos comptes de reception.</p>
        <div class="kb-payment-grid"></div>
        <p id="paymentStatus" role="status"></p>
    `;

    main.append(page);

    const grid = page.querySelector(".kb-payment-grid");
    const status = page.querySelector("#paymentStatus");

    for (const provider of ["moncash","natcash"]) {

        const form = document.createElement("form");

        form.className = "kb-payment-card";
        form.dataset.provider = provider;

        form.innerHTML = `
            <div class="kb-payment-brand ${provider}">
                <img src="/payment-logos/${provider}.png" alt="${provider === "moncash" ? "MonCash" : "NatCash"}">
            </div>

            <label>Nom du titulaire</label>

            <input name="account_name"
                maxlength="120"
                placeholder="Nom complet">

            <label>Numero de telephone</label>

            <input name="phone" type="tel"
                placeholder="+509 XXXX XXXX">

            <label class="kb-payment-toggle">
                <input name="active" type="checkbox">
                Activer ce moyen de paiement
            </label>

            <button class="button" type="submit">
                Enregistrer
            </button>
        `;

        form.onsubmit = async event => {

            event.preventDefault();

            const button = form.querySelector("button");
            button.disabled = true;

            try {

                const response = await fetch("/api/payment-methods", {
                    method:"POST",
                    headers:{"Content-Type":"application/json"},
                    body:JSON.stringify({
                        provider,
                        account_name:form.elements.account_name.value,
                        phone:form.elements.phone.value,
                        active:form.elements.active.checked
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || "Erreur serveur");
                }

                status.textContent = "Compte enregistre avec succes.";

            } catch(error) {

                status.textContent = error.message;

            } finally {

                button.disabled = false;
            }
        };

        grid.append(form);
    }

    let generation = 0;

    async function load() {

        const current = ++generation;

        if (document.body.classList.contains("locked")) {
            grid.querySelectorAll("form").forEach(f=>f.reset());
            status.textContent = "";
            return;
        }

        if (location.hash !== "#paymentMethods") return;

        try {

            const response = await fetch("/api/payment-methods");
            const rows = await response.json();

            if (!response.ok) throw new Error(rows.error);

            if (current !== generation ||
                document.body.classList.contains("locked")) return;

            for (const form of grid.querySelectorAll("form")) {

                form.reset();

                const row = rows.find(
                    r=>r.provider===form.dataset.provider
                );

                if (!row) continue;

                form.elements.account_name.value = row.account_name;
                form.elements.phone.value = row.phone;
                form.elements.active.checked = row.active;
            }

        } catch(error) {

            if (current === generation) {
                status.textContent = error.message;
            }
        }
    }

    window.addEventListener("hashchange",load);

    new MutationObserver(load).observe(document.body,{
        attributes:true,
        attributeFilter:["class"]
    });

    load();

})();