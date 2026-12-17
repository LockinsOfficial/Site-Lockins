/* =========================================================
   LOCKINS — le contenu modifiable depuis l'espace d'administration
   Les textes, actualités, scènes, presse, photos et vidéos sont rangés
   dans le dossier contenu/ (fichiers JSON écrits par /admin).
   Ce script les lit, remplit la page, puis charge les autres scripts
   (data-suite) : animations, constellation, lecteurs… trouvent ainsi
   la page déjà à jour.

   Si les fichiers ne peuvent pas être lus (site ouvert en double-clic
   depuis le disque), la page garde le contenu écrit dans le HTML.

   Mise en forme possible dans les textes : *italique*, et un retour
   à la ligne pour aller à la ligne.

   Le site anglais (en/index.html, en/boutique.html) lit les mêmes
   fichiers : il y prend les champs « …_en » (titre_en, texte_en…).
   Un champ anglais vide : le texte anglais déjà écrit dans la page
   reste affiché, ou, dans les listes (scènes, presse…), le français.
   ========================================================= */
(function () {
  'use strict';
  const me = document.currentScript;
  const suite = ((me && me.dataset.suite) || '').split(/\s+/).filter(Boolean);
  const page = document.body.dataset.page || 'accueil';
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));

  // ---------- Langue de la page ----------
  const EN = /^en/i.test(document.documentElement.lang);
  const ROOT = EN ? '../' : '';             // les pages anglaises sont rangées un dossier plus bas (en/)
  window.LOCKINS_ROOT = ROOT;               // pour les autres scripts (images du fond : js/backdrop.js)
  // un fichier du site (assets/…, documents/…) vu depuis la page : ../assets/… en anglais
  const A = u => (EN && /^(assets|css|js|documents|contenu|admin)\//.test(u || '')) ? '../' + u : u;
  // le champ anglais s'il est rempli (nom_en…), sinon le français
  const L = (o, k) => (EN && o && typeof o[k + '_en'] === 'string' && o[k + '_en'].trim()) ? o[k + '_en'] : (o ? o[k] : '');
  // « 5 déc. » → « 5 Dec », « 1er avril » → « 1 April » (mêmes règles que _outils/anglais/generer.py)
  const MOIS = { 'janv.': 'Jan', janvier: 'January', 'févr.': 'Feb', février: 'February', mars: 'March', 'avr.': 'Apr', avril: 'April',
    mai: 'May', juin: 'June', 'juil.': 'July', juillet: 'July', août: 'Aug', 'sept.': 'Sept', septembre: 'September', 'oct.': 'Oct',
    octobre: 'October', 'nov.': 'Nov', novembre: 'November', 'déc.': 'Dec', décembre: 'December',
    printemps: 'spring', été: 'summer', automne: 'autumn', hiver: 'winter' };
  const dateEn = s => String(s == null ? '' : s).split(/(\s+|–|-)/).map(p => {
    const low = p.toLowerCase(), en = Object.prototype.hasOwnProperty.call(MOIS, low) ? MOIS[low] : '';
    if (/^\d{1,2}er$/.test(low)) return p.slice(0, -2);
    return en ? (p.charAt(0) !== low.charAt(0) ? en.charAt(0).toUpperCase() + en.slice(1) : en) : p;
  }).join('');
  const D8 = s => EN ? dateEn(s) : s;
  // les quelques mots écrits par ce script
  const W = EN
    ? { voir: 'View', lire: 'Read', agrandir: 'Enlarge', dl: 'Download', grandes: 'Major stages', articles: ['article or announcement', 'articles and announcements'],
        depuis: ' since ', videos: ['video', 'videos'], lancer: 'Play the video: ', dlsr: 'Download: ', docsr: ', in English, light version', lang: 'EN' }
    : { voir: 'Voir', lire: 'Lire', agrandir: 'Agrandir', dl: 'Télécharger', grandes: 'Les grandes scènes', articles: ['article ou annonce', 'articles et annonces'],
        depuis: ' depuis ', videos: ['vidéo', 'vidéos'], lancer: 'Lancer la vidéo : ', dlsr: 'Télécharger : ', docsr: ', en français, version claire', lang: 'FR' };

  // ---------- Petits outils ----------
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // texte → HTML : échappé, *italique*, retours à la ligne, espaces insécables à la française (pas en anglais)
  function txt(s) {
    let h = esc(String(s == null ? '' : s).trim())
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    if (!EN) h = h
      .replace(/ ([;:!?»])/g, ' $1')
      .replace(/« /g, '« ');
    return h.replace(/\n/g, '<br>');
  }
  const ext = u => /^https?:\/\//.test(u || '');
  const blank = u => ext(u) ? ' target="_blank" rel="noopener"' : '';
  const CURSORS = { 'bandcamp.com': 'Bandcamp', 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'instagram.com': 'Instagram', 'facebook.com': 'Facebook', 'spotify.com': 'Spotify', 'deezer.com': 'Deezer', 'paypal.com': 'PayPal', 'paypal.me': 'PayPal' };
  function cursor(u) {
    if (!ext(u)) return '';
    const h = u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
    const k = Object.keys(CURSORS).find(d => h === d || h.endsWith('.' + d));
    return k ? ' data-cursor="' + CURSORS[k] + '"' : '';
  }
  // une adresse YouTube (watch, youtu.be, shorts, embed) ou un identifiant seul → l'identifiant
  function ytId(v) {
    v = String(v || '').trim();
    const m = v.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
    return m ? m[1] : (/^[\w-]{11}$/.test(v) ? v : '');
  }
  // « 48.85, 2.35 » (copié depuis Google Maps) → « 2.35,48.85 » (longitude,latitude pour la carte)
  function ll(gps) {
    const m = String(gps || '').match(/(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)/);
    return m ? m[2] + ',' + m[1] : '';
  }
  const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'liste';
  const plural = (n, one, many) => n + ' ' + (n > 1 ? many : one);
  // miniature et dimensions : seulement pour les images d’origine ; une photo envoyée depuis /admin (assets/img/envois) a les siennes
  const orig = o => !/^\/?assets\/img\/envois\//.test(o.image || "");
  const dims = o => (o.largeur && o.hauteur && orig(o)) ? ' width="' + o.largeur + '" height="' + o.hauteur + '"' : '';
  const ARROW = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8.5 7H17v8.5"/></svg>';

  // ---------- Les textes (data-txt="chapitre/section/champ" ; en anglais, le champ « champ_en ») ----------
  function textes(T) {
    $$('[data-txt]').forEach(el => {
      const p = el.dataset.txt.split('/');
      const v = T[p[0]] && T[p[0]][p[1]] && T[p[0]][p[1]][p[2] + (EN ? '_en' : '')];
      if (typeof v === 'string' && v.trim()) el.innerHTML = txt(v);
    });
  }

  // ---------- Actualités ----------
  function actualites(d) {
    const box = $('.news-list');
    if (!box || !d || !Array.isArray(d.actualites)) return;
    box.innerHTML = d.actualites.map(a => {
      const img = a.image ? (a.miniature && a.largeur && orig(a)
        ? '<img src="' + esc(A(a.image)) + '" srcset="' + esc(A(a.miniature)) + ' ' + (a.miniature_largeur || Math.round(a.largeur / 2)) + 'w, ' + esc(A(a.image)) + ' ' + a.largeur + 'w" sizes="(max-width: 980px) 92vw, 44vw"'
        : '<img src="' + esc(A(a.image)) + '"') + ' alt="' + esc(L(a, 'alt')) + '"' + dims(a) + ' loading="lazy" decoding="async">' : '';
      const lien = A(a.lien_image || (a.boutons && a.boutons[0] && a.boutons[0].lien) || '');
      const cover = img ? (lien ? '<a class="news__cover" href="' + esc(lien) + '"' + blank(lien) + ' data-cursor="' + W.voir + '">' + img + '</a>' : '<div class="news__cover">' + img + '</div>') : '';
      const meta = [D8(a.date), L(a, 'categorie')].filter(Boolean).map(s => '<span>' + esc(s) + '</span>').join('');
      const btns = (a.boutons || []).filter(b => b && b.texte && b.lien).map(b =>
        '<a class="btn btn--primary" href="' + esc(A(b.lien)) + '"' + blank(b.lien) + ' data-magnetic' + cursor(b.lien) + '><span data-roll>' + txt(L(b, 'texte')) + '</span></a>').join('');
      return '<article class="news" data-reveal>' + cover + '<div class="news__body">' +
        (meta ? '<p class="news__meta">' + meta + '</p>' : '') +
        '<h3 class="news__t">' + txt(L(a, 'titre')) + '</h3>' +
        (a.texte ? '<p class="body">' + txt(L(a, 'texte')) + '</p>' : '') +
        (a.texte2 ? '<p class="body muted">' + txt(L(a, 'texte2')) + '</p>' : '') +
        (btns ? '<div class="actions">' + btns + '</div>' : '') + '</div></article>';
    }).join('');
  }

  // ---------- Scènes (et leurs étoiles sur la carte) ----------
  function scenes(d) {
    const det = $('#scenes details.gigs'), panel = det && $('.gigs__panel', det);
    if (!panel || !d) return;
    const gig = (g, major) => {
      const pos = g.partout ? ' data-star="all"' : (ll(g.gps) ? ' data-ll="' + ll(g.gps) + '"' : '');
      const route = major && g.ordre ? ' data-route="' + (Number(g.ordre) - 1) + '"' : '';
      return '<li class="gig' + (major ? ' gig--major' : '') + '"' + pos + route + ' tabindex="0">' +
        (g.date ? '<span class="gig__date">' + esc(D8(g.date)) + '</span>' : '') +
        '<span class="gig__name">' + esc(L(g, 'nom')) + '</span><span class="gig__place">' + esc(L(g, 'lieu')) + '</span></li>';
    };
    const year = (title, n, list, major) => '<div class="gigs__year' + (major ? ' gigs__year--major' : '') + '">' +
      '<h3 class="gigs__y">' + esc(title) + '<span>' + n + '</span></h3><ul class="gigs__list" role="list">' + list + '</ul></div>';
    const G = d.grandes || [];
    let h = G.length ? year(W.grandes, G.length, G.map(g => gig(g, true)).join(''), true) : '';
    (d.annees || []).forEach(y => { const c = y.concerts || []; h += year(L(y, 'annee'), y.nombre || c.length, c.map(g => gig(g)).join('')); });
    panel.innerHTML = h;
    const meta = $('.gigs__meta', det);
    if (meta && d.resume) meta.textContent = L(d, 'resume');
  }

  // ---------- Presse ----------
  function presse(d) {
    if (!d) return;
    const une = $('#presse ul.press');
    if (une && Array.isArray(d.une)) une.innerHTML = d.une.map(a =>
      '<li><a class="press__item" href="' + esc(A(a.lien)) + '" target="_blank" rel="noopener" data-cursor="' + W.lire + '"><span class="press__name" data-roll>' + esc(L(a, 'nom')) +
      '</span><span class="press__ctx">' + esc(L(a, 'contexte')) + '</span><svg class="ico press__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8.5 7H17v8.5"/></svg></a></li>').join('');
    const rev = $('#revue'), panel = rev && $('.gigs__panel', rev);
    if (!panel || !Array.isArray(d.rubriques)) return;
    let total = 0, first = 9999;
    panel.innerHTML = d.rubriques.map(r => {
      const arts = r.articles || [];
      total += arts.length;
      arts.forEach(a => { const y = String(a.date || '').match(/\b(19|20)\d{2}\b/); if (y) first = Math.min(first, +y[0]); });
      return '<div class="gigs__year"><h3 class="gigs__y">' + esc(L(r, 'titre')) + '<span>' + arts.length + '</span></h3><ul class="gigs__list" role="list">' +
        arts.map(a => '<li><a class="clip" href="' + esc(a.lien) + '" target="_blank" rel="noopener" data-cursor="' + W.lire + '"><span class="clip__date">' + esc(D8(a.date)) +
          '</span><span class="clip__src">' + esc(L(a, 'source')) + '</span><span class="clip__txt">' + esc(L(a, 'texte')) + '</span><span class="clip__place">' + esc(L(a, 'lieu')) +
          '</span><svg class="ico clip__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8.5 7H17v8.5"/></svg></a></li>').join('') + '</ul></div>';
    }).join('');
    const meta = $('.gigs__meta', rev);
    if (meta) meta.textContent = L(d, 'resume') || plural(total, W.articles[0], W.articles[1]) + (first < 9999 ? W.depuis + first : '');
  }

  // ---------- Photos ----------
  function photos(d) {
    if (!d) return;
    const track = $('#live .live__track'), outro = track && $('.live__outro', track);
    if (track && Array.isArray(d.scene)) {
      $$('.shot', track).forEach(el => el.remove());
      d.scene.filter(p => p.image).forEach(p => {
        const port = p.format === 'portrait';
        const f = document.createElement('figure');
        f.className = 'shot shot--' + (port ? 'port' : 'land');
        f.setAttribute('data-cursor', W.agrandir);
        const src = A((orig(p) && p.miniature) || p.image);
        f.innerHTML = '<a class="shot__frame" href="' + esc(A(p.image)) + '" data-lightbox="photos"><img src="' + esc(src) + '"' +
          (p.miniature && p.largeur && orig(p) ? ' srcset="' + esc(A(p.miniature)) + ' ' + (p.miniature_largeur || (port ? 800 : 1000)) + 'w, ' + esc(A(p.image)) + ' ' + p.largeur + 'w"' : '') +
          ' sizes="' + (port ? '(max-width: 640px) 52vw, (max-width: 980px) 36vw, 26vw' : '(max-width: 640px) 82vw, (max-width: 980px) 62vw, 48vw') + '" alt="' + esc(L(p, 'alt')) + '"' + dims(p) + ' loading="lazy" decoding="async"></a>' +
          (p.legende ? '<figcaption class="caption">' + txt(L(p, 'legende')) + '</figcaption>' : '');
        track.insertBefore(f, outro || null);
      });
    }
  }

  // ---------- Vidéos ----------
  const PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>';
  const thumb = id => 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
  function reel(sec, items) {
    const list = sec && $('.reel__list', sec), screen = sec && $('.reel__start', sec);
    if (!list || !screen || !Array.isArray(items)) return;
    let first = null, html = '';
    const used = {};
    items.forEach(it => {
      if (it.type === 'liste') {
        const vids = (it.videos || []).map(v => Object.assign({}, v, { id: ytId(v.video) })).filter(v => v.id);
        if (!vids.length) return;
        let gid = 'pl-' + slug(it.titre); while (used[gid]) gid += '-2'; used[gid] = 1;
        const subs = vids.map(v => {
          const on = !first; if (on) first = { id: v.id, t: L(v, 'titre'), m: L(v, 'info') || L(it, 'titre') };
          return '<li><button class="reel__sub' + (on ? ' is-on' : '') + '" type="button" data-yt="' + v.id + '" data-m="' + esc(L(v, 'info') || L(it, 'titre')) + '" aria-pressed="' + on + '">' +
            '<span class="reel__sub-n"></span><span class="reel__sub-t">' + esc(L(v, 'titre')) + '</span><svg class="reel__sub-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button></li>';
        }).join('');
        html += '<li class="reel__group"><button class="reel__item reel__item--group" type="button" aria-expanded="false" aria-controls="' + gid + '">' +
          '<span class="reel__thumb"><img src="' + (it.image ? esc(A(it.image)) : thumb(ytId(it.vignette) || vids[0].id)) + '" alt=""' + (it.image ? '' : ' width="480" height="360"') + ' loading="lazy" decoding="async"></span>' +
          '<span class="reel__txt"><span class="reel__t">' + esc(L(it, 'titre')) + '</span><span class="reel__m">' + esc([L(it, 'info'), plural(vids.length, W.videos[0], W.videos[1])].filter(Boolean).join(' · ')) + '</span></span>' +
          '<svg class="reel__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>' +
          '<div class="reel__drawer" id="' + gid + '"><ol class="reel__subs" role="list">' + subs + '</ol></div></li>';
      } else {
        const id = ytId(it.video);
        if (!id) return;
        const on = !first; if (on) first = { id, t: L(it, 'titre'), m: L(it, 'info') || '' };
        html += '<li><button class="reel__item' + (on ? ' is-on' : '') + '" type="button" data-yt="' + id + '" aria-pressed="' + on + '">' +
          '<span class="reel__thumb"><img src="' + thumb(id) + '" alt="" width="480" height="360" loading="lazy" decoding="async"></span>' +
          '<span class="reel__txt"><span class="reel__t">' + esc(L(it, 'titre')) + '</span><span class="reel__m">' + esc(L(it, 'info')) + '</span></span></button></li>';
      }
    });
    if (!first) return;
    list.innerHTML = html;
    screen.setAttribute('aria-label', W.lancer + first.t);
    screen.innerHTML = '<img class="reel__poster" src="' + thumb(first.id) + '" alt="" width="480" height="360" decoding="async">' +
      '<span class="reel__play" aria-hidden="true">' + PLAY + '</span>' +
      '<span class="reel__now"><span class="reel__now-t">' + esc(first.t) + '</span><span class="reel__now-m">' + esc(first.m) + '</span></span>';
  }
  function videos(d) {
    if (!d) return;
    reel($('#en-live'), d.live);
    reel($('#clips'), d.clips);
  }

  // ---------- Documents à télécharger (chapitre Pros) ----------
  // Une ligne par document ; ses quatre PDF (français ou anglais, clair ou sombre) vont dans
  // data-fr-clair… : js/documents.js choisit celui qui correspond aux choix du visiteur.
  const PDF = ['fr_clair', 'fr_sombre', 'en_clair', 'en_sombre'];
  const SHEET = '<span class="doc__sheet" aria-hidden="true"><svg viewBox="0 0 36 46"><path class="doc__page" d="M3 .5h22.5l10 10V43a2.5 2.5 0 0 1-2.5 2.5H3A2.5 2.5 0 0 1 .5 43V3A2.5 2.5 0 0 1 3 .5Z"/>' +
    '<path class="doc__fold" d="M25.5 .5V8a2.5 2.5 0 0 0 2.5 2.5h7.5"/><path class="doc__accent" d="M7 10h11"/><path class="doc__lines" d="M7 17h21M7 22h21M7 27h14"/></svg><span class="doc__lang">' + W.lang + '</span></span>';
  const DL = '<span class="doc__dl" aria-hidden="true"><svg class="ico" viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg></span>';
  function documents(d) {
    const list = $('#documents .docs__list');
    if (!list || !d || !Array.isArray(d.liste)) return;
    const docs = d.liste.filter(x => x && x.titre && PDF.some(k => x[k]));
    if (!docs.length) return;
    list.innerHTML = docs.map(x => {
      const first = A((EN ? x.en_clair : x.fr_clair) || PDF.map(k => x[k]).find(Boolean));
      return '<li><a class="doc" href="' + esc(first) + '" download data-cursor="' + W.dl + '"' +
        PDF.map(k => ' data-' + k.replace('_', '-') + '="' + esc(A(x[k] || '')) + '"').join('') + '>' + SHEET +
        '<span class="doc__txt"><span class="doc__t"><span class="sr-only">' + W.dlsr + '</span>' + txt(L(x, 'titre')) +
        '<span class="sr-only doc__sr">' + W.docsr + '</span></span>' +
        '<span class="doc__m"><span class="doc__v">' + txt(L(x, 'version')) + '</span> <span class="doc__f">PDF</span></span></span>' + DL + '</a></li>';
    }).join('');
  }

  // ---------- Réglages : agenda Google, PayPal, compteur de visites, livre d'or ----------
  function reglages(d) {
    if (!d) return;
    const setMeta = (n, v) => { const m = $('meta[name="lockins:' + n + '"]'); if (m && v) m.setAttribute('content', String(v).trim()); };
    setMeta('gcal-id', d.agenda_id);
    setMeta('gcal-key', d.agenda_cle);
    setMeta('goatcounter', d.goatcounter);     // lu ensuite par js/compteur.js
    setMeta('livre-dor', d.livre_dor);         // lu ensuite par js/livre-dor.js (page Boutique)
    const don = $('.don__btn');
    if (don && ext(d.paypal)) { don.href = d.paypal; don.target = '_blank'; don.rel = 'noopener'; }
  }

  // ---------- Lecture des fichiers, puis le reste du site ----------
  const FILES = page === 'boutique'
    ? { reglages: 'reglages', t_boutique: 'textes/boutique' }
    : { reglages: 'reglages', actualites: 'actualites', scenes: 'scenes', presse: 'presse', photos: 'photos', videos: 'videos',
        t_le_lock_in: 'textes/le-lock-in', t_calendrier: 'textes/calendrier', t_discographie: 'textes/discographie', t_photos_videos: 'textes/photos-videos',
        t_le_groupe: 'textes/le-groupe', t_pros: 'textes/pros', t_contact: 'textes/contact' };
  const get = path => fetch(ROOT + 'contenu/' + path + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);

  function run(D) {
    const T = {};
    Object.keys(D).forEach(k => { if (k.indexOf('t_') === 0 && D[k]) T[k.slice(2).replace(/_/g, '-')] = D[k]; });
    const steps = [() => textes(T), () => reglages(D.reglages), () => actualites(D.actualites), () => scenes(D.scenes),
      () => presse(D.presse), () => photos(D.photos), () => videos(D.videos), () => documents(T.pros && T.pros.documents)];
    steps.forEach(fn => { try { fn(); } catch (e) { console.warn('Lockins, contenu :', e); } });  // une erreur dans un bloc n'empêche pas les autres
  }

  function next() {
    const late = document.readyState === 'complete';
    let left = suite.length;
    if (!left) return;
    suite.forEach(src => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;   // dans l'ordre
      s.onload = s.onerror = () => {
        // la page avait fini de charger avant les scripts : on leur rejoue l'événement « load »
        if (--left === 0 && late) window.dispatchEvent(new Event('load'));
      };
      document.head.appendChild(s);
    });
  }

  if (location.protocol === 'file:') { next(); return; }   // ouvert depuis le disque : on garde le HTML tel quel
  const keys = Object.keys(FILES);
  Promise.all(keys.map(k => get(FILES[k]))).then(vals => {
    const D = {};
    keys.forEach((k, i) => { D[k] = vals[i]; });
    run(D);
  }).catch(() => {}).then(next);
})();
