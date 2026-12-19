const $=id=>document.getElementById(id);let stream=null;async function api(p,b){const r=await fetch('/api/agent/'+p,b?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}:{});const d=await r.json();if(!r.ok)throw Error(d.error);return d;}function stop(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('video').hidden=true;}async function me(){try{const d=await api('me');$('agent').textContent=d.username;$('login').hidden=true;$('scan').hidden=false;}catch(e){stop();$('login').hidden=false;$('scan').hidden=true;}}$('login').onsubmit=async e=>{e.preventDefault();try{await api('login',{username:$('username').value,password:$('password').value});$('msg').textContent='';await me();}catch(e){$('msg').textContent=e.message;}finally{$('password').value='';}};let entryBusy = false;

$('entry').onsubmit = async e => {
    e.preventDefault();

    if(entryBusy) return;

    const code = $('code').value.trim().toUpperCase();

    if(!code){
        $('msg').textContent = 'Saisissez un code.';
        return;
    }

    entryBusy = true;

    const buttons = $('entry').querySelectorAll('button');

    buttons.forEach(b => b.disabled = true);

    $('msg').textContent = 'Verification en cours...';

    try {

        const result = await api('entry',{code});

        if(result.ok !== true){
            throw Error('Billet refuse');
        }

        $('msg').textContent = 'ENTREE VALIDEE';
        $('code').value = '';

    }catch(error){

        $('msg').textContent = error.message;

    }finally{

        entryBusy = false;
        buttons.forEach(b => b.disabled = false);
    }
};
function decode(im,w,h){const c=document.createElement('canvas'),s=Math.min(1,1000/Math.max(w,h));c.width=Math.round(w*s);c.height=Math.round(h*s);const ctx=c.getContext('2d');ctx.drawImage(im,0,0,c.width,c.height);const d=ctx.getImageData(0,0,c.width,c.height);return jsQR(d.data,d.width,d.height)?.data;}function tick(){if(!stream)return;const v=$('video');if(v.videoWidth){const code=decode(v,v.videoWidth,v.videoHeight);if(code){$('code').value=code;stop();return;}}requestAnimationFrame(tick);}$('camera').onclick=async()=>{try{stop();stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});$('video').srcObject=stream;$('video').hidden=false;tick();}catch(e){$('msg').textContent=e.message;}};$('stop').onclick=stop;$('image').onchange=async()=>{try{const im=await createImageBitmap($('image').files[0]);$('code').value=decode(im,im.width,im.height)||'';im.close();if(!$('code').value)throw Error('QR introuvable');}catch(e){$('msg').textContent=e.message;}};$('logout').onclick=async()=>{try{await api('logout',{});await me();}catch(e){$('msg').textContent=e.message;}};window.addEventListener('pagehide',stop);setInterval(()=>{if(!$('scan').hidden)me();},30000);me();
/* KENTRA SCANNER STATUS FIX */
(() => {
    const msg = document.getElementById('msg');
    const code = document.getElementById('code');

    function clearResult(){
        if(msg) msg.textContent = '';
    }

    document.getElementById('camera')
        ?.addEventListener('click', clearResult);

    document.getElementById('image')
        ?.addEventListener('change', clearResult);

    code?.addEventListener('input', clearResult);
})();

