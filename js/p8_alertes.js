// p8_alertes - alertes sur le téléphone (v2, 24/11/2026).
// JL (23/11/2026) : « Comment fait on pour que ça lui envoi des notifs genre comme
// telegram ? » ; arbitrage : notifications de l'appli, envoyées par Firebase.
// Sur iPhone, l'appli doit d'abord être sur l'écran d'accueil : on le lui explique
// en trois étapes au lieu d'un message d'erreur.

const CLE_ALERTES = 'adecider.alertes';
// v9 (29/11/2026) : alertes standard du navigateur, envoyées par le serveur OVH (plus de Firebase).
function alertesPossibles() {
  return SOURCE.mode === 'serveur' && !!CFG.api && 'serviceWorker' in navigator && 'Notification' in window && 'PushManager' in window;
}
function surIphone() { return /iPhone|iPad|iPod/.test(navigator.userAgent); }
function horsEcranAccueil() {
  return !(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
}

// v15 (01/12/2026, JL : « Possible de faire une application pour l'ordi aussi ? » ; choix : « Oui, ajoute le bouton ») :
// à l'ordinateur, « Installer l'appli » dans le menu de gauche quand le navigateur le permet (Chrome, Edge),
// ou la marche à suivre dans Safari sur Mac. Rien une fois l'appli installée.
function surMacSafari() {
  const u = navigator.userAgent;
  return /Macintosh/.test(u) && /Safari/.test(u) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(u) && !navigator.maxTouchPoints;
}
function installation() {
  if (!horsEcranAccueil()) return null;
  if (window.__installer) return async () => {
    const e = window.__installer;
    try { await e.prompt(); const r = await e.userChoice; if (r && r.outcome === 'accepted') window.__installer = null; } catch (er) { window.__installer = null; }
    rendreCote();
  };
  if (surMacSafari()) return () => toast('Dans Safari : menu Fichier, puis « Ajouter au Dock ».');
  return null;
}
document.addEventListener('paraphe-installable', () => rendreCote());
window.addEventListener('appinstalled', () => { window.__installer = null; rendreCote(); });

// v4 (24/11/2026, JL : invitation « Activer » remplacée par une petite cloche
// discrète en haut). Point rose : alertes pas encore activées sur cet appareil.
function cloche(etat, action) {
  const b = $('#btn-alerte');
  b.hidden = false;
  // v10 : la cloche devient une ligne du menu ⋮ ; un point rouge sur ⋮ tant que les alertes sont à activer.
  b.className = 'm-item cloche' + (etat === 'active' ? ' active' : etat === 'attend' ? ' attend' : '');
  const lib = etat === 'active' ? 'Notifications activées' : etat === 'bloquee' ? 'Notifications bloquées' : 'Activer les notifications';
  b.setAttribute('aria-label', lib);
  b.innerHTML = '';
  b.append(icone('cloche'), el('span', null, lib));
  b.onclick = () => { fermerMenu(); action(); };
  $('#btn-menu').classList.toggle('attend', etat === 'attend');
}

function rendreAlerte() {
  const b = $('#btn-alerte');
  b.hidden = true; b.innerHTML = ''; b.onclick = null;
  $('#btn-menu').classList.remove('attend');
  const actif = () => toast('Alertes activées.');
  if (SOURCE.mode === 'exemples') {
    if (S.notifs) cloche('active', actif);
    else cloche('attend', () => { S.notifs = true; rendreAlerte(); toast('Alertes activées.'); });
    return;
  }
  if (surIphone() && horsEcranAccueil() && (CFG.api || CFG.firebase)) { cloche('attend', ouvrirAideIphone); return; }
  if (!alertesPossibles()) return;
  if (Notification.permission === 'denied') {
    cloche('bloquee', () => toast('Alertes bloquées (réglages du téléphone).'));
    return;
  }
  if (Notification.permission === 'granted' && lireLocal(CLE_ALERTES) === 'oui') { cloche('active', actif); return; }
  cloche('attend', activerAlertes);
}

function ouvrirAideIphone() {
  const f = $('#feuille');
  f.innerHTML = '';
  f.append(
    el('div', { class: 'poignee' }),
    el('h3', null, 'Alertes sur iPhone'),
    el('ol', { class: 'etapes' }, [
      el('li', null, [el('b', null, 'Partager'), ' : carré avec une flèche vers le haut, en bas de Safari.']),
      el('li', null, [el('b', null, "Sur l'écran d'accueil"), ', puis « Ajouter ».']),
      el('li', null, ["Ouvrir « Paraphe » depuis la nouvelle icône, puis ", el('b', null, 'Activer'), '.']),
    ]),
    el('button', { class: 'envoyer', style: { background: 'var(--violet)' }, onclick: () => depiler() }, 'Fermer'),
  );
  f.hidden = false; $('#voile').hidden = false;
  empiler(() => { f.hidden = true; $('#voile').hidden = true; });
}

function octetsCle(b64u) {
  const t = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const brut = atob(t + '='.repeat((4 - t.length % 4) % 4));
  return Uint8Array.from(brut, c => c.charCodeAt(0));
}
function b64uOctets(o) { let s = ''; new Uint8Array(o).forEach(c => { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

// v9 : abonnement du téléphone, lié à la clé du serveur OVH. Un ancien abonnement (Firebase, v8) ou lié
// à une autre clé est remplacé sans rien demander : l'autorisation déjà donnée suffit.
async function abonnementAlertes() {
  const reg = await navigator.serviceWorker.register('sw.js');
  await navigator.serviceWorker.ready;
  if (!S.cleAlertes) throw new Error("clé d'alerte pas encore reçue");
  let ab = await reg.pushManager.getSubscription();
  if (ab) {
    const k = ab.options && ab.options.applicationServerKey;
    if (!k || b64uOctets(k) !== S.cleAlertes) { try { await ab.unsubscribe(); } catch (e) {} ab = null; }
  }
  if (!ab) ab = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octetsCle(S.cleAlertes) });
  ecouterAlertes();
  return ab.toJSON();
}
// Appli ouverte : l'alerte s'affiche aussi en message dans l'appli, qui se remet à jour.
let ALERTES_ECOUTE = false;
function ecouterAlertes() {
  if (ALERTES_ECOUTE || !navigator.serviceWorker) return;
  ALERTES_ECOUTE = true;
  navigator.serviceWorker.addEventListener('message', ev => {
    const m = ev.data || {};
    if (m.type !== 'alerte') return;
    toast((m.titre || 'Nouveau') + (m.corps ? ' - ' + m.corps : ''));
    SOURCE.recharger();
  });
}

async function activerAlertes() {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Alertes refusées.'); rendreAlerte(); return; }
    const ab = await abonnementAlertes();
    await SOURCE.abonner(ab);
    ecrireLocal(CLE_ALERTES, 'oui');
    ecrireLocal(CLE_ALERTES + '.jeton', ab.endpoint);
    rendreAlerte();
    toast('Alertes activées.');
  } catch (e) {
    toast("Les alertes n'ont pas pu s'activer : " + (e.message === 'hors-ligne' ? 'pas de connexion.' : e.message));
  }
}

// À chaque ouverture : le service de fond garde l'appli lisible sans réseau, et l'abonnement
// est renouvelé en silence s'il a changé (v9 : passage de Firebase au serveur OVH compris).
async function preparerAlertes() {
  if (SOURCE.mode !== 'serveur' || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
  try { await navigator.serviceWorker.register('sw.js'); } catch (e) { return; }
  ecouterAlertes();
  if (!alertesPossibles() || Notification.permission !== 'granted' || lireLocal(CLE_ALERTES) !== 'oui') return;
  // La clé du serveur arrive avec l'état : on attend le premier chargement (10 secondes au plus).
  for (let i = 0; i < 20 && !S.cleAlertes; i++) await new Promise(ok => setTimeout(ok, 500));
  if (!S.cleAlertes) return;
  try {
    const ab = await abonnementAlertes();
    if (ab.endpoint !== lireLocal(CLE_ALERTES + '.jeton')) { await SOURCE.abonner(ab); ecrireLocal(CLE_ALERTES + '.jeton', ab.endpoint); }
  } catch (e) {}
}
