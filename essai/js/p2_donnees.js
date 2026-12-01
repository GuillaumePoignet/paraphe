// p2_donnees - EXEMPLES FICTIFS pour la version d'essai (23/11/2026).
// v2 (24/11/2026) : même forme de données que le serveur (SOURCE).
// v3 (24/11/2026) : pièces jointes au lieu de textes recopiés.
// v5 (24/11/2026) : pôles (Cabinet, Com, Légistique), urgent, pièces d'exemple
// lisibles dans la visionneuse (FICHIERS_EXEMPLE, ajoutés par la construction),
// agenda d'exemple sur tous les jours, pour le défilement sans fin.
// v6 (25/11/2026) : les dépôts de l'équipe sont des messages, sans type ni échéance ;
// « #equipe » dans l'adresse montre l'appli côté équipe, avec des réponses de Sophia.
// Aucune personne réelle, aucun chiffre réel.

function aJour(decalage, h, m) {
  const d = ajouterJours(debutJour(maintenant()), decalage);
  d.setHours(h, m || 0, 0, 0);
  return d.toISOString();
}
function ilYa(minutes) { return new Date(maintenant() - minutes * 60000).toISOString(); }
// exemple = clé d'un fichier de FICHIERS_EXEMPLE (sinon, la pièce n'a pas de vrai fichier).
function pieceExemple(nom, exemple, mime) { return { nom, titre: nom, mime: mime || '', exemple: exemple || '', ouvrir: '#' }; }

// Agenda d'exemple : quelques rendez-vous fixes autour d'aujourd'hui, puis une semaine type pour les autres jours.
function agendaExemple(k) {
  const fixes = {
    0: [{ titre: "Point d'équipe du matin", lieu: 'Permanence, 20e', h: [9, 0, 9, 45], docs: [pieceExemple('Ordre du jour', 'note')] },
        { titre: 'Rendez-vous avec le collectif de locataires Exemple', lieu: 'Permanence, 20e', h: [10, 30, 11, 30], docs: [pieceExemple('Note de rendez-vous', 'note')] },
        { titre: 'Séance publique', lieu: 'Assemblée nationale', h: [15, 0, 19, 0] },
        { titre: 'Interview radio - Radio Exemple', lieu: 'Studio, 11e', h: [19, 30, 20, 0], docs: [pieceExemple("Questions de l'interview", 'questions')] }],
    1: [{ titre: 'Commission des affaires étrangères', lieu: 'Assemblée nationale', h: [9, 0, 11, 0] },
        { titre: 'Déjeuner avec une élue du 11e', lieu: 'Restaurant, 11e', h: [12, 30, 14, 0], docs: [pieceExemple('Note de rendez-vous', 'note')] },
        { titre: 'Permanence parlementaire', lieu: 'Permanence, 20e', h: [17, 0, 19, 0], docs: [pieceExemple('Dossiers du jour', 'note')] }],
    2: [{ titre: 'Conseil de Paris', lieu: 'Hôtel de Ville', journee: true }],
    3: [{ titre: 'Réunion publique', lieu: 'Salle municipale, 20e', h: [19, 0, 21, 30], docs: [pieceExemple("Trame d'intervention", 'note')] }],
    4: [{ titre: "Visite d'une école", lieu: '11e', h: [10, 0, 11, 30] }],
  };
  const type = {
    1: [{ titre: "Réunion d'équipe", lieu: 'Permanence, 20e', h: [9, 30, 10, 30] }, { titre: 'Questions au gouvernement', lieu: 'Assemblée nationale', h: [15, 0, 16, 0] }],
    2: [{ titre: 'Commission des affaires étrangères', lieu: 'Assemblée nationale', h: [9, 30, 12, 0] }, { titre: 'Rendez-vous associatif', lieu: 'Permanence, 20e', h: [17, 0, 18, 0] }],
    3: [{ titre: 'Groupe parlementaire', lieu: 'Assemblée nationale', h: [10, 0, 12, 0] }, { titre: 'Séance publique', lieu: 'Assemblée nationale', h: [15, 0, 19, 0] }],
    4: [{ titre: 'Permanence parlementaire', lieu: 'Permanence, 20e', h: [14, 0, 17, 0] }],
    5: [{ titre: 'Rencontre de quartier', lieu: '20e', h: [18, 30, 20, 0] }],
    6: [{ titre: 'Marché du quartier', lieu: '11e', h: [10, 0, 11, 30] }],
    0: [],
  };
  const jour = ajouterJours(debutJour(maintenant()), k);
  const liste = fixes[k] || type[jour.getDay()];
  // v7 : couleurs comme dans l'Agenda du Cabinet (palette de Google Agenda), par sorte de rendez-vous.
  const couleur = (t) => /Séance|Questions au gouvernement/.test(t) ? '#D50000' : /Commission|Groupe/.test(t) ? '#3F51B5'
    : /Interview|Radio/.test(t) ? '#F4511E' : /Conseil de Paris/.test(t) ? '#8E24AA' : /équipe/.test(t) ? '#616161' : '#33B679';
  return liste.map((e, i) => e.journee
    ? { id: 'x' + k + '-' + i, titre: e.titre, lieu: e.lieu, journee: true, debut: aJour(k, 0), fin: aJour(k + 1, 0), docs: [], couleur: couleur(e.titre) }
    : { id: 'x' + k + '-' + i, titre: e.titre, lieu: e.lieu, debut: aJour(k, e.h[0], e.h[1]), fin: aJour(k, e.h[2], e.h[3]), docs: e.docs || [], couleur: couleur(e.titre) });
}

function donneesExemple() {
  const agenda = [];
  for (let k = S.agPlage.de; k <= S.agPlage.a; k++) agenda.push(...agendaExemple(k));

  const demandes = [
    { id: 'q1', type: 'courrier', pole: 'cabinet', urgent: true, depose_par: 'Guillaume', depose_le: ilYa(95), echeance: aJour(0, 20),
      titre: 'Courrier au préfet de police pour Madame B., titre de séjour',
      mot: 'Prêt à partir, sur le modèle des courriers déjà envoyés au préfet.',
      pieces: [pieceExemple('2026_11_24_Courrier_Prefet_Madame_B.pdf', 'courrier')] },
    { id: 'q2', type: 'message', pole: 'com', depose_par: 'Julien', depose_le: ilYa(40), echeance: ilYa(40),
      titre: 'Visuel et message pour annoncer la permanence',
      pieces: [pieceExemple('Visuel permanence.png', 'visuel', 'image/png')] },
    { id: 'q3', type: 'rdv', pole: 'cabinet', depose_par: 'Guillaume', depose_le: ilYa(180), echeance: aJour(1, 18),
      titre: "Rendez-vous avec l'association Exemple du 20e",
      creneau: { debut: aJour(3, 10, 0), fin: aJour(3, 11, 0), lieu: 'Permanence, 20e' },
      mot: 'Plutôt oui. Première demande de leur part, sur les loyers du quartier.' },
    { id: 'q8', type: 'message', pole: 'legistique', depose_par: 'Anthony', depose_le: ilYa(60), echeance: ilYa(60),
      titre: 'Amendement sur le projet de loi Exemple, article 3',
      mot: 'À déposer avant jeudi midi. Cosignatures du groupe en cours.',
      pieces: [pieceExemple('Amendement article 3.pdf', 'amendement')] },
    { id: 'q4', type: 'message', pole: 'com', depose_par: 'Julien', depose_le: ilYa(25), echeance: ilYa(25),
      titre: 'Vidéo courte sur la séance de mardi',
      pieces: [Object.assign(pieceExemple('Extrait séance.mp4', '', 'video/mp4'), { video: true })] },
    { id: 'q5', type: 'media', pole: 'com', depose_par: 'Julien', depose_le: ilYa(300), echeance: aJour(3, 12),
      titre: 'Invitation dans la matinale de Radio Exemple',
      creneau: { debut: aJour(1, 9, 15), fin: aJour(1, 9, 30), lieu: 'Studio, 11e' },
      mot: 'Radio locale, émission matinale. Audience à vérifier.' },
    // v11 (01/12/2026) : fiches Invitation et RDV, comme dans le document « Arbitrages » (v12 : l'une préparée par l'IA de Guillaume).
    { id: 'q9', type: 'invitation', pole: 'cabinet', depose_par: 'Guillaume', ia: true, depose_le: ilYa(10), echeance: ilYa(10),
      titre: "Réception d'une ambassade (exemple) pour l'anniversaire de relations diplomatiques",
      fiche: { interlocuteur: 'Ambassadrice (exemple)', debut: aJour(16, 17, 0), fin: aJour(16, 19, 30), lieu: "Résidence de l'ambassade, 16e" },
      mot: "Table ronde sur la relation bilatérale ; présentation d'un timbre commémoratif." },
    { id: 'q10', type: 'rdv', pole: 'cabinet', depose_par: 'Guillaume', depose_le: ilYa(70), echeance: ilYa(70),
      titre: "Demande de rendez-vous d'un habitant du 20e qui veut s'engager dans la campagne",
      fiche: { interlocuteur: 'Habitant du 20e (exemple)', lieu: '', aconvenir: true } },
    // v4 : deux infos, sans rien à valider.
    { id: 'q6', type: 'info', pole: 'cabinet', depose_par: 'Guillaume', depose_le: ilYa(20), echeance: ilYa(20),
      titre: 'Compte rendu du conseil de quartier Exemple',
      pieces: [pieceExemple('Compte rendu conseil de quartier.pdf', 'note')] },
    { id: 'q7', type: 'info', pole: 'com', depose_par: 'Claude', depose_le: ilYa(150), echeance: ilYa(150),
      titre: 'Revue de presse de la circonscription',
      mot: 'Trois articles sur le 20e cette semaine.' },
  ];

  // v6 : réponses déjà données, vues côté équipe sur les envois mêmes.
  const tranchees = [
    { choix: 'oui', commentaire: 'Oui, mais on enlève la dernière phrase.', le: ilYa(12),
      demande: { id: 'r1', type: 'message', pole: 'cabinet', depose_par: 'Guillaume', depose_le: ilYa(130), titre: 'Réponse à la lettre du collectif de parents Exemple', pieces: [pieceExemple('Réponse collectif parents.pdf', 'courrier')] } },
    { choix: 'revoir', commentaire: 'Trop long. Deux phrases au plus, et le lien vers la vidéo.', le: ilYa(70),
      demande: { id: 'r2', type: 'message', pole: 'com', depose_par: 'Julien', depose_le: ilYa(200), titre: 'Message pour annoncer la réunion publique' } },
    { choix: 'vu', commentaire: '', le: ilYa(240),
      demande: { id: 'r3', type: 'info', pole: 'cabinet', depose_par: 'Guillaume', depose_le: ilYa(320), titre: 'La mairie confirme la salle pour jeudi' } },
  ];

  // v12 : un brouillon préparé par l'IA du compte (visible seulement de ce compte, côté équipe).
  const brouillons = [
    { id: 'b1', statut: 'brouillon', type: 'invitation', pole: 'cabinet', ia: true, depose_par: 'Guillaume', depose_le: ilYa(5), echeance: ilYa(5),
      titre: 'Inauguration de la médiathèque Exemple du 20e',
      fiche: { interlocuteur: 'Mairie du 20e (exemple)', debut: aJour(9, 18, 30), fin: aJour(9, 20, 0), lieu: 'Médiathèque Exemple, 20e' },
      mot: "Invitation reçue par courriel ce matin. Discours d'ouverture par le maire." },
  ];
  return { demandes, agenda, tranchees, brouillons };
}

function octetsBase64(b64) { const s = atob(b64), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; }

// Source des données de la version d'essai : tout reste dans la page.
const SOURCE = {
  mode: 'exemples',
  async demarrer() {
    const D = donneesExemple();
    S.demandes = D.demandes; S.agenda = D.agenda;
    const equipe = /equipe/.test(location.hash + location.search);
    S.moi = equipe ? { nom: 'Guillaume', role: 'equipe', pole: 'cabinet' } : { nom: 'Sophia', role: 'deputee' };
    S.tranchees = D.tranchees;
    S.brouillons = equipe ? D.brouillons : [];
    toutRendre();
    return true;
  },
  async recharger() { toutRendre(); },
  async decider() {},
  async annuler() {},
  async televerser(nom, mime) { return { ok: true, piece: pieceExemple(nom, '', mime) }; },
  // v8 : l'envoi direct, simulé (progression en dix pas).
  async envoyerGros(fichier, progression) {
    for (let i = 1; i <= 10; i++) { await new Promise(ok => setTimeout(ok, 40)); if (progression) progression(i / 10); }
    const p = pieceExemple(fichier.name, '', fichier.type);
    if (/^video\//.test(fichier.type)) p.video = true;
    return { ok: true, piece: p };
  },
  async deposer(q) {
    q.id = 'q' + Date.now(); q.depose_par = S.moi.nom; q.depose_le = new Date().toISOString(); q.pole = S.moi.pole || 'cabinet';
    q.echeance = q.echeance || q.depose_le;
    q.pieces = (q.pieces || []).map(p => p.url ? pieceExemple(p.url) : p);
    if (q.brouillon) { delete q.brouillon; q.statut = 'brouillon'; S.brouillons.unshift(q); return { ok: true, id: q.id, brouillon: true }; }
    S.demandes.push(q); return { ok: true, id: q.id };
  },
  async envoyer(id) {
    const i = S.brouillons.findIndex(x => x.id === id);
    if (i < 0) throw new Error('Brouillon introuvable.');
    const d = S.brouillons.splice(i, 1)[0];
    d.statut = 'attente'; d.depose_le = d.echeance = new Date().toISOString();
    S.demandes.push(d); return { ok: true, id };
  },
  async supprimerBrouillon(id) { S.brouillons = S.brouillons.filter(x => x.id !== id); return { ok: true }; },
  async ordonner(ids) { poserOrdre(ids); S.ordreLocal = null; return { ok: true }; },
  async cleIA(mode) {
    if (mode === 'creer') { S.cleExemple = { active: true, le: new Date().toISOString(), par: S.moi.nom }; return Object.assign({ ok: true, cle: 'pcl_exemple-cle-de-demonstration-sans-valeur' }, S.cleExemple); }
    if (mode === 'couper') { S.cleExemple = null; return { ok: true, active: false }; }
    return Object.assign({ ok: true, active: false }, S.cleExemple || {});
  },
  async archiver(id, archive) { if (archive) S.archives.add(id); else S.archives.delete(id); return { ok: true }; },
  async modifier(id, q) {
    const d = S.demandes.find(x => x.id === id) || S.brouillons.find(x => x.id === id);
    if (!d) throw new Error('Déjà tranchée : modification impossible.');
    d.titre = q.titre; d.mot = q.mot || ''; d.pieces = (q.pieces || []).map(p => p.url ? pieceExemple(p.url) : p);
    if (['message', 'info', 'invitation'].includes(d.type) || (d.type === 'rdv' && d.fiche)) d.type = q.type;
    if (q.fiche && (d.type === 'invitation' || d.type === 'rdv')) d.fiche = q.fiche; else if (d.type !== 'rdv') delete d.fiche;
    d.urgent = !!q.urgent && d.type !== 'info'; d.modifie_le = new Date().toISOString();
    return { ok: true, id };
  },
  async deposerDoc(o) {
    const e = S.agenda.find(x => x.id === o.evenement);
    if (e) (e.docs = e.docs || []).push(...(o.pieces || []).map(p => p.url ? pieceExemple(o.titre || p.url) : p));
    return { ok: true };
  },
  async lirePiece(p) {
    const f = p.exemple && typeof FICHIERS_EXEMPLE !== 'undefined' && FICHIERS_EXEMPLE[p.exemple];
    if (!f) return { ouvrir: true, erreur: "Version d'essai : pas de vrai fichier derrière cet exemple." };
    return { mime: f.mime, octets: octetsBase64(f.b64) };
  },
  async chargerAgenda(debut, jours) {
    const k0 = ecartJours(debut, maintenant()), liste = [];
    for (let k = k0; k < k0 + jours; k++) liste.push(...agendaExemple(k));
    fusionnerAgenda(liste, debut, ajouterJours(debut, jours));
  },
  async abonner() { return { ok: true }; },
  // v9 : pas de vrai fichier derrière les exemples.
  async lienFichier() { throw new Error("Version d'essai : pas de vrai fichier derrière cet exemple."); },
  deconnexion() {},
};
