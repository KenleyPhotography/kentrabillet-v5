(()=>{
    function compactScanner(){
        const modal = document.getElementById("loginDialog");
        if(!modal) return;

        const links = modal.querySelectorAll("a,button");

        for(const link of links){
            if(!/espace\s+scan/i.test(link.textContent)) continue;

            link.classList.add("kb-scanner-compact");

            const styles = {
                "display":"flex",
                "align-items":"center",
                "justify-content":"center",
                "width":"fit-content",
                "min-height":"24px",
                "height":"auto",
                "padding":"3px 6px",
                "margin":"5px auto 0",
                "font-size":"11px",
                "font-weight":"600",
                "background":"transparent",
                "color":"#7018AA",
                "border":"none",
                "box-shadow":"none",
                "line-height":"1.2"
            };

            for(const [key,value] of Object.entries(styles)){
                link.style.setProperty(key,value,"important");
            }

            link.querySelectorAll("svg,img").forEach(icon=>{
                icon.style.setProperty("width","13px","important");
                icon.style.setProperty("height","13px","important");
            });
        }
    }

    compactScanner();

    const observer = new MutationObserver(compactScanner);

    observer.observe(document.body,{
        childList:true,
        subtree:true
    });

    window.addEventListener("load",compactScanner);
})();
