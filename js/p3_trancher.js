// p3_trancher - liste des demandes, fiche en grand, décision et commentaire.
// JL (23/11/2026) : « elle ouvre l'appli, et genre, assez simplement, elle a le
// document ou la demande écrite en gros, où elle peut dire oui, non, et mettre un
// commentaire. Et il faut que ce soit vraiment très très très simple aussi pour
// qu'elle puisse mettre le commentaire. »
//
// v5 (24/11/2026, JL, en vocal) :
// - « que les urgents [...] remontent » : une demande urgente passe en tête ;
// - « une couleur com, logistique, cabinet » puis « légistique » ; « une coche [...]
//   que de la com, que d'un truc, que de l'autre » : couleur et filtre par pôle ;
// - « Quand c'est un message sans pièce jointe [...] le oui non direct » : les
//   boutons sont sur la carte ; « dans le cas où il y a une pièce jointe, on appuie
//   ça, et ça ouvre directement la pièce jointe » : la pièce s'ouvre dans l'appli,
//   avec la barre de réponse (p5) ;
// - « juste elle écrit, elle a un espace pour écrire [...] le faire plutôt en vocal
//   [...] pas que ça écrive en sous-texte » : plus de réponses toutes faites, un
//   champ libre et un message vocal enregistré tel quel.

// v4 (24/11/2026, JL : « parfois ce sont juste des infos, et elle a rien a valider »).
function estInfo(d) { return d.type === 'info'; }
function poleDe(d) { return POLES[d.pole] ? d.pole : 'cabinet'; }
// v10 (29/11/2026, JL : « mettre guillaume julien antho en focntion des comptes ») : le filtre se fait par
// compte (la personne qui a déposé), et non plus par pôle ; la couleur reste celle de son pôle.
// v11 (01/12/2026) : ce que Claude dépose avec sa clé porte « Claude ».
function deposant(d) { return d.depose_par || 'Équipe'; }
function filtree(d) { return !S.filtrePole || deposant(d) === S.filtrePole; }
function trierDemandes() {
  // Infos à part ; arbitrages dans l'ordre de l'équipe (urgents d'abord) ; infos de la plus récente à la plus ancienne.
  S.demandes.sort((a, b) => (estInfo(a) - estInfo(b))
    || (estInfo(a) ? new Date(b.depose_le) - new Date(a.depose_le) : ordreEquipe(a, b)));
}
// v10 (30/11/2026, 02h00, JL : « il faut que les collab puisse organiser l'ordre des demandes en c'ique and drag » ;
// choix : « Oui, par groupe ») : urgents toujours en tête ; dans chaque groupe, l'ordre rangé par l'équipe ;
// une demande pas encore rangée (nouvelle) se place en haut de son groupe, la plus récente d'abord.
// Sophia voit le même ordre.
function aRang(d) { return typeof d.rang === 'number'; }
function ordreEquipe(a, b) {
  if (!!a.urgent !== !!b.urgent) return a.urgent ? -1 : 1;
  if (aRang(a) !== aRang(b)) return aRang(a) ? 1 : -1;
  return (aRang(a) ? a.rang - b.rang : 0) || new Date(b.depose_le) - new Date(a.depose_le);
}
// Pose les rangs dans l'ordre donné (toutes les demandes en attente), ici tout de suite.
function poserOrdre(ids) {
  const rangs = {};
  ids.forEach((id, i) => { rangs[id] = i; });
  S.demandes.forEach(d => { if (d.id in rangs) d.rang = rangs[d.id]; });
  S.ordreLocal = { rangs, t: Date.now() };
}
function arbitrages() { return S.demandes.filter(d => !estInfo(d) && filtree(d)); }
function infos() { return S.demandes.filter(d => estInfo(d) && filtree(d)); }

// ---------- Filtre par pôle ----------
// Un toucher n'affiche que ce pôle ; un second toucher réaffiche tout.
function rendreFiltres() {
  const z = $('#filtres');
  z.innerHTML = '';
  // Les comptes qui ont déposé quelque chose (en attente ou tranché depuis 30 jours), le plus chargé d'abord.
  const comptes = {};
  S.demandes.concat(S.tranchees.map(x => x.demande)).forEach(d => {
    const n = deposant(d);
    if (!comptes[n]) comptes[n] = { n, c: POLES[poleDe(d)].c, nb: 0 };
  });
  S.demandes.forEach(d => { comptes[deposant(d)].nb++; });
  if (S.filtrePole && !comptes[S.filtrePole]) S.filtrePole = '';
  Object.values(comptes).sort((a, b) => b.nb - a.nb || a.n.localeCompare(b.n, 'fr')).forEach(k => {
    const actif = S.filtrePole === k.n;
    z.appendChild(el('button', { class: 'filtre' + (actif ? ' actif' : ''), style: { '--c': k.c }, 'aria-pressed': String(actif), 'data-compte': k.n,
      onclick: () => { S.filtrePole = actif ? '' : k.n; rendreListe(); } },
      [el('i'), k.n, el('span', { class: 'nb' }, String(k.nb))]));
  });
}

// ---------- Cartes ----------
// v10 (29/11/2026, JL : « Enlever legsitieque cabinet com en haut. Mettre une seule fois la date par post mais en mode
// depuis cb de temps ça y est. Le urgent l'enlever et juste genre faire un contour rouge pour s'en rendre compte ») :
// plus de pôle ni d'étiquette « Urgent » (contour rouge de la carte) ; la date n'est plus qu'en bas, « il y a... ».
// Reste en haut : le genre (rendez-vous, vidéo...) et une vraie échéance, s'il y en a.
// v10 (29/11/2026, 21h18, JL : « y'a pas mal de vide [...] Avoir une meilleure visibilité sur qui a déposé ») :
// la personne qui a déposé, en gras avec la couleur de son pôle, ouvre la carte ; la date la suit.
function auteur(d) {
  return el('span', { class: 'auteur' }, [el('i', { style: { '--c': POLES[poleDe(d)].c } }), el('b', null, deposant(d)),
    el('span', { class: 'quand' }, depuis(d.depose_le) + (d.modifie_le ? ' · modifié ' + depuis(d.modifie_le) : ''))]);
}
function etiquettes(d) {
  const t = TYPES[d.type] || TYPES.note;
  const genre = d.type === 'message' || estFicheD(d) ? null : el('span', { class: 'type' }, [icone(estInfo(d) ? 'info' : d.type), t.lib]);
  const ech = sansEcheance(d) || estFicheD(d) ? null : el('span', { class: 'echeance' + (estUrgent(d.echeance) ? ' urgent' : '') }, echeanceTexte(d.echeance));
  return el('div', { class: 'ligne1' }, [el('span', { class: 'etiq' }, [auteur(d), genre]), ech]);
}

function ligneCreneau(d) {
  if (!d.creneau) return null;
  const c = d.creneau, conflit = conflitAgenda(c.debut, c.fin);
  return el('p', { class: 'creneau' + (conflit ? ' conflit' : '') }, [icone('rdv'),
    el('span', null, majuscule(nomJour(c.debut)) + ', ' + heure(c.debut) + ' - ' + heure(c.fin) + (c.lieu ? ', ' + c.lieu : '')
      + (conflit ? ' - déjà pris' : ' - libre'))]);
}

// v11 (01/12/2026, JL : « est ce que tu pense qu'on pourrait faire quelque chose comme ca aussi pour certains type
// d'arbitrage d'agenda pas dans le design mais dans ce qu'on met comme info » ; choix : « Oui, fiche seule » ;
// « Oui, comme la maquette » ; « Objet seulement » obligatoire) : invitation ou rendez-vous présenté comme une fiche
// du document « Arbitrages » (type, interlocuteur, date, lieu, commentaire). Pas de rapprochement avec l'agenda.
function estFicheD(d) { return !!d.fiche && (d.type === 'invitation' || d.type === 'rdv'); }
function ficheTag(d) { return el('div', { class: 'f-tag' }, d.type === 'rdv' ? 'RDV' : 'Invitation'); }
function dateFiche(f, longue) {
  if (!f || !f.debut) return 'À convenir';
  const d = new Date(f.debut);
  const jour = majuscule(dateLongue(d)) + (longue ? ' ' + d.getFullYear() : '');
  if (f.journee) return jour;
  if (!f.fin) return jour + ', ' + heure(d);
  return jour + (longue ? ', de ' + heure(d) + ' à ' + heure(f.fin) : ', ' + heure(d) + ' - ' + heure(f.fin));
}
function lignesFiche(d) {
  const f = d.fiche || {};
  return el('dl', { class: 'f-lignes' }, [
    el('dt', null, 'Interlocuteur'), el('dd', null, f.interlocuteur || 'Non précisé'),
    el('dt', null, 'Date'), el('dd', null, dateFiche(f)),
    el('dt', null, 'Lieu'), el('dd', null, f.lieu || 'Non précisé'),
  ]);
}
function tableauFiche(d) {
  const f = d.fiche || {};
  const r = (k, v) => el('div', { class: 'r' }, [el('b', null, k), el('span', null, v)]);
  return el('div', { class: 'f-fiche' }, [
    r('Interlocuteur', f.interlocuteur || 'Non précisé'),
    r('Date', dateFiche(f, true)),
    r('Lieu', f.lieu || 'Non précisé'),
    r('Commentaire', d.mot || ''),
  ]);
}

function cartePieces(d) {
  const n = (d.pieces || []).length;
  if (!n) return null;
  return el('p', { class: 'pj-ligne' }, [icone(iconePiece(d.pieces[0])),
    el('span', null, n === 1 ? (d.pieces[0].nom || 'Document') : n + ' pièces jointes'), el('b', null, 'Ouvrir')]);
}

function carteDemande(d) {
  const p = POLES[poleDe(d)];
  if (estInfo(d)) {
    // v4 (JL : « pas besoin d'ouvrir l'info pour appuyer sur vu ») : « Vu » sur la carte.
    return el('div', { class: 'carte carte-info', style: { '--c': p.c }, 'data-id': d.id }, [
      el('button', { class: 'ouvrir-info', onclick: () => ouvrirArbitrage(d.id) }, [etiquettes(d), el('h3', null, d.titre),
        d.mot ? el('p', { class: 'bref' }, d.mot) : null, cartePieces(d)]),
      estDeputee() ? el('button', { class: 'vu-rapide', 'aria-label': 'Marquer comme vu', onclick: () => vuDepuisListe(d) }, [icone('oui'), 'Vu']) : null,
    ]);
  }
  const avecPiece = (d.pieces || []).length > 0;
  return el('div', { class: 'carte' + (d.urgent ? ' est-urgent' : ''), style: { '--c': p.c }, 'data-id': d.id }, [
    el('button', { class: 'corps-carte', onclick: () => ouvrirArbitrage(d.id) }, [
      etiquettes(d),
      estFicheD(d) ? ficheTag(d) : null,
      el('h3', null, d.titre),
      estFicheD(d) ? lignesFiche(d) : null,
      d.mot ? el('p', { class: 'bref' }, d.mot) : null,
      estFicheD(d) ? null : ligneCreneau(d),
      cartePieces(d),
    ]),
    // Sans pièce jointe : la réponse se donne sur la carte même.
    !avecPiece && estDeputee() ? el('div', { class: 'choix-carte' }, [
      el('button', { class: 'b-non', onclick: () => ouvrirFeuille('non', d) }, [icone('non'), 'Non']),
      el('button', { class: 'b-revoir', onclick: () => ouvrirFeuille('revoir', d) }, [icone('revoir'), 'À revoir']),
      el('button', { class: 'b-oui', onclick: () => ouvrirFeuille('oui', d) }, [icone('oui'), 'Oui']),
    ]) : null,
  ]);
}

// ---------- Côté équipe : les envois, avec la réponse de Sophia sur le message même ----------
// v6 (25/11/2026, JL : « où est-ce qu'on voit les retours de Sophia ? » ; arbitrage :
// « Sur le message même ») : chaque envoi porte « En attente » ou la réponse de Sophia,
// en couleur, avec son commentaire et son message vocal. Le plus récent en haut
// (réponse ou envoi).
function envois() {
  return S.demandes.filter(filtree).map(d => ({ d, rep: null, quand: d.depose_le }))
    .concat(S.tranchees.filter(x => filtree(x.demande)).map(x => ({ d: x.demande, rep: x, quand: x.le })))
    .sort((a, b) => new Date(b.quand) - new Date(a.quand));
}

function blocReponse(d, rep) {
  if (!rep) return el('div', { class: 'reponse attente-rep' }, estInfo(d) ? 'Pas encore vu par Sophia' : 'En attente de Sophia');
  const ch = CHOIX[rep.choix] || CHOIX.vu;
  const v = rep.vocal || d.vocal;
  const zoneVocal = el('div', { class: 'histo-vocal' });
  if (v) zoneVocal.append(el('button', { class: 'b-ecouter', onclick: () => ecouterVocal(v, zoneVocal) }, [icone('lecture'), 'Écouter' + (v.duree ? ' (' + duree(v.duree) + ')' : '')]));
  return el('div', { class: 'reponse', style: { '--r': ch.c } }, [
    el('div', { class: 'rep-tete' }, [el('b', null, ch.lib), ' · Sophia, ' + nomJour(rep.le) + ' à ' + heure(rep.le)]),
    rep.commentaire ? el('p', { class: 'rep-com' }, rep.commentaire) : null,
    v ? zoneVocal : null,
  ]);
}

function carteEnvoi(o) {
  const d = o.d, p = POLES[poleDe(d)], pieces = d.pieces || [];
  return el('div', { class: 'carte carte-envoi' + (o.rep ? ' repondu' : '') + (d.urgent ? ' est-urgent' : ''), style: { '--c': p.c }, 'data-id': d.id }, [
    // v10 (21h18, JL : « y'a pas mal de vide ») : une ligne de tête (qui, quand, Modifier ou Archiver), le titre, les pièces ;
    // plus de bloc « En attente de Sophia » : la partie « Arbitrages » ne contient que l'attente.
    el('div', { class: 'ligne1' }, [
      o.rangeable ? el('span', { class: 'b-glisser', role: 'button', 'aria-label': 'Déplacer', title: 'Déplacer', onpointerdown: ev => saisirCarte(ev) }, [icone('poignee')]) : null,
      el('span', { class: 'etiq' }, [
        o.nouveau ? el('span', { class: 'nouveau-tag' }, 'Nouveau') : null,
        auteur(d),
        d.ia ? el('span', { class: 'ia-tag', title: "Préparé par l'IA de ce compte" }, 'IA') : null,
        estInfo(d) ? el('span', { class: 'type' }, [icone('info'), 'Info']) : null,
      ]),
      !o.rep && SOURCE.modifier ? el('button', { class: 'b-modif-envoi', onclick: () => modifierEnvoi(d) }, [icone('crayon'), 'Modifier']) : null,
      o.rep && SOURCE.archiver ? el('button', { class: 'b-modif-envoi b-archiver', onclick: () => archiverReponse(d.id, !S.archives.has(d.id)) }, S.archives.has(d.id) ? 'Remettre dans « Arbitrés »' : 'Archiver') : null,
    ]),
    estFicheD(d) ? ficheTag(d) : null,
    el('h3', null, d.titre),
    estFicheD(d) ? lignesFiche(d) : null,
    d.mot ? el('p', { class: 'bref' }, d.mot) : null,
    pieces.length ? el('div', { class: 'docs' }, pieces.map(x =>
      el('button', { onclick: () => ouvrirPiece(x, pieces) }, [icone(iconePiece(x)), el('span', null, x.nom || x.titre || 'Document')]))) : null,
    o.rep ? blocReponse(d, o.rep) : null,
    o.brouillon ? piedBrouillon(d) : null,
  ]);
}

// v12 : un brouillon part chez Sophia d'un toucher, ou se supprime (second toucher pour confirmer).
function piedBrouillon(d) {
  const suppr = el('button', { class: 'b-suppr', type: 'button' }, 'Supprimer');
  suppr.addEventListener('click', async () => {
    if (!suppr.dataset.sur) { suppr.dataset.sur = '1'; suppr.textContent = 'Confirmer'; return; }
    try { await SOURCE.supprimerBrouillon(d.id); S.brouillons = S.brouillons.filter(x => x.id !== d.id); rendreListe(); toast('Brouillon supprimé.'); }
    catch (err) { toast(err.message === 'hors-ligne' ? 'Pas de connexion.' : err.message); }
  });
  const env = el('button', { class: 'b-envoyer-sophia', type: 'button' }, 'Envoyer à Sophia');
  env.addEventListener('click', () => envoyerBrouillon(d.id, env));
  return el('div', { class: 'pied-brouillon' }, [suppr, env]);
}
async function envoyerBrouillon(id, bouton) {
  if (bouton) bouton.disabled = true;
  try {
    await SOURCE.envoyer(id);
    S.brouillons = S.brouillons.filter(x => x.id !== id);
    await SOURCE.recharger();
    toast('Envoyé à Sophia.');
  } catch (err) { if (bouton) bouton.disabled = false; toast(err.message === 'hors-ligne' ? 'Pas de connexion.' : err.message); }
}

// v10 (29/11/2026, JL : « Pour le coté collaborateur, il faudrait une partie arbitrage, une partie arbitré et une
// partie agenda pur voir quand y'en a un nouveau arbité non ? et quand on a fini avec l'action un truc pour le sortir
// l'archiver en historique ») : deux parties dans la liste, « Arbitrages » (en attente) et « Arbitrés » (réponses de
// Sophia, les nouvelles marquées), l'agenda restant à côté ; « Archiver » range une réponse dans l'historique du compte.
const CLE_VU_ARBITRES = 'paraphe.vuArbitres';
function lireVu() { try { return Number(localStorage.getItem(CLE_VU_ARBITRES)) || 0; } catch (e) { return 0; } }
// Vu jusqu'à la plus récente réponse reçue (ou maintenant) : une horloge de téléphone en retard ne refait pas apparaître « Nouveau ».
function marquerVu() {
  const t = Math.max(Date.now(), ...S.tranchees.map(x => new Date(x.le).getTime() || 0));
  try { localStorage.setItem(CLE_VU_ARBITRES, String(t)); } catch (e) {}
}
function arbitresActifs() { return S.tranchees.filter(x => !S.archives.has(x.demande.id)); }
function nouveauxArbitres() { const vu = lireVu(); return arbitresActifs().filter(x => new Date(x.le).getTime() > vu); }
function choisirVueEquipe(v) {
  if (S.vueEquipe === 'arbitres' && v !== 'arbitres') marquerVu();
  S.vueEquipe = v;
  rendreListe();
}
function rendreEnvois() {
  try { if (localStorage.getItem(CLE_VU_ARBITRES) === null) marquerVu(); } catch (e) {}   // première ouverture : rien n'est « nouveau »
  if ($('#composeur')) $('#composeur').hidden = S.vueEquipe === 'arbitres';
  rendreFiltres();
  const n = S.demandes.length;
  $('#compte').textContent = '';
  $('#compte').hidden = true;
  rendreOnglets();
  const actifs = arbitresActifs().filter(x => filtree(x.demande)).sort((a, b) => new Date(b.le) - new Date(a.le));
  const nouv = nouveauxArbitres().length;
  const seg = (v, lib, nb, point) => el('button', { class: 'seg' + (S.vueEquipe === v ? ' actif' : ''), 'data-vue': v, 'aria-pressed': String(S.vueEquipe === v), onclick: () => choisirVueEquipe(v) },
    [lib, el('span', { class: 'nb' }, String(nb)), point ? el('span', { class: 'point-nouveau', 'aria-label': point + ' nouveau' + (point > 1 ? 'x' : '') }, String(point)) : null]);
  const zone = $('#liste');
  zone.innerHTML = '';
  // v13 : le titre dit la partie affichée (à l'ordinateur, les parties sont dans le menu de gauche).
  $('#titre-txt').textContent = { attente: 'Arbitrages', arbitres: 'Arbitrés', brouillons: 'Brouillons' }[S.vueEquipe] || 'Arbitrages';
  // v12 (01/12/2026, JL : « possibilité de mettre un arbitrage en brouillon » ; choix : visible seulement par son auteur) :
  // troisième partie « Brouillons » : ceux de ce compte et ceux que son IA a préparés.
  zone.appendChild(el('div', { class: 'segments' }, [seg('attente', 'Arbitrages', n, 0), seg('arbitres', 'Arbitrés', arbitresActifs().length, nouv),
    seg('brouillons', 'Brouillons', S.brouillons.length, 0)]));
  if (S.vueEquipe === 'brouillons') {
    const B = S.brouillons.slice().sort((a, b) => new Date(b.depose_le) - new Date(a.depose_le));
    if (!B.length) zone.appendChild(el('div', { class: 'vide' }, [el('strong', null, 'Aucun brouillon')]));
    B.forEach(d => zone.appendChild(carteEnvoi({ d, rep: null, quand: d.depose_le, brouillon: true })));
    return;
  }
  if (S.vueEquipe === 'arbitres') {
    const vu = lireVu();
    if (!actifs.length) zone.appendChild(el('div', { class: 'vide' }, [el('strong', null, S.filtrePole ? 'Rien pour « ' + S.filtrePole + ' »' : 'Aucune réponse à traiter')]));
    actifs.forEach(x => zone.appendChild(carteEnvoi({ d: x.demande, rep: x, quand: x.le, nouveau: new Date(x.le).getTime() > vu })));
    return;
  }
  // v10 (JL : « Les urgents doivent etre avant ») : urgents d'abord, puis le plus récent.
  // v10 (30/11, 02h00) : puis dans l'ordre rangé par l'équipe (glisser-déposer).
  const L = S.demandes.filter(filtree).sort(ordreEquipe);
  if (!L.length) zone.appendChild(el('div', { class: 'vide' }, [el('strong', null, S.filtrePole ? 'Rien pour « ' + S.filtrePole + ' »' : 'Aucun arbitrage en attente')]));
  ajouterParRubrique(zone, L, d => carteEnvoi({ d, rep: null, quand: d.depose_le, rangeable: !!SOURCE.ordonner && L.length > 1 }));
}
// v10 (30/11/2026, 02h00, JL : « il faut que les collab puisse organiser l'ordre des demandes en c'ique and drag ») :
// on saisit une carte par sa poignée (doigt ou souris), elle suit le geste et prend sa place parmi les demandes
// de son groupe (urgentes ou non) ; au lâcher, le nouvel ordre part au serveur.
// v15 (01/12/2026, JL : « Ça bug le switch de place d'arbitrage » ; « Ça marche mais c'est pas fluide », à l'ordinateur) :
// les voisines glissent au lieu de sauter, le défilement près du bord continue tant qu'on y reste,
// la carte lâchée rejoint sa place en douceur, et aucune remise à jour ne redessine la liste pendant le geste.
let DEPLACE = false;
function saisirCarte(ev) {
  const carte = ev.target.closest('.carte-envoi'), zone = $('#liste');
  if (!carte || DEPLACE || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
  ev.preventDefault();
  const poignee = ev.currentTarget;
  try { poignee.setPointerCapture(ev.pointerId); } catch (e) {}
  DEPLACE = true;
  const urgent = carte.classList.contains('est-urgent');
  const voisine = sens => { let x = carte; do { x = sens > 0 ? x.nextElementSibling : x.previousElementSibling; } while (x && !x.classList.contains('carte-envoi')); return x && x.classList.contains('est-urgent') === urgent ? x : null; };
  const pas = x => x.getBoundingClientRect().height + parseFloat(getComputedStyle(x).marginBottom || 0);
  const avant = [...zone.querySelectorAll('.carte-envoi')].map(x => x.dataset.id).join(',');
  // La voisine déplacée part de son ancienne place et glisse jusqu'à la nouvelle.
  const glisser = (v, de) => {
    v.style.transition = 'none'; v.style.transform = 'translateY(' + de + 'px)';
    v.getBoundingClientRect();
    v.style.transition = 'transform .16s ease-out'; v.style.transform = '';
  };
  let y0 = ev.clientY + window.scrollY, yEcran = ev.clientY, image = 0, fini = false;
  carte.classList.add('saisie');
  const placer = () => {
    image = 0;
    let dy = yEcran + window.scrollY - y0, v;
    while (dy > 0 && (v = voisine(1)) && dy > pas(v) / 2) { const h = pas(v); v.after(carte); y0 += h; dy -= h; glisser(v, h); }
    while (dy < 0 && (v = voisine(-1)) && -dy > pas(v) / 2) { const h = pas(v); v.before(carte); y0 -= h; dy += h; glisser(v, -h); }
    carte.style.transform = 'translateY(' + dy + 'px)';
  };
  // Près du bord de l'écran, la page défile en continu, plus vite au plus près du bord.
  const defiler = () => {
    if (fini) return;
    const haut = 80, bas = innerHeight - 90;
    const v = yEcran < haut ? -Math.ceil((haut - yEcran) / 6) : yEcran > bas ? Math.ceil((yEcran - bas) / 6) : 0;
    if (v) { const s0 = window.scrollY; window.scrollBy(0, v); if (window.scrollY !== s0) placer(); }
    requestAnimationFrame(defiler);
  };
  requestAnimationFrame(defiler);
  const bouger = e => {
    if (e.pointerId !== ev.pointerId) return;
    yEcran = e.clientY;
    if (!image) image = requestAnimationFrame(placer);
  };
  const lacher = e => {
    if (e.pointerId !== ev.pointerId) return;
    fini = true;
    if (image) { cancelAnimationFrame(image); placer(); }
    window.removeEventListener('pointermove', bouger);
    window.removeEventListener('pointerup', lacher);
    window.removeEventListener('pointercancel', lacher);
    carte.style.transition = 'transform .14s ease-out'; carte.style.transform = '';
    setTimeout(() => {
      carte.classList.remove('saisie'); carte.style.transition = '';
      DEPLACE = false;
      const vus = [...zone.querySelectorAll('.carte-envoi')].map(x => x.dataset.id);
      if (vus.join(',') === avant) { rendreListe(); return; }
      // Avec un filtre, seules les demandes visibles changent de place ; les autres gardent les leurs.
      const tout = S.demandes.slice().sort(ordreEquipe).map(d => d.id), places = new Set(vus);
      let i = 0;
      const ids = tout.map(id => places.has(id) ? vus[i++] : id);
      SOURCE.ordonner(ids).then(() => {}, err => { toast(err.message === 'hors-ligne' ? 'Pas de connexion : ordre non enregistré.' : err.message); S.ordreLocal = null; if (SOURCE.recharger) SOURCE.recharger(); });
      rendreListe();
    }, 150);
  };
  // Déplacer la carte dans la page fait perdre la « capture » de la souris : on écoute toute la fenêtre.
  window.addEventListener('pointermove', bouger);
  window.addEventListener('pointerup', lacher);
  window.addEventListener('pointercancel', lacher);
}

async function archiverReponse(id, archive) {
  try {
    await SOURCE.archiver(id, archive);
    rendreListe();
    if (!$('#histo').hidden) ouvrirHistoEquipe(true);
    toast(archive ? 'Rangé dans l\'historique.' : 'Remis dans « Arbitrés ».', archive ? () => archiverReponse(id, false) : undefined);
  } catch (err) { toast(err.message === 'hors-ligne' ? 'Pas de connexion.' : err.message); }
}

// « Vu » touché depuis la liste : rien ne s'ouvre, l'info disparaît, Annuler possible.
function vuDepuisListe(d) {
  if (!estDeputee()) return;
  enregistrer(d, 'vu', '', null, true);
  rendreListe();
  toast('Marqué comme vu.', annulerDerniere);
}

function rendreListe() {
  if (DEPLACE) return;   // v15 : redessinée au lâcher
  trierDemandes();
  if (!estDeputee()) return rendreEnvois();
  rendreFiltres();
  const A = arbitrages(), I = infos();
  const total = S.demandes.filter(d => !estInfo(d)).length;
  $('#compte').textContent = total ? String(total) : '';
  $('#compte').hidden = !total;
  rendreOnglets();
  const zone = $('#liste');
  zone.innerHTML = '';
  if (!A.length) zone.appendChild(el('div', { class: 'vide' }, S.filtrePole
    ? [el('strong', null, 'Rien pour « ' + S.filtrePole + ' »')]
    : [el('strong', null, 'Aucun arbitrage en attente')]));
  ajouterParRubrique(zone, A, carteDemande);
  if (I.length) {
    zone.appendChild(el('h2', { class: 'titre-info' }, ['Pour info ', el('span', { class: 'compte-info' }, String(I.length))]));
    I.forEach(d => zone.appendChild(carteDemande(d)));
  }
}

// v10 (29/11/2026, 21h44, JL : « Y'a un autre maniere de mettre le coté urgent sinon ? » ; choix : rubrique « Urgent »
// en tête de liste) : les urgents sous un intitulé « Urgent », le reste sous « À traiter » ; plus de contour rouge.
function ajouterParRubrique(zone, liste, carte) {
  const U = liste.filter(d => d.urgent), R = liste.filter(d => !d.urgent);
  if (U.length) {
    zone.appendChild(el('h2', { class: 'rubrique urgente' }, ['Urgent ', el('span', { class: 'nb' }, String(U.length))]));
    U.forEach(d => zone.appendChild(carte(d)));
    // v10 (30/11/2026, 01h59, JL : « Pas à traiter, juste genre une barre pour signifier pas urgent ») :
    // plus d'intitulé « À traiter », une simple barre sépare les urgents du reste.
    if (R.length) zone.appendChild(el('hr', { class: 'barre-urgent', 'aria-label': 'Non urgent' }));
  }
  R.forEach(d => zone.appendChild(carte(d)));
}

// ---------- Ouvrir une demande ----------
// Avec pièce jointe : la pièce s'ouvre dans l'appli, la barre de réponse en bas.
// Sans pièce : la fiche.
function ouvrirArbitrage(id) {
  const d = S.demandes.find(x => x.id === id);
  if (!d) return;
  // v11 : une fiche s'ouvre sur la fiche, ses pièces dessous.
  if ((d.pieces || []).length && !estFicheD(d)) ouvrirLecteur({ pieces: d.pieces, demande: d });
  else ouvrirFiche(id);
}

function ouvrirFiche(id) {
  const d = S.demandes.find(x => x.id === id);
  if (!d) return;
  const deja = !$('#fiche').hidden;
  S.ouverte = d;
  rendreFiche(d);
  $('#fiche').hidden = false;
  $('#voile-ecran').hidden = false;
  $('.defile', $('#fiche')).scrollTop = 0;
  if (!deja) empiler(fermerFiche);
}
function fermerFiche() { $('#fiche').hidden = true; $('#voile-ecran').hidden = $('#lecteur').hidden; if ($('#lecteur').hidden) S.ouverte = null; }

function encadre(titre, contenu, cls) {
  return el('div', { class: 'encadre' + (cls ? ' ' + cls : '') }, [titre ? el('h4', null, titre) : null].concat(contenu));
}

// La barre du bas : réponse (députée), « Vu » (info), ou attente (équipe).
function barreReponse(d) {
  if (!estDeputee()) return el('div', { class: 'attente' }, estInfo(d) ? 'Pas encore vu par Sophia' : 'En attente de la réponse de Sophia');
  if (estInfo(d)) return el('div', { class: 'decision vu' }, [el('button', { class: 'b-vu', onclick: () => decider('vu', '') }, [icone('oui'), 'Vu'])]);
  return el('div', { class: 'decision' }, [
    el('button', { class: 'b-non', onclick: () => ouvrirFeuille('non') }, [icone('non'), 'Non']),
    el('button', { class: 'b-revoir', onclick: () => ouvrirFeuille('revoir') }, [icone('revoir'), 'À revoir']),
    el('button', { class: 'b-oui', onclick: () => ouvrirFeuille('oui') }, [icone('oui'), 'Oui']),
  ]);
}

function rangDans(d) {
  const groupe = estInfo(d) ? infos() : arbitrages();
  return { rang: groupe.indexOf(d) + 1, total: groupe.length };
}

function rendreFiche(d) {
  const f = $('#fiche');
  f.innerHTML = '';
  const { rang, total } = rangDans(d);
  const barre = el('div', { class: 'barre' }, [
    el('button', { class: 'retour', onclick: () => depiler() }, [icone('retour'), 'Retour']),
    el('span', { class: 'position' }, rang ? rang + ' sur ' + total : ''),
  ]);
  const corps = el('div', { class: 'corps' });
  corps.appendChild(etiquettes(d));
  if (estFicheD(d)) corps.appendChild(ficheTag(d));
  corps.appendChild(el('h1', null, d.titre));
  if (estFicheD(d)) corps.appendChild(tableauFiche(d));
  const pieces = d.pieces || [];
  if (pieces.length) corps.appendChild(el('div', { class: 'pieces' }, pieces.map((p, i) => cartePiece(p, () => ouvrirLecteur({ pieces, index: i, demande: d })))));
  if (d.mot && !estFicheD(d)) corps.appendChild(el('p', { class: 'mot' }, d.mot));
  if (d.creneau && !estFicheD(d)) {
    const c = d.creneau;
    const conflit = conflitAgenda(c.debut, c.fin);
    corps.appendChild(encadre('Quand et où', [
      el('p', { class: 'quand' }, majuscule(nomJour(c.debut)) + ', ' + heure(c.debut) + ' - ' + heure(c.fin)),
      c.lieu ? el('p', { class: 'meta' }, c.lieu) : null,
      conflit
        ? el('div', { class: 'etat conflit' }, [icone('alerte'), el('span', null, conflit.journee
            ? 'Conflit avec « ' + conflit.titre + ' » (toute la journée).'
            : 'Conflit avec « ' + conflit.titre + ' » (' + heure(conflit.debut) + ' - ' + heure(conflit.fin) + ').')])
        : el('div', { class: 'etat libre' }, [icone('ok'), el('span', null, 'Créneau libre.')]),
    ]));
  }
  corps.appendChild(el('p', { class: 'meta' }, 'Déposé par ' + d.depose_par + ', ' + depuis(d.depose_le) + (pieces.length ? '' : '. Aucune pièce jointe.')));
  f.append(barre, el('div', { class: 'defile' }, corps), barreReponse(d));
}

// ---------- Feuille de réponse : texte libre et message vocal ----------
const CHOIX = {
  oui: { titre: 'Oui', bouton: 'Envoyer le oui', c: 'var(--oui)', lib: 'Oui' },
  revoir: { titre: 'À revoir', bouton: "Renvoyer à l'équipe", c: 'var(--revoir)', lib: 'À revoir' },
  non: { titre: 'Non', bouton: 'Envoyer le non', c: 'var(--non)', lib: 'Non' },
  vu: { lib: 'Vu', c: 'var(--accent)' },
};
let enreg = null;   // enregistrement en cours : { rec, morceaux, debut, minuterie }

function ouvrirFeuille(choix, demande) {
  if (demande) S.ouverte = demande;
  const d = S.ouverte;
  if (!d) return;
  const ch = CHOIX[choix];
  const f = $('#feuille');
  f.innerHTML = '';
  let vocal = null;    // { blob, mime, duree, url }
  const zone = el('textarea', { id: 'commentaire', rows: '3', placeholder: 'Commentaire (facultatif)', 'aria-label': 'Commentaire' });
  const blocVocal = el('div', { class: 'vocal' });
  function rendreVocal(etat) {
    blocVocal.innerHTML = '';
    if (etat === 'enreg') {
      const t = el('span', { class: 'chrono' }, '0:00');
      blocVocal.append(el('span', { class: 'rec-point' }), t,
        el('button', { class: 'b-arret', onclick: () => arreterEnregistrement() }, [icone('arret'), 'Arrêter']));
      enreg.minuterie = setInterval(() => { t.textContent = duree((Date.now() - enreg.debut) / 1000); }, 250);
      return;
    }
    if (vocal) {
      blocVocal.append(el('audio', { controls: true, src: vocal.url, preload: 'metadata' }),
        el('button', { class: 'b-lien', onclick: () => { URL.revokeObjectURL(vocal.url); vocal = null; rendreVocal(); } }, 'Supprimer'));
      return;
    }
    if (!vocalPossible()) return;
    blocVocal.append(el('button', { class: 'b-vocal', onclick: demarrer }, [icone('micro'), 'Enregistrer un message vocal']));
  }
  async function demarrer() {
    try {
      const flux = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
      const rec = mime ? new MediaRecorder(flux, { mimeType: mime }) : new MediaRecorder(flux);
      enreg = { rec, morceaux: [], debut: Date.now(), flux };
      rec.ondataavailable = e => { if (e.data && e.data.size) enreg.morceaux.push(e.data); };
      rec.onstop = () => {
        clearInterval(enreg.minuterie);
        flux.getTracks().forEach(t => t.stop());
        const type = (rec.mimeType || mime || 'audio/webm').split(';')[0];
        const blob = new Blob(enreg.morceaux, { type });
        vocal = { blob, mime: type, duree: Math.round((Date.now() - enreg.debut) / 1000), url: URL.createObjectURL(blob) };
        enreg = null;
        rendreVocal();
      };
      rec.start(250);
      rendreVocal('enreg');
    } catch (e) {
      enreg = null;
      toast('Micro non autorisé (réglages du téléphone).');
      rendreVocal();
    }
  }
  rendreVocal();
  f.append(
    el('div', { class: 'poignee' }),
    el('div', { class: 'tete-feuille' }, [
      el('h3', { style: { color: ch.c } }, ch.titre),
      el('button', { class: 'b-fermer', type: 'button', 'aria-label': 'Fermer', onclick: () => depiler() }, icone('non')),
    ]),
    // v10 (29/11/2026, 21h47, JL : « Pas mettre la ligne courrier commercabt dans les menus oui non à revoir ») : plus de rappel du titre.
    el('div', { class: 'saisie' }, [zone]),
    blocVocal,
    el('button', { class: 'envoyer', style: choix === 'revoir' ? { background: 'var(--jaune)', color: 'var(--encre)' } : { background: ch.c }, onclick: () => {
      if (enreg) { toast('Enregistrement en cours.'); return; }
      decider(choix, zone.value.trim(), vocal);
    } }, ch.bouton),
  );
  f.hidden = false;
  // v10 (29/11/2026, 22h04, JL : « est ce possbiel de faire defiler un docuement en meme temps qu'on a ouvert le menu oui/non ? ») :
  // document ouvert : pas de voile, le document reste à faire défiler au-dessus de la feuille (marge du bas à sa hauteur).
  const surDocument = !$('#lecteur').hidden;
  $('#voile').hidden = surDocument;
  if (surDocument) {
    document.body.classList.add('feuille-sur-doc');
    const ajuster = () => { const v = $('#vue-doc'); if (v && !f.hidden) v.style.paddingBottom = (f.offsetHeight + 16) + 'px'; };
    ajuster(); setTimeout(ajuster, 50);
    if (window.ResizeObserver) { FEUILLE_RO = new ResizeObserver(ajuster); FEUILLE_RO.observe(f); }
  }
  empiler(fermerFeuille);
}
let FEUILLE_RO = null;
function vocalPossible() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) && !ENCADRE; }
function arreterEnregistrement() { if (enreg && enreg.rec.state !== 'inactive') enreg.rec.stop(); }
function fermerFeuille() {
  if (enreg) { try { enreg.rec.onstop = null; enreg.rec.stop(); enreg.flux.getTracks().forEach(t => t.stop()); clearInterval(enreg.minuterie); } catch (e) {} enreg = null; }
  $('#feuille').hidden = true; $('#voile').hidden = true;
  if (FEUILLE_RO) { FEUILLE_RO.disconnect(); FEUILLE_RO = null; }
  document.body.classList.remove('feuille-sur-doc');
  const v = $('#vue-doc'); if (v) v.style.paddingBottom = '';
}
function duree(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

// ---------- Décision ----------
let derniere = null;
// Enregistre la réponse (optimiste) ; la remet dans la liste si l'envoi échoue.
function enregistrer(d, choix, commentaire, vocal, depuisListe) {
  const idx = S.demandes.indexOf(d);
  const trace = { demande: d, choix, commentaire, vocal: vocal || null, le: maintenant().toISOString() };
  S.demandes.splice(idx, 1);
  S.tranchees.unshift(trace);
  // Un rendez-vous accepté va directement dans l'agenda (version d'essai ; au serveur, l'équipe l'inscrit).
  let ajout = null;
  if (choix === 'oui' && d.creneau && SOURCE.mode === 'exemples') {
    ajout = { id: 'a' + d.id, titre: d.titre.replace(/^Rendez-vous avec /, 'RDV ').replace(/^Invitation dans /, ''), lieu: d.creneau.lieu, debut: d.creneau.debut, fin: d.creneau.fin, docs: [] };
    S.agenda.push(ajout);
  }
  derniere = { trace, idx, ajout, depuisListe };
  S.local.set(d.id, { trace, t: Date.now() });
  SOURCE.decider(trace).catch(err => {
    S.local.delete(d.id);
    if (derniere && derniere.trace === trace) derniere = null;
    const i = S.tranchees.indexOf(trace); if (i >= 0) S.tranchees.splice(i, 1);
    if (!S.demandes.includes(d)) S.demandes.splice(Math.min(idx, S.demandes.length), 0, d);
    rendreListe();
    toast(err.message === 'hors-ligne' ? 'Pas de connexion : réponse non envoyée.' : 'Pas envoyé : ' + err.message);
  });
  return ajout;
}

function decider(choix, commentaire, vocal) {
  const d = S.ouverte;
  if (!d) return;
  const ecranOuvert = !$('#fiche').hidden || !$('#lecteur').hidden;
  const ajout = enregistrer(d, choix, commentaire, vocal, !ecranOuvert);
  rendreListe(); rendreAgenda();
  // v15 (01/12/2026, JL : « quand elle rentre dans un arbitrage, et qu'elle dit oui non ou quoi après l'arbitrage
  // s'archive et elle retourne sur la zone iu ya tous les autres arbitrages » ; « Mais justement je veux que ca
  // reviennent à la liste ! ») : tout refermer (feuille, fiche, pièce) et revenir à la liste ; plus d'ouverture
  // automatique de la demande suivante (v5).
  S.ouverte = null;
  depiler(PILE.length);
  const qui = d.depose_par === 'Claude' || !d.depose_par ? "l'équipe" : d.depose_par;
  toast(choix === 'vu' ? 'Marqué comme vu.' : CHOIX[choix].lib + ' envoyé à ' + qui + (ajout ? '. Ajouté à l\'agenda.' : '.'), annulerDerniere);
}

function annulerDerniere() {
  if (!derniere) return;
  const { trace, idx, ajout, depuisListe } = derniere;
  S.local.set(trace.demande.id, { trace, annule: true, t: Date.now() });
  SOURCE.annuler(trace).catch(err => toast("L'annulation n'est pas passée : " + (err.message === 'hors-ligne' ? 'pas de connexion.' : err.message)));
  S.tranchees.splice(S.tranchees.indexOf(trace), 1);
  S.demandes.splice(Math.min(idx, S.demandes.length), 0, trace.demande);
  if (ajout) S.agenda.splice(S.agenda.indexOf(ajout), 1);
  derniere = null;
  rendreListe(); rendreAgenda();
  depiler(PILE.length, () => { if (!depuisListe) ouvrirArbitrage(trace.demande.id); });
}

// ---------- Message bref ----------
let minuterie = null;
function toast(texte, annuler) {
  const t = $('#toast');
  t.innerHTML = '';
  t.append(el('p', null, texte));
  if (annuler) t.append(el('button', { onclick: () => { t.hidden = true; annuler(); } }, 'Annuler'));
  t.hidden = false;
  clearTimeout(minuterie);
  minuterie = setTimeout(() => { t.hidden = true; }, annuler ? 8000 : 3000);
}

// ---------- Déjà arbitré / Réponses ----------
// v10 : côté équipe, l'historique montre les réponses archivées, qu'on peut remettre dans « Arbitrés ».
function ouvrirHistoEquipe(redessiner) {
  const h = $('#histo');
  h.innerHTML = '';
  const L = S.tranchees.filter(x => S.archives.has(x.demande.id) && filtree(x.demande)).sort((a, b) => new Date(b.le) - new Date(a.le));
  const corps = el('div', { class: 'corps' }, [el('h1', null, 'Historique')]);
  if (!L.length) corps.appendChild(el('div', { class: 'vide', style: { marginTop: '14px' } }, 'Aucune réponse archivée.'));
  L.forEach(x => corps.appendChild(carteEnvoi({ d: x.demande, rep: x, quand: x.le })));
  h.append(el('div', { class: 'barre' }, [el('button', { class: 'retour', onclick: () => depiler() }, [icone('retour'), 'Retour'])]), el('div', { class: 'defile' }, corps));
  if (redessiner) return;
  h.hidden = false; $('#voile-ecran').hidden = false;
  empiler(() => { h.hidden = true; $('#voile-ecran').hidden = $('#fiche').hidden && $('#lecteur').hidden; });
}
function ouvrirHisto() {
  if (!estDeputee()) return ouvrirHistoEquipe();
  const h = $('#histo');
  h.innerHTML = '';
  const corps = el('div', { class: 'corps' }, [el('h1', null, estDeputee() ? 'Historique' : 'Réponses de Sophia')]);
  if (!S.tranchees.length) corps.appendChild(el('div', { class: 'vide', style: { marginTop: '14px' } }, 'Aucune décision.'));
  S.tranchees.forEach(x => {
    const ch = CHOIX[x.choix] || CHOIX.vu;
    const v = x.vocal || x.demande.vocal;
    const zoneVocal = el('div', { class: 'histo-vocal' });
    if (v) zoneVocal.append(el('button', { class: 'b-ecouter', onclick: () => ecouterVocal(v, zoneVocal) }, [icone('lecture'), 'Écouter le message vocal' + (v.duree ? ' (' + duree(v.duree) + ')' : '')]));
    corps.appendChild(el('div', { class: 'histo', style: { '--c': POLES[poleDe(x.demande)].c } }, [
      el('div', { class: 'choix', style: { color: ch.c } }, ch.lib + ' - ' + nomJour(x.le) + ' à ' + heure(x.le)),
      el('div', { class: 'histo-titre' }, x.demande.titre),
      x.commentaire ? el('div', { class: 'com' }, '« ' + x.commentaire + ' »') : null,
      v ? zoneVocal : null,
    ]));
  });
  h.append(el('div', { class: 'barre' }, [el('button', { class: 'retour', onclick: () => depiler() }, [icone('retour'), 'Retour'])]), el('div', { class: 'defile' }, corps));
  h.hidden = false; $('#voile-ecran').hidden = false;
  empiler(() => { h.hidden = true; $('#voile-ecran').hidden = $('#fiche').hidden && $('#lecteur').hidden; });
}

// Le message vocal : relu depuis le Drive par le script (ou gardé sur place juste après l'enregistrement).
async function ecouterVocal(v, zone) {
  zone.innerHTML = '';
  zone.append(el('span', { class: 'meta' }, 'Chargement...'));
  try {
    let url = v.url;
    if (!url && v.blob) url = v.url = URL.createObjectURL(v.blob);
    if (!url) { const r = await SOURCE.lirePiece({ gid: v.gid, fid: v.fid }); url = v.url = URL.createObjectURL(new Blob([r.octets], { type: r.mime })); }
    zone.innerHTML = '';
    const a = el('audio', { controls: true, src: url });
    zone.append(a);
    a.play().catch(() => {});
  } catch (e) {
    zone.innerHTML = '';
    zone.append(el('span', { class: 'meta' }, "Le message vocal n'a pas pu être lu : " + (e.message === 'hors-ligne' ? 'pas de connexion.' : e.message)));
  }
}
