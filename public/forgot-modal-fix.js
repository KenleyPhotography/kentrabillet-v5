(()=>{
    function fixForgot(){
        const modal=document.getElementById("loginDialog");
        const field=modal?.querySelector(".password-field");
        if(!field)return;

        const forgot=[...document.querySelectorAll("a,button")]
            .find(el=>/^mot de passe oubli/i.test(el.textContent.trim()));

        if(!forgot)return;

        forgot.classList.add("kb-forgot-link");

        if(forgot.tagName==="BUTTON"){
            forgot.type="button";
        }

        if(field.nextElementSibling!==forgot){
            field.after(forgot);
        }
    }

    fixForgot();

    new MutationObserver(fixForgot).observe(document.body,{
        childList:true,
        subtree:true
    });
})();
