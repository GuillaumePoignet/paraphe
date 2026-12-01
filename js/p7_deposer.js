// p7_deposer - l'équipe écrit à Sophia.
// v2 (24/11/2026) : l'équipe dépose ici ; Claude dépose par le même serveur.
// v3 (24/11/2026) : on joint la pièce (fichier ou lien Google) au lieu de recopier.
//
// v6 (25/11/2026, JL : « pour déposer c'est trop compliqué, il faut cliquer sur trop de
// choses différentes [...] Il faut simplifier vraiment le truc » ; « C'est pas nécessaire
// de connaître les timings [...] au pire, on fait un titre » ; « Pour joindre le fichier,
// il faut qu'on puisse aussi faire un drag and drop » ; « Le seul qu'on peut mettre, c'est
// [...] si c'est une info, on peut juste cocher » ; « comme envoyer un message Telegram » ;
// arbitrage : garder Urgent et Info) : une zone de message en haut des envois, un
// trombone, deux cases, Envoyer. Plus de type, plus d'échéance, plus de créneau.
// La première ligne du message fait le titre, la suite le détail. Un lien collé dans le
// message devient une pièce jointe. On peut glisser un fichier n'importe où dans la
// fenêtre, ou le coller. Pour joindre une note à un rendez-vous : bouton « Joindre » sur
// le rendez-vous, dans l'agenda (p4).

// v8 (26/11/2026, arbitrage de JL : « 1 Go ») : au-delà de 10 Mo, le fichier part par morceaux
// directement dans le Drive (SOURCE.envoyerGros) ; en dessous, par le script comme avant.
const TAILLE_MAX = 1024 * 1024 * 1024;
// v9 : avec le serveur OVH, tout fichier passe par l'envoi par morceaux (pas de limite de taille d'une requête).
const SEUIL_DIRECT = (typeof CFG !== 'undefined' && CFG.api) ? 0 : 10 * 1024 * 1024;
const RE_LIEN = /https?:\/\/[^\s<>"]+/g;

function lireBase64(fichier) {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = () => ko(new Error('Lecture du fichier impossible'));
    r.readAsDataURL(fichier);
  });
}
function taille(o) { return o > 1048576 ? (o / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(o / 1024)) + ' Ko'; }

// Les fichiers partent un par un dans le Drive ; on renvoie les pièces prêtes.
async function televerserTout(pieces, etape) {
  const prets = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if (p.url) { prets.push({ url: p.url }); continue; }
    if (p.existante) { prets.push(p.existante); continue; }   // v10 : pièce déjà jointe, gardée telle quelle
    if (etape) etape(i + 1, pieces.length, 0);
    const r = p.fichier.size > SEUIL_DIRECT
      ? await SOURCE.envoyerGros(p.fichier, (f) => { if (etape) etape(i + 1, pieces.length, f); })
      : await SOURCE.televerser(p.fichier.name, p.fichier.type, await lireBase64(p.fichier));
    prets.push(r.piece);
  }
  return prets;
}

// Découpe le message : liens → pièces ; première ligne → titre ; le reste → détail.
function decouperMessage(texte, pieces) {
  const liens = texte.match(RE_LIEN) || [];
  const propre = texte.replace(RE_LIEN, ' ').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim());
  while (propre.length && !propre[0]) propre.shift();
  let titre = propre.shift() || '';
  const mot = propre.join('\n').trim();
  if (!titre) {
    const f = pieces.find(p => p.fichier);
    titre = f ? f.fichier.name.replace(/\.[^.]+$/, '') : liens.length ? 'Lien partagé' : '';
  }
  return { titre: titre.slice(0, 300), mot, liens };
}

const COMPO = { pieces: [], edition: null };   // pièces en attente d'envoi : { fichier }, { url } ou { existante } ; edition : demande en cours de modification

function rendreComposeur() {
  let z = $('#composeur');
  if (estDeputee()) { if (z) z.remove(); return; }
  if (z) return;
  const zone = el('textarea', { id: 'm-texte', rows: '1', placeholder: 'Message pour Sophia', 'aria-label': 'Message pour Sophia' });
  const liste = el('div', { class: 'm-pieces' });
  const msg = el('p', { class: 'c-msg', role: 'alert' });
  const caseInfo = el('input', { type: 'checkbox', id: 'm-info' });
  const caseUrgent = el('input', { type: 'checkbox', id: 'm-urgent' });
  // Une info ne demande rien : elle ne peut pas être urgente.
  caseInfo.addEventListener('change', () => { if (caseInfo.checked) caseUrgent.checked = false; });
  caseUrgent.addEventListener('change', () => { if (caseUrgent.checked) caseInfo.checked = false; });
  const choixFichier = el('input', { type: 'file', multiple: true, hidden: true, onchange: (e) => { ajouterFichiers(e.target.files); e.target.value = ''; } });
  const envoyer = el('button', { class: 'm-envoyer', type: 'button', 'aria-label': 'Envoyer' }, [icone('envoyer'), el('span', null, 'Envoyer')]);
  // v12 (01/12/2026, JL : « possibilité de mettre un arbitrage en brouillon ») : garder sans envoyer à Sophia.
  const brouillon = el('button', { class: 'm-brouillon', type: 'button' }, 'Brouillon');

  // v11 (01/12/2026, JL : « est ce que tu pense qu'on pourrait faire quelque chose comme ca aussi pour certains type
  // d'arbitrage d'agenda » ; choix : « Oui, comme la maquette », « Objet seulement » obligatoire) : Message, Invitation
  // ou RDV ; une invitation ou un RDV se remplit comme une fiche du document « Arbitrages ».
  const champ = (attrs) => el('input', Object.assign({ type: 'text', autocomplete: 'off' }, attrs));
  const fObjet = champ({ id: 'f-objet', 'aria-label': 'Objet' });
  const fQui = champ({ id: 'f-qui', 'aria-label': 'Interlocuteur' });
  const fDate = el('input', { type: 'date', id: 'f-date', 'aria-label': 'Date' });
  const fDe = el('input', { type: 'time', id: 'f-de', 'aria-label': 'Heure de début' });
  const fA = el('input', { type: 'time', id: 'f-a', 'aria-label': 'Heure de fin' });
  const fConvenir = el('input', { type: 'checkbox', id: 'f-convenir' });
  const fLieu = champ({ id: 'f-lieu', 'aria-label': 'Lieu' });
  const fCom = el('textarea', { id: 'f-com', rows: '3', 'aria-label': 'Commentaire' });
  const dateActive = () => { [fDate, fDe, fA].forEach(x => { x.disabled = fConvenir.checked; }); };
  fConvenir.addEventListener('change', () => { if (fConvenir.checked) fDate.value = fDe.value = fA.value = ''; dateActive(); });
  const form = el('div', { class: 'f-form', hidden: true }, [
    el('label', { for: 'f-objet' }, 'Objet'), fObjet,
    el('label', { for: 'f-qui' }, 'Interlocuteur'), fQui,
    el('label', { for: 'f-date' }, 'Date'), fDate,
    el('span'), el('div', { class: 'f-heures' }, [el('span', null, 'de'), fDe, el('span', null, 'à'), fA]),
    el('span'), el('label', { class: 'f-convenir' }, [fConvenir, 'À convenir']),
    el('label', { for: 'f-lieu' }, 'Lieu'), fLieu,
    el('label', { for: 'f-com' }, 'Commentaire'), fCom,
  ]);
  const segs = [['message', 'Message'], ['invitation', 'Invitation'], ['rdv', 'RDV']].map(([v, lib]) =>
    el('button', { type: 'button', 'data-mode': v, onclick: () => choisirMode(v) }, lib));
  const seg = el('div', { class: 'f-seg', role: 'group', 'aria-label': 'Sorte d\'envoi' }, segs);
  function choisirMode(v) {
    COMPO.mode = v;
    const fiche = v !== 'message';
    segs.forEach(b => { b.classList.toggle('actif', b.dataset.mode === v); b.setAttribute('aria-pressed', String(b.dataset.mode === v)); });
    form.hidden = !fiche; zone.hidden = fiche; caseInfo.closest('.m-case').hidden = fiche;
    if (fiche) caseInfo.checked = false;
    if (fiche && !fObjet.value && zone.value.trim()) fObjet.value = zone.value.trim().split('\n')[0];
    (fiche ? fObjet : zone).focus();
  }
  function viderFiche() { [fObjet, fQui, fDate, fDe, fA, fLieu, fCom].forEach(x => { x.value = ''; }); fConvenir.checked = false; dateActive(); }
  // Date et heures saisies (heure de Paris du téléphone) ; rien = « À convenir » ; date sans heure = toute la journée.
  function lireFiche() {
    const f = { interlocuteur: fQui.value.trim(), lieu: fLieu.value.trim() };
    if (!fConvenir.checked && fDate.value) {
      if (!fDe.value) { f.debut = new Date(fDate.value + 'T00:00').toISOString(); f.journee = true; }
      else {
        f.debut = new Date(fDate.value + 'T' + fDe.value).toISOString();
        if (fA.value && fA.value > fDe.value) f.fin = new Date(fDate.value + 'T' + fA.value).toISOString();
      }
    }
    return f;
  }
  const deuxChiffres = n => String(n).padStart(2, '0');
  function remplirFiche(d) {
    const f = d.fiche || {};
    fObjet.value = d.titre || ''; fQui.value = f.interlocuteur || ''; fLieu.value = f.lieu || ''; fCom.value = d.mot || '';
    fConvenir.checked = !f.debut;
    if (f.debut) {
      const a = new Date(f.debut);
      fDate.value = a.getFullYear() + '-' + deuxChiffres(a.getMonth() + 1) + '-' + deuxChiffres(a.getDate());
      fDe.value = f.journee ? '' : deuxChiffres(a.getHours()) + ':' + deuxChiffres(a.getMinutes());
      const b = f.fin ? new Date(f.fin) : null;
      fA.value = b ? deuxChiffres(b.getHours()) + ':' + deuxChiffres(b.getMinutes()) : '';
    } else { fDate.value = fDe.value = fA.value = ''; }
    dateActive();
  }

  const ajuster = () => { zone.style.height = 'auto'; zone.style.height = Math.min(zone.scrollHeight, 220) + 'px'; };
  zone.addEventListener('input', ajuster);
  zone.addEventListener('keydown', (e) => {
    // À l'ordinateur, Entrée envoie (Maj + Entrée pour aller à la ligne), comme une messagerie.
    if (e.key === 'Enter' && !e.shiftKey && grandEcran()) { e.preventDefault(); partir(); }
  });
  zone.addEventListener('paste', (e) => {
    const f = e.clipboardData && e.clipboardData.files;
    if (f && f.length) { e.preventDefault(); ajouterFichiers(f); }
  });

  function rendrePieces() {
    liste.innerHTML = '';
    COMPO.pieces.forEach((p, i) => liste.append(el('span', { class: 'm-pj' }, [
      icone(p.fichier || p.existante ? 'note' : 'lien'),
      el('span', { class: 'm-nom' }, p.fichier ? p.fichier.name : p.existante ? (p.existante.nom || 'Document') : p.url),
      p.fichier ? el('small', null, taille(p.fichier.size)) : null,
      el('button', { type: 'button', 'aria-label': 'Retirer', onclick: () => { COMPO.pieces.splice(i, 1); rendrePieces(); } }, icone('non')),
    ])));
  }
  function ajouterFichiers(fl) {
    msg.textContent = '';
    Array.from(fl || []).forEach(f => {
      if (f.size > TAILLE_MAX) { msg.textContent = f.name + ' : trop lourd (1 Go au plus).'; return; }
      COMPO.pieces.push({ fichier: f });
    });
    rendrePieces();
    zone.focus();
  }
  COMPO.ajouter = ajouterFichiers;

  async function partir(enBrouillon) {
    msg.textContent = '';
    enBrouillon = enBrouillon === true;
    const fiche = COMPO.mode && COMPO.mode !== 'message';
    let titre, mot, liens;
    if (fiche) {
      titre = fObjet.value.trim().slice(0, 300); mot = fCom.value.trim();
      liens = (mot.match(RE_LIEN) || []);
      if (!titre) { msg.textContent = 'Objet requis.'; fObjet.focus(); return; }
    } else {
      ({ titre, mot, liens } = decouperMessage(zone.value, COMPO.pieces));
      if (!titre) { msg.textContent = 'Message ou fichier requis.'; zone.focus(); return; }
    }
    const pieces = COMPO.pieces.concat(liens.map(u => ({ url: u })));
    envoyer.disabled = true; brouillon.disabled = true; zone.disabled = true;
    const lib = $('span', envoyer);
    try {
      const prets = await televerserTout(pieces, (i, n, f) => {
        const pc = f ? ' ' + Math.round(f * 100) + ' %' : '';
        lib.textContent = (n > 1 ? 'Fichier ' + i + '/' + n : 'Envoi') + pc;
      });
      lib.textContent = 'Envoi...';
      const q = { type: fiche ? COMPO.mode : caseInfo.checked ? 'info' : 'message', titre, pieces: prets };
      if (fiche) q.fiche = lireFiche();
      if (mot) q.mot = mot;
      if (enBrouillon) q.brouillon = true;
      if (caseUrgent.checked) q.urgent = true;
      const modif = COMPO.edition;
      if (modif) {
        await SOURCE.modifier(modif.id, q);
        // Un brouillon modifié part chez Sophia avec « Envoyer », reste brouillon avec « Brouillon ».
        if (modif.brouillon && !enBrouillon) await SOURCE.envoyer(modif.id);
      } else await SOURCE.deposer(q);
      zone.value = ''; ajuster(); COMPO.pieces = []; rendrePieces();
      caseInfo.checked = false; caseUrgent.checked = false;
      viderFiche(); choisirMode('message'); zone.blur();
      finirEdition();
      await SOURCE.recharger();
      toast(enBrouillon ? 'Enregistré en brouillon.' : modif && modif.brouillon ? 'Envoyé à Sophia.' : modif ? 'Modification enregistrée.' : q.type === 'info' ? 'Envoyé pour info.' : 'Envoyé.');
    } catch (err) {
      msg.textContent = err.message === 'hors-ligne' ? 'Pas de connexion : envoi impossible.' : err.message;
    }
    envoyer.disabled = false; brouillon.disabled = false; zone.disabled = false;
    lib.textContent = COMPO.edition && !COMPO.edition.brouillon ? 'Enregistrer' : 'Envoyer';
  }
  envoyer.addEventListener('click', () => partir(false));
  brouillon.addEventListener('click', () => partir(true));

  // v10 (29/11/2026, JL : « ajouter la possibilité coté collaborateur de modifier les arbitrages envoyés tout moment ») :
  // le message revient dans la zone d'écriture, avec ses pièces et ses cases ; « Enregistrer » remplace « Envoyer ».
  const bandeau = el('div', { class: 'm-edition', hidden: true });
  function finirEdition() {
    COMPO.edition = null; bandeau.hidden = true; bandeau.innerHTML = '';
    $('span', envoyer).textContent = 'Envoyer'; brouillon.hidden = false;
  }
  COMPO.editer = (d) => {
    COMPO.edition = { id: d.id, brouillon: d.statut === 'brouillon' };
    if (estFicheD(d)) { choisirMode(d.type); remplirFiche(d); zone.value = ''; }
    else { choisirMode('message'); viderFiche(); }
    if (!estFicheD(d)) zone.value = d.titre + (d.mot ? '\n' + d.mot : '');
    COMPO.pieces = (d.pieces || []).map(p => ({ existante: p }));
    caseInfo.checked = estInfo(d); caseUrgent.checked = !!d.urgent && !estInfo(d);
    msg.textContent = '';
    rendrePieces(); ajuster();
    bandeau.hidden = false; bandeau.innerHTML = '';
    bandeau.append(el('span', null, (COMPO.edition.brouillon ? 'Brouillon : « ' : 'Modification : « ') + d.titre + ' »'),
      el('button', { type: 'button', onclick: () => { zone.value = ''; COMPO.pieces = []; rendrePieces(); ajuster(); caseInfo.checked = caseUrgent.checked = false; viderFiche(); choisirMode('message'); finirEdition(); } }, 'Annuler'));
    // Un arbitrage déjà envoyé s'enregistre ; un brouillon s'envoie à Sophia ou reste brouillon.
    $('span', envoyer).textContent = COMPO.edition.brouillon ? 'Envoyer' : 'Enregistrer';
    brouillon.hidden = !COMPO.edition.brouillon;
    z.scrollIntoView({ block: 'start', behavior: 'smooth' });
    (estFicheD(d) ? fObjet : zone).focus();
  };

  z = el('div', { id: 'composeur', class: 'composeur' }, [
    bandeau, seg, zone, form, liste,
    el('div', { class: 'm-bas' }, [
      el('button', { class: 'm-trombone', type: 'button', 'aria-label': 'Joindre un fichier', title: 'Joindre un fichier', onclick: () => choixFichier.click() }, icone('trombone')),
      el('label', { class: 'm-case' }, [caseInfo, el('span', null, 'Info')]),
      el('label', { class: 'm-case urgent' }, [caseUrgent, el('span', null, 'Urgent')]),
      el('span', { class: 'm-actions' }, [brouillon, envoyer]),
    ]),
    msg, choixFichier,
  ]);
  $('#vue-trancher').insertBefore(z, $('#filtres'));
  COMPO.mode = 'message';
  segs[0].classList.add('actif'); segs[0].setAttribute('aria-pressed', 'true');
  preparerGlisser();
}

function modifierEnvoi(d) { rendreComposeur(); if (COMPO.editer) COMPO.editer(d); }

// Glisser un fichier n'importe où dans la fenêtre : sur un rendez-vous de l'agenda, il s'y
// rattache ; ailleurs, il rejoint le message en cours.
let GLISSE = 0;
function preparerGlisser() {
  if (preparerGlisser.fait) return;
  preparerGlisser.fait = true;
  const voile = el('div', { class: 'voile-glisser', hidden: true }, el('div', null, [icone('trombone'), el('span', null, 'Déposer le fichier ici')]));
  document.body.appendChild(voile);
  const avecFichiers = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  window.addEventListener('dragenter', (e) => { if (estDeputee() || !avecFichiers(e)) return; GLISSE++; voile.hidden = false; });
  window.addEventListener('dragleave', () => { if (--GLISSE <= 0) { GLISSE = 0; voile.hidden = true; } });
  window.addEventListener('dragover', (e) => {
    if (estDeputee() || !avecFichiers(e)) return;
    e.preventDefault();
    const evt = e.target.closest && e.target.closest('.evt[data-id]');
    $$('.evt.cible').forEach(x => { if (x !== evt) x.classList.remove('cible'); });
    if (evt) evt.classList.add('cible');
    voile.classList.toggle('sur-rdv', !!evt);
  });
  window.addEventListener('drop', (e) => {
    if (estDeputee() || !avecFichiers(e)) return;
    e.preventDefault();
    GLISSE = 0; voile.hidden = true;
    const evt = e.target.closest && e.target.closest('.evt[data-id]');
    $$('.evt.cible').forEach(x => x.classList.remove('cible'));
    if (evt) joindreAuRdv(evt.dataset.id, e.dataTransfer.files);
    else if (COMPO.ajouter) COMPO.ajouter(e.dataTransfer.files);
  });
}

// v6 : « Pour l'agenda » quitte le formulaire ; on joint au rendez-vous depuis l'agenda.
async function joindreAuRdv(id, fichiers) {
  const e = S.agenda.find(x => x.id === id);
  const fl = Array.from(fichiers || []);
  if (!e || !fl.length) return;
  const trop = fl.find(f => f.size > TAILLE_MAX);
  if (trop) { toast(trop.name + ' : trop lourd (1 Go au plus).'); return; }
  toast('Envoi vers « ' + e.titre + ' »...');
  try {
    const prets = await televerserTout(fl.map(f => ({ fichier: f })), (i, n, f) => { if (f) toast('Envoi vers « ' + e.titre + ' » : ' + Math.round(f * 100) + ' %'); });
    await SOURCE.deposerDoc({ evenement: id, titre: '', pieces: prets });
    await SOURCE.recharger();
    rendreAgenda();
    toast(fl.length > 1 ? fl.length + ' fichiers joints au rendez-vous.' : 'Joint au rendez-vous.');
  } catch (err) { toast(err.message === 'hors-ligne' ? 'Pas de connexion : envoi impossible.' : err.message); }
}
function choisirFichierRdv(id) {
  const i = el('input', { type: 'file', multiple: true, hidden: true, onchange: (ev) => { joindreAuRdv(id, ev.target.files); i.remove(); } });
  document.body.appendChild(i);
  i.click();
}
// v10 (29/11/2026, JL : « pour dans l'agenda, aussi pouvoi mettre le lien google plutot qu'un fichier ») :
// « Joindre » ouvre une feuille : un lien Google collé, ou un fichier.
async function joindreLienRdv(id, url) {
  const e = S.agenda.find(x => x.id === id);
  if (!e) return;
  try {
    await SOURCE.deposerDoc({ evenement: id, titre: '', pieces: [{ url }] });
    await SOURCE.recharger();
    rendreAgenda();
    toast('Lien joint au rendez-vous.');
  } catch (err) { toast(err.message === 'hors-ligne' ? 'Pas de connexion : envoi impossible.' : err.message); }
}
function choisirPourRdv(id) {
  const e = S.agenda.find(x => x.id === id);
  if (!e) return;
  const f = $('#feuille');
  f.innerHTML = '';
  const lien = el('input', { class: 'j-lien', type: 'url', inputmode: 'url', placeholder: 'Lien Google (Docs, Drive)', 'aria-label': 'Lien Google' });
  const msg = el('p', { class: 'c-msg', role: 'alert' });
  const fermer = () => depiler();
  f.append(
    el('div', { class: 'poignee' }),
    el('h3', null, 'Joindre à « ' + e.titre + ' »'),
    lien, msg,
    el('button', { class: 'envoyer', type: 'button', style: { background: 'var(--accent)' }, onclick: () => {
      const u = ((lien.value || '').match(RE_LIEN) || [])[0];
      if (!u) { msg.textContent = 'Lien invalide.'; lien.focus(); return; }
      fermer(); joindreLienRdv(id, u);
    } }, 'Joindre le lien'),
    el('button', { class: 'j-fichier', type: 'button', onclick: () => { fermer(); choisirFichierRdv(id); } }, [icone('trombone'), 'Choisir un fichier']),
  );
  f.hidden = false; $('#voile').hidden = false;
  empiler(() => { f.hidden = true; $('#voile').hidden = true; });
  setTimeout(() => lien.focus(), 50);
}

// v11 (01/12/2026, JL : « le but c'est que tu le fasses » ; choix : « Clé de dépôt Claude ») ; v12 (JL : « en gros il faut
// un clé par personne », « chacun peut brancher son ia ») : chaque compte crée la clé de son IA, la voit une seule fois,
// et peut la couper ; l'IA ne dépose que des brouillons de ce compte.
async function ouvrirCleIA() {
  const f = $('#feuille');
  const ouvrir = () => {
    f.hidden = false; $('#voile').hidden = false;
    empiler(() => { f.hidden = true; $('#voile').hidden = true; });
  };
  const rendre = (etat, cle) => {
    f.innerHTML = '';
    const msg = el('p', { class: 'c-msg', role: 'alert' });
    const quand = etat.le ? new Date(etat.le).toLocaleDateString('fr-FR') : '';
    const enTete = [el('div', { class: 'poignee' }), el('h3', null, 'Clé pour mon IA'),
      el('p', { class: 'cle-etat' }, etat.active ? 'Clé active, créée le ' + quand + '.' : 'Aucune clé active.'),
      el('p', { class: 'cle-etat' }, 'Avec cette clé, une IA (Claude ou une autre) prépare des brouillons au nom de ce compte, visibles par ce seul compte. Elle ne peut ni envoyer à Sophia, ni lire le reste de l\'appli.')];
    const action = async (mode, bouton) => {
      bouton.disabled = true; msg.textContent = '';
      try {
        const r = await SOURCE.cleIA(mode);
        if (!r.ok) throw new Error(r.erreur || 'Erreur.');
        rendre(r, r.cle);
      } catch (err) { msg.textContent = err.message === 'hors-ligne' ? 'Pas de connexion.' : err.message; bouton.disabled = false; }
    };
    const blocs = [];
    if (cle) {
      const champ = el('input', { readonly: true, value: cle, 'aria-label': 'Clé pour mon IA' });
      blocs.push(el('div', { class: 'cle-valeur' }, [champ, el('button', { type: 'button', onclick: async () => {
        try { await navigator.clipboard.writeText(cle); toast('Clé copiée.'); } catch (e) { champ.select(); }
      } }, 'Copier')]), el('p', { class: 'cle-etat' }, 'Montrée une seule fois. À donner à son IA.'));
    }
    const creer = el('button', { class: 'envoyer', type: 'button', style: { background: 'var(--accent)' } }, etat.active ? 'Remplacer la clé' : 'Créer une clé');
    creer.addEventListener('click', () => action('creer', creer));
    blocs.push(creer);
    if (etat.active) {
      const couper = el('button', { class: 'b-couper', type: 'button' }, 'Couper la clé');
      couper.addEventListener('click', () => {
        if (couper.dataset.sur) return action('couper', couper);
        couper.dataset.sur = '1'; couper.textContent = 'Confirmer : couper la clé';
      });
      blocs.push(couper);
    }
    f.append(...enTete, ...blocs, msg);
  };
  try {
    const etat = await SOURCE.cleIA('etat');
    rendre(etat.ok ? etat : { active: false });
  } catch (err) { toast(err.message === 'hors-ligne' ? 'Pas de connexion.' : err.message); return; }
  ouvrir();
}
