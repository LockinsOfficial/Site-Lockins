/* =========================================================
   LOCKINS — interactions : survols, défilement, sections
   ========================================================= */
(function () {
  'use strict';
  const L = window.L;
  if (!L) return;
  const root = document.documentElement, body = document.body;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const sky = () => window.Constellation || null;
  const topOf = el => el.getBoundingClientRect().top + window.scrollY;
  // Où poser un élément visé par un lien (#…) : son haut, moins l'air qu'il demande au-dessus de lui
  // (scroll-margin-top en CSS, ex. l'encadré des documents, que la barre de navigation cacherait sinon)
  const anchorTop = el => topOf(el) - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  const motion = !L.reduced;
  const NB = ' ';
  // Les mots écrits par ce script, en français ou en anglais (site anglais : en/)
  const W = /^en/i.test(root.lang) ? {
    ouvrir: 'Open the menu', fermer: 'Close the menu', copie: 'Copied!', rate: 'Copy failed',
    grand: 'Enlarged photo', fermerLb: 'Close', prec: 'Previous photo', suiv: 'Next photo',
  } : {
    ouvrir: 'Ouvrir le menu', fermer: 'Fermer le menu', copie: 'Copié' + NB + '!', rate: 'Copie impossible',
    grand: 'Photo en grand', fermerLb: 'Fermer', prec: 'Photo précédente', suiv: 'Photo suivante',
  };
  let H = window.innerHeight, VW = root.clientWidth;
  const measurers = [], ticks = [];

  /* =========================================================
     Texte : mots qui montent, mots qui s'allument, lettres qui roulent
     ========================================================= */
  function wrapWords(el, make) {
    let n = 0;
    (function walk(node) {
      Array.from(node.childNodes).forEach(ch => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          ch.nodeValue.split(/([ \t\r\n]+)/).forEach(p => {
            if (!p) return;
            frag.appendChild(/^[ \t\r\n]+$/.test(p) ? document.createTextNode(' ') : make(p, n++));
          });
          node.replaceChild(frag, ch);
        } else if (ch.nodeType === 1 && ch.tagName !== 'BR') walk(ch);
      });
    })(el);
    return n;
  }

  $$('[data-split]').forEach(el => wrapWords(el, (w, i) => {
    const o = document.createElement('span'), s = document.createElement('span');
    o.className = 'w';
    s.textContent = w;
    s.style.setProperty('--i', i);
    o.appendChild(s);
    return o;
  }));

  const scrubs = $$('[data-scrub]').map(el => {
    const words = [];
    wrapWords(el, w => {
      const s = document.createElement('span');
      s.className = 'sw';
      s.textContent = w;
      words.push(s);
      return s;
    });
    return { el, words, top: 0, h: 0, last: -1 };
  });

  $$('[data-roll]').forEach(el => {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    const row = extra => {
      const r = document.createElement('span');
      r.className = 'roll__row' + (extra ? ' roll__row--b' : '');
      Array.from(text).forEach((c, i) => {
        const s = document.createElement('span');
        s.className = 'roll__ch';
        s.textContent = c;
        s.style.setProperty('--i', i);
        r.appendChild(s);
      });
      return r;
    };
    const roll = document.createElement('span');
    roll.className = 'roll';
    roll.setAttribute('aria-hidden', 'true');
    roll.append(row(false), row(true));
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    el.textContent = '';
    el.append(sr, roll);
    (el.closest('a, button') || el).classList.add('roll-host');
  });

  /* =========================================================
     Apparitions au défilement
     ========================================================= */
  ['.stats .stat', '.press li', '.venues .venue', '.specs .spec', '.tracks li', '.disco-index li', '.page-index li', '.durees .duree'].forEach(sel =>
    $$(sel).forEach(el => el.style.setProperty('--i', Array.prototype.indexOf.call(el.parentNode.children, el))));
  $$('.shot').forEach(el => el.setAttribute('data-reveal', ''));

  function countUp(scope) {
    $$('[data-count]', scope).forEach((el, j) => {
      const to = +el.dataset.count, from = el.dataset.from ? +el.dataset.from : 0;
      if (!motion) { el.textContent = to; return; }
      const start = performance.now() + j * 70, dur = 1800;
      el.textContent = from;
      const step = now => {
        const p = L.clamp((now - start) / dur, 0, 1);
        el.textContent = Math.round(from + (to - from) * L.ease.outExpo(p));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // .durees : les barres des temps de jeu (chapitre Pros) se remplissent en apparaissant ;
  // .page-index, .disco-index : les sommaires des chapitres, ligne à ligne
  const revealEls = $$('[data-reveal], [data-split], [data-photo], .stats, .press, .venues, .specs, .tracks, .durees, .page-index, .disco-index');
  if ('IntersectionObserver' in window && motion) {
    const io = new IntersectionObserver(entries => {
      let n = 0;
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target;
        if (el.matches('[data-reveal], [data-split]')) el.style.setProperty('--d', n++ * 90 + 'ms');
        el.classList.add('is-in');
        io.unobserve(el);
        if (el.matches('.stats')) countUp(el);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('is-in'));
  }

  // Texte du manifeste et de la coda : mot à mot au fil du défilement
  measurers.push(() => scrubs.forEach(s => { s.top = topOf(s.el); s.h = s.el.offsetHeight; s.last = -1; }));
  ticks.push(y => {
    if (!motion) return;
    for (const s of scrubs) {
      const a = s.top - H * 0.85, b = s.top + s.h - H * 0.45;
      const p = L.clamp((y - a) / Math.max(1, b - a), 0, 1);
      if (Math.abs(p - s.last) < 0.0005) continue;
      s.last = p;
      const n = s.words.length, q = p * (n + 2);
      for (let j = 0; j < n; j++) {
        const o = Math.round((0.14 + 0.86 * L.clamp(q - j, 0, 1)) * 100) / 100, w = s.words[j];
        if (w._o !== o) { w._o = o; w.style.setProperty('--o', o); }
      }
    }
  });

  /* =========================================================
     Sur scène : un ruban de photos qui défile à l'horizontale.
     La molette fait toujours descendre la page. Le ruban se parcourt en le faisant
     glisser (souris, doigt, pavé tactile, Maj + molette), avec les flèches ou avec
     la barre. En arrivant par le bas, il glisse depuis la droite.
     ========================================================= */
  const live = $('.live'), stage = $('.live__stage'), track = $('.live__track');
  if (live && stage && track) {
    const bar = $('.live__bar', live), thumb = bar && $('span', bar);
    const bPrev = $('.live__prev', live), bNext = $('.live__next', live);
    const items = $$('.shot, .live__outro', track);
    const shots = $$('.shot', track).map(el => ({ el, img: $('img', el), frame: $('.shot__frame', el), x: 0, w: 0 }));
    // À la souris, les glissés sont animés ici. Au doigt, le navigateur s'en charge et cale les photos (sections.css).
    const smooth = motion && L.fine;
    let max = 0, cw = 1, pad = 0, sTop = 0, sH = 0, bw = 1, tw = 0, near = false;
    let goal = null, cur = 0, applied = -1, drag = null, swallow = false;
    let glide = 0, lastX = 0, hv = 0, lastSk = 0, dirty = true;
    const left = () => stage.scrollLeft;
    const setLeft = x => { applied = x; stage.scrollLeft = x; };
    function go(x) {
      x = L.clamp(x, 0, max);
      if (smooth) { if (goal === null) cur = left(); goal = x; }
      else stage.scrollTo({ left: x, behavior: motion ? 'smooth' : 'auto' });
    }
    // Les flèches : d'une photo à l'autre, calée sur le bord gauche du ruban
    function step(dir) {
      const s = goal !== null ? goal : left(), stops = items.map(el => el.offsetLeft - pad);
      const to = dir > 0 ? stops.find(x => x > s + 4) : stops.reverse().find(x => x < s - 4);
      go(to === undefined ? (dir > 0 ? max : 0) : to);
    }
    if (bPrev) bPrev.addEventListener('click', () => step(-1));
    if (bNext) bNext.addEventListener('click', () => step(1));

    // Les photos qui approchent se chargent avant d'arriver à l'écran
    function preload() {
      const lim = left() + cw * 2.5;
      for (const s of shots) if (s.img.loading === 'lazy' && s.x < lim) s.img.loading = 'eager';
    }
    // La barre et les flèches suivent le ruban
    function sync() {
      const x = left();
      if (thumb) thumb.style.transform = `translate3d(${((max > 0 ? x / max : 0) * (bw - tw)).toFixed(1)}px,0,0)`;
      if (bPrev) bPrev.setAttribute('aria-disabled', String(x <= 2));
      if (bNext) bNext.setAttribute('aria-disabled', String(x >= max - 2));
      if (near) preload();
      dirty = true;
    }
    stage.addEventListener('scroll', () => {
      if (goal !== null && Math.abs(left() - applied) > 2) goal = null;  // le pavé tactile ou le clavier reprennent la main
      sync();
    }, { passive: true });

    // Glisser à la souris, avec de l'élan quand on lâche. Un glissé n'ouvre pas la photo.
    stage.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { id: e.pointerId, x0: e.clientX, s0: left(), x: e.clientX, t: e.timeStamp, v: 0, on: false };
      goal = null;
    });
    stage.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0;
      if (!drag.on) {
        if (Math.abs(dx) < 6) return;
        drag.on = true;
        try { stage.setPointerCapture(e.pointerId); } catch (_) {}
        stage.classList.add('is-dragging');
        const sel = window.getSelection && window.getSelection();
        if (sel) sel.removeAllRanges();
      }
      drag.v = L.lerp(drag.v, (e.clientX - drag.x) / Math.max(1, e.timeStamp - drag.t), 0.6);  // px par ms
      drag.x = e.clientX;
      drag.t = e.timeStamp;
      setLeft(L.clamp(drag.s0 - dx, 0, max));
    });
    const release = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.on) return;
      stage.classList.remove('is-dragging');
      swallow = true;
      setTimeout(() => { swallow = false; }, 0);
      // de l'élan, au plus un écran environ ; resté immobile avant de lâcher : pas d'élan
      go(left() - L.clamp(e.timeStamp - d.t > 90 ? 0 : d.v, -3.5, 3.5) * 320);
    };
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    stage.addEventListener('click', e => { if (swallow) { e.preventDefault(); e.stopPropagation(); swallow = false; } }, true);
    stage.addEventListener('dragstart', e => e.preventDefault());

    // La barre se saisit, ou se clique pour sauter plus loin
    if (bar && thumb) {
      let hold = null;
      const toScroll = (bx, x) => L.clamp(bx + x * max / Math.max(1, bw - tw), 0, max);
      bar.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault();
        const r = bar.getBoundingClientRect(), tx = r.left + (max > 0 ? left() / max : 0) * (bw - tw);
        try { bar.setPointerCapture(e.pointerId); } catch (_) {}
        bar.classList.add('is-active');
        if (!smooth) stage.style.scrollSnapType = 'none';
        if (e.clientX >= tx - 6 && e.clientX <= tx + tw + 6) { hold = { x0: e.clientX, s0: left() }; goal = null; }
        else { hold = { x0: e.clientX, s0: toScroll(0, e.clientX - r.left - tw / 2) }; go(hold.s0); }
      });
      bar.addEventListener('pointermove', e => {
        if (!hold) return;
        goal = null;
        setLeft(toScroll(hold.s0, e.clientX - hold.x0));
      });
      const letGo = () => { hold = null; bar.classList.remove('is-active'); stage.style.scrollSnapType = ''; };
      bar.addEventListener('pointerup', letGo);
      bar.addEventListener('pointercancel', letGo);
    }

    measurers.push(() => {
      cw = stage.clientWidth;
      max = Math.max(0, stage.scrollWidth - cw);
      pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      shots.forEach(s => { s.x = s.el.offsetLeft; s.w = s.el.offsetWidth; });
      sTop = topOf(stage);
      sH = stage.offsetHeight;
      bw = bar ? bar.clientWidth : 1;
      tw = Math.min(bw, Math.max(48, bw * cw / Math.max(1, cw + max)));
      if (thumb) thumb.style.width = tw.toFixed(1) + 'px';
      sync();
    });
    ticks.push((y, st) => {
      const n = y + H > sTop - H && y < sTop + sH + H;   // à moins d'un écran
      if (n && !near) { near = true; preload(); }
      near = n;
      if (!near) return;
      if (goal !== null) {                    // flèches, barre, élan
        cur = L.damp(cur, goal, 7, st.dt);
        if (Math.abs(goal - cur) < 0.5) { cur = goal; goal = null; }
        setLeft(cur);
      }
      if (!motion) return;
      // En arrivant par le bas, le ruban glisse depuis la droite ; les photos bougent dans leur cadre
      const g = (1 - L.ease.outCubic(L.clamp((y + H - sTop) / (H * 0.55), 0, 1))) * Math.min(VW * 0.2, 300);
      const x = left();
      hv = L.damp(hv, (x - lastX) / st.dt, 10, st.dt);
      lastX = x;
      const sk = L.clamp(-hv * 0.0012, -3, 3);
      if (!dirty && Math.abs(g - glide) < 0.05 && Math.abs(sk - lastSk) < 0.01) return;
      dirty = false;
      glide = g;
      lastSk = sk;
      stage.style.transform = g > 0.05 ? `translate3d(${g.toFixed(1)}px,0,0)` : '';
      for (const s of shots) {
        const c = s.x - x + g + s.w / 2 - VW / 2;   // écart entre le milieu de la photo et celui de l'écran
        if (Math.abs(c) > VW * 1.2) continue;
        s.img.style.transform = `translate3d(${L.clamp(-c * 0.07, -60, 60).toFixed(1)}px,0,0) scale(1.2)`;
        s.frame.style.transform = Math.abs(sk) > 0.01 ? `skewX(${sk.toFixed(2)}deg)` : '';
      }
    });
  }

  /* =========================================================
     Navigation : la barre et le menu sont des marque-pages
     ========================================================= */
  const nav = $('.nav');
  let navHidden = false, scrolled = null;
  ticks.push((y, st) => {
    if (!nav) return;
    const sc = y > 24;
    if (sc !== scrolled) { scrolled = sc; nav.classList.toggle('is-scrolled', sc); }
    if (!root.classList.contains('menu-open')) {
      const nearTop = L.fine && L.mouse.inside && L.mouse.y < 90;
      if (!navHidden && y > H * 0.7 && st.velocity > 160 && !nearTop) { navHidden = true; nav.classList.add('is-hidden'); }
      else if (navHidden && (st.velocity < -160 || y < H * 0.7 || nearTop)) { navHidden = false; nav.classList.remove('is-hidden'); }
    }
  });

  // Le chapitre à l'écran (celui dont le haut a passé le milieu de l'écran) :
  // son marque-page s'allume dans la barre et le menu, et le fond prend sa couleur
  // (data-tint du .chapitre : bleu, bordeaux, vert ; js/backdrop.js)
  // Dans la discographie, chaque disque ouvert (details.disc[data-tint]) teinte aussi le fond
  // de la couleur de sa pochette ; la section qui suit (section[data-tint]) le ramène au bleu.
  const chapters = $$('.chapitre').map(el => ({
    el, tint: el.dataset.tint || 'bleu', top: 0,
    links: $$('.nav a[href="#' + el.id + '"], .menu__links a[href="#' + el.id + '"]'),
  }));
  const zones = $$('.chapitre, details.disc[data-tint], section[data-tint]').map(el => ({ el, tint: el.dataset.tint || 'bleu', top: 0, bot: 0 }));
  let chAct = -1, tintAct = '';
  // Le choix de la langue (FR / EN) mène au chapitre à l'écran, dans l'autre version (même ancre #…)
  const langLinks = $$('a[data-lang-switch]').map(l => ({ l, base: (l.getAttribute('href') || '').split('#')[0] }));
  measurers.push(() => {
    chapters.forEach(c => { c.top = topOf(c.el); });
    zones.forEach(z => { z.top = topOf(z.el); z.bot = z.top + z.el.offsetHeight; });
  });
  ticks.push((y, st) => {
    if (!chapters.length) return;
    const line = y + H * 0.5, bottom = y >= root.scrollHeight - H - 2;
    let a = 0;
    for (let i = 1; i < chapters.length; i++) if (chapters[i].top <= line) a = i;
    if (bottom) a = chapters.length - 1;  // tout en bas : le dernier chapitre
    let tint = chapters[a].tint;
    if (!bottom) zones.forEach(z => {
      if (z.top > line) return;
      if (z.el.tagName === 'DETAILS') { if (z.el.open && z.bot > line) tint = z.tint; else if (z.el.open) tint = chapters[a].tint; }
      else tint = z.tint;
    });
    if (a === chAct && tint === tintAct) return;
    // En arrivant sur la page, le fond prend directement sa couleur, sans effet
    const instant = chAct < 0 || !root.classList.contains('is-ready');
    if (a !== chAct) {
      chapters.forEach((c, i) => c.links.forEach(l => {
        l.classList.toggle('is-active', i === a);
        if (i === a) l.setAttribute('aria-current', 'location');
        else l.removeAttribute('aria-current');
      }));
      langLinks.forEach(o => o.l.setAttribute('href', o.base + (a > 0 ? '#' + chapters[a].el.id : '')));
    }
    chAct = a; tintAct = tint;
    if (window.Backdrop) window.Backdrop.to(tint, { instant, dir: st.direction });
  });

  // Barre de progression
  const prog = $('.progress');
  let pLast = -1;
  ticks.push(y => {
    const p = Math.round(L.clamp(y / Math.max(1, root.scrollHeight - H), 0, 1) * 1000) / 1000;
    if (prog && p !== pLast) { pLast = p; prog.style.setProperty('--p', p); }
  });

  // Menu plein écran (mobile)
  const burger = $('.burger'), menu = $('#menu');
  let pauseT;
  $$('.menu__links a').forEach((a, i) => a.style.setProperty('--i', i));
  function setMenu(open) {
    if (!burger || !menu) return;
    root.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? W.fermer : W.ouvrir);
    menu.setAttribute('aria-hidden', String(!open));
    L.lock(open);
    clearTimeout(pauseT);
    const S = sky();
    if (open) {
      navHidden = false;
      nav.classList.remove('is-hidden');
      pauseT = setTimeout(() => S && S.pause(true), 900); // l'écran est couvert : on économise
      setTimeout(() => { const a = $('a', menu); if (a) a.focus({ preventScroll: true }); }, 350);
    } else if (S) S.pause(false);
  }
  if (burger) burger.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); burger.focus(); }
  });
  // Assez de place pour la barre de navigation (le bouton du menu disparaît) : on referme le menu
  L.onResize(() => {
    if (burger && root.classList.contains('menu-open') && getComputedStyle(burger).display === 'none') setMenu(false);
  });

  // Marque-pages et ancres. Tout près : défilement doux. De loin : la page s'efface,
  // saute et réapparaît, pendant que le fond change de couleur. Depuis le menu
  // (qui a déjà effacé la page) : on saute directement. L'adresse garde le chapitre (#calendrier…).
  let jumpT = 0;
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    let target = null;
    try { target = id === '#top' ? body : document.getElementById(decodeURIComponent(id.slice(1))); } catch (_) { target = null; }
    if (!target) return;
    e.preventDefault();
    if (target.tagName === 'DETAILS') target.open = true;   // un disque de la discographie : on ouvre son menu déroulant
    const wasOpen = root.classList.contains('menu-open');
    if (wasOpen) setMenu(false);
    const y = id === '#top' ? 0 : anchorTop(target);
    if (window.Backdrop && e.clientX) window.Backdrop.hint(e.clientX, e.clientY);  // les ronds dans l'eau partent du clic
    clearTimeout(jumpT);
    if (wasOpen || !motion) {
      root.classList.remove('is-jumping');
      L.jumpTo(y);
    } else if (Math.abs(y - window.scrollY) > H * 2.6) {
      root.classList.add('is-jumping');
      jumpT = setTimeout(() => {
        L.jumpTo(y);
        requestAnimationFrame(() => root.classList.remove('is-jumping'));
      }, 300);
    } else {
      root.classList.remove('is-jumping');
      L.scrollTo(y, { lambda: 4.2 });
    }
    try { history.replaceState(null, '', id === '#top' ? location.pathname + location.search : id); } catch (_) { /* sans importance */ }
    if (id !== '#top') {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
  });

  // Vers une autre page du site : le contenu s'efface en fondu avant de partir.
  // Un lien vers la page où l'on est déjà (menu, logo) remonte simplement en haut, ou jusqu'à la section visée.
  const pagePath = p => p.replace(/index\.html?$/i, '');
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-lightbox')) return;
    const href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || /^(mailto|tel):/i.test(href)) return;
    let url;
    try { url = new URL(a.href, location.href); } catch (_) { return; }
    if (url.protocol !== location.protocol || url.host !== location.host) return;
    if (pagePath(url.pathname) === pagePath(location.pathname)) {
      let target = null;
      try { target = url.hash.length > 1 ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null; } catch (_) { target = null; }
      e.preventDefault();
      if (root.classList.contains('menu-open')) setMenu(false);
      L.scrollTo(target ? anchorTop(target) : 0, { lambda: 4.2 });
      return;
    }
    if (!/(\.html?|\/)$/i.test(url.pathname)) return; // une image, un PDF… : le navigateur s'en charge
    e.preventDefault();
    if (root.classList.contains('menu-open')) setMenu(false);
    root.classList.add('is-leaving');
    setTimeout(() => { location.href = url.href; }, motion ? 360 : 0);
  });
  // Retour arrière depuis le cache du navigateur : la page doit réapparaître
  window.addEventListener('pageshow', e => { if (e.persisted) root.classList.remove('is-leaving'); });

  // Arrivée sur un marque-page (index.html#calendrier…) : une fois la page
  // mise en place (galerie épinglée, polices), on se recale sur le chapitre visé
  let hashEl = null, userMoved = false;
  try { hashEl = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null; } catch (_) { hashEl = null; }
  if (hashEl && hashEl.tagName === 'DETAILS') hashEl.open = true;   // lien direct vers un disque (#caribbean-bay…)
  if (hashEl) {
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(ev =>
      window.addEventListener(ev, () => { userMoved = true; }, { once: true, passive: true }));
    window.addEventListener('load', () => requestAnimationFrame(() => {
      if (userMoved) return;
      const y = anchorTop(hashEl);
      if (Math.abs(window.scrollY - y) > 4) L.scrollTo(y, { immediate: true });
    }));
  }

  /* =========================================================
     Curseur et boutons magnétiques (souris uniquement)
     ========================================================= */
  const cursor = $('.cursor');
  if (cursor && L.fine && motion) {
    const ring = $('.cursor__ring', cursor), dot = $('.cursor__dot', cursor), lab = $('.cursor__label', cursor);
    let rx = 0, ry = 0, snapNext = true;
    root.classList.add('has-cursor');
    cursor.classList.add('is-hidden');
    document.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse') return;
      // Au-dessus d'un cadre externe (agenda Google, vidéo YouTube), c'est son propre curseur qui s'affiche :
      // le nôtre se cache au lieu de rester figé au bord
      if (e.target.tagName === 'IFRAME') { cursor.classList.add('is-hidden'); snapNext = true; return; }
      const c = e.target.closest('[data-cursor]');
      const h = c || e.target.closest('a, button, summary, .venue, .spot__frame');
      cursor.classList.toggle('has-label', !!c);
      cursor.classList.toggle('is-hover', !!h && !c);
      if (c) lab.textContent = c.dataset.cursor;
    });
    root.addEventListener('pointerleave', () => { cursor.classList.add('is-hidden'); snapNext = true; });
    window.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' && e.target.tagName !== 'IFRAME' && cursor.classList.contains('is-hidden')) cursor.classList.remove('is-hidden');
    }, { passive: true });
    ticks.push((y, st) => {
      const m = L.mouse;
      if (!m.inside) return;
      if (snapNext) { rx = m.x; ry = m.y; snapNext = false; }
      rx = L.damp(rx, m.x, 15, st.dt);
      ry = L.damp(ry, m.y, 15, st.dt);
      ring.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`;
      dot.style.transform = `translate3d(${m.x}px,${m.y}px,0)`;
    });
  }

  const mags = L.fine && motion ? $$('[data-magnetic]').map(el => ({ el, inner: $('[data-roll]', el), x: 0, y: 0, tx: 0, ty: 0 })) : [];
  if (mags.length) {
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      for (const m of mags) {
        const r = m.el.getBoundingClientRect();
        if (!r.width) continue;
        const ddx = e.clientX - (r.left + r.width / 2 - m.x), ddy = e.clientY - (r.top + r.height / 2 - m.y);
        const inside = Math.abs(ddx) < r.width / 2 + 26 && Math.abs(ddy) < r.height / 2 + 26;
        m.tx = inside ? ddx * 0.3 : 0;
        m.ty = inside ? ddy * 0.38 : 0;
      }
    }, { passive: true });
    root.addEventListener('pointerleave', () => mags.forEach(m => { m.tx = m.ty = 0; }));
    ticks.push((y, st) => {
      for (const m of mags) {
        if (Math.abs(m.x - m.tx) < 0.02 && Math.abs(m.y - m.ty) < 0.02) continue;
        m.x = L.damp(m.x, m.tx, 9, st.dt);
        m.y = L.damp(m.y, m.ty, 9, st.dt);
        m.el.style.transform = `translate3d(${m.x.toFixed(2)}px,${m.y.toFixed(2)}px,0)`;
        if (m.inner) m.inner.style.transform = `translate3d(${(m.x * 0.35).toFixed(2)}px,${(m.y * 0.35).toFixed(2)}px,0)`;
      }
    });
  }

  /* =========================================================
     Héro : l'interface s'efface au défilement
     ========================================================= */
  const hui = $('.hero__ui');
  let hLast = -1;
  ticks.push(y => {
    if (!hui || !motion) return;
    const p = Math.round(L.clamp(y / (H * 0.55), 0, 1) * 1000) / 1000;
    if (p === hLast) return;
    hLast = p;
    hui.style.opacity = 1 - p;
    hui.style.transform = `translate3d(0,${(p * H * 0.08).toFixed(1)}px,0)`;
    hui.style.visibility = p >= 1 ? 'hidden' : '';
  });

  /* =========================================================
     Photos : parallaxe dans le cadre
     ========================================================= */
  const pars = $$('.photo .photo__frame img').filter(img => !img.closest('.spot'))
    .map(img => ({ img, f: img.parentNode, top: 0, h: 0, v: 99 }));
  measurers.push(() => pars.forEach(p => { p.top = topOf(p.f); p.h = p.f.offsetHeight; }));
  ticks.push(y => {
    if (!motion) return;
    for (const p of pars) {
      const c = p.top + p.h / 2 - (y + H / 2);
      if (Math.abs(c) > H * 1.3) continue;
      const v = Math.round(L.clamp(-c * 0.07, -26, 26) * 10) / 10;
      if (v !== p.v) { p.v = v; p.img.style.setProperty('--py', v + 'px'); }
    }
  });

  /* =========================================================
     Album : l'église s'ouvre au défilement
     ========================================================= */
  // En ouverture de page (Actualité, .album--hero), le surtitre est là dès l'arrivée
  // et l'invitation à défiler s'efface dès qu'on défile
  const alb = {
    pin: $('.album__pin'), media: $('.album__media'), img: $('.album__media img'), shade: $('.album__shade'),
    kick: $('.album:not(.album--hero) .album__kicker'), cue: $('.album__cue'),
    wl: $('.album__w--l'), wr: $('.album__w--r'), top: 0, h: 0, last: -1,
  };
  if (alb.pin && alb.media) {
    measurers.push(() => { alb.top = topOf(alb.pin); alb.h = alb.pin.offsetHeight; alb.last = -1; });
    ticks.push(y => {
      const p = motion ? L.clamp((y - alb.top) / Math.max(1, alb.h - H), 0, 1) : 1;
      if (Math.abs(p - alb.last) < 0.0004) return;
      alb.last = p;
      const q = L.ease.inOutCubic(L.clamp(p / 0.6, 0, 1)), wide = VW > 980;
      const iy = (wide ? 0.21 : 0.25) * H * (1 - q), ix = (wide ? 0.29 : 0.07) * VW * (1 - q), rr = 24 * (1 - q);
      alb.media.style.clipPath = `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px ${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${rr.toFixed(1)}px)`;
      if (alb.img) alb.img.style.transform = `scale(${(1.3 - 0.27 * q).toFixed(4)})`;
      const sp = (wide ? 0.085 : 0.03) * VW * q;
      if (alb.wl) alb.wl.style.transform = `translate3d(${(-sp).toFixed(1)}px,0,0)`;
      if (alb.wr) alb.wr.style.transform = `translate3d(${sp.toFixed(1)}px,0,0)`;
      if (alb.shade) alb.shade.style.setProperty('--shade', (0.1 + 0.8 * q).toFixed(3));
      if (alb.kick) {
        const k = L.clamp((p - 0.42) / 0.25, 0, 1);
        alb.kick.style.opacity = k;
        alb.kick.style.transform = `translate3d(0,${((1 - k) * 16).toFixed(1)}px,0)`;
      }
      if (alb.cue) {
        const c = motion ? 1 - L.clamp(p / 0.1, 0, 1) : 1;
        alb.cue.style.opacity = c.toFixed(3);
        alb.cue.style.visibility = c <= 0 ? 'hidden' : '';
      }
    });
  }

  /* =========================================================
     Le groupe : le projecteur passe de visage en visage
     ========================================================= */
  const spot = $('[data-spot]');
  if (spot) {
    const frame = $('.spot__frame', spot), members = $$('.member');
    const faces = members.map(m => [+m.dataset.x, +m.dataset.y]);
    const cur = { x: 50, y: 50, o: 0 }, tgt = { x: 50, y: 50, o: 0 };
    let act = -1, userAt = -1e9, nextAt = 0, hovering = false, sTop = 0, sH = 0, fw = 600, wasVis = false, sLast = '';
    const set = (i, user) => {
      if (user) userAt = performance.now();
      if (i === act) return;
      act = i;
      members.forEach((m, j) => {
        m.classList.toggle('is-active', j === i);
        const b = $('.member__btn', m);
        if (b) b.setAttribute('aria-expanded', String(j === i));
      });
      if (i >= 0) { tgt.x = faces[i][0]; tgt.y = faces[i][1]; tgt.o = 1; } else tgt.o = 0;
    };
    members.forEach((m, i) => {
      const b = $('.member__btn', m);
      if (!b) return;
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') set(i, true); });
      b.addEventListener('focus', () => set(i, true));
      b.addEventListener('click', () => set(act === i && !L.fine ? -1 : i, true));
    });
    const nearest = e => {
      const r = frame.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
      let best = 0, bd = Infinity;
      faces.forEach((f, j) => {
        const d = (f[0] - x) ** 2 + ((f[1] - y) / 1.5) ** 2;
        if (d < bd) { bd = d; best = j; }
      });
      return best;
    };
    if (frame) {
      frame.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { hovering = true; set(nearest(e), true); } });
      frame.addEventListener('pointerleave', () => { hovering = false; });
      frame.addEventListener('click', e => set(nearest(e), true));
    }
    measurers.push(() => { sTop = topOf(spot); sH = spot.offsetHeight; fw = frame ? frame.offsetWidth : 600; });
    ticks.push((y, st) => {
      const now = performance.now();
      const vis = y + H > sTop + sH * 0.35 && y < sTop + sH * 0.65;
      if (vis && !wasVis && nextAt < now) nextAt = now + 900;
      wasVis = vis;
      if (motion && vis && !hovering && now - userAt > 6500 && now >= nextAt) {
        set((act + 1) % members.length, false);
        nextAt = now + 3400;
      }
      const k = motion ? 1 - Math.exp(-5 * st.dt) : 1;
      cur.x += (tgt.x - cur.x) * k;
      cur.y += (tgt.y - cur.y) * k;
      cur.o += (tgt.o - cur.o) * k;
      const s = `${cur.x.toFixed(2)}|${cur.y.toFixed(2)}|${cur.o.toFixed(3)}|${fw}`;
      if (s === sLast) return;
      sLast = s;
      spot.style.setProperty('--sx', cur.x.toFixed(2) + '%');
      spot.style.setProperty('--sy', cur.y.toFixed(2) + '%');
      spot.style.setProperty('--so', cur.o.toFixed(3));
      spot.style.setProperty('--sr', Math.round(fw * 0.26) + 'px');
    });
  }

  /* =========================================================
     Scènes : la liste allume les étoiles de la carte
     ========================================================= */
  // .gig--major : les grandes scènes (elles défilent seules sur la carte) ; les autres .gig : le reste du menu
  const venues = $$('.gig--major'), gigs = $$('.gig:not(.gig--major)'), items = venues.concat(gigs), mapLabel = $('.map-label');
  const gigsBox = $('.gigs');
  if (venues.length && mapLabel) {
    const mlTop = $('.map-label__name', mapLabel), mlMain = $('.map-label__place', mapLabel);
    let vAct = -1, vUser = -1e9, vNext = 0, lw = 0, isLeft = false, shown = false, mapWas = false;
    const setVenue = (i, user) => {
      if (user) vUser = performance.now();
      if (i === vAct) return;
      vAct = i;
      items.forEach((v, j) => v.classList.toggle('is-active', j === i));
      const S = sky();
      if (i < 0) { if (S) S.highlight(null); return; }
      const it = items[i], star = it.dataset.star, date = $('.gig__date', it);
      if (S) S.highlight(star === 'all' ? 'all' : star == null ? null : +star);
      mlTop.textContent = $('.venue__place, .gig__place', it).textContent + (date ? ' · ' + date.textContent : '');
      mlMain.textContent = $('.venue__name, .gig__name', it).textContent;
      lw = mapLabel.offsetWidth;
    };
    items.forEach((v, i) => {
      v.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') setVenue(i, true); });
      v.addEventListener('focus', () => setVenue(i, true));
      v.addEventListener('click', () => setVenue(i, true));
    });
    const list = $('.venues');
    if (list) list.addEventListener('pointerleave', () => { vUser = performance.now() - 3000; });
    // Menu déroulant ouvert : la carte ne défile plus seule, elle suit la liste
    if (gigsBox) {
      gigsBox.addEventListener('pointerleave', () => { vUser = performance.now() - 3000; });
      gigsBox.addEventListener('toggle', () => { vUser = performance.now(); if (!gigsBox.open && vAct >= venues.length) setVenue(-1, false); });
    }
    // Survol du titre « Toutes nos scènes » : toutes les étoiles de la carte s'allument
    const gigsSum = gigsBox && $('.gigs__sum', gigsBox);
    if (gigsSum) {
      const allOn = () => {
        vUser = performance.now();
        vAct = -2;
        items.forEach(v => v.classList.remove('is-active'));
        const S = sky();
        if (S) S.highlight('all');
      };
      gigsSum.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') allOn(); });
      gigsSum.addEventListener('focus', allOn);
      const allOff = () => { if (vAct === -2) { vUser = performance.now() - 3000; setVenue(-1, false); } };
      gigsSum.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') allOff(); });
      gigsSum.addEventListener('blur', allOff);
    }
    ticks.push(() => {
      const now = performance.now(), S = sky();
      const mapOn = !!S && S.active === 'france';
      if (mapOn && !mapWas) vNext = now + 1500;
      mapWas = mapOn;
      const browsing = (gigsBox && gigsBox.open && gigsBox.matches(':hover, :focus-within')) || vAct === -2;
      if (motion && mapOn && !browsing && now - vUser > 5000 && now >= vNext) { setVenue(vAct + 1 >= venues.length ? 0 : vAct + 1, false); vNext = now + 2600; }
      if (!mapOn && vAct !== -1 && now - vUser > 5000) setVenue(-1, false);
      let show = false;
      const st = vAct >= 0 ? items[vAct].dataset.star : null;
      if (S && st != null && st !== 'all') {
        const p = S.starPos(+st);
        if (p && p.on) {
          const left = p.x + lw + 20 > VW;
          if (left !== isLeft) { isLeft = left; mapLabel.classList.toggle('is-left', left); }
          mapLabel.style.transform = `translate3d(${(left ? p.x - lw : p.x).toFixed(1)}px,${(p.y - 21).toFixed(1)}px,0)`;
          show = true;
        }
      }
      if (show !== shown) { shown = show; mapLabel.classList.toggle('is-on', show); }
    });
  }

  /* =========================================================
     Programmateurs : la journée type se remplit
     ========================================================= */
  const tl = $('.timeline');
  if (tl) {
    const lis = $$('li', tl);
    let tTop = 0, tLast = -1;
    measurers.push(() => { tTop = topOf(tl); tLast = -1; });
    ticks.push(y => {
      const p = motion ? L.clamp((y + H * 0.88 - tTop) / (H * 0.42), 0, 1) : 1;
      if (Math.abs(p - tLast) < 0.001) return;
      tLast = p;
      tl.style.setProperty('--tp', p.toFixed(3));
      lis.forEach((li, j) => li.classList.toggle('is-on', p >= j / lis.length + 0.02));
    });
  }

  /* =========================================================
     Contact : copier l'adresse
     ========================================================= */
  // (aussi le lien iCal de l'agenda, page Calendrier : sa valeur est posée par js/calendrier.js)
  $$('[data-copy]').forEach(b => {
    const txt = $('.mail__copy-txt', b), label = txt ? txt.textContent : '';
    if (txt) txt.setAttribute('aria-live', 'polite');
    b.addEventListener('click', async () => {
      const v = b.dataset.copy;
      if (!v) return;
      let ok = false;
      try { await navigator.clipboard.writeText(v); ok = true; } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = v;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
        body.appendChild(ta);
        ta.select();
        try { ok = document.execCommand('copy'); } catch (__) { ok = false; }
        ta.remove();
      }
      if (txt) txt.textContent = ok ? W.copie : W.rate;
      b.classList.add('is-done');
      clearTimeout(b._t);
      b._t = setTimeout(() => { if (txt) txt.textContent = label; b.classList.remove('is-done'); }, 2200);
    });
  });

  /* =========================================================
     Visionneuse : les photos (a[data-lightbox]) s'ouvrent en grand
     Flèches du clavier ou glissé du doigt pour passer d'une photo à l'autre,
     Échap pour fermer. Sans JavaScript, le lien mène simplement à l'image.
     ========================================================= */
  const lbLinks = $$('a[data-lightbox]');
  if (lbLinks.length) {
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', W.grand);
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML =
      '<figure class="lightbox__fig"><img class="lightbox__img" alt="" decoding="async">' +
      '<figcaption class="lightbox__bar"><span class="lightbox__count"></span><span class="lightbox__cap"></span></figcaption></figure>' +
      '<button class="lightbox__btn lightbox__close" type="button" aria-label="' + W.fermerLb + '"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      '<button class="lightbox__btn lightbox__prev" type="button" aria-label="' + W.prec + '"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<button class="lightbox__btn lightbox__next" type="button" aria-label="' + W.suiv + '"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>';
    body.appendChild(box);
    const lbImg = $('.lightbox__img', box), lbCap = $('.lightbox__cap', box), lbCount = $('.lightbox__count', box);
    const bClose = $('.lightbox__close', box), bPrev = $('.lightbox__prev', box), bNext = $('.lightbox__next', box);
    let set = [], at = 0, opener = null, isOpen = false, pauseLb, want = '';
    const captionOf = a => {
      if (a.dataset.caption) return a.dataset.caption;
      const fig = a.closest('figure'), fc = fig && $('figcaption', fig);
      if (fc) return fc.textContent.replace(/\s+/g, ' ').trim();
      const im = $('img', a);
      return im ? im.alt : '';
    };
    function show(i) {
      at = (i + set.length) % set.length;
      const a = set[at], im = $('img', a), src = a.href;
      want = src;
      lbCap.textContent = captionOf(a);
      lbCount.textContent = set.length > 1 ? (at + 1) + ' / ' + set.length : '';
      lbImg.classList.add('is-loading');
      const pre = new Image();
      pre.onload = pre.onerror = () => {
        if (want !== src) return;            // on est déjà passé à une autre photo
        lbImg.src = src;
        lbImg.alt = im ? im.alt : '';
        lbImg.classList.remove('is-loading');
      };
      pre.src = src;
    }
    function open(a) {
      set = lbLinks.filter(x => x.dataset.lightbox === a.dataset.lightbox);
      opener = a;
      bPrev.hidden = bNext.hidden = set.length < 2;
      show(set.indexOf(a));
      isOpen = true;
      box.classList.add('is-open');
      box.setAttribute('aria-hidden', 'false');
      root.classList.add('lightbox-open');
      L.lock(true);
      clearTimeout(pauseLb);
      pauseLb = setTimeout(() => { const S = sky(); if (S && isOpen) S.pause(true); }, 500); // l'écran est couvert
      bClose.focus({ preventScroll: true });
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      box.classList.remove('is-open');
      box.setAttribute('aria-hidden', 'true');
      root.classList.remove('lightbox-open');
      L.lock(false);
      clearTimeout(pauseLb);
      const S = sky();
      if (S) S.pause(false);
      if (opener) opener.focus({ preventScroll: true });
    }
    lbLinks.forEach(a => a.addEventListener('click', e => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(a);
    }));
    bClose.addEventListener('click', close);
    bPrev.addEventListener('click', () => show(at - 1));
    bNext.addEventListener('click', () => show(at + 1));
    box.addEventListener('click', e => { if (e.target === box || e.target.classList.contains('lightbox__fig')) close(); });
    document.addEventListener('keydown', e => {
      if (!isOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowLeft' && set.length > 1) { e.preventDefault(); show(at - 1); }
      else if (e.key === 'ArrowRight' && set.length > 1) { e.preventDefault(); show(at + 1); }
      else if (e.key === 'Tab') { // le focus reste dans la visionneuse
        const f = [bClose, bPrev, bNext].filter(b => !b.hidden);
        const i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    let sx = null, sy = 0;
    box.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
    box.addEventListener('pointerup', e => {
      if (sx === null) return;
      const ddx = e.clientX - sx, ddy = e.clientY - sy;
      sx = null;
      if (set.length > 1 && Math.abs(ddx) > 50 && Math.abs(ddx) > Math.abs(ddy) * 1.4) show(at + (ddx < 0 ? 1 : -1));
    });
    box.addEventListener('pointercancel', () => { sx = null; });
  }

  /* =========================================================
     Bandeau du répertoire : il suit le sens et la vitesse du défilement
     ========================================================= */
  const mq = $('.marquee'), mrow = $('.marquee__row'), mtrack = $('.marquee__track');
  if (mq && mrow && mtrack) {
    mrow.append(mtrack.cloneNode(true), mtrack.cloneNode(true));
    let mx = 0, mw = 1, spd = 70, mTop = 0, mH = 0, hov = false;
    measurers.push(() => { mw = mtrack.offsetWidth || 1; mTop = topOf(mq); mH = mq.offsetHeight; });
    mq.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hov = true; });
    mq.addEventListener('pointerleave', () => { hov = false; });
    ticks.push((y, st) => {
      if (!motion || y + H < mTop - 100 || y > mTop + mH + 100) return;
      const target = (70 + Math.min(1100, Math.abs(st.velocity) * 0.4)) * (hov ? 0.25 : 1);
      spd = L.damp(spd, target, 4, st.dt);
      mx -= spd * st.direction * st.dt;
      if (mx <= -mw) mx += mw;
      else if (mx > 0) mx -= mw;
      const sk = L.clamp(-st.velocity * 0.0012, -6, 6);
      mrow.style.transform = `translate3d(${mx.toFixed(2)}px,0,0) skewX(${sk.toFixed(2)}deg)`;
    });
  }

  /* =========================================================
     Pied de page : le logo monte
     ========================================================= */
  const flogo = $('.footer__logo');
  if (flogo) {
    let fTop = 0, fH = 0, fLast = -1;
    measurers.push(() => { fTop = topOf(flogo); fH = flogo.offsetHeight; fLast = -1; });
    ticks.push(y => {
      if (!motion) return;
      const p = L.clamp((y + H - fTop) / (fH + H * 0.2), 0, 1);
      if (Math.abs(p - fLast) < 0.001) return;
      fLast = p;
      flogo.style.setProperty('--fy', ((1 - L.ease.outCubic(p)) * 70).toFixed(2) + '%');
    });
  }

  /* =========================================================
     Le backdrop : la mer remonte doucement au fil de la page
     ========================================================= */
  const bd = $('.backdrop');
  if (bd) {
    let span = 1, bOn = false, bLast = -1;
    measurers.push(() => {
      span = Math.max(1, document.documentElement.scrollHeight - H);
      bOn = getComputedStyle(bd).display !== 'none';
      bLast = -1;
    });
    ticks.push(y => {
      if (!motion || !bOn) return;
      const p = L.clamp(y / span, 0, 1);
      if (Math.abs(p - bLast) < 0.0004) return;
      bLast = p;
      // 112vh de haut : il remonte de 12vh en tout, soit 10,71 % de sa hauteur
      bd.style.transform = 'translate3d(0,' + (-p * 10.71).toFixed(3) + '%,0)';
    });
  }

  /* =========================================================
     Mesures, boucle et démarrage
     ========================================================= */
  function measure() {
    H = window.innerHeight;
    VW = root.clientWidth;
    measurers.forEach(fn => fn());
  }
  measure();
  L.onResize(measure);
  window.addEventListener('load', measure);
  if ('ResizeObserver' in window) {
    let queued = false;
    new ResizeObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; measure(); });
    }).observe(body);
  }

  L.on(st => {
    const y = st.scroll;
    for (let i = 0; i < ticks.length; i++) ticks[i](y, st);
  });

  let isReady = false;
  function ready() {
    if (isReady) return;
    isReady = true;
    body.classList.remove('is-loading');
    root.classList.add('is-ready');
    measure();
    const S = sky();
    if (!S) return;
    S.measure();
    // Le logo d'origine reste seul un instant à l'écran, puis se dissout en constellation.
    // Défiler avant la fin de l'attente lance la transformation tout de suite.
    const hold = motion && $('.hero__mark') && window.scrollY < H * 0.5;
    if (!hold) { S.intro(); return; }
    const go = () => { clearTimeout(timer); window.removeEventListener('scroll', go); S.intro(); };
    const timer = setTimeout(go, 2300); // laisse l'entrée du logo se terminer
    window.addEventListener('scroll', go, { passive: true });
  }
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(r => setTimeout(r, 1500))]).then(() => setTimeout(ready, 250));
})();
