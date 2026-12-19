(() => {
    if (document.getElementById("kentraAssistant")) return;

    const root = document.createElement("div");
    root.id = "kentraAssistant";

    root.innerHTML = `
        <section id="kaPanel" hidden aria-label="Assistant billetterie">
            <header class="ka-header">
                <img src="/logo.png" alt="Kentra">
                <div>
                    <strong>Kentra Assistant</strong>
                    <small>Votre guide billetterie</small>
                </div>
                <button id="kaClose" aria-label="Fermer">×</button>
            </header>

            <div class="ka-content">
                <div class="ka-message">
                    Bonjour ! Comment puis-je vous accompagner ?
                </div>

                <button class="ka-option" data-guide="achat">
                    Comment acheter un billet ?
                </button>

                <button class="ka-option" data-guide="code">
                    J'ai un code d'accès
                </button>

                <button class="ka-option" data-guide="payment">
                    Moyens de paiement
                </button>

                <button class="ka-option" data-guide="entry">
                    Comment utiliser mon billet ?
                </button>

                <button class="ka-option" data-guide="login">Comment me connecter ?</button><button class="ka-option" data-guide="create">Créer mes billets</button><button class="ka-option" data-guide="sell">Vendre mes billets</button><div id="kaGuide" hidden>
                    <small id="kaProgress"></small>
                    <div class="ka-track">
                        <div id="kaBar"></div>
                    </div>
                    <div class="ka-step">
                        <strong id="kaTitle"></strong>
                        <p id="kaText"></p>
                    </div>
                    <div class="ka-actions">
                        <button id="kaPrevious">Précédent</button>
                        <button id="kaNext">Continuer</button>
                    </div>
                </div>
            </div>
        </section>

        <button id="kaToggle" aria-expanded="false">
            <svg width="22" height="22" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 11.5a9 9 0 0 1-9 9
                10 10 0 0 1-4-.8L3 21l1.3-4.7
                A9 9 0 1 1 21 11.5Z"/>
            </svg>
            Besoin d'aide ?
        </button>
    `;

    document.body.append(root);

    const $ = id => document.getElementById(id);

    const guides = {
 login:[['Mon espace','Ouvrez Mon espace puis saisissez vos identifiants.'],['Inscription','Créez un compte avec votre code d’accès.']],
 create:[['Studio design','Créez ou importez votre design.'],['Multiplication','Indiquez quantité et prix puis générez les billets.']],
 sell:[['Point de vente','Sélectionnez un événement et les billets disponibles.'],['Vente','Indiquez le client puis validez la vente.'],['Paiements clients','Pour un achat en ligne, vérifiez le transfert avant confirmation.']],
        achat: [
            ["Choisissez votre événement",
             "Consultez les activités publiées sur la page d'accueil."],

            ["Vérifiez la disponibilité",
             "Ouvrez l'événement et consultez les billets disponibles."],

            ["Moyens de paiement",
             "Les comptes MonCash ou NatCash dépendent de l'organisateur."],

            ["Service d'achat",
             "Consultez le mode de paiement et contactez l’organisateur avant le transfert."],

            ["Votre billet",
             "Si vous disposez déjà d'un code d'accès, utilisez le formulaire de récupération."]
        ],

        code: [
            ["Sélectionnez votre événement",
             "Ouvrez la fiche de l'activité concernée."],

            ["Entrez votre code",
             "Saisissez le code fourni par votre organisateur."],

            ["Récupérez votre billet",
             "Téléchargez ou imprimez votre billet après validation."]
        ],

        payment: [
            ["MonCash",
             "Ce moyen apparaît uniquement si l'organisateur l'a activé."],

            ["NatCash",
             "Ce moyen apparaît uniquement si l'organisateur l'a activé."],

            ["Disponibilité",
             "Si aucun moyen de paiement n'est disponible, l'achat est indisponible."],

            ["Attention",
             "Indiquez le numéro payeur et la référence. Le billet arrive par e-mail après confirmation."]
        ],

        entry: [
            ["Préparez votre billet",
             "Gardez votre billet sur votre téléphone ou imprimez-le."],

            ["Présentez votre QR code",
             "Montrez votre billet à l'agent chargé du contrôle."],

            ["Validation",
             "Un billet valide ne peut être utilisé qu'une seule fois."]
        ]
    };

    let current = [];
    let index = 0;

    function toggle(open) {
        $("kaPanel").hidden = !open;
        $("kaToggle").setAttribute("aria-expanded",String(open));
    }

    function render() {
        $("kaGuide").hidden = false;
        $("kaTitle").textContent = current[index][0];
        $("kaText").textContent = current[index][1];

        $("kaProgress").textContent =
            `Étape ${index + 1} sur ${current.length}`;

        $("kaBar").style.width =
            `${(index + 1) / current.length * 100}%`;

        $("kaPrevious").disabled = index === 0;

        $("kaNext").textContent =
            index === current.length - 1
                ? "Terminer"
                : "Continuer";
    }

    root.querySelectorAll("[data-guide]").forEach(button => {
        button.onclick = () => {
            current = guides[button.dataset.guide];
            index = 0;
            render();
        };
    });

    $("kaToggle").onclick = () => toggle($("kaPanel").hidden);
    $("kaClose").onclick = () => toggle(false);

    $("kaPrevious").onclick = () => {
        if (index > 0) {
            index--;
            render();
        }
    };

    $("kaNext").onclick = () => {
        if (index < current.length - 1) {
            index++;
            render();
        } else {
            $("kaGuide").hidden = true;
        }
    };

    document.addEventListener("keydown",event => {
        if (event.key === "Escape") toggle(false);
    });

})();
