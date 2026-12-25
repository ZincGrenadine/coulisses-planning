/* Coulisses — la page relais du planning sur téléphone (publiée telle quelle sur GitHub Pages).
 *
 * Pourquoi : une page Google Apps Script ne s'ouvre pas dans un navigateur connecté à plusieurs comptes Google
 * (défaut de Google). Cette page-ci ne contient AUCUNE donnée : elle demande à la page Google de l'association,
 * sans aucun compte (credentials: 'omit'), le planning du code reçu par mail, et l'affiche.
 *
 * Lien : https://zincgrenadine.github.io/coulisses-planning/#s=<identifiant de la page Google>&k=<code personnel>
 *        (+ d=<domaine> pour un compte Google Workspace). Tout est après « # » : rien ne part chez GitHub.
 * Elle envoie aussi la réponse du bénévole (« Je confirme » / « Je ne peux plus venir ») à cette même page Google,
 * seulement quand il touche le bouton, et fabrique sur le téléphone le fichier de ses créneaux pour son agenda.
 * La dernière version affichée est gardée sur le téléphone : la page s'ouvre aussi sans réseau.
 *
 * Fichier pur en haut (R.lire, testable dans Node), le reste ne tourne que dans le navigateur.
 */
(function (root) {
  'use strict';
  const R = {};

  /** Le lien lu : { exec, k, donnees, direct } ou null s'il est abîmé */
  R.lire = (hash) => {
    const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
    const s = p.get('s') || '', k = p.get('k') || '', d = p.get('d') || '';
    if (!/^[A-Za-z0-9_-]{20,}$/.test(s) || !/^[A-Za-z0-9]{24}$/.test(k) || (d && !/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(d))) return null;
    const exec = 'https://script.google.com/' + (d ? 'a/macros/' + d + '/' : 'macros/') + 's/' + s + '/exec';
    return { exec, k, donnees: exec + '?k=' + k + '&f=json&v=2', direct: exec + '?k=' + k };
  };

  /** Ce qui peut rester dans la page reçue : rien qui s'exécute, rien qui part ailleurs */
  R.ADRESSE_SURE = /^(?:https:\/\/fonts\.googleapis\.com\/|https:\/\/calendar\.google\.com\/calendar\/render\?|tel:|data:image\/(?:png|jpeg|gif|webp);)/i;
  R.nettoyer = (racine) => {
    racine.querySelectorAll('script,iframe,object,embed,form,input,base,meta,frame,frameset,svg,math,template').forEach((n) => n.remove());
    racine.querySelectorAll('*').forEach((n) => {
      for (const a of [...n.attributes]) {
        const nom = a.name.toLowerCase();
        if (nom.startsWith('on') || nom === 'style' || nom === 'srcset' || nom === 'formaction') n.removeAttribute(a.name);
        else if ((nom === 'href' || nom === 'src') && !R.ADRESSE_SURE.test(a.value.trim())) n.removeAttribute(a.name);
      }
      if (n.tagName === 'BUTTON') n.setAttribute('type', 'button');
      if (n.tagName === 'A' && /^https:/i.test(n.getAttribute('href') || '')) { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer'); }
      if (n.tagName === 'LINK' && n.getAttribute('rel') !== 'stylesheet') n.remove();
    });
    return racine;
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = R; return; }
  root.Relais = R;
  if (typeof document === 'undefined') return;

  const zone = () => document.getElementById('page');
  const memoire = { lire(c) { try { return localStorage.getItem(c); } catch (e) { return null; } }, ecrire(c, v) { try { localStorage.setItem(c, v); } catch (e) { /* plein ou interdit */ } } };
  const message = (titre, texte, lien) => {
    const z = zone(); z.textContent = '';
    const b = document.createElement('div'); b.className = 'boite';
    const h = document.createElement('h1'); h.textContent = titre; b.appendChild(h);
    const p = document.createElement('p'); p.textContent = texte; b.appendChild(p);
    if (lien) { const a = document.createElement('a'); a.href = lien.href; a.textContent = lien.texte; a.className = 'bouton'; b.appendChild(a); }
    z.appendChild(b);
  };
  const afficher = (r, ancienne) => {
    const doc = new DOMParser().parseFromString('<body>' + r.html + '</body>', 'text/html');
    R.nettoyer(doc.body);
    const z = zone(); z.textContent = '';
    for (const n of [...doc.body.childNodes]) z.appendChild(document.importNode(n, true));
    if (ancienne) { const a = document.createElement('div'); a.className = 'hors-ligne'; a.textContent = 'Pas de réseau : voici la dernière version reçue.'; z.prepend(a); }
    document.title = String(r.titre || 'Planning bénévole');
  };

  /** Une réponse est en cours : un mot commencé, ou un bouton touché */
  const enTrain = () => { const m = zone().querySelector('[data-rep-mot]'); return !!(m && m.value) || !!zone().querySelector('.rep button:disabled'); };
  let courant = null; // { a: le lien, r: la page affichée }
  const PAS_DE_RESEAU = 'Pas envoyé : vérifie ta connexion, puis réessaie.';

  /** « Je confirme » / « Je ne peux plus venir » : envoyé en texte simple, sans compte Google */
  async function repondre(bouton) {
    const z = bouton.closest('.rep'); if (!z || !courant) return;
    const { a } = courant; const mot = z.querySelector('[data-rep-mot]'); const dire = z.querySelector('[data-rep-dire]'); const boutons = z.querySelectorAll('button');
    boutons.forEach((b) => { b.disabled = true; }); dire.textContent = 'Envoi…';
    try {
      const rep = await fetch(a.exec, { method: 'POST', body: JSON.stringify({ k: a.k, r: bouton.dataset.rep, mot: mot ? mot.value : '', sig: z.dataset.repSig || '' }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', cache: 'no-store', redirect: 'follow', referrerPolicy: 'no-referrer' });
      const r = await rep.json();
      if (!r || r.format !== 'coulisses-page/1' || typeof r.html !== 'string' || typeof r.ok !== 'boolean') throw new Error('réponse inattendue');
      const { ok, dire: phrase, ...page } = r;
      afficher(page, false); courant = { a, r: page }; memoire.ecrire('page:' + a.k, JSON.stringify(page));
      const d = zone().querySelector('[data-rep-dire]'); if (d) { d.textContent = String(phrase || ''); d.scrollIntoView({ block: 'center' }); }
    } catch (e) { boutons.forEach((b) => { b.disabled = false; }); dire.textContent = PAS_DE_RESEAU; }
  }
  /** Le fichier .ics de ses créneaux, fabriqué sur le téléphone : iPhone et ordinateur l'ouvrent dans l'agenda */
  function agenda() {
    if (!courant || !courant.r.ics) return;
    const u = URL.createObjectURL(new Blob([courant.r.ics], { type: 'text/calendar;charset=utf-8' }));
    const l = document.createElement('a'); l.href = u; l.download = 'mes-creneaux-benevole.ics'; document.body.appendChild(l); l.click(); l.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button'); if (!b) return;
    if (b.dataset.rep) repondre(b); else if (b.dataset.agenda) agenda();
  });

  async function charger() {
    let hash = location.hash;
    if (!R.lire(hash)) hash = memoire.lire('dernier-lien') || ''; // icône d'écran d'accueil qui aurait perdu la fin du lien
    const a = R.lire(hash);
    if (!a) return message('Lien incomplet', 'Ouvrez le lien reçu par mail en entier, ou demandez-le à l’équipe d’organisation.');
    memoire.ecrire('dernier-lien', hash);
    const cle = 'page:' + a.k;
    const garde = memoire.lire(cle);
    let r0 = null; try { r0 = garde && JSON.parse(garde); } catch (e) { r0 = null; }
    courant = { a, r: r0 || {} };
    if (r0) afficher(r0, false);
    const ouvert = courant;
    try {
      const rep = await fetch(a.donnees, { credentials: 'omit', cache: 'no-store', redirect: 'follow', referrerPolicy: 'no-referrer' });
      const r = await rep.json();
      if (!r || r.format !== 'coulisses-page/1' || typeof r.html !== 'string') throw new Error('réponse inattendue');
      memoire.ecrire(cle, JSON.stringify(r));
      if (courant !== ouvert || enTrain()) return; // il a déjà répondu, ou il est en train d'écrire : ne rien effacer sous ses doigts
      afficher(r, false); courant = { a, r };
    } catch (e) {
      if (r0) { if (courant === ouvert && !enTrain()) afficher(r0, true); return; }
      message('Planning indisponible pour le moment', 'Vérifiez votre connexion puis rechargez la page. Si cela continue, ouvrez la page directement (de préférence en navigation privée).', { href: a.direct, texte: 'Ouvrir la page directement' });
    }
  }
  window.addEventListener('hashchange', charger);
  charger();
})(typeof self !== 'undefined' ? self : this);
