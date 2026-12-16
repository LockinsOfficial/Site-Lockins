/* =========================================================
   LOCKINS — compteur de visites (GoatCounter)
   GoatCounter compte les visites sans cookie et sans garder
   d'adresse IP (goatcounter.com, serveurs en Finlande et en
   Allemagne). Le total s'affiche en haut à droite de l'accueil,
   en français comme en anglais.

   Mise en route :
   1. Créer un compte gratuit sur https://www.goatcounter.com :
      le « code » choisi donne l'adresse code.goatcounter.com.
   2. Dans GoatCounter, Settings : cocher « Allow adding visitor
      counts on your website », puis enregistrer.
   3. Écrire ce code dans /admin → Réglages (champ « Compteur de
      visites »), ou dans <meta name="lockins:goatcounter"> en
      tête d'index.html et de boutique.html.
   Code vide : rien n'est chargé, aucun compteur ne s'affiche.

   Le chiffre : toutes les visites du site (pages françaises et
   anglaises, boutique comprise) depuis la création du compte.
   GoatCounter le remet à jour toutes les quatre heures environ.
   Pour ne pas compter ses propres visites : ouvrir une fois
   https://www.lockins.fr/#toggle-goatcounter sur chaque appareil.
   ========================================================= */
(function () {
  'use strict';
  const meta = document.querySelector('meta[name="lockins:goatcounter"]');
  // le code GoatCounter, « lockins » par exemple (l'adresse entière, lockins.goatcounter.com, convient aussi)
  const code = (meta ? meta.content : '').trim().toLowerCase()
    .replace(/^https?:\/\//, '').replace(/\.goatcounter\.com.*$/, '').replace(/\/.*$/, '');
  if (!/^[a-z0-9][a-z0-9_-]{1,49}$/.test(code)) return;
  const SITE = 'https://' + code + '.goatcounter.com';

  // ---------- 1. Compter la visite : le script de GoatCounter, version 5 figée et vérifiée (SRI) ----------
  // Il ignore de lui-même les robots et les pages ouvertes depuis l'ordinateur (localhost, fichier).
  if (!document.querySelector('script[data-goatcounter]')) {
    const s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.integrity = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ';
    s.setAttribute('data-goatcounter', SITE + '/count');
    s.src = 'https://gc.zgo.at/count.v5.js';
    document.head.appendChild(s);
  }

  // ---------- 2. Afficher le total du site (accueil seulement) ----------
  const el = document.querySelector('[data-compteur]');
  if (!el || !window.fetch) return;
  const num = el.querySelector('.compteur__n'), mot = el.querySelector('.compteur__mot');
  const EN = /^en/i.test(document.documentElement.lang);
  const fmt = new Intl.NumberFormat(EN ? 'en-GB' : 'fr-FR');
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  fetch(SITE + '/counter/TOTAL.json', { credentials: 'omit' })
    .then(r => r.json())       // aucune visite encore : réponse 404, mais toujours en JSON
    .then(d => {
      const n = parseInt(String(d && d.count != null ? d.count : '').replace(/\D/g, ''), 10);
      if (n > 0) quandPret(() => affiche(n));
    })
    .catch(() => {});          // bloqueur de publicités, réglage pas coché dans GoatCounter, hors ligne… : rien ne s'affiche

  // attend l'apparition de l'accueil (classe is-ready, posée par js/main.js), 4 secondes au plus
  function quandPret(fn) {
    const root = document.documentElement;
    if (root.classList.contains('is-ready')) { fn(); return; }
    let fait = false, attente = 0;
    const mo = new MutationObserver(() => { if (root.classList.contains('is-ready')) go(); });
    function go() {
      if (fait) return;
      fait = true;
      mo.disconnect();
      clearTimeout(attente);
      fn();
    }
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    attente = setTimeout(go, 4000);
  }

  // le total apparaît en douceur, et le chiffre monte jusqu'à sa valeur
  function affiche(n) {
    if (mot) mot.textContent = EN ? (n === 1 ? 'visit' : 'visits') : (n < 2 ? 'visite' : 'visites');
    num.textContent = fmt.format(n);
    el.hidden = false;
    num.style.minWidth = num.getBoundingClientRect().width + 'px';   // la place du chiffre final : rien ne bouge pendant qu'il monte
    if (!reduit) num.textContent = fmt.format(0);
    void el.offsetWidth;       // l'élément vient d'apparaître : on laisse le navigateur le placer avant d'animer
    el.classList.add('is-on');
    if (reduit) return;
    const t0 = performance.now(), duree = 1600;
    requestAnimationFrame(function pas(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / duree));
      num.textContent = fmt.format(Math.round(n * (1 - Math.pow(1 - p, 4))));
      if (p < 1) requestAnimationFrame(pas);
    });
  }
})();
