// sw.js - service de fond de l'appli « Paraphe », ex « À décider » (v2, 24/11/2026 ; v6, 25/11/2026).
// 1. Reçoit les alertes quand l'appli est fermée et les affiche ;
//    un toucher ouvre la demande (lien fourni par le serveur).
// 2. Garde une copie des fichiers de l'appli : elle s'ouvre même sans réseau.
// v9 (29/11/2026) : alertes standard envoyées par le serveur OVH, sans Firebase.
importScripts('config.js');
const CFG = self.CONFIG_A_DECIDER || {};
const ADRESSE = new URL('./', self.location.href).href;

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (err) { m = { titre: e.data ? e.data.text() : 'Paraphe' }; }
  const titre = m.titre || 'Paraphe', ancre = m.ancre || '';
  e.waitUntil(Promise.all([
    // Repris de la v5 : petite icône seule, une alerte par demande (tag), un toucher ouvre la demande.
    self.registration.showNotification(titre, { body: m.corps || '', badge: ADRESSE + 'icones/badge.png', icon: ADRESSE + 'icones/192.png', tag: ancre || undefined, data: { lien: ADRESSE + ancre } }),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.forEach(c => c.postMessage({ type: 'alerte', titre, corps: m.corps || '' }))),
  ]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const lien = (e.notification.data && e.notification.data.lien) || ADRESSE;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.indexOf(ADRESSE) === 0);
    if (c) return c.navigate(lien).then(x => (x || c).focus()).catch(() => c.focus());
    return self.clients.openWindow(lien);
  }));
});

const CACHE = 'paraphe-v9';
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
