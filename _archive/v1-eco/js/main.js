/* =========================================================
   LOCKINS — orchestration : préchargement, apparitions,
   texte, curseur, effets magnétiques, défilement horizontal,
   membres, concerts, compte à rebours, ogham, pied de page.
   ========================================================= */
(function () {
  'use strict';
  if (!window.L) return;

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const body = document.body;
  const root = document.documentElement;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  /* =======================================================
     1. Génération des SVG (ogham + symboles)
     ======================================================= */
  $$('svg[data-symbol]').forEach(svg => window.Symbols && Symbols.render(svg));
  $$('svg[data-ogham]').forEach(svg => {
    const v = svg.getAttribute('data-ogham-dir') === 'v';
    Ogham.render(svg, svg.getAttribute('data-ogham'), v
      ? { ghost: true, sw: 1.6, u: 7, len: 15, gap: 13 }
      : { sw: 1.5, u: 7, len: 14, gap: 12 });
  });
  // les petits ogham décoratifs restent tracés
  $$('.menu__ogham, .footer__ogham').forEach(s => s.classList.add('is-drawn'));

  // trait des symboles : ~1,5 px à l'écran quelle que soit leur taille
  function strokeSymbols() {
    $$('svg.symbol').forEach(svg => {
      const w = svg.clientWidth;
      if (!w) return;
      const px = parseFloat(svg.dataset.stroke || 1.5);
      svg.style.setProperty('--sw', ((px * 200) / w).toFixed(3));
    });
  }
  strokeSymbols();
  L.onResize(strokeSymbols);

  /* =======================================================
     2. Découpage du texte
     ======================================================= */
  function splitWords(el, cls) {
    const text = el.textContent.replace(/[ \t\n\r]+/g, ' ').trim();
    el.textContent = '';
    const words = text.split(' ');
    words.forEach((w, i) => {
      if (cls === 'sw') {
        const s = document.createElement('span');
        s.className = 'sw';
        s.textContent = w;
        el.appendChild(s);
      } else {
        const outer = document.createElement('span');
        outer.className = 'w';
        const inner = document.createElement('span');
        inner.textContent = w;
        inner.style.setProperty('--i', i);
        outer.appendChild(inner);
        el.appendChild(outer);
      }
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
  }
  $$('[data-split]').forEach(el => splitWords(el, 'w'));
  $$('[data-scrub]').forEach(el => splitWords(el, 'sw'));

  function roll(el) {
    const text = el.textContent.trim();
    el.textContent = '';
    el.classList.add('roll');
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    const a = document.createElement('span');
    a.className = 'roll__row roll__row--a';
    a.setAttribute('aria-hidden', 'true');
    const b = document.createElement('span');
    b.className = 'roll__row roll__row--b';
    b.setAttribute('aria-hidden', 'true');
    Array.from(text).forEach((ch, i) => {
      const s = document.createElement('span');
      s.textContent = ch;
      s.style.setProperty('--i', i);
      a.appendChild(s);
      b.appendChild(s.cloneNode(true));
    });
    el.append(sr, a, b);
    (el.closest('a, button, .member, .release') || el).classList.add('roll-host');
  }
  $$('[data-roll]').forEach(roll);

  /* =======================================================
     3. Géométrie mise en cache (évite les relectures)
     ======================================================= */
  const geo = new Map();
  const track = (el, key) => { if (el) geo.set(key || el, { el, top: 0, h: 0 }); };
  function measureAll() {
    geo.forEach(g => {
      g.top = L.offsetTop(g.el);
      g.h = g.el.offsetHeight;
    });
    docMax = Math.max(1, root.scrollHeight - window.innerHeight);
  }
  let docMax = 1;

  /* =======================================================
     4. Préchargement
     ======================================================= */
  const loader = $('.loader');
  const heroTagline = $('.hero__tagline');

  function ready() {
    body.classList.remove('is-loading');
    body.classList.add('is-ready');
    if (heroTagline) heroTagline.classList.add('is-in');
    document.dispatchEvent(new Event('lockins:ready'));
    measureAll();
  }

  function runLoader() {
    if (!loader || L.reduced) {
      if (loader) loader.classList.add('is-gone');
      ready();
      return;
    }
    const count = $('.loader__count', loader);
    const og = $('.loader__ogham', loader);
    requestAnimationFrame(() => requestAnimationFrame(() => og && og.classList.add('is-drawn')));

    let loaded = document.readyState === 'complete';
    let fonts = !document.fonts;
    window.addEventListener('load', () => (loaded = true));
    if (document.fonts) document.fonts.ready.then(() => (fonts = true));

    const t0 = performance.now();
    const MIN = 1900, MAX = 5000;
    let shown = 0, done = false;

    function step(now) {
      const el = now - t0;
      const okAll = (loaded && fonts) || el > MAX;
      const target = Math.min(1, el / MIN) * (okAll ? 1 : 0.88);
      shown += (target - shown) * 0.12;
      if (count) count.textContent = String(Math.round(shown * 100)).padStart(3, '0');
      if (!done && okAll && el > MIN && shown > 0.985) {
        done = true;
        if (count) count.textContent = '100';
        loader.classList.add('is-done');
        setTimeout(ready, 280);
        setTimeout(() => loader.classList.add('is-gone'), 1400);
        return;
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  runLoader();

  /* =======================================================
     5. Apparitions au défilement
     ======================================================= */
  const counters = $$('[data-count]');
  function countUp(el) {
    const end = parseFloat(el.dataset.count) || 0;
    const suffix = el.dataset.suffix || '';
    const pad = String(end).length < 2 ? 2 : String(end).length;
    const t0 = performance.now(), dur = 1800;
    (function tick(now) {
      const p = L.clamp((now - t0) / dur);
      const v = Math.round(end * L.ease.outExpo(p));
      el.textContent = String(v).padStart(pad, '0') + (p >= 1 ? suffix : '');
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add('is-in');
      io.unobserve(el);
      if (el.hasAttribute('data-count')) countUp(el);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });

  $$('[data-reveal], [data-split]').forEach(el => { if (el !== heroTagline) io.observe(el); });
  counters.forEach(el => io.observe(el));

  /* =======================================================
     6. Navigation
     ======================================================= */
  const nav = $('.nav');
  const burger = $('.burger');
  const menu = $('#menu');
  let lastNavY = 0;

  L.on(st => {
    const y = st.scroll;
    if (body.classList.contains('menu-open')) return;
    if (y > lastNavY + 6 && y > 140) nav.classList.add('is-hidden');
    else if (y < lastNavY - 6 || y < 140) nav.classList.remove('is-hidden');
    if (Math.abs(y - lastNavY) > 6) lastNavY = y;
  });

  function openMenu() {
    nav.classList.remove('is-hidden');
    body.classList.add('menu-open');
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', 'Fermer le menu');
    menu.setAttribute('aria-hidden', 'false');
    L.lock(true);
  }
  function closeMenu() {
    if (!body.classList.contains('menu-open')) return;
    body.classList.remove('menu-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Ouvrir le menu');
    menu.setAttribute('aria-hidden', 'true');
    L.lock(false);
  }
  burger.addEventListener('click', () => (body.classList.contains('menu-open') ? closeMenu() : openMenu()));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  // Ancres : défilement fluide
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id === '#') { e.preventDefault(); return; } // liens à compléter
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    closeMenu();
    const y = id === '#top' ? 0 : L.offsetTop(target);
    L.scrollTo(y);
  });

  // Lien actif
  const links = $$('.nav__links a');
  const sectionIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(l => l.classList.toggle('is-active', l.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-48% 0px -48% 0px' });
  ['musique', 'univers', 'groupe', 'concerts', 'contact', 'manifeste'].forEach(id => {
    const s = document.getElementById(id);
    if (s) sectionIO.observe(s);
  });

  /* =======================================================
     7. Barre de progression
     ======================================================= */
  const pBar = $('.progress__bar');
  const pMark = $('.progress__mark');
  L.on(st => {
    const p = L.clamp(st.scroll / docMax);
    pBar.style.transform = `scaleX(${p.toFixed(4)})`;
    pMark.style.transform = `translate3d(${(p * window.innerWidth - 14).toFixed(1)}px,0,0)`;
  });

  /* =======================================================
     8. Curseur personnalisé
     ======================================================= */
  if (L.fine && !L.reduced) {
    root.classList.add('has-cursor');
    const cur = $('.cursor');
    const ring = $('.cursor__ring', cur);
    const dot = $('.cursor__dot', cur);
    const label = $('.cursor__label', cur);
    let rx = L.mouse.x, ry = L.mouse.y, sc = 1, down = false;
    cur.classList.add('is-hidden');

    L.on(st => {
      if (!L.mouse.moved) return;
      rx = L.damp(rx, L.mouse.x, 13, st.dt);
      ry = L.damp(ry, L.mouse.y, 13, st.dt);
      sc = L.damp(sc, down ? 0.82 : 1, 18, st.dt);
      dot.style.transform = `translate3d(${L.mouse.x}px, ${L.mouse.y}px, 0)`;
      ring.style.transform = `translate3d(${rx.toFixed(2)}px, ${ry.toFixed(2)}px, 0) scale(${sc.toFixed(3)})`;
    });

    const INTERACTIVE = '[data-cursor], a, button, label, [tabindex]';
    document.addEventListener('pointerover', e => {
      cur.classList.remove('is-hidden');
      const field = e.target.closest('input, textarea');
      if (field) { cur.classList.add('is-hidden'); return; }
      const t = e.target.closest(INTERACTIVE);
      const txt = t && t.getAttribute('data-cursor');
      cur.classList.toggle('has-label', !!txt);
      cur.classList.toggle('is-hover', !!t && !txt);
      if (txt) label.textContent = txt;
    });
    document.addEventListener('pointerout', e => { if (!e.relatedTarget) cur.classList.add('is-hidden'); });
    document.addEventListener('pointerdown', () => (down = true));
    document.addEventListener('pointerup', () => (down = false));
  }

  /* =======================================================
     9. Boutons magnétiques & 10. Inclinaison des pochettes
     ======================================================= */
  if (L.fine && !L.reduced) {
    $$('[data-magnetic]').forEach(el => {
      let tx = 0, ty = 0, x = 0, y = 0, rect = null;
      el.addEventListener('pointerenter', () => { rect = el.getBoundingClientRect(); });
      el.addEventListener('pointermove', e => {
        if (!rect) rect = el.getBoundingClientRect();
        tx = (e.clientX - (rect.left + rect.width / 2)) * 0.35;
        ty = (e.clientY - (rect.top + rect.height / 2)) * 0.45;
      });
      el.addEventListener('pointerleave', () => { tx = 0; ty = 0; rect = null; });
      L.on(st => {
        if (Math.abs(x - tx) < 0.01 && Math.abs(y - ty) < 0.01) return;
        x = L.damp(x, tx, 9, st.dt);
        y = L.damp(y, ty, 9, st.dt);
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      });
    });

    $$('[data-tilt]').forEach(el => {
      let trx = 0, try_ = 0, rx = 0, ry = 0;
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        try_ = (px - 0.5) * 16;
        trx = -(py - 0.5) * 16;
        el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', () => { trx = 0; try_ = 0; });
      L.on(st => {
        if (Math.abs(rx - trx) < 0.005 && Math.abs(ry - try_) < 0.005) return;
        rx = L.damp(rx, trx, 6, st.dt);
        ry = L.damp(ry, try_, 6, st.dt);
        el.style.setProperty('--rx', rx.toFixed(2) + 'deg');
        el.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      });
    });
  }

  /* =======================================================
     11. Manifeste : mots révélés au défilement + triskèle
     ======================================================= */
  const scrub = $('[data-scrub]');
  const manSym = $('.manifesto__symbol');
  if (scrub) {
    track(scrub, 'scrub');
    const words = $$('.sw', scrub);
    L.on(st => {
      const g = geo.get('scrub');
      const vh = window.innerHeight;
      const top = g.top - st.scroll;
      const p = L.clamp((vh * 0.82 - top) / (g.h + vh * 0.3));
      const n = words.length;
      for (let i = 0; i < n; i++) {
        const o = L.clamp(p * (n + 8) - i);
        const v = Math.round((0.13 + o * 0.87) * 100) / 100;
        if (words[i]._o !== v) { words[i]._o = v; words[i].style.setProperty('--o', v); }
      }
      if (manSym) {
        const d = L.clamp((vh - top + 200) / (vh * 0.7));
        manSym.style.setProperty('--draw', L.ease.outCubic(d).toFixed(3));
        manSym.style.transform = `rotate(${((st.scroll - g.top) * 0.08).toFixed(2)}deg)`;
      }
    });
  }

  /* =======================================================
     12. Bandeau défilant réactif à la vitesse
     ======================================================= */
  const marquee = $('.marquee');
  if (marquee) {
    track(marquee, 'marquee');
    const rows = $$('.marquee__row', marquee).map(row => {
      const tpl = $('.marquee__track', row);
      for (let i = 0; i < 3; i++) row.appendChild(tpl.cloneNode(true));
      return { row, tpl, x: 0, w: 0, dir: parseFloat(row.dataset.speed) || 1 };
    });
    const size = () => rows.forEach(r => (r.w = r.tpl.getBoundingClientRect().width));
    size();
    L.onResize(size);
    if (document.fonts) document.fonts.ready.then(size);

    L.on(st => {
      const g = geo.get('marquee');
      const top = g.top - st.scroll;
      if (top > window.innerHeight + 50 || top + g.h < -50) return;
      const boost = Math.min(Math.abs(st.velocity) * 0.35, 2200);
      const skew = L.clamp(st.velocity * -0.006, -9, 9);
      rows.forEach(r => {
        if (!r.w) return;
        r.x -= (70 + boost) * r.dir * st.direction * st.dt;
        r.x = ((r.x % r.w) - r.w) % r.w;
        r.row.style.transform = `translate3d(${r.x.toFixed(2)}px,0,0) skewX(${(skew * r.dir).toFixed(2)}deg)`;
      });
    });
  }

  /* =======================================================
     13. Univers : défilement horizontal épinglé
     ======================================================= */
  const elSec = $('.elements');
  if (elSec) {
    const elTrack = $('.elements__track', elSec);
    const panels = $$('[data-element]', elSec);
    const curEl = $('.elements__current', elSec);
    const barEl = $('.elements__bar', elSec);
    let dist = 1, lefts = [], lastIdx = -1;

    const layout = () => {
      dist = Math.max(1, elTrack.scrollWidth - window.innerWidth);
      elSec.style.height = dist + window.innerHeight + 'px';
      lefts = panels.map(p => p.offsetLeft);
    };
    layout();
    track(elSec, 'elements');
    L.onResize(() => { layout(); measureAll(); });

    L.on(st => {
      const g = geo.get('elements');
      const vw = window.innerWidth;
      const p = L.clamp((st.scroll - g.top) / dist);
      if (st.scroll < g.top - window.innerHeight * 1.2 || st.scroll > g.top + g.h) return;
      const x = -p * dist;
      elTrack.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      let idx = 0;
      panels.forEach((pn, i) => {
        const left = lefts[i] + x;
        const d = L.clamp((vw - left) / (vw * 0.8));
        pn.style.setProperty('--draw', L.ease.inOutCubic(d).toFixed(3));
        pn.style.setProperty('--gx', (left * -0.35).toFixed(1) + 'px');
        pn.style.setProperty('--sr', (left * 0.04).toFixed(2) + 'deg');
        pn.style.setProperty('--ss', (0.86 + d * 0.14).toFixed(3));
        if (left < vw * 0.5) idx = i + 1;
      });
      if (idx !== lastIdx) { lastIdx = idx; curEl.textContent = String(idx).padStart(2, '0'); }
      barEl.style.setProperty('--p', p.toFixed(4));
    });
  }

  /* =======================================================
     14. Membres : l'ogham se grave au survol
     ======================================================= */
  const members = $$('.member');
  members.forEach(m => {
    const on = () => m.classList.add('is-drawn');
    const off = () => m.classList.remove('is-drawn');
    m.addEventListener('pointerenter', on);
    m.addEventListener('pointerleave', off);
    m.addEventListener('focus', on);
    m.addEventListener('blur', off);
  });
  if (!L.fine) {
    const mio = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-drawn', e.isIntersecting)), { threshold: 0.6 });
    members.forEach(m => mio.observe(m));
  }

  /* =======================================================
     15. Concerts : aperçu « roue de l'année » au survol
     ======================================================= */
  const preview = $('.tour__preview');
  if (preview && L.fine) {
    const wheel = $('.tour__wheel', preview);
    Symbols.render(wheel, 'wheel');
    const rot = $('.w-rot', wheel);
    const festEl = $('.tour__fest', preview);
    const descEl = $('.tour__desc', preview);
    const ANG = { Samhain: 0, Yule: 45, Imbolc: 90, 'Équinoxe': 135, Beltaine: 180, Solstice: 225, Lughnasadh: 270, Mabon: 315 };
    let show = false, px = L.mouse.x, py = L.mouse.y, op = 0, sc = 0.7, angle = 0;

    $$('.date').forEach(d => {
      d.addEventListener('pointerenter', () => {
        show = true;
        festEl.textContent = d.dataset.fest;
        descEl.textContent = d.dataset.desc;
        const target = ANG[d.dataset.fest] || 0;
        const diff = ((target - (angle % 360)) + 540) % 360 - 180;
        angle += diff;
        rot.style.transform = `rotate(${angle}deg)`;
      });
    });
    $('.dates').addEventListener('pointerleave', () => (show = false));

    L.on(st => {
      op = L.damp(op, show ? 1 : 0, 10, st.dt);
      if (op < 0.005 && !show) { if (preview.style.opacity !== '0') preview.style.opacity = '0'; return; }
      px = L.damp(px, L.mouse.x, 8, st.dt);
      py = L.damp(py, L.mouse.y, 8, st.dt);
      sc = L.damp(sc, show ? 1 : 0.7, 9, st.dt);
      const r = L.clamp((L.mouse.x - px) * 0.06, -10, 10);
      const w = preview.offsetWidth;
      const left = px + 72 + w > window.innerWidth - 16 ? px - w - 72 : px + 72;
      preview.style.opacity = op.toFixed(3);
      preview.style.transform = `translate3d(${left.toFixed(1)}px, ${(py - 130).toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    });
  }

  /* =======================================================
     16. Compte à rebours de sortie
     ======================================================= */
  const cd = $('.countdown');
  if (cd) {
    const release = new Date(cd.dataset.release);
    const els = { d: $('[data-cd="d"]', cd), h: $('[data-cd="h"]', cd), m: $('[data-cd="m"]', cd), s: $('[data-cd="s"]', cd) };
    const set = (el, v) => {
      const txt = String(v).padStart(2, '0');
      if (el.textContent === txt) return;
      el.textContent = txt;
      el.classList.remove('is-tick');
      void el.offsetWidth;
      el.classList.add('is-tick');
    };
    const tick = () => {
      const diff = release - Date.now();
      if (diff <= 0) {
        cd.classList.add('is-out');
        $('.countdown__label', cd).textContent = 'Disponible maintenant';
        return false;
      }
      set(els.d, Math.floor(diff / 864e5));
      set(els.h, Math.floor(diff / 36e5) % 24);
      set(els.m, Math.floor(diff / 6e4) % 60);
      set(els.s, Math.floor(diff / 1e3) % 60);
      return true;
    };
    if (tick()) { const it = setInterval(() => { if (!tick()) clearInterval(it); }, 1000); }
  }

  /* =======================================================
     17. Lettre d'information (démo, à connecter)
     ======================================================= */
  const form = $('.newsletter');
  if (form) {
    const input = $('input', form);
    const msg = $('.newsletter__msg', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = input.value.trim();
      form.classList.remove('is-error');
      void form.offsetWidth;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
        form.classList.add('is-error');
        msg.textContent = 'Cette adresse ne semble pas valide.';
        input.focus();
        return;
      }
      // ✎ À CONNECTER : envoyer `v` à votre service d'e-mailing ici.
      form.classList.add('is-done');
      msg.textContent = 'Merci — vous faites désormais partie du cercle.';
    });
  }

  /* =======================================================
     18. Graver son prénom en ogham sur la pierre
     ======================================================= */
  const ogInput = $('#ogham-input');
  const ogGroup = $('.stone__inscription');
  const ogTrans = $('.stone__translit');
  if (ogInput && ogGroup) {
    let timer = null;
    const engrave = () => {
      const val = ogInput.value.trim() || 'Lockins';
      const res = Ogham.build(val, { u: 9, len: 19, gap: 16, sw: 2 });
      const scale = Math.min(1.1, 330 / res.length);
      ogGroup.innerHTML =
        `<g class="ogham-svg" transform="translate(152 386) scale(${scale.toFixed(3)}) rotate(-90)" stroke-width="2">${res.raw}</g>`;
      const g = ogGroup.firstElementChild;
      requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('is-drawn')));
      ogTrans.textContent = Ogham.translit(val) || '—';
    };
    ogInput.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(engrave, 140); });
    const sio = new IntersectionObserver(es => {
      if (es[0].isIntersecting) { engrave(); sio.disconnect(); }
    }, { threshold: 0.35 });
    sio.observe($('.stone'));
  }

  /* =======================================================
     19. Pied de page : le nom surgit
     ======================================================= */
  const mainEl = $('main');
  const footer = $('.footer');
  const fLetters = $$('.footer__word span');
  if (footer && fLetters.length) {
    track(mainEl, 'main');
    track(footer, 'footer');
    let last = -1;
    L.on(st => {
      const gm = geo.get('main');
      const fh = geo.get('footer').h || 1;
      const bottom = gm.top + gm.h - st.scroll;
      const p = L.clamp((window.innerHeight - bottom) / fh);
      if (Math.abs(p - last) < 0.0005) return;
      last = p;
      fLetters.forEach((s, i) => {
        const d = L.clamp(p * 1.5 - (i * 0.07));
        const e = L.ease.outCubic(d);
        s.style.transform = `translate3d(0, ${((1 - e) * 105).toFixed(2)}%, 0) rotate(${((1 - e) * (i % 2 ? 6 : -6)).toFixed(2)}deg)`;
      });
    });
  }

  /* =======================================================
     Mesures initiales et mises à jour
     ======================================================= */
  measureAll();
  L.onResize(measureAll);
  window.addEventListener('load', measureAll);
  if (document.fonts) document.fonts.ready.then(measureAll);
  if ('ResizeObserver' in window) {
    let rt;
    new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(measureAll, 100); }).observe(mainEl);
  }
})();
