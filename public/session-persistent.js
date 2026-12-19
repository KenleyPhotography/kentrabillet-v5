(()=>{
    let running=false;
    let lastRenewal=0;

    async function renew(){

        if(running ||
            !navigator.onLine ||
            document.hidden ||
            document.body.classList.contains("locked"))
            return;

        if(Date.now()-lastRenewal<300000)
            return;

        running=true;

        try{
            const response=await fetch("/api/session/renew",{
                method:"POST",
                credentials:"same-origin",
                cache:"no-store",
                headers:{
                    "Content-Type":"application/json"
                },
                body:"{}"
            });

            if(response.ok){
                lastRenewal=Date.now();
            }

        }catch(error){
            console.warn("Session renewal temporarily unavailable.");
        }finally{
            running=false;
        }
    }

    window.addEventListener("online",renew);
    window.addEventListener("pageshow",renew);

    document.addEventListener("visibilitychange",()=>{
        if(!document.hidden) renew();
    });

    new MutationObserver(()=>{
        if(!document.body.classList.contains("locked")){
            renew();
        }else{
            lastRenewal=0;
        }
    }).observe(document.body,{
        attributes:true,
        attributeFilter:["class"]
    });

    setInterval(renew,300000);

    renew();
})();
