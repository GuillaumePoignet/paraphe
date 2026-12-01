// p2_serveur - lecture et écriture par le script Google (v2, 24/11/2026).
// JL (23/11/2026) : « Google mais quel lien par rapport aux notif ? », puis
// « Oui, je te prépare le plan » : tableau + script Google, alertes par Firebase.
// Le réglage (adresse du script, Firebase) vient de config.js, chargé avant la page.
// v3 (24/11/2026) : envoi des fichiers joints (televerser) ; plus de lecture de texte.
// v9 (29/11/2026, JL : « J'ai Ovh, ca change quoi » ; « mais a quoi ca sert plutot que sur github ? ») :
// la page reste ici, elle parle au serveur OVH (CFG.api) ; une pièce envoyée y est rangée (« fid »),
// une vidéo ou un fichier à télécharger s'ouvre par une adresse signée (lienFichier).

const CFG = (typeof self !== 'undefined' && self.CONFIG_A_DECIDER) || {};
const CLE_JETON = 'adecider.jeton', CLE_ETAT = 'adecider.etat';
function lireLocal(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function ecrireLocal(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

async function appel(action, donnees) {
  const corps = Object.assign({ action, jeton: lireLocal(CLE_JETON) }, donnees || {});
  let r;
  try { r = await fetch(CFG.api || CFG.script, { method: 'POST', body: JSON.stringify(corps), redirect: 'follow' }); }
  catch (e) { throw new Error('hors-ligne'); }
  let j;
  try { j = await r.json(); } catch (e) { throw new Error('hors-ligne'); }
  if (!j.ok && j.code === 'session') { ecrireLocal(CLE_JETON, null); ecrireLocal(CLE_ETAT, null); afficherConnexion(); throw new Error('session'); }
  if (!j.ok) throw new Error(j.erreur || 'Erreur');
  return j;
}

const PIECES_LUES = {};
// v8 (JL : « ça rame pour chargé un fichier ») : côté Sophia, les pièces des premiers arbitrages
// en attente et la bibliothèque des PDF se chargent en fond, pendant qu'elle lit la liste ;
// le document s'ouvre alors sans attendre. Les vidéos ne sont pas préchargées.
let PRECHARGE = false;
async function prechargerPieces() {
  if (PRECHARGE || !S.moi || S.moi.role !== 'deputee' || document.hidden) return;
  PRECHARGE = true;
  try {
    if (typeof pdfjs === 'function') await pdfjs().catch(() => {});
    const liste = S.demandes.slice().sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0)).slice(0, 4)
      .flatMap(d => (d.pieces || []).slice(0, 2)).filter(p => (p.gid || p.fid) && !p.video && !PIECES_LUES[p.gid || p.fid]);
    for (const p of liste) { try { await SOURCE.lirePiece(p); } catch (e) { break; } }
  } finally { PRECHARGE = false; }
}
function octetsBase64(b64) { const s = atob(b64), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; }
function base64De(blob) {
  return new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => ko(new Error('Lecture du message vocal impossible')); r.readAsDataURL(blob); });
}

function appliquerEtat(j) {
  S.moi = j.moi;
  if (j.cleAlertes) S.cleAlertes = j.cleAlertes;
  S.archives = new Set(j.archives || []);
  // v10 (29/11/2026, JL : « quand elle valide un arbitrage il doit partir automatiquement en histoirque, il faut pas que
  // y'au un temps d'actualisation ») : un état du serveur demandé avant que la réponse y soit arrivée ne fait pas
  // revenir la demande ; la décision prise ici reste affichée jusqu'à ce que le serveur la montre (2 minutes au plus).
  S.demandes = j.demandes || [];
  S.brouillons = j.brouillons || [];   // v12
  S.tranchees = (j.tranchees || []).map(d => ({ demande: d, choix: d.choix, commentaire: d.commentaire, le: d.tranche_le }));
  // L'état porte l'agenda de J-7 à J+20 ; les jours chargés en plus (défilement) sont gardés.
  const debut = ajouterJours(debutJour(maintenant()), -7);
  const vu = new Set(S.tranchees.map(x => x.demande.id)), attente = new Set(S.demandes.map(x => x.id));
  S.local.forEach((o, id) => {
    const fini = o.annule ? !vu.has(id) : !attente.has(id) && vu.has(id);
    if (fini || Date.now() - o.t > 120000) { S.local.delete(id); return; }
    if (o.annule) {
      S.tranchees = S.tranchees.filter(x => x.demande.id !== id);
      if (!attente.has(id)) S.demandes.push(o.trace.demande);
    } else {
      S.demandes = S.demandes.filter(x => x.id !== id);
      if (!vu.has(id)) S.tranchees.unshift(o.trace);
    }
  });
  if (S.ordreLocal) {
    const R = S.ordreLocal.rangs, ecart = S.demandes.some(d => d.id in R && d.rang !== R[d.id]);
    if (!ecart || Date.now() - S.ordreLocal.t > 120000) S.ordreLocal = null;
    else S.demandes.forEach(d => { if (d.id in R) d.rang = R[d.id]; });
  }
  if (!S.agenda.length) S.agenda = j.agenda || [];
  else fusionnerAgenda(j.agenda || [], debut, ajouterJours(debut, 28));
}

const SOURCE = {
  mode: 'serveur',
  async demarrer() {
    if (!lireLocal(CLE_JETON)) { afficherConnexion(); return false; }
    const cache = lireLocal(CLE_ETAT);
    if (cache) { try { appliquerEtat(JSON.parse(cache)); toutRendre(); } catch (e) {} }
    return this.recharger();
  },
  async recharger() {
    try {
      const j = await appel('etat');
      appliquerEtat(j);
      ecrireLocal(CLE_ETAT, JSON.stringify(j));
      S.horsLigne = false;
      setTimeout(prechargerPieces, 1200);
    } catch (e) {
      if (e.message === 'session') return false;
      S.horsLigne = true;
    }
    toutRendre();
    return true;
  },
  async connexion(nom, code) {
    const j = await appel('connexion', { nom, code });
    ecrireLocal(CLE_JETON, j.jeton);
    return j;
  },
  deconnexion() { ecrireLocal(CLE_JETON, null); ecrireLocal(CLE_ETAT, null); location.hash = ''; location.reload(); },
  // v5 : le message vocal part avec la réponse ; le script le range dans le Drive.
  async decider(t) {
    const d = { id: t.demande.id, choix: t.choix, commentaire: t.commentaire };
    if (t.vocal && t.vocal.blob) d.vocal = { mime: t.vocal.mime, duree: t.vocal.duree, contenu: await base64De(t.vocal.blob) };
    await appel('decider', d);
  },
  async annuler(t) { await appel('annuler', { id: t.demande.id }); },
  async deposer(q) { return appel('deposer', { demande: q }); },
  // v10 : l'équipe corrige une demande tant qu'elle n'est pas tranchée.
  async modifier(id, q) { return appel('modifier', { id, demande: q }); },
  // v10 (30/11/2026) : l'ordre voulu par l'équipe ; il reste affiché ici jusqu'à ce que le serveur le montre.
  async ordonner(ids) { poserOrdre(ids); return appel('ordonner', { ids }); },
  async archiver(id, archive) { const r = await appel('archiver', { id, archive }); if (archive) S.archives.add(id); else S.archives.delete(id); return r; },
  // v11 (01/12/2026) ; v12 (JL : « en gros il faut un clé par personne », « chacun peut brancher son ia ») :
  // la clé de l'IA de ce compte : créer, couper ou lire son état.
  async cleIA(mode) { return appel('cleIA', { mode }); },
  // v12 (JL : « possibilité de mettre un arbitrage en brouillon ») : envoyer un brouillon à Sophia, ou le supprimer.
  async envoyer(id) { return appel('envoyer', { id }); },
  async supprimerBrouillon(id) { return appel('supprimerBrouillon', { id }); },
  async deposerDoc(o) { return appel('deposerDoc', o); },
  async televerser(nom, mime, contenu) { return appel('televerser', { nom, mime, contenu }); },
  // v8 (26/11/2026, JL : « Si jamais tu trouves le moyen de pouvoir importer de gros fichiers ») :
  // le script ouvre l'envoi, la page verse le fichier par morceaux de 8 Mo directement dans le Drive
  // (chaque morceau retenté trois fois), puis le script referme l'envoi et rend la pièce.
  async envoyerGros(fichier, progression) {
    const o = await appel('ouvrirEnvoi', { nom: fichier.name, mime: fichier.type || 'application/octet-stream', taille: fichier.size });
    const MORCEAU = 8 * 1024 * 1024, total = fichier.size;
    let debut = 0, fin = null;
    while (debut < total) {
      const bout = Math.min(debut + MORCEAU, total);
      let r = null;
      for (let essai = 0; essai < 3 && !r; essai++) {
        try {
          const x = await fetch(o.url, { method: 'PUT', headers: { 'Content-Range': 'bytes ' + debut + '-' + (bout - 1) + '/' + total }, body: fichier.slice(debut, bout) });
          if (x.status === 308 || x.ok) r = x;
        } catch (e) { await new Promise(ok => setTimeout(ok, 1500 * (essai + 1))); }
      }
      if (!r) throw new Error('Envoi interrompu (réseau).');
      debut = bout;
      if (progression) progression(debut / total);
      if (r.ok) fin = await r.json();
    }
    if (!fin || !fin.id) throw new Error('Échec de l\'envoi.');
    return appel('finirEnvoi', { gid: fin.id });
  },
  // v9 : l'abonnement standard du navigateur (plus de Firebase).
  async abonner(abonnement) { return appel('abonner', { abonnement }); },
  // v9 : adresse signée (6 heures) d'un fichier rangé chez OVH, pour la vidéo ou le téléchargement.
  async lienFichier(p, telecharger) { const j = await appel('lienFichier', { fid: p.fid }); return j.url + (telecharger ? '&telecharger=1' : ''); },
  // v5 : le contenu d'une pièce, servi par le script (gardé en mémoire le temps de la visite).
  async lirePiece(p) {
    const cle = p.fid || p.gid;
    if (!cle) return { ouvrir: true, erreur: 'Ce lien s\'ouvre dans le navigateur.' };
    if (PIECES_LUES[cle]) return PIECES_LUES[cle];
    let j;
    try { j = await appel('piece', p.fid ? { fid: p.fid } : { gid: p.gid }); }
    catch (e) { if (e.message === 'hors-ligne' || e.message === 'session') throw e; return { ouvrir: true, erreur: e.message }; }
    const r = { mime: j.mime, octets: octetsBase64(j.contenu) };
    PIECES_LUES[cle] = r;
    return r;
  },
  // v5 : une plage de l'agenda, pour le défilement sans fin.
  async chargerAgenda(debut, jours) {
    const j = await appel('agenda', { debut: new Date(debut).toISOString(), jours });
    fusionnerAgenda(j.agenda || [], debut, ajouterJours(debut, jours));
  },
};
