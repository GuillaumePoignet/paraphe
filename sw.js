// sw.js - service de fond de l'appli « Paraphe », ex « À décider » (v2, 24/11/2026 ; v6, 25/11/2026).
// 1. Reçoit les alertes Firebase quand l'appli est fermée et les affiche ;
//    un toucher ouvre la demande (lien fourni par le serveur).
// 2. Garde une copie des fichiers de l'appli : elle s'ouvre même sans réseau.
importScripts('config.js', 'lib/firebase-app-compat.js', 'lib/firebase-messaging-compat.js');

const CFG = self.CONFIG_A_DECIDER || {};
if (CFG.firebase) {
  firebase.initializeApp(CFG.firebase);
  firebase.messaging();
}

const CACHE = 'paraphe-v8';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// v8 (26/11/2026, JL : « ça rame [...] Même pour rentrer dans l'appli ») :
// - fichiers marqués d'une empreinte (?v=...), bibliothèques, polices, icônes : la copie gardée
//   d'abord, sans attendre le réseau (une nouvelle version porte une nouvelle empreinte) ;
// - la page, la liste des morceaux, le réglage : le réseau d'abord, mais au plus 2,5 secondes,
//   puis la copie gardée (réseau lent ou absent).
function garder(req, r) { if (r && r.ok) { const copie = r.clone(); caches.open(CACHE).then(c => c.put(req, copie)); } return r; }
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  const fige = /[?&]v=/.test(u.search) || /\/(lib|polices|icones)\//.test(u.pathname);
  if (fige) {
    e.respondWith(caches.match(e.request).then(c => c || fetch(e.request).then(r => garder(e.request, r))));
    return;
  }
  const reseau = fetch(e.request).then(r => garder(e.request, r));
  const delai = new Promise(ok => setTimeout(ok, 2500)).then(() => caches.match(e.request, { ignoreSearch: true }));
  e.respondWith(Promise.race([reseau, delai.then(c => c || reseau)])
    .then(r => r || reseau)
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
