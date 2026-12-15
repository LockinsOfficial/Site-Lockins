/* =========================================================
   LOCKINS — les documents à télécharger (chapitre Pros)
   Deux choix : la langue (français ou anglais) et la version
   (claire ou sombre). Chaque ligne de l'encadré pointe alors
   vers le PDF correspondant, rangé dans ses data-fr-clair,
   data-fr-sombre, data-en-clair et data-en-sombre.
   La langue proposée d'abord suit celle du navigateur : le
   français s'il en fait partie, sinon l'anglais (sur le site
   anglais, en/ : toujours l'anglais).
   La taille de chaque PDF est demandée au serveur (requête HEAD :
   l'en-tête seul, sans télécharger le fichier), une fois
   l'encadré près de l'écran.
   ========================================================= */
(function () {
  'use strict';
  const box = document.getElementById('documents');
  if (!box) return;
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  // Sur le site anglais (en/), les mots en anglais et les documents anglais proposés d'abord
  const EN = /^en/i.test(document.documentElement.lang);
  const LANGUE = EN ? { fr: 'in French', en: 'in English' } : { fr: 'en français', en: 'en anglais' };
  const VERSION = EN ? { clair: 'light version', sombre: 'dark version' } : { clair: 'version claire', sombre: 'version sombre' };
  const W = EN ? { dl: 'Download', bientot: 'Coming soon', locale: 'en-GB', mo: ' MB', ko: ' KB' }
    : { dl: 'Télécharger', bientot: 'Bientôt disponible', locale: 'fr-FR', mo: ' Mo', ko: ' Ko' };

  const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'fr'];
  const state = { langue: !EN && langs.some(l => /^fr\b/i.test(l)) ? 'fr' : 'en', version: 'clair' };
  const sizes = {};   // adresse du PDF → « 807 Ko », « 1,1 Mo », ou '' si inconnue
  let near = false;   // l'encadré est passé près de l'écran : on peut demander les tailles

  const fmt = n => n >= 1048576
    ? (Math.round(n / 104857.6) / 10).toLocaleString(W.locale) + W.mo
    : Math.max(1, Math.round(n / 1024)) + W.ko;

  function showSize(a, url) {
    const f = a.querySelector('.doc__f');
    if (!f) return;
    f.textContent = sizes[url] ? 'PDF, ' + sizes[url] : 'PDF';
    if (url in sizes || !near || location.protocol === 'file:') return;
    sizes[url] = '';
    fetch(url, { method: 'HEAD' })
      .then(r => { const n = r.ok ? +r.headers.get('content-length') : 0; if (n > 0) sizes[url] = fmt(n); })
      .catch(() => {})
      .then(() => { if (sizes[url] && a.getAttribute('href') === url) f.textContent = 'PDF, ' + sizes[url]; });
  }

  function update() {
    box.dataset.langue = state.langue;
    box.dataset.ton = state.version;   // la feuille de chaque ligne passe au clair ou au sombre (css/pages.css)
    $$('.seg', box).forEach(seg => {
      const i = $$('input', seg).findIndex(inp => inp.checked);
      seg.style.setProperty('--i', Math.max(0, i));
    });
    const key = state.langue + (state.version === 'clair' ? 'Clair' : 'Sombre');   // data-fr-clair → dataset.frClair
    $$('.doc', box).forEach(a => {
      const url = a.dataset[key] || '';
      const lang = a.querySelector('.doc__lang'), sr = a.querySelector('.doc__sr'), f = a.querySelector('.doc__f');
      if (lang) lang.textContent = state.langue.toUpperCase();
      if (sr) sr.textContent = ', ' + LANGUE[state.langue] + ', ' + VERSION[state.version];
      a.classList.toggle('is-off', !url);
      if (url) {
        a.setAttribute('href', url);
        a.removeAttribute('aria-disabled');
        a.dataset.cursor = W.dl;
        showSize(a, url);
      } else {
        // ce document n'existe pas (encore) dans cette langue ou cette version : rien à télécharger,
        // et le curseur n'affiche plus « Télécharger »
        a.removeAttribute('href');
        a.setAttribute('aria-disabled', 'true');
        delete a.dataset.cursor;
        if (f) f.textContent = W.bientot;
      }
    });
  }

  // Le choix proposé d'abord, puis chaque changement
  const pick = (name, value) => { const inp = box.querySelector('input[name="' + name + '"][value="' + value + '"]'); if (inp) inp.checked = true; };
  pick('docs-langue', state.langue);
  pick('docs-version', state.version);
  box.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'docs-langue') state.langue = t.value;
    else if (t.name === 'docs-version') state.version = t.value;
    else return;
    update();
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      near = true;
      update();
    }, { rootMargin: '600px 0px' });
    io.observe(box);
  } else near = true;
  update();
})();
