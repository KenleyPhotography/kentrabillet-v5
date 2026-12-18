(()=>{const $=id=>document.getElementById(id);let events=[];async function api(path,body){const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const d=await r.json();if(!r.ok)throw Error(d.error||'Erreur serveur');return d;}function fill(){const e=events.find(e=>e.id===$('v6Event').value);$('v6Description').value=e?.description||'';$('v6Venue').value=e?.venue||'';}async function load(){try{events=(await api('/api/v6/events')).events;$('v6Event').replaceChildren(...events.map(e=>new Option(e.name,e.id)));fill();$('v6EventStatus').textContent=events.length?'':'Aucun événement.';}catch(e){$('v6EventStatus').textContent=e.message;}}async function counts(){const box=$('v6Counts');box.textContent='Chargement…';try{const d=await api('/api/v6/counts');box.replaceChildren();for(const e of d.counts){const row=document.createElement('div');row.className='v6-count';const title=document.createElement('strong');title.textContent=e.name;const p=document.createElement('p');p.textContent=`${e.total} billets · ${e.codes} codes · ${e.available} disponibles`;row.append(title,p);box.append(row);}if(!d.counts.length)box.textContent='Aucun événement.';}catch(e){box.textContent=e.message;}}$('v6Event').onchange=fill;$('v6Save').onclick=async()=>{try{await api('/api/v6/events',{id:$('v6Event').value,description:$('v6Description').value,venue:$('v6Venue').value});$('v6EventStatus').textContent='Enregistré.';}catch(e){$('v6EventStatus').textContent=e.message;}};$('v6Reload').onclick=counts;$('v6Logout').onclick=()=>$('logout').click();function route(){if(document.body.classList.contains('locked')){events=[];$('v6Event').replaceChildren();fill();$('v6Counts').replaceChildren();return;}if(location.hash==='#publicEvents')load();if(location.hash==='#accessCodes')counts();}window.addEventListener('hashchange',route);new MutationObserver(route).observe(document.body,{attributes:true,attributeFilter:['class']});route();})();
/* KENTRA V6 PUBLICATION */

(()=>{
    const select=document.getElementById('v6Event');
    const save=document.getElementById('v6Save');
    const status=document.getElementById('v6EventStatus');

    if(!select || !save || !status) return;
    if(document.getElementById('v6PublishTools')) return;

    const tools=document.createElement('div');
    tools.id='v6PublishTools';
    tools.className='v6-publish-tools';

    const publish=document.createElement('button');
    publish.type='button';
    publish.className='button';
    publish.textContent='Publier';

    const unpublish=document.createElement('button');
    unpublish.type='button';
    unpublish.className='button secondary';
    unpublish.textContent='Depublier';

    const state=document.createElement('p');
    state.setAttribute('role','status');

    tools.append(publish,unpublish,state);
    save.after(tools);

    async function update(value){
        if(!select.value){
            state.textContent='Selectionnez un evenement.';
            return;
        }

        publish.disabled=true;
        unpublish.disabled=true;

        try{
            const response=await fetch('/api/v6/publish',{
                method:'POST',
                headers:{'Content-Type':'application/json'},
                body:JSON.stringify({
                    id:select.value,
                    publish:value
                })
            });

            const data=await response.json();

            if(!response.ok){
                throw Error(data.error||'Erreur serveur');
            }

            state.textContent=data.event.is_public
                ? 'Evenement marque comme public.'
                : 'Evenement depublie.';

        }catch(error){
            state.textContent=error.message;
        }finally{
            publish.disabled=false;
            unpublish.disabled=false;
        }
    }

    publish.onclick=()=>update(true);
    unpublish.onclick=()=>update(false);

    select.addEventListener('change',()=>{
        state.textContent='';
    });

    new MutationObserver(()=>{
        if(document.body.classList.contains('locked')){
            state.textContent='';
        }
    }).observe(document.body,{
        attributes:true,
        attributeFilter:['class']
    });
})();

