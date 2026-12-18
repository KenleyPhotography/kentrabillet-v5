(()=>{
    const root=document.getElementById('scannerAgents');
    if(!root) return;

    root.innerHTML=`
        <h2>Agents scanner</h2>
        <div class="v6-card">
            <h3>Nouvel agent</h3>
            <form id="agentForm">
                <label>Nom complet
                    <input id="agentName" required>
                </label>
                <label>Nom utilisateur
                    <input id="agentUsername"
                    placeholder="kenleyscan1" required>
                </label>
                <label>Mot de passe
                    <input id="agentPassword"
                    type="password" minlength="12" required>
                </label>
                <label>Evenements autorises</label>
                <div id="agentEvents"></div>
                <button type="submit" class="button">
                    Creer un agent
                </button>
            </form>
            <p id="agentMessage" role="status"></p>
        </div>
        <div class="v6-card">
            <h3>Agents enregistres</h3>
            <div id="agentList"></div>
        </div>
    `;

    const $=id=>document.getElementById(id);

    async function api(path,body){
        const r=await fetch(path,body?{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify(body)
        }:{});
        const d=await r.json();
        if(!r.ok||d.error) throw Error(d.error||'Erreur serveur');
        return d;
    }

    async function load(){
        try{
            const data=await api('/api/v6/events');
            $('agentEvents').replaceChildren();

            for(const event of data.events){
                const label=document.createElement('label');
                const input=document.createElement('input');
                input.type='checkbox';
                input.value=event.id;
                label.append(input,document.createTextNode(event.name));
                $('agentEvents').append(label);
            }

            const result=await api('/api/scanner/agents');
            $('agentList').replaceChildren();

            const agents=Array.isArray(result)
                ? result : result.agents||[];

            for(const agent of agents){
                const row=document.createElement('div');
                row.className='agent-row';

                const name=document.createElement('strong');
                name.textContent=agent.username;

                const state=document.createElement('span');
                state.textContent=agent.active?'Actif':'Suspendu';

                row.append(name,state);
                $('agentList').append(row);
            }

            if(!agents.length){
                $('agentList').textContent='Aucun agent.';
            }
        }catch(e){
            $('agentMessage').textContent=e.message;
        }
    }

    $('agentForm').onsubmit=async e=>{
        e.preventDefault();

        const button=e.currentTarget.querySelector('button');
        button.disabled=true;

        try{
            const events=[...$('agentEvents')
                .querySelectorAll('input:checked')]
                .map(input=>input.value);

            if(!events.length){
                throw Error('Selectionnez un evenement.');
            }

            await api('/api/scanner/agents',{
                name:$('agentName').value.trim(),
                username:$('agentUsername').value.trim(),
                password:$('agentPassword').value,
                events
            });

            $('agentForm').reset();
            $('agentMessage').textContent='Agent cree.';
            await load();

        }catch(error){
            $('agentMessage').textContent=error.message;
        }finally{
            $('agentPassword').value='';
            button.disabled=false;
        }
    };

    function route(){
        if(document.body.classList.contains('locked')){
            $('agentForm').reset();
            $('agentList').replaceChildren();
            $('agentEvents').replaceChildren();
            $('agentMessage').textContent='';
            return;
        }

        if(location.hash==='#scannerAgents') load();
    }

    window.addEventListener('hashchange',route);

    new MutationObserver(route).observe(document.body,{
        attributes:true,
        attributeFilter:['class']
    });

    route();
})();
