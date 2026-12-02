// p6_demarrage - onglets (téléphone), connexion, chargement des données, premier affichage.
// v2 (24/11/2026) : connexion par prénom et code, vue équipe, remise à jour
// automatique, mode hors connexion avec la dernière copie gardée sur le téléphone.

function rendreOnglets() {
  const n = S.demandes.filter(d => !estInfo(d)).length;
  const ot = $('#o-trancher'), oa = $('#o-agenda');
  ot.innerHTML = ''; oa.innerHTML = '';
  ot.append(icone('liste'), 'Arbitrages');
  if (estDeputee() && n) ot.append(el('span', { class: 'pastille' }, String(n)));
  // v10 : côté équipe, l'onglet signale les nouvelles réponses de Sophia.
  const nouv = !estDeputee() && typeof nouveauxArbitres === 'function' ? nouveauxArbitres().length : 0;
  if (nouv) ot.append(el('span', { class: 'pastille nouveau' }, String(nouv)));
  oa.append(icone('agenda'), 'Agenda');
  ot.setAttribute('aria-selected', String(S.onglet === 'trancher'));
  oa.setAttribute('aria-selected', String(S.onglet === 'agenda'));
  rendreCote();
}

// v13 (01/12/2026, JL : « est ce qu'on ferait pas aussi onglet sur l'ordinateur genre à gauche on met le menu » ;
// choix : « une petite colonne menu, puis l'autre en grand ») : à l'ordinateur, un menu fixe à gauche reprend les
// onglets, les parties de l'équipe, l'historique, les filtres par compte et le menu ⋮ ; la vue choisie prend le reste.
// Au téléphone, ce menu est caché et rien ne change.
function rendreCote() {
  const z = $('#cote');
  if (!z || !S.moi) return;
  z.innerHTML = '';
  const equipe = !estDeputee();
  const item = (lib, ico, actif, clic, nb, extra) => el('button', { class: 'c-item' + (actif ? ' actif' : ''), type: 'button', 'aria-current': actif ? 'page' : null, onclick: clic },
    [ico ? icone(ico) : null, lib, extra || null, nb != null ? el('span', { class: 'nb' }, String(nb)) : null]);
  const vers = (v) => () => { if (S.onglet !== 'trancher') choisirOnglet('trancher'); if (equipe && S.vueEquipe !== v) choisirVueEquipe(v); else rendreListe(); };
  const enListe = S.onglet === 'trancher';
  const vues = [];
  if (equipe) {
    const nouv = typeof nouveauxArbitres === 'function' ? nouveauxArbitres().length : 0;
    vues.push(item('Arbitrages', 'liste', enListe && S.vueEquipe === 'attente', vers('attente'), S.demandes.length),
      item('Arbitrés', 'oui', enListe && S.vueEquipe === 'arbitres', vers('arbitres'), arbitresActifs().length, nouv ? el('span', { class: 'point-nouveau' }, String(nouv)) : null),
      item('Brouillons', 'crayon', enListe && S.vueEquipe === 'brouillons', vers('brouillons'), S.brouillons.length));
  } else {
    vues.push(item('Arbitrages', 'liste', enListe, vers('attente'), S.demandes.filter(d => !estInfo(d)).length));
  }
  vues.push(item('Agenda', 'agenda', S.onglet === 'agenda', () => choisirOnglet('agenda')),
    item('Historique', 'historique', false, () => ouvrirHisto()));
  z.append(el('div', { class: 'c-titre' }, 'Paraphe'), el('div', { class: 'c-groupe' }, vues));
  // Filtres par compte : ceux de la liste, repris ici (même effet).
  const filtres = [...document.querySelectorAll('#filtres .filtre')];
  if (filtres.length) {
    z.append(el('div', { class: 'c-groupe' }, [el('div', { class: 'c-sec' }, 'Comptes'), ...filtres.map(f => {
      const nb = $('.nb', f);
      return item(f.dataset.compte, null, f.classList.contains('actif'), () => { if (S.onglet !== 'trancher') choisirOnglet('trancher'); f.click(); }, nb ? nb.textContent : null, null);
    })]));
    [...z.querySelectorAll('.c-groupe:last-child .c-item')].forEach((b, i) => b.prepend(el('i', { style: { '--c': filtres[i].style.getPropertyValue('--c') } })));
  }
  // Le menu ⋮ : notifications, clé de l'IA, déconnexion.
  const bas = [];
  const alerte = $('#btn-alerte');
  if (alerte && !alerte.hidden) bas.push(item(alerte.textContent.trim() || 'Notifications', 'cloche', false, () => alerte.click()));
  if (!$('#btn-cle').hidden) bas.push(item('Clé pour mon IA', 'cle', false, () => ouvrirCleIA()));
  // v15 : « Installer l'appli » (Chrome, Edge ; Safari sur Mac : la marche à suivre).
  const installer = installation();
  if (installer) bas.push(item('Installer l\'appli', 'telecharger', false, installer));
  if (!$('#btn-deco').hidden) bas.push(item('Se déconnecter', 'sortie', false, () => SOURCE.deconnexion()));
  if (bas.length) z.append(el('div', { class: 'c-groupe c-bas' }, bas));
}
function choisirOnglet(o) {
  S.onglet = o;
  document.body.className = 'onglet-' + o + (estDeputee() ? '' : ' equipe');
  rendreOnglets();
  window.scrollTo(0, 0);
  // la bande n'a sa largeur qu'une fois visible ; v13 : à l'ordinateur, elle prend toute la place (plus de jours).
  if (o === 'agenda') { joursVisibles(); placerBande(S.jourPos != null ? S.jourPos : S.jourSel, false); }
}
function estDeputee() { return !S.moi || S.moi.role === 'deputee'; }

function toutRendre() {
  if (!S.moi) return;
  $('#connexion').hidden = true;
  $('#app').hidden = false;
  document.body.classList.toggle('equipe', !estDeputee());
  // v4 (24/11/2026, JL : « \"Arbitrage\" plutot que \"a trancher\" ») ; date et
  // salutation retirées (JL : « tu n'a pas enlevé toute cette artie inutile »).
  // v6 (JL : « où est-ce qu'on voit les retours de Sophia ? ») : côté équipe, les réponses
  // sont sur les envois mêmes ; plus de lien « Réponses ».
  // v10 (29/11/2026, JL : « Renomer histoirque ») ; la déconnexion passe dans le menu ⋮.
  $('#btn-histo').textContent = 'Historique';
  $('#btn-deco').hidden = SOURCE.mode !== 'serveur';
  $('#btn-cle').hidden = estDeputee() || !SOURCE.cleIA;   // v11 ; v12 : la clé de l'IA de ce compte
  $('#btn-histo').hidden = false;   // v10 : l'équipe a aussi son historique (réponses archivées)
  $('#titre-txt').textContent = 'Arbitrages';
  $('#hors-ligne').hidden = !S.horsLigne;
  rendreAlerte();
  rendreListe();
  rendreAgenda();
  if (typeof rendreComposeur === 'function') rendreComposeur();
  if (S.ouverte) {
    const d = S.demandes.find(x => x.id === S.ouverte.id);
    if (d && !$('#fiche').hidden && $('#feuille').hidden) { S.ouverte = d; rendreFiche(d); }
  }
}

// ---------- Connexion ----------
function afficherConnexion() {
  $('#app').hidden = true;
  const c = $('#connexion');
  c.hidden = false;
  c.innerHTML = '';
  // v10 (29/11/2026, JL : « Enlever "une seule fois sur ce telphone". Mettrez en mode prob: identifiant, mdp ») :
  // libellés Identifiant et Mot de passe au-dessus des champs, sous-titre retiré, bouton « Se connecter ».
  // L'identifiant reste le prénom du compte, sans distinction de majuscules côté serveur.
  const nom = el('input', { id: 'c-nom', autocomplete: 'username', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' });
  const code = el('input', { id: 'c-code', type: 'password', autocomplete: 'current-password' });
  const msg = el('p', { class: 'c-msg', role: 'alert' });
  const ENTRER = 'Se connecter';
  const bouton = el('button', { class: 'c-entrer', type: 'submit' }, ENTRER);
  const champ = (id, libelle, input) => el('label', { class: 'c-champ', for: id }, [el('span', { class: 'c-lib' }, libelle), input]);
  const form = el('form', { class: 'c-boite', onsubmit: async (e) => {
    e.preventDefault();
    msg.textContent = ''; bouton.disabled = true; bouton.textContent = 'Un instant...';
    try {
      await SOURCE.connexion(nom.value.trim(), code.value);
      code.value = '';
      await SOURCE.recharger();
      ouvrirDepuisLien();
    } catch (err) {
      msg.textContent = err.message === 'hors-ligne' ? 'Pas de connexion internet.'
        : /^Prénom ou code incorrect/.test(err.message) ? 'Identifiant ou mot de passe incorrect.'
        : /^Trop d'essais/.test(err.message) ? 'Trop de tentatives. Nouvel essai possible dans 15 minutes.' : err.message;
    }
    bouton.disabled = false; bouton.textContent = ENTRER;
  } }, [
    el('div', { class: 'c-logo' }, icone('paraphe')),
    el('h1', null, 'Paraphe'),
    champ('c-nom', 'Identifiant', nom), champ('c-code', 'Mot de passe', code), msg, bouton,
  ]);
  c.append(form);
  setTimeout(() => nom.focus(), 50);
}

// ---------- Menu ⋮ (v10) ----------
function ouvrirMenu() { $('#menu').hidden = false; $('#btn-menu').setAttribute('aria-expanded', 'true'); }
function fermerMenu() { $('#menu').hidden = true; $('#btn-menu').setAttribute('aria-expanded', 'false'); }

// ---------- Démarrage ----------
async function demarrer() {
  $('#o-trancher').addEventListener('click', () => choisirOnglet('trancher'));
  $('#o-agenda').addEventListener('click', () => choisirOnglet('agenda'));
  $('#btn-histo').addEventListener('click', ouvrirHisto);
  $('#btn-menu').append(icone('menu'));
  $('#btn-menu').addEventListener('click', (e) => { e.stopPropagation(); $('#menu').hidden ? ouvrirMenu() : fermerMenu(); });
  $('#btn-deco').addEventListener('click', () => { fermerMenu(); SOURCE.deconnexion(); });
  $('#btn-cle').addEventListener('click', () => { fermerMenu(); ouvrirCleIA(); });
  document.addEventListener('click', (e) => { if (!$('#menu').hidden && !e.target.closest('.menu-zone')) fermerMenu(); });
  $('#voile').addEventListener('click', () => depiler());
  $('#voile-ecran').addEventListener('click', () => depiler(PILE.length));
  preparerAgenda();
  const pret = await SOURCE.demarrer();
  if (pret) ouvrirDepuisLien();
  window.addEventListener('hashchange', ouvrirDepuisLien);
  // Remise à jour quand l'appli revient au premier plan, et toutes les deux minutes.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.moi) SOURCE.recharger(); });
  // v10 (22h06, JL : « il faut pas que y'au un temps d'actualisation ») : remise à jour toutes les 30 secondes (au lieu de 2 minutes).
  setInterval(() => { if (!document.hidden && S.moi && $('#feuille').hidden && !document.querySelector('.carte-envoi.saisie')) SOURCE.recharger(); }, 30000);
  // Les heures de l'agenda se remettent à jour chaque minute.
  setInterval(() => { if (S.moi && !S.ouverte) rendreAgenda(); }, 60000);
}
function eclairerEnvoi(id) {
  const c = $('#liste .carte[data-id="' + id + '"]');
  if (!c) return;
  c.scrollIntoView({ block: 'center' });
  c.classList.add('eclaire');
  setTimeout(() => c.classList.remove('eclaire'), 2400);
}
// Lien direct depuis une alerte : ...#d=<id> ouvre la demande.
// v10 (30/11/2026, JL : « Quàd j'actualise l'appli ca va sur historique pas normal il faut rester sur arbitrage ») :
// le lien d'une alerte restait dans l'adresse ; à chaque actualisation, une demande déjà tranchée rouvrait l'historique.
// Le lien est désormais lu une seule fois puis retiré de l'adresse, et une demande déjà tranchée laisse sur « Arbitrages ».
function ouvrirDepuisLien() {
  const m = location.hash.match(/d=([\w-]+)/);
  if (!m || !S.moi) return;
  try { const reste = location.hash.replace(/&?d=[\w-]+/, '').replace(/^#&/, '#'); history.replaceState(history.state, '', location.pathname + location.search + (reste === '#' ? '' : reste)); } catch (e) {}
  // v6 : côté équipe, l'alerte d'une réponse amène sur l'envoi, qui porte la réponse.
  if (!estDeputee()) {
    // v10 : une réponse s'affiche dans « Arbitrés », un envoi dans « Arbitrages » ; une réponse archivée ne déplace rien.
    choisirOnglet('trancher');
    const t = S.tranchees.find(x => x.demande.id === m[1]);
    if (t && S.archives.has(m[1])) return;
    const v = t ? 'arbitres' : 'attente';
    if (S.vueEquipe !== v) choisirVueEquipe(v);
    eclairerEnvoi(m[1]);
    return;
  }
  choisirOnglet('trancher');
  if (S.demandes.some(x => x.id === m[1])) ouvrirArbitrage(m[1]);   // v5 : la pièce s'ouvre directement
  else if (S.tranchees.some(x => x.demande.id === m[1])) toast('Déjà arbitré.');
}

