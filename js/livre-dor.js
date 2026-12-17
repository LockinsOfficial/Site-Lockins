/* =========================================================
   LOCKINS — le livre d'or (page Boutique)
   Les messages des visiteurs arrivent dans un tableur Google du groupe,
   par un petit script Google Apps Script (_outils/livre-dor/livre-dor.gs).
   Ils n'apparaissent ici qu'une fois la case « Publier » cochée dans le
   tableur. L'adresse du script (…/exec) est dans
   <meta name="lockins:livre-dor">, ou dans /admin → Réglages.
   Adresse vide : la section reste cachée.
   Mise en place : MODE-D-EMPLOI-ADMIN.md, partie 6.
   ========================================================= */
(function () {
  'use strict';
  const sec = document.getElementById('livre-d-or');
  const meta = document.querySelector('meta[name="lockins:livre-dor"]');
  const API = (meta ? meta.content : '').trim();
  if (!sec || !window.fetch || !/^https:\/\/script\.google\.com\/(?:a\/macros\/[^/\s]+|macros)\/s\/[\w-]+\/exec$/.test(API)) return;

  const EN = /^en/i.test(document.documentElement.lang);
  const W = EN
    ? { charge: 'Loading messages…', vide: 'The guestbook is waiting for its first message.', envoi: 'Sending…',
        merci: 'Thank you! Your message has arrived: it will appear here once the band has read it.',
        vide_f: 'Please write your first name and your message.', lien: 'Links and e-mail addresses are not accepted in the guestbook: please remove them and send again.',
        trop: 'Lots of messages right now: please try again in an hour.',
        erreur: 'Sending failed. Please try again in a moment, or write to us at contact@lockins.fr.' }
    : { charge: 'Chargement des messages…', vide: 'Le livre d’or attend son premier message.', envoi: 'Envoi en cours…',
        merci: 'Merci ! Votre message est bien arrivé : il apparaîtra ici après relecture par le groupe.',
        vide_f: 'Écrivez votre prénom et votre message.', lien: 'Les liens et les adresses e-mail ne sont pas acceptés dans le livre d’or : retirez-les, puis renvoyez votre message.',
        trop: 'Beaucoup de messages en ce moment : réessayez dans une heure.',
        erreur: 'L’envoi n’a pas abouti. Réessayez dans un instant, ou écrivez-nous à contact@lockins.fr.' };
  // les liens et adresses e-mail, refusés aussi par le script Google : on prévient avant l'envoi
  const LIEN = /(https?:\/\/|www\.|[^\s@]+@[^\s@]+\.[a-z]{2,}|\b[a-z0-9-]+\.(com|net|org|ru|cn|xyz|top|info|biz|io|co|ly|gl|cc|tk|app|shop|store|site|online|club|link|click|live|vip|win)\b)/i;
  const PAS = 6;                       // messages affichés d'un coup
  const T0 = Date.now();               // un robot envoie dans la seconde : le script Google l'écarte
  const MOIS = new Intl.DateTimeFormat(EN ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  const form = sec.querySelector('.livre__form');
  const btn = sec.querySelector('.livre__btn');
  const etat = sec.querySelector('.livre__etat');
  const compte = sec.querySelector('[data-compte]');
  const mots = sec.querySelector('.livre__mots');
  const titre = sec.querySelector('.livre__st');
  const liste = sec.querySelector('.livre__liste');
  const vide = sec.querySelector('.livre__vide');
  const plus = sec.querySelector('.livre__plus');
  if (!form || !btn || !liste) return;
  sec.hidden = false;

  // ---------- Les messages publiés ----------
  let tous = [], montres = 0;
  vide.textContent = W.charge;
  liste.setAttribute('aria-busy', 'true');
  fetch(API, { credentials: 'omit' })
    .then(r => r.json())
    .then(d => {
      if (!d || !d.ok || !Array.isArray(d.messages)) throw new Error('réponse inattendue');
      tous = d.messages.filter(m => m && typeof m.prenom === 'string' && typeof m.message === 'string' && m.prenom && m.message);
      liste.removeAttribute('aria-busy');
      titre.hidden = !tous.length;
      vide.hidden = !!tous.length;
      vide.textContent = tous.length ? '' : W.vide;
      suite();
    })
    .catch(() => { mots.hidden = true; });   // le tableur ne répond pas : le formulaire reste, la liste se cache

  function suite() {
    const lot = tous.slice(montres, montres + PAS);
    lot.forEach((m, i) => liste.appendChild(carte(m, i)));
    montres += lot.length;
    plus.hidden = montres >= tous.length;
  }
  plus.addEventListener('click', () => {
    const premier = montres;
    suite();
    const nouveau = liste.children[premier];
    if (plus.hidden && nouveau) { nouveau.tabIndex = -1; nouveau.focus({ preventScroll: true }); }   // le bouton disparaît : le clavier reste dans la liste
  });

  // une carte : le message (paragraphes, retours à la ligne), puis le prénom, la ville et le mois
  function carte(m, i) {
    const li = document.createElement('li');
    li.className = 'mot';
    li.style.setProperty('--i', i);
    const q = document.createElement('blockquote');
    q.className = 'mot__texte';
    m.message.split(/\n{2,}/).forEach(par => {
      const p = document.createElement('p');
      par.split('\n').forEach((l, k) => {
        if (k) p.appendChild(document.createElement('br'));
        p.appendChild(document.createTextNode(l));
      });
      q.appendChild(p);
    });
    const sig = document.createElement('p');
    sig.className = 'mot__sig';
    const nom = document.createElement('span');
    nom.className = 'mot__nom';
    nom.textContent = m.prenom + (m.ville ? ', ' + m.ville : '');
    sig.appendChild(nom);
    if (/^\d{4}-\d{2}-\d{2}$/.test(m.date || '')) {
      const t = document.createElement('time');
      t.className = 'mot__date';
      t.dateTime = m.date;
      t.textContent = MOIS.format(new Date(m.date + 'T12:00:00Z'));
      sig.appendChild(document.createTextNode(' · '));
      sig.appendChild(t);
    }
    li.appendChild(q);
    li.appendChild(sig);
    return li;
  }

  // ---------- Le formulaire ----------
  const zone = form.elements.message;
  const majCompte = () => { if (compte) compte.textContent = zone.value.length; };
  zone.addEventListener('input', majCompte);
  majCompte();

  function dit(txt, ton) {
    etat.textContent = txt;
    etat.classList.toggle('is-ok', ton === 'ok');
    etat.classList.toggle('is-err', ton === 'err');
  }

  let envoi = false;
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    if (envoi) return;
    const f = form.elements;
    const d = {
      prenom: f.prenom.value.trim(), ville: f.ville.value.trim(), message: f.message.value.trim(),
      site: f.site.value, t: Date.now() - T0, langue: EN ? 'en' : 'fr'
    };
    if (!d.prenom || d.message.length < 2) { dit(W.vide_f, 'err'); (d.prenom ? f.message : f.prenom).focus(); return; }
    if (LIEN.test(d.prenom + ' ' + d.ville + ' ' + d.message)) { dit(W.lien, 'err'); return; }
    envoi = true;
    btn.disabled = true;
    form.setAttribute('aria-busy', 'true');
    dit(W.envoi);
    // texte brut : le script Google le reçoit sans requête préalable (pas de « preflight »)
    fetch(API, { method: 'POST', body: JSON.stringify(d), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit' })
      .then(r => r.json())
      .then(j => {
        if (j && j.ok) { form.reset(); majCompte(); dit(W.merci, 'ok'); }
        else dit((j && j.erreur === 'vide') ? W.vide_f : (j && W[j.erreur]) || W.erreur, 'err');
      })
      .catch(() => dit(W.erreur, 'err'))
      .then(() => { envoi = false; btn.disabled = false; form.removeAttribute('aria-busy'); });
  });
})();
