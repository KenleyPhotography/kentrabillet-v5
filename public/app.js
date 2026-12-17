const $ = id => document.getElementById(id);
let snapshot = null, objectURL, toastTimer;
const money = n => new Intl.NumberFormat('fr-HT', { style: 'currency', currency: 'HTG' }).format(n / 100);
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('viewBox', '0 0 24 24');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); use.setAttribute('href', '#i-' + name); svg.append(use); return svg;
}
function element(tag, text, className) { const node = document.createElement(tag); node.textContent = text; if (className) node.className = className; return node; }
function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 4500); }
function openLogin() { closeMenu(); if (!$('loginDialog').open) $('loginDialog').showModal(); document.body.classList.add('modal-open'); }
function closeLogin() { $('loginDialog').close(); }
$('closeLogin').onclick = closeLogin;
$('loginDialog').addEventListener('click', e => { if (e.target === $('loginDialog')) { const box = e.target.getBoundingClientRect(); if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) closeLogin(); } });
$('loginDialog').addEventListener('close', () => { document.body.classList.remove('modal-open'); $('password').value = ''; $('password').type = 'password'; $('togglePassword').setAttribute('aria-pressed', 'false'); $('togglePassword').setAttribute('aria-label', 'Afficher le mot de passe'); $('loginMsg').textContent = ''; });
$('accountButton').onclick = () => snapshot ? $('dashboard').scrollIntoView({ behavior: 'smooth' }) : openLogin();
$('dashboardLogin').onclick = openLogin;
$('togglePassword').onclick = () => { const show = $('password').type === 'password'; $('password').type = show ? 'text' : 'password'; $('togglePassword').setAttribute('aria-pressed', String(show)); $('togglePassword').setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'); };
function closeMenu() { $('menuToggle').setAttribute('aria-expanded', 'false'); $('menuToggle').setAttribute('aria-label', 'Ouvrir le menu'); $('mainNav').classList.remove('is-open'); $('menuToggle').replaceChildren(icon('menu')); }
$('menuToggle').onclick = () => { const open = $('menuToggle').getAttribute('aria-expanded') !== 'true'; $('menuToggle').setAttribute('aria-expanded', String(open)); $('menuToggle').setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu'); $('mainNav').classList.toggle('is-open', open); $('menuToggle').replaceChildren(icon(open ? 'close' : 'menu')); };
$('mainNav').querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); } });
document.addEventListener('click', e => { if (!e.target.closest('header')) closeMenu(); });
matchMedia('(min-width: 761px)').addEventListener('change', e => { if (e.matches) closeMenu(); });
async function api(path, body) {
  const response = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  let data; try { data = await response.json(); } catch { throw Error('Le serveur est inaccessible. Lancez le projet avec npm run dev.'); }
  if (!response.ok) { if (response.status === 401 && path !== 'login') locked(); throw Error(data.error || 'Le service est indisponible.'); }
  return data;
}
function locked() {
  snapshot = null; document.dispatchEvent(new Event("kb-session-ended")); document.body.classList.add("locked"); stopScanner(); $('dashboardLogin').hidden = false; $('logout').hidden = true; $('connection').textContent = 'Connexion requise'; $('connection').classList.remove('connected'); $('export').disabled = true;
  for (const id of ['revenue', 'issued', 'available', 'used']) $(id).textContent = '—';
  $('stock').textContent = 'Connectez-vous pour retrouver vos billets.'; $('logs').textContent = 'Connectez-vous pour retrouver votre activité.'; $('scannedCode').value = ''; $('confirmScan').disabled = true;
}
function render(data) {
  snapshot = data; document.body.classList.remove("locked"); $('dashboardLogin').hidden = true; $('logout').hidden = false; $('connection').textContent = 'Bonjour, '+(data.profile?.full_name||''); $('connection').classList.add('connected'); $('export').disabled = !data.tickets.length;
  for (const id of ['issued', 'available', 'used']) $(id).textContent = data.stats[id];
  $('revenue').textContent = money(data.stats.revenue).replace(/\s*HTG\s*/, '');
  $('stock').replaceChildren();
  for (const ticket of data.tickets) {
    const row = element('div', '', 'item'), info = element('div', ''); info.append(element('strong', ticket.name), element('code', ticket.code), element('small', money(ticket.price)));
    const action = ticket.status === 'available' ? element('button', 'Choisir') : element('span', ticket.status === 'used' ? 'Entrée validée' : 'Vendu', 'badge');
    if (ticket.status === 'available') { action.type = 'button'; action.onclick = () => { $('code').value = ticket.code; $('code').focus(); }; }
    row.append(info, action); $('stock').append(row);
  }
  if (!data.tickets.length) $('stock').textContent = 'Aucun billet pour le moment.';
  $('logs').replaceChildren();
  for (const log of data.logs) {
    const row = element('div', '', 'item'); row.append(element('code', log.code), element('small', new Date(log.created_at).toLocaleString('fr-FR')), element('span', log.action === 'sold' ? 'Vente enregistrée' : 'Entrée validée', 'badge')); $('logs').append(row);
  }
  if (!data.logs.length) $('logs').textContent = 'Aucune activité pour le moment.';
}
async function refresh() { render(await api('dashboard')); }
async function submit(form, msg, action) {
  if (!snapshot && form.id !== 'loginForm') { openLogin(); return; }
  const buttons = form.querySelectorAll('button'); buttons.forEach(b => b.disabled = true); $(msg).textContent = 'Un instant…';
  try { await action(); } catch (error) { $(msg).textContent = error.message; } finally { buttons.forEach(b => b.disabled = false); }
}
$('loginForm').onsubmit = e => { e.preventDefault(); submit(e.currentTarget, 'loginMsg', async () => { await api('login', { login: $('loginName').value, password: $('password').value }); $('password').value = ''; await refresh(); closeLogin(); toast('Bienvenue dans votre espace.'); }); };
$('logout').onclick = async () => { try { await api('logout', {}); locked(); toast('Vous êtes déconnecté.'); } catch (e) { toast(e.message); } };
$('generateForm').onsubmit = e => { e.preventDefault(); submit(e.currentTarget, 'studioMsg', async () => { const result = await api('tickets', { name: $('eventName').value, quantity: Number($('qty').value), price: Math.round(Number($('price').value) * 100) }); await refresh(); $('studioMsg').textContent = result.codes.length + ' billets créés.'; }); };
for (const [form, input, msg, path, success] of [['sellForm', 'code', 'saleMsg', 'sell', 'Vente enregistrée.'], ['entryForm', 'entryCode', 'entryMsg', 'entry', 'Entrée validée.']]) $(form).onsubmit = e => { e.preventDefault(); submit(e.currentTarget, msg, async () => { const customer=path==='sell'?prompt('Nom du client'):''; if(path==='sell'&&!customer?.trim())throw Error('Client requis.'); await api(path, { code: $(input).value.trim().toUpperCase(),customer }); $(input).value = ''; $(msg).textContent = success; try { await refresh(); } catch { toast('Opération enregistrée. Actualisez les données.'); } }); };
$('refresh').onclick = async () => { if (!snapshot) return openLogin(); try { await refresh(); toast('Vos données sont à jour.'); } catch (e) { toast(e.message); } };
$('eventName').oninput = () => { $('previewName').textContent = $('eventName').value.trim() || 'On se voit là-bas.'; };
$('upload').onchange = e => {
  const file = e.target.files[0]; if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { $('studioMsg').textContent = 'Choisissez un PNG, JPG ou WebP de moins de 5 Mo.'; e.target.value = ''; return; }
  if (objectURL) URL.revokeObjectURL(objectURL); objectURL = URL.createObjectURL(file);
  $('artimg').onload = () => { $('artimg').hidden = false; $('placeholder').hidden = true; clamp(); }; $('artimg').src = objectURL;
};
const zone = $('zone'), art = $('art');
function clamp() { zone.style.left = Math.max(0, Math.min(zone.offsetLeft, art.clientWidth - zone.offsetWidth)) + 'px'; zone.style.top = Math.max(0, Math.min(zone.offsetTop, art.clientHeight - zone.offsetHeight)) + 'px'; }
$('size').oninput = e => { zone.style.width = e.target.value + '%'; clamp(); };
zone.onpointerdown = e => { e.preventDefault(); zone.setPointerCapture(e.pointerId); const dx = e.clientX - zone.getBoundingClientRect().left, dy = e.clientY - zone.getBoundingClientRect().top; zone.onpointermove = v => { const box = art.getBoundingClientRect(); zone.style.left = v.clientX - box.left - dx + 'px'; zone.style.top = v.clientY - box.top - dy + 'px'; clamp(); }; zone.onpointerup = zone.onpointercancel = () => zone.onpointermove = null; };
zone.onkeydown = e => { const moves = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }; if (!moves[e.key]) return; e.preventDefault(); zone.style.left = zone.offsetLeft + moves[e.key][0] + 'px'; zone.style.top = zone.offsetTop + moves[e.key][1] + 'px'; clamp(); };
new ResizeObserver(clamp).observe(art);
function csvCell(value) { let text = String(value); if (/^[=+@\-\t\r]/.test(text)) text = "'" + text; return '"' + text.replaceAll('"', '""') + '"'; }
$('export').onclick = () => { if (!snapshot) return; const rows = [['Événement', 'Code', 'Prix HTG', 'Statut'], ...snapshot.tickets.map(t => [t.name, t.code, (t.price / 100).toFixed(2), t.status])]; const blob = new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }); const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = 'kentra-billets.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
// Decode locally. A scan never submits an entry without operator confirmation.
let scanStream = null, scanFrame = 0, scannerVersion = 0, scanBusy = false;
const scanCanvas = document.createElement('canvas'), scanContext = scanCanvas.getContext('2d', { willReadFrequently: true });
function feedback(message, state = '') { $('scanMsg').textContent = message; $('scanMsg').className = 'scan-feedback' + (state ? ' ' + state : ''); }
function stopScanner() {
  scannerVersion++; cancelAnimationFrame(scanFrame); if (scanStream) scanStream.getTracks().forEach(track => track.stop()); scanStream = null;
  $('scannerVideo').srcObject = null; $('scannerVideo').hidden = true; $('scannerPlaceholder').hidden = false; $('scanFrame').hidden = true; $('stopScan').hidden = true; $('startScan').hidden = false; $('startScan').disabled = false; $('cameraState').textContent = 'Caméra éteinte'; $('cameraState').classList.remove('active');
}
function decodedCode(text) {
  const code = text.trim().toUpperCase();
  if (!/^KB-[A-F0-9]{32}$/.test(code)) { feedback('Ce QR ne contient pas un identifiant de billet Kentra valide.', 'error'); return false; }
  $('scannedCode').value = code; $('confirmScan').disabled = false; feedback('Code détecté. Confirmez pour vérifier et valider l’entrée.', 'ready'); return true;
}
function decodeImage(source, width, height) {
  if (!window.jsQR) throw Error('Le lecteur QR est indisponible. Rechargez la page ou saisissez le code manuellement.');
  const scale = Math.min(1, 960 / Math.max(width, height)); scanCanvas.width = Math.round(width * scale); scanCanvas.height = Math.round(height * scale);
  scanContext.drawImage(source, 0, 0, scanCanvas.width, scanCanvas.height); const pixels = scanContext.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
  return window.jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' });
}
$('startScan').onclick = async () => {
  if (!snapshot) return openLogin();
  stopScanner(); const version = scannerVersion;
  $('scannedCode').value = ''; $('confirmScan').disabled = true;
  if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) return feedback('La caméra nécessite HTTPS ou localhost. Vous pouvez importer une image QR.', 'error');
  if (!window.jsQR) return feedback('Le lecteur QR est indisponible. Rechargez la page.', 'error');
  $('startScan').disabled = true; $('stopScan').hidden = false; feedback('Autorisez la caméra pour scanner un billet.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
    if (version !== scannerVersion) { stream.getTracks().forEach(track => track.stop()); return; }
    scanStream = stream; const video = $('scannerVideo'); video.srcObject = stream; await video.play();
    if (version !== scannerVersion) return;
    video.hidden = false; $('scannerPlaceholder').hidden = true; $('scanFrame').hidden = false; $('startScan').hidden = true; $('stopScan').hidden = false; $('cameraState').textContent = 'Caméra active'; $('cameraState').classList.add('active'); feedback('Placez le QR dans le cadre.');
    let lastScan = 0;
    const tick = time => { if (version !== scannerVersion || !scanStream) return; try { if (video.readyState >= 2 && time - lastScan > 220) { lastScan = time; const result = decodeImage(video, video.videoWidth, video.videoHeight); if (result && decodedCode(result.data)) { stopScanner(); return; } } } catch (error) { stopScanner(); feedback(error.message, 'error'); return; } scanFrame = requestAnimationFrame(tick); };
    scanFrame = requestAnimationFrame(tick);
  } catch (error) {
    if (version !== scannerVersion) return;
    stopScanner(); feedback(error.name === 'NotAllowedError' ? 'Accès à la caméra refusé. Autorisez-le dans votre navigateur ou importez un QR.' : 'Caméra indisponible. Vérifiez son accès ou importez un QR.', 'error');
  }
};
$('stopScan').onclick = () => { stopScanner(); feedback('Scan arrêté.'); };
$('scanFile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return; if (!snapshot) return openLogin();
  stopScanner(); const version = scannerVersion; $('scannedCode').value = ''; $('confirmScan').disabled = true;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) return feedback('Choisissez une image PNG, JPG ou WebP de moins de 5 Mo.', 'error');
  const url = URL.createObjectURL(file);
  try { const image = new Image(); image.src = url; await image.decode(); if (version !== scannerVersion || !snapshot) return; const result = decodeImage(image, image.naturalWidth, image.naturalHeight); if (result) decodedCode(result.data); else feedback('Aucun QR lisible dans cette image. Essayez une photo plus nette.', 'error'); } catch (error) { if (version === scannerVersion) feedback(error.message || 'Image illisible.', 'error'); } finally { URL.revokeObjectURL(url); }
};
$('confirmScan').onclick = async () => {
  if (!snapshot) return openLogin(); if (scanBusy || !$('scannedCode').value) return;
  scanBusy = true; $('confirmScan').disabled = true; $('startScan').disabled = true; $('scanFile').disabled = true; feedback('Vérification du billet…');
  try { await api('entry', { code: $('scannedCode').value }); feedback('Entrée validée. Bienvenue !', 'success'); $('scannedCode').value = ''; try { await refresh(); } catch { toast('Entrée enregistrée. Actualisez les données.'); } }
  catch (error) { feedback(error.message, 'error'); }
  finally { scanBusy = false; $('startScan').disabled = false; $('scanFile').disabled = false; }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) stopScanner(); });
window.addEventListener('pagehide', stopScanner);
if ('IntersectionObserver' in window) new IntersectionObserver(entries => { if (!entries[0].isIntersecting) stopScanner(); }).observe($('scanner'));
refresh().catch(e => { if (!e.message.includes('Connectez-vous')) $('loginMsg').textContent = e.message; });

$('registerOpen').onclick=()=>{closeLogin();$('registerDialog').showModal();};
$('registerClose').onclick=()=>$('registerDialog').close();
$('registerForm').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));if(d.password!==d.confirm){$('registerMsg').textContent='Mots de passe différents.';return;}delete d.confirm;try{const r=await api('register',d);e.target.reset();$('registerMsg').textContent=r.message;}catch(err){$('registerMsg').textContent=err.message;}};
document.querySelectorAll('a[href="#studio"],a[href="#ticketStudio"]').forEach(a=>a.addEventListener('click',e=>{if(!snapshot){e.preventDefault();openLogin();}}));
