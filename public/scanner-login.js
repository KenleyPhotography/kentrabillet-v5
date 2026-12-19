(()=>{
    const modal=document.getElementById("scannerLoginDialog");
    const form=document.getElementById("login");
    const password=document.getElementById("password");
    const toggle=document.getElementById("scannerTogglePassword");
    const msg=document.getElementById("msg");
    const loginMsg=document.getElementById("scannerLoginMsg");

    if(!modal || !form)return;

    function syncModal(){

        if(form.hidden){

            if(modal.open)modal.close();

            password.type="password";
            toggle.setAttribute("aria-pressed","false");
            toggle.setAttribute(
                "aria-label",
                "Afficher le mot de passe"
            );

            loginMsg.textContent="";

        }else{

            if(!modal.open)modal.showModal();

        }
    }

    toggle.addEventListener("click",()=>{

        const visible=password.type==="password";

        password.type=visible?"text":"password";

        toggle.setAttribute(
            "aria-pressed",
            String(visible)
        );

        toggle.setAttribute(
            "aria-label",
            visible?
            "Masquer le mot de passe":
            "Afficher le mot de passe"
        );

    });

    new MutationObserver(syncModal).observe(form,{
        attributes:true,
        attributeFilter:["hidden"]
    });

    new MutationObserver(()=>{

        if(!form.hidden){
            loginMsg.textContent=msg.textContent;
        }

    }).observe(msg,{
        childList:true,
        subtree:true,
        characterData:true
    });

    modal.addEventListener("cancel",e=>{
        e.preventDefault();
        location.href="/dashboard.html";
    });

    syncModal();

})();
