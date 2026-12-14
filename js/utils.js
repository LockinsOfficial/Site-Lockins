/* =========================================================
   LOCKINS — utilitaires : maths, bruit, souris,
   boucle d'animation unique et défilement fluide.
   Exposés sur window.L
   ========================================================= */
(function () {
  'use strict';

  const L = (window.L = {});

  // ---------- Maths ----------
  L.clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  L.lerp = (a, b, t) => a + (b - a) * t;
  L.map = (v, a, b, c, d) => c + (d - c) * ((v - a) / (b - a));
  L.damp = (a, b, lambda, dt) => L.lerp(a, b, 1 - Math.exp(-lambda * dt));
  L.ease = {
    outCubic: t => 1 - Math.pow(1 - t, 3),
    inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outExpo: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  };

  // Générateur pseudo-aléatoire déterministe
  L.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---------- Bruit de gradient 2D ----------
  const perm = new Uint8Array(512);
  (function () {
    const r = L.rng(1337);
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  })();
  const grad = (h, x, y) => {
    switch (h & 7) {
      case 0: return x + y;
      case 1: return -x + y;
      case 2: return x - y;
      case 3: return -x - y;
      case 4: return x;
      case 5: return -x;
      case 6: return y;
      default: return -y;
    }
  };
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  L.noise = function (x, y) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y);
    const a = perm[X] + Y, b = perm[X + 1] + Y;
    return L.lerp(
      L.lerp(grad(perm[a], x, y), grad(perm[b], x - 1, y), u),
      L.lerp(grad(perm[a + 1], x, y - 1), grad(perm[b + 1], x - 1, y - 1), u),
      v
    ); // ~[-1, 1]
  };
  L.fbm = function (x, y, oct = 4) {
    let v = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      v += amp * L.noise(x * f, y * f);
      norm += amp; amp *= 0.5; f *= 2;
    }
    return v / norm;
  };

  // ---------- Environnement ----------
  const mq = q => window.matchMedia(q).matches;
  L.reduced = mq('(prefers-reduced-motion: reduce)');
  L.fine = mq('(hover: hover) and (pointer: fine)');
  L.vw = window.innerWidth;
  L.vh = window.innerHeight;

  // ---------- Souris ----------
  L.mouse = { x: -9999, y: -9999, nx: 0, ny: 0, sx: 0, sy: 0, moved: false, inside: false };
  window.addEventListener('pointermove', e => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    L.mouse.x = e.clientX;
    L.mouse.y = e.clientY;
    L.mouse.nx = (e.clientX / L.vw) * 2 - 1;
    L.mouse.ny = (e.clientY / L.vh) * 2 - 1;
    L.mouse.moved = true;
    L.mouse.inside = true;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    L.mouse.inside = false;
    L.mouse.x = L.mouse.y = -9999;
  });

  // ---------- Boucle d'animation unique ----------
  const subs = new Set();
  L.on = fn => { subs.add(fn); return () => subs.delete(fn); };

  L.state = { time: 0, dt: 1 / 60, scroll: 0, velocity: 0, direction: 1 };

  // ---------- Défilement fluide (molette, bureau uniquement) ----------
  const root = document.documentElement;
  const S = (L.scroller = {
    enabled: L.fine && !L.reduced,
    target: window.scrollY,
    current: window.scrollY,
    applied: window.scrollY,
    animating: false,
    locked: false,
    lambda: 9,
  });
  const maxScroll = () => Math.max(0, root.scrollHeight - window.innerHeight);

  if (S.enabled) {
    root.classList.add('is-smooth');
    window.addEventListener('wheel', e => {
      if (e.ctrlKey) return; // zoom du navigateur
      // Un ruban horizontal (data-hscroll) garde les gestes de côté : pavé tactile, Maj + molette
      if ((e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) && e.target.closest && e.target.closest('[data-hscroll]')) return;
      // Une zone qui défile d'elle-même (data-native-scroll) garde la molette tant qu'elle peut défiler
      const box = e.target.closest && e.target.closest('[data-native-scroll]');
      if (box) {
        const down = e.deltaY > 0;
        if (down ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0) return;
      }
      e.preventDefault();
      if (S.locked) return;
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 32;
      else if (e.deltaMode === 2) d *= window.innerHeight;
      if (!S.animating) S.target = S.current = window.scrollY;
      S.target = L.clamp(S.target + d, 0, maxScroll());
      S.lambda = 9;
      S.animating = true;
    }, { passive: false });

    // Défilement natif (clavier, barre, recherche) : on se resynchronise
    window.addEventListener('scroll', () => {
      if (Math.abs(window.scrollY - S.applied) > 2) {
        S.target = S.current = S.applied = window.scrollY;
        S.animating = false;
      }
    }, { passive: true });
  }

  L.scrollTo = function (y, opts = {}) {
    y = L.clamp(y, 0, maxScroll());
    if (S.enabled && !opts.immediate) {
      if (!S.animating) S.current = window.scrollY;
      S.target = y;
      S.lambda = opts.lambda || 4.2;
      S.animating = true;
    } else {
      window.scrollTo({ top: y, behavior: opts.immediate || L.reduced ? 'auto' : 'smooth' });
    }
  };

  L.lock = function (on) {
    S.locked = on;
    document.body.style.overflow = on ? 'hidden' : '';
  };

  // ---------- Tick ----------
  let last = performance.now();
  let lastScroll = window.scrollY;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60);
    last = now;

    if (S.enabled && S.animating) {
      S.current = L.damp(S.current, S.target, S.lambda, dt);
      if (Math.abs(S.target - S.current) < 0.4) {
        S.current = S.target;
        S.animating = false;
      }
      S.applied = S.current;
      window.scrollTo(0, S.current);
    }

    const st = L.state;
    st.time += dt;
    st.dt = dt;
    st.scroll = window.scrollY;
    const v = (st.scroll - lastScroll) / dt;
    lastScroll = st.scroll;
    st.velocity = L.damp(st.velocity, v, 8, dt);
    if (Math.abs(v) > 1) st.direction = v > 0 ? 1 : -1;

    L.mouse.sx = L.damp(L.mouse.sx, L.mouse.nx, 3.5, dt);
    L.mouse.sy = L.damp(L.mouse.sy, L.mouse.ny, 3.5, dt);

    subs.forEach(fn => fn(st));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Saut immédiat (marque-pages lointains, menu) : ni défilement doux, ni pic de vitesse
  L.jumpTo = function (y) {
    y = L.clamp(y, 0, maxScroll());
    const from = window.scrollY;
    S.target = S.current = S.applied = y;
    S.animating = false;
    try { window.scrollTo({ top: y, behavior: 'instant' }); } catch (_) { window.scrollTo(0, y); }
    lastScroll = window.scrollY;
    L.state.scroll = lastScroll;
    L.state.velocity = 0;
    if (y !== from) L.state.direction = y > from ? 1 : -1;
  };

  // ---------- Redimensionnement ----------
  const resizeSubs = new Set();
  L.onResize = fn => { resizeSubs.add(fn); return () => resizeSubs.delete(fn); };
  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      L.vw = window.innerWidth;
      L.vh = window.innerHeight;
      resizeSubs.forEach(fn => fn());
    }, 120);
  });

  // Position absolue d'un élément dans la page
  L.offsetTop = el => el.getBoundingClientRect().top + window.scrollY;
})();
