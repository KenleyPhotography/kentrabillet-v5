(() => {
    const init = () => {

        if(document.getElementById('kbTicketVerify')) return;

        const stock = document.getElementById('kbStockTools');

        if(!stock) return;

        const panel = document.createElement('article');
        panel.id = 'kbTicketVerify';

        panel.innerHTML = `
            <div class="ktv-heading">
                <div class="ktv-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24"
                         fill="none" stroke="currentColor"
                         stroke-width="1.8">
                        <circle cx="10" cy="10" r="6"/>
                        <path d="m15 15 6 6"/>
                    </svg>
                </div>
                <div>
                    <h3>Vérifier un billet</h3>
                    <p>Contrôle et traçabilité</p>
                </div>
            </div>

            <form id="ktvForm">
                <label for="ktvCode">Code unique du billet</label>

                <div class="ktv-search">
                    <input id="ktvCode"
                           placeholder="KB-XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
                           maxlength="35"
                           autocomplete="off"
                           spellcheck="false"
                           required>

                    <button type="submit">Vérifier</button>
                </div>
            </form>

            <div id="ktvResult" role="status" hidden></div>
        `;

        stock.before(panel);

        const form = document.getElementById('ktvForm');
        const input = document.getElementById('ktvCode');
        const result = document.getElementById('ktvResult');
        const button = form.querySelector('button');

        let version = 0;

        const date = value => value
            ? new Date(value).toLocaleString('fr-FR')
            : 'Non renseignée';

        const money = value => new Intl.NumberFormat('fr-HT',{
            style:'currency',
            currency:'HTG'
        }).format(value / 100);

        function field(label,value){

            const row = document.createElement('div');
            row.className = 'ktv-row';

            const title = document.createElement('span');
            title.textContent = label;

            const text = document.createElement('strong');
            text.textContent = value || 'Non renseigné';

            row.append(title,text);
            result.append(row);
        }

        function clear(){
            version++;
            input.value = '';
            result.replaceChildren();
            result.hidden = true;
        }

        document.addEventListener('kb-session-ended',clear);

        form.onsubmit = async e => {

            e.preventDefault();

            const current = ++version;
            const code = input.value.trim().toUpperCase();

            result.hidden = false;
            result.className = '';
            result.textContent = 'Vérification en cours...';
            button.disabled = true;

            try {

                const response = await fetch('/api/tickets/verify',{
                    method:'POST',
                    credentials:'same-origin',
                    cache:'no-store',
                    headers:{
                        'Content-Type':'application/json'
                    },
                    body:JSON.stringify({code})
                });

                const data = await response.json();

                if(current !== version) return;

                if(!response.ok){
                    throw new Error(data.error || 'Vérification impossible.');
                }

                const t = data.ticket;

                const statuses = {
                    available:'Disponible',
                    sold:'Vendu',
                    used:'Utilisé'
                };

                result.replaceChildren();

                const status = document.createElement('div');
                status.className = 'ktv-status ' + t.status;
                status.textContent = statuses[t.status] || 'Statut inconnu';

                result.append(status);

                field('Événement',t.event);
                field('Code',t.code);
                field('Client',t.customer);
                field('Téléphone',t.phone);
                field('Prix',money(t.price));
                field('Création',date(t.created_at));
                field('Date de vente',date(t.sold_at));
                field('Date d’entrée',date(t.used_at));

                if(t.status === 'used'){
                    field('Agent scanner',t.scanner);
                }

                const copy = document.createElement('button');
                copy.type = 'button';
                copy.className = 'ktv-copy';
                copy.textContent = 'Copier le code';

                copy.onclick = async () => {
                    try{
                        await navigator.clipboard.writeText(t.code);
                        copy.textContent = 'Code copié';
                    }catch{
                        copy.textContent = 'Copie indisponible';
                    }
                };

                result.append(copy);

            }catch(error){

                if(current !== version) return;

                result.className = 'ktv-error';
                result.textContent = error.message;

            }finally{
                button.disabled = false;
            }
        };
    };

    if(document.readyState === 'loading'){
        document.addEventListener('DOMContentLoaded',init);
    }else{
        init();
    }
})();

(() => {
    function syncTicketVerify(){
        document.body.classList.toggle(
            'kb-inventory-view',
            location.hash === '#inventory'
        );
    }

    window.addEventListener('hashchange',syncTicketVerify);
    syncTicketVerify();
})();

