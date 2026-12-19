(async()=>{
    const params=new URLSearchParams(location.search);
    const id=params.get("id");

    if(!id) return;

    const standalone=!!document.getElementById("pollsPublic");

    const root=standalone
        ? document.getElementById("pollsPublic")
        : document.createElement("div");

    if(!standalone){
        root.id="pollsPublic";
        document.querySelector("main").append(root);
    }

    function node(tag,text,cls){
        const el=document.createElement(tag);
        if(text) el.textContent=text;
        if(cls) el.className=cls;
        return el;
    }

    try{
        const r=await fetch(
            "/api/public/polls?"+
            (standalone?"id=":"event=")+encodeURIComponent(id)
        );

        const data=await r.json();
        if(!r.ok) throw new Error(data.error);

        if(!data.polls.length && standalone){
            root.textContent="Ce sondage est actuellement ferme.";
        }

        for(const poll of data.polls){
            const card=node("section","","kc-panel");
            const form=node("form");

            card.append(
                node("small",poll.events?.name || ""),
                node("h2",poll.question)
            );

            const name=node("input");
            name.placeholder="Votre nom complet";
            name.required=true;
            name.minLength=2;
            name.maxLength=120;

            form.append(name);

            poll.options.forEach((option,i)=>{
                const label=node("label","","kp-option");
                const input=node("input");
                input.type="radio";
                input.name="answer";
                input.value=String(i);
                input.required=true;

                label.append(input,node("span",option));
                form.append(label);
            });

            const button=node("button","Envoyer ma reponse");
            button.type="submit";

            const status=node("p");
            status.setAttribute("role","status");

            form.append(button,status);
            card.append(form);
            root.append(card);

            form.onsubmit=async e=>{
                e.preventDefault();

                button.disabled=true;
                status.textContent="Envoi...";

                try{
                    const answer=form.querySelector(
                        'input[name="answer"]:checked'
                    );

                    if(!answer) throw new Error("Choisissez une reponse");

                    const response=await fetch("/api/public/polls",{
                        method:"POST",
                        headers:{"Content-Type":"application/json"},
                        body:JSON.stringify({
                            id:poll.id,
                            name:name.value,
                            answer:Number(answer.value)
                        })
                    });

                    const result=await response.json();
                    if(!response.ok) throw new Error(result.error);

                    form.replaceChildren(
                        node("h3","Merci pour votre participation !")
                    );

                }catch(error){
                    status.textContent=error.message;
                    button.disabled=false;
                }
            };
        }
    }catch(error){
        if(standalone) root.textContent="Sondage indisponible.";
    }
})();
