(() => {
    const eventId = new URLSearchParams(location.search).get("id");
    if (!eventId || document.getElementById("feedbackPublic")) return;

    const section = document.createElement("section");
    section.id = "feedbackPublic";
    section.className = "kc-panel";

    section.innerHTML = `
        <div class="kc-heading">
            <span>VOTRE EXPERIENCE</span>
            <h2>Votre avis compte.</h2>
            <p>Une suggestion, une reclamation ou un mot gentil ? Ecrivez-nous.</p>
        </div>

        <form id="kcFeedbackForm">
            <label>Nom complet
                <input name="name" required minlength="2"
                    maxlength="120" autocomplete="name">
            </label>

            <label>Adresse e-mail (facultatif)
                <input name="email" type="email"
                    maxlength="254" autocomplete="email">
            </label>

            <label>Type de message
                <select name="category">
                    <option value="suggestion">Suggestion</option>
                    <option value="reclamation">Reclamation</option>
                    <option value="appreciation">Appreciation</option>
                    <option value="autre">Autre</option>
                </select>
            </label>

            <label>Votre message
                <textarea name="message" required minlength="5"
                    maxlength="2000" rows="5"
                    placeholder="Partagez votre experience..."></textarea>
            </label>

            <button type="submit">Envoyer mon message</button>
            <p class="kc-status" role="status"></p>

            <small>Votre message sera transmis a l'organisateur.</small>
        </form>
    `;

    async function init() {
        try {
            const r = await fetch(
                "/api/public/feedback-settings?id=" + encodeURIComponent(eventId)
            );
            if (!r.ok) return;

            const settings = await r.json();
            const standalone = document.body.classList.contains("avis-page");

            if(standalone){
                document.getElementById("avisEvent").textContent =
                    settings.name || "Mon avis";
            }

            if(!settings.enabled){
                if(standalone){
                    const p=document.createElement("p");
                    p.textContent="La reception des avis est fermee.";
                    document.querySelector("main").append(p);
                }
                return;
            }

            if(!standalone && !settings.visible) return;

            document.querySelector("main").append(section);
        } catch {
            return;
        }
    }

    section.querySelector("form").onsubmit = async e => {
        e.preventDefault();

        const form = e.currentTarget;
        const button = form.querySelector("button");
        const status = form.querySelector(".kc-status");

        button.disabled = true;
        status.textContent = "Envoi en cours...";

        try {
            const body = Object.fromEntries(new FormData(form));
            body.event_id = eventId;

            const response = await fetch("/api/public/feedback", {
                method:"POST",
                headers:{"Content-Type":"application/json"},
                body:JSON.stringify(body)
            });

            const data = await response.json();

            if (!response.ok) throw new Error(data.error);

            form.reset();
            status.textContent =
                "Merci ! Votre message a bien ete transmis.";
            status.dataset.state = "success";

        } catch(error) {
            status.textContent = error.message || "Envoi impossible.";
            status.dataset.state = "error";
        } finally {
            button.disabled = false;
        }
    };

    init();
})();
