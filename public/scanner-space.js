(()=>{
    const $=id=>document.getElementById(id);

    const video=$("video");
    const placeholder=$("ksPlaceholder");
    const frame=$("ksFrame");
    const state=$("ksCameraState");
    const msg=$("msg");
    const feedback=$("ksFeedback");
    const scan=$("scan");

    if(!video || !feedback)return;

    function cameraState(){

        const active=!video.hidden;

        placeholder.hidden=active;
        frame.hidden=!active;

        state.textContent=active?
            "Active":
            "Éteinte";

        state.classList.toggle("active",active);
    }

    new MutationObserver(cameraState).observe(video,{
        attributes:true,
        attributeFilter:["hidden"]
    });

    function showResult(){

        if(scan.hidden)return;

        const text=msg.textContent.trim();

        feedback.classList.remove(
            "success",
            "error"
        );

        if(!text){
            feedback.textContent=
                "En attente d’un billet.";
            return;
        }

        feedback.textContent=text;

        if(/^ENTREE VALIDEE$/i.test(text)){

            feedback.classList.add("success");

            feedback.textContent=
                "Entrée validée avec succès.";

            if(navigator.vibrate){
                navigator.vibrate(150);
            }

        }else{

            feedback.classList.add("error");

        }
    }

    new MutationObserver(showResult).observe(msg,{
        childList:true,
        subtree:true,
        characterData:true
    });

    new MutationObserver(()=>{
        if(scan.hidden){
            feedback.className="";
            feedback.textContent=
                "En attente d’un billet.";
        }
    }).observe(scan,{
        attributes:true,
        attributeFilter:["hidden"]
    });

    cameraState();

})();
