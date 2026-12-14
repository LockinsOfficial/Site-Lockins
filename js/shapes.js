/* =========================================================
   LOCKINS — formes de la constellation
   Chaque générateur renvoie exactement n points normalisés :
   x ∈ [-1, 1], y ∈ [-1/aspect, 1/aspect] (y vers le bas),
   une couleur (index de palette) et un drapeau par point.
   Drapeaux : 1 étoile (carte), 2 remplissage discret, 3 bûche,
              4 braise, 5 flamme.
   ========================================================= */
(function () {
  'use strict';
  const L = window.L;
  const TAU = Math.PI * 2;
  // Palette partagée avec constellation.js
  const C = { CREAM: 0, GOLD: 1, RED: 2, GREEN: 3, BLUE: 4, TAUPE: 5, COPPER: 6, VIOLET: 7 };

  const shuffle = (a, r) => {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  // pick(r, [couleur, poids, couleur, poids, ...])
  const pick = (r, w) => {
    let s = 0;
    for (let i = 1; i < w.length; i += 2) s += w[i];
    let t = r() * s;
    for (let i = 0; i < w.length; i += 2) { t -= w[i + 1]; if (t <= 0) return w[i]; }
    return w[0];
  };
  const blank = (n, aspect) => ({
    n, aspect, stars: 0, dyn: null,
    x: new Float32Array(n), y: new Float32Array(n), c: new Uint8Array(n), f: new Uint8Array(n),
  });

  // Points répartis le long de polylignes, proportionnellement à leur longueur (× poids w)
  function along(paths, count, r, jitter) {
    const segs = [];
    let total = 0;
    paths.forEach((p, pi) => {
      const w = p.w || 1;
      for (let i = 0; i < p.pts.length - 1; i++) {
        const a = p.pts[i], b = p.pts[i + 1];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) * w;
        if (l > 0) { segs.push({ a, b, s: total, l, pi }); total += l; }
      }
    });
    const out = [];
    for (let k = 0; k < count; k++) {
      const d = ((k + r()) / count) * total;
      let lo = 0, hi = segs.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].s <= d) lo = m; else hi = m - 1; }
      const sg = segs[lo], t = Math.min(1, (d - sg.s) / sg.l);
      const dx = sg.b[0] - sg.a[0], dy = sg.b[1] - sg.a[1], len = Math.hypot(dx, dy) || 1;
      const j = (r() - 0.5) * 2 * jitter * (paths[sg.pi].j || 1);
      out.push([sg.a[0] + dx * t - (dy / len) * j, sg.a[1] + dy * t + (dx / len) * j, sg.pi]);
    }
    return out;
  }
  const arc = (cx, cy, rad, a0 = 0, a1 = TAU) => {
    const seg = Math.max(24, Math.ceil(Math.abs(a1 - a0) * rad * 70));
    const p = [];
    for (let i = 0; i <= seg; i++) { const a = a0 + ((a1 - a0) * i) / seg; p.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]); }
    return p;
  };
  // Remplissage et contour d'une forme définie par une fonction inside(x, y)
  function fillInside(inside, count, r, bx, by) {
    const out = [];
    let guard = 0;
    while (out.length < count && guard++ < count * 500) {
      const x = (r() * 2 - 1) * bx, y = (r() * 2 - 1) * by;
      if (inside(x, y)) out.push([x, y]);
    }
    return out;
  }
  function edgeInside(inside, count, r, bx, by, e) {
    const out = [];
    let guard = 0;
    while (out.length < count && guard++ < count * 3000) {
      const x = (r() * 2 - 1) * bx, y = (r() * 2 - 1) * by;
      if (!inside(x, y)) continue;
      if (!inside(x + e, y) || !inside(x - e, y) || !inside(x, y + e) || !inside(x, y - e)) out.push([x, y]);
    }
    return out;
  }
  // Recentre et met à l'échelle une forme dans sa boîte normalisée
  function fit(s, margin) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < s.n; k++) {
      if (s.x[k] < x0) x0 = s.x[k]; if (s.x[k] > x1) x1 = s.x[k];
      if (s.y[k] < y0) y0 = s.y[k]; if (s.y[k] > y1) y1 = s.y[k];
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const sc = Math.min(2 / (x1 - x0), (2 / s.aspect) / (y1 - y0)) * margin;
    for (let k = 0; k < s.n; k++) { s.x[k] = (s.x[k] - cx) * sc; s.y[k] = (s.y[k] - cy) * sc; }
    return s;
  }

  /* ---------- Le logo (points échantillonnés dans js/logo-points.js) ---------- */
  function logo(n) {
    const D = window.LOGO_SHAPE;
    if (!D) return null;
    const s = blank(n, D.aspect), r = L.rng(11);
    const P = D.pts, edges = [], fill = [];
    for (let i = 0; i < D.count; i++) (P[i * 3 + 2] ? edges : fill).push(i);
    shuffle(edges, r); shuffle(fill, r);
    const ne = Math.min(edges.length, Math.round(n * 0.4));
    const list = edges.slice(0, ne);
    for (let k = 0; list.length < n; k++) list.push(fill.length ? fill[k % fill.length] : edges[k % edges.length]);
    const hy = 1 / D.aspect;
    for (let k = 0; k < n; k++) {
      const i = list[k], dup = k >= ne + fill.length;
      s.x[k] = P[i * 3] / 1000 + (dup ? (r() - 0.5) * 0.008 : 0);
      s.y[k] = P[i * 3 + 1] / 1000 + (dup ? (r() - 0.5) * 0.008 : 0);
      const v = (s.y[k] / hy + 1) / 2; // 0 en haut, 1 en bas (dégradé du logo)
      s.c[k] = P[i * 3 + 2]
        ? pick(r, [C.GOLD, 6, C.CREAM, 3, C.COPPER, 1])
        : v < 0.5
          ? pick(r, [C.CREAM, 5, C.TAUPE, 5, C.GOLD, 1])
          : pick(r, [C.TAUPE, 5, C.COPPER, 3, C.CREAM, 1, C.RED, 1]);
    }
    return s;
  }

  /* ---------- La clé du Lock In ----------
     Une clé ancienne, ouvragée : un anneau en trèfle (trois lobes, la tige faisant
     la quatrième branche, comme la clé de l'ancien logo), une rosace au cœur,
     des bagues et un nœud en losange sur la tige, un panneton découpé de gardes. */
  const KB = -0.58, KL = 0.19, KR = 0.145, KT = 0.045; // centre de l'anneau, écart des lobes, rayon, épaisseur
  const KLOBES = [[KB - KL, 0], [KB, -KL], [KB, KL]];
  function inBow(x, y, sh) {
    if (Math.hypot(x - KB, y) <= 0.15 - sh) return true;
    for (let i = 0; i < 3; i++) if (Math.hypot(x - KLOBES[i][0], y - KLOBES[i][1]) <= KR - sh) return true;
    return false;
  }
  function keyInside(x, y) {
    // anneau en trèfle : le contour seul
    if (inBow(x, y, 0) && !inBow(x, y, KT)) return true;
    // rosace au cœur et petits anneaux dans chaque lobe
    const dc = Math.hypot(x - KB, y);
    if (dc <= 0.062 && dc >= 0.036) return true;
    if (dc <= 0.014) return true;
    for (let i = 0; i < 3; i++) {
      const d = Math.hypot(x - KLOBES[i][0], y - KLOBES[i][1]);
      if (d <= 0.05 && d >= 0.026) return true;
    }
    // tige
    if (Math.abs(y) <= 0.034 && x >= KB + 0.1 && x <= 0.93) return true;
    // bagues et nœud en losange
    if (x >= -0.37 && x <= -0.34 && Math.abs(y) <= 0.075) return true;
    if (Math.abs(x + 0.27) + Math.abs(y) * 1.1 <= 0.075) return true;
    if (x >= -0.20 && x <= -0.17 && Math.abs(y) <= 0.075) return true;
    if (x >= 0.40 && x <= 0.425 && Math.abs(y) <= 0.065) return true;
    // panneton découpé
    if (x >= 0.55 && x <= 0.93 && y >= 0.034 && y <= 0.36) {
      if (x >= 0.62 && x <= 0.69 && y >= 0.19) return false;          // gardes
      if (x >= 0.76 && x <= 0.82 && y >= 0.25) return false;
      if (x >= 0.88 && y >= 0.29) return false;                       // gradin
      if (Math.hypot(x - 0.725, y - 0.12) <= 0.04) return false;     // jour rond
      if (Math.hypot(x - 0.86, y - 0.12) <= 0.03) return false;
      return true;
    }
    return false;
  }
  function key(n) {
    const s = blank(n, 2.4), r = L.rng(23);
    const E = edgeInside(keyInside, Math.round(n * 0.5), r, 1, 0.42, 0.012);
    const F = fillInside(keyInside, n - E.length, r, 1, 0.42);
    const all = E.map(p => [p[0], p[1], 1]).concat(F.map(p => [p[0], p[1], 0]));
    for (let k = 0; k < n; k++) {
      const p = all[k % all.length];
      s.x[k] = p[0]; s.y[k] = p[1];
      s.c[k] = p[2] ? pick(r, [C.GOLD, 6, C.CREAM, 3]) : pick(r, [C.GOLD, 3, C.COPPER, 3, C.TAUPE, 3, C.CREAM, 1]);
    }
    return fit(s, 0.96);
  }

  /* ---------- Triquetra (nœud de la trinité) + cercle ---------- */
  function triquetra(n) {
    const s = blank(n, 1), r = L.rng(31);
    const d = 0.43, R = d * Math.sqrt(3), paths = [];
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * TAU) / 3;          // centres : bas, haut-gauche, haut-droite
      const face = a + Math.PI;                        // demi-cercle tourné vers le centre
      paths.push({ pts: arc(Math.cos(a) * d, Math.sin(a) * d, R, face - Math.PI / 2, face + Math.PI / 2), col: [C.GREEN, 5, C.CREAM, 2, C.GOLD, 1] });
    }
    paths.push({ pts: arc(0, 0, 0.56), col: [C.GOLD, 5, C.COPPER, 2, C.CREAM, 1], w: 0.9 });
    const pts = along(paths, n, r, 0.024);
    for (let k = 0; k < n; k++) {
      const [x, y, pi] = pts[k];
      s.x[k] = x; s.y[k] = y; s.c[k] = pick(r, paths[pi].col);
    }
    return fit(s, 0.94);
  }

  /* ---------- Rosace d'église (Back to Church) ---------- */
  function rose(n) {
    const s = blank(n, 1), r = L.rng(41), paths = [];
    paths.push({ pts: arc(0, 0, 1), col: [C.CREAM, 3, C.TAUPE, 2], w: 0.8 });
    paths.push({ pts: arc(0, 0, 0.93), col: [C.GOLD, 3, C.CREAM, 1], w: 0.8 });
    paths.push({ pts: arc(0, 0, 0.36), col: [C.GOLD, 4, C.CREAM, 1] });
    const glass = [[C.RED, 5, C.VIOLET, 2], [C.BLUE, 5, C.GREEN, 2], [C.GOLD, 4, C.COPPER, 2]];
    for (let k = 0; k < 12; k++) {
      const a = (k * TAU) / 12 - Math.PI / 2;
      paths.push({ pts: arc(Math.cos(a) * 0.645, Math.sin(a) * 0.645, 0.245), col: glass[k % 3], w: 1.15 });
    }
    for (let k = 0; k < 12; k++) {
      const a = ((k + 0.5) * TAU) / 12 - Math.PI / 2;
      paths.push({ pts: [[Math.cos(a) * 0.36, Math.sin(a) * 0.36], [Math.cos(a) * 0.93, Math.sin(a) * 0.93]], col: [C.CREAM, 2, C.TAUPE, 2], w: 0.7 });
    }
    for (let k = 0; k < 4; k++) {
      const a = (k * TAU) / 4;
      paths.push({ pts: arc(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.09), col: [C.RED, 3, C.GOLD, 2] });
    }
    paths.push({ pts: arc(0, 0, 0.045), col: [C.GOLD, 1] });
    const nOut = Math.round(n * 0.84);
    const pts = along(paths, nOut, r, 0.014);
    for (let k = nOut; k < n; k++) { // « verre » : remplissage léger des pétales
      const pk = Math.floor(r() * 12), a = (pk * TAU) / 12 - Math.PI / 2;
      const rr = Math.sqrt(r()) * 0.22, t = r() * TAU;
      pts.push([Math.cos(a) * 0.645 + Math.cos(t) * rr, Math.sin(a) * 0.645 + Math.sin(t) * rr, 3 + pk]);
    }
    for (let k = 0; k < n; k++) {
      const [x, y, pi] = pts[k];
      s.x[k] = x * 0.96; s.y[k] = y * 0.96; s.c[k] = pick(r, paths[pi].col);
      if (k >= nOut) s.f[k] = 2;
    }
    return s;
  }

  /* ---------- Carte : France, Corse et les scènes de Lockins ---------- */
  // Contour simplifié (longitude, latitude)
  const FR = [
    [2.55, 51.09], [2.58, 50.98], [2.9, 50.7], [3.15, 50.78], [3.3, 50.6], [3.68, 50.4], [3.97, 50.33], [4.22, 49.96],
    [4.83, 50.14], [4.86, 49.8], [4.95, 49.7], [5.4, 49.62], [5.78, 49.55], [6.13, 49.47], [6.37, 49.47], [6.73, 49.17],
    [7.05, 49.11], [7.43, 49.17], [7.95, 49.05], [8.23, 48.97], [7.95, 48.72], [7.8, 48.58], [7.58, 48.13], [7.53, 47.79],
    [7.59, 47.59], [7.38, 47.43], [7.0, 47.47], [6.98, 47.28], [6.75, 47.07], [6.44, 46.93], [6.12, 46.58], [6.08, 46.4],
    [5.97, 46.2], [6.22, 46.31], [6.53, 46.4], [6.8, 46.4], [6.87, 46.12], [6.8, 45.93], [7.04, 45.92], [6.85, 45.65],
    [7.0, 45.4], [6.9, 45.25], [6.63, 45.12], [6.72, 44.92], [6.95, 44.66], [6.85, 44.5], [6.9, 44.38], [7.1, 44.22],
    [7.42, 44.12], [7.67, 44.17], [7.53, 43.79], [7.42, 43.73], [7.27, 43.69], [7.12, 43.57], [6.95, 43.53], [6.76, 43.42],
    [6.64, 43.26], [6.36, 43.1], [5.93, 43.1], [5.62, 43.18], [5.37, 43.3], [5.05, 43.33], [4.85, 43.4], [4.43, 43.45],
    [4.12, 43.52], [3.7, 43.4], [3.3, 43.27], [3.08, 43.06], [3.04, 42.75], [3.17, 42.44], [2.85, 42.42], [2.55, 42.35],
    [2.1, 42.42], [1.73, 42.5], [1.45, 42.6], [0.98, 42.79], [0.66, 42.84], [0.3, 42.69], [-0.2, 42.8], [-0.55, 42.78],
    [-0.85, 42.95], [-1.28, 43.05], [-1.47, 43.22], [-1.78, 43.36], [-1.56, 43.48], [-1.45, 43.65], [-1.32, 44.05], [-1.25, 44.55],
    [-1.18, 44.66], [-1.2, 45.1], [-1.1, 45.58], [-1.05, 45.62], [-1.2, 45.85], [-1.15, 46.15], [-1.4, 46.35], [-1.8, 46.5],
    [-2.1, 46.8], [-2.25, 46.95], [-2.15, 47.13], [-2.2, 47.27], [-2.55, 47.29], [-2.5, 47.45], [-2.9, 47.55], [-3.1, 47.48],
    [-3.35, 47.7], [-3.75, 47.8], [-3.92, 47.87], [-4.1, 47.86], [-4.37, 47.8], [-4.4, 47.95], [-4.73, 48.04], [-4.35, 48.1],
    [-4.55, 48.2], [-4.62, 48.28], [-4.4, 48.33], [-4.78, 48.36], [-4.7, 48.55], [-4.45, 48.65], [-3.98, 48.72], [-3.6, 48.72],
    [-3.44, 48.82], [-3.0, 48.8], [-2.75, 48.55], [-2.3, 48.65], [-2.0, 48.65], [-1.75, 48.62], [-1.51, 48.64], [-1.57, 48.84],
    [-1.6, 49.1], [-1.82, 49.38], [-1.85, 49.62], [-1.94, 49.72], [-1.62, 49.65], [-1.26, 49.69], [-1.25, 49.4], [-1.12, 49.36],
    [-0.7, 49.35], [-0.25, 49.29], [0.07, 49.36], [0.23, 49.43], [0.1, 49.49], [0.2, 49.71], [0.37, 49.77], [0.75, 49.87],
    [1.08, 49.93], [1.38, 50.07], [1.6, 50.22], [1.57, 50.45], [1.61, 50.73], [1.58, 50.87], [1.86, 50.96], [2.37, 51.05], [2.55, 51.09],
  ];
  const CO = [
    [9.4, 43.0], [9.48, 42.8], [9.45, 42.7], [9.53, 42.3], [9.55, 42.1], [9.4, 41.85], [9.28, 41.6], [9.16, 41.39], [8.95, 41.5],
    [8.8, 41.7], [8.73, 41.92], [8.6, 42.05], [8.65, 42.25], [8.6, 42.38], [8.75, 42.57], [9.05, 42.66], [9.3, 42.68], [9.35, 42.85], [9.4, 43.0],
  ];
  // Étoiles : une par lieu de concert, lues dans la page (attribut data-ll="longitude,latitude"
  // des lignes de la section Scènes). Deux lignes au même endroit partagent la même étoile.
  // Chaque ligne reçoit en retour son data-star ; data-route ordonne la tournée en pointillés ;
  // les grandes scènes (.gig--major, en tête de liste) sont des étoiles « majeures », plus grandes.
  function venueStars() {
    const stars = [], route = [];
    let major = 0;
    document.querySelectorAll('[data-ll]').forEach(el => {
      const ll = el.dataset.ll.split(',').map(Number);
      if (ll.length !== 2 || ll.some(isNaN)) return;
      let k = stars.findIndex(p => Math.abs(p[0] - ll[0]) < 0.03 && Math.abs(p[1] - ll[1]) < 0.02);
      if (k < 0) { k = stars.length; stars.push(ll); }
      el.dataset.star = k;
      if (el.classList.contains('gig--major')) major = Math.max(major, k + 1);
      if (el.dataset.route) route[+el.dataset.route] = k;
    });
    return { stars, major, route: route.filter(k => k !== undefined) };
  }
  const KX = Math.cos((46.2 * Math.PI) / 180), SC = 1 / 4.98;
  const proj = p => [(p[0] - 2.4) * KX * SC, -(p[1] - 46.2) * SC];
  function inPoly(x, y, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function france(n) {
    const s = blank(n, 1.016), r = L.rng(53);
    const fr = FR.map(proj), co = CO.map(proj);
    let k = 0;
    const V = venueStars(), STARS = V.stars.slice(0, Math.min(V.stars.length, Math.floor(n * 0.25)));
    STARS.forEach(p => { const q = proj(p); s.x[k] = q[0]; s.y[k] = q[1]; s.c[k] = C.GOLD; s.f[k] = 1; k++; });
    s.stars = STARS.length;
    s.major = V.major;
    s.route = V.route.filter(i => i < s.stars);
    const out = along([{ pts: fr }, { pts: co }], Math.round((n - k) * 0.42), r, 0.006);
    out.forEach(p => { s.x[k] = p[0]; s.y[k] = p[1]; s.c[k] = pick(r, [C.CREAM, 5, C.TAUPE, 4, C.GOLD, 1]); k++; });
    let guard = 0;
    while (k < n && guard++ < n * 400) {
      const x = r() * 2 - 1, y = (r() * 2 - 1) * 0.985;
      if (inPoly(x, y, fr) || inPoly(x, y, co)) {
        s.x[k] = x; s.y[k] = y; s.f[k] = 2;
        s.c[k] = pick(r, [C.GREEN, 4, C.BLUE, 2, C.TAUPE, 3, C.CREAM, 1]);
        k++;
      }
    }
    return s;
  }

  /* ---------- Le feu de camp (« au coin du feu ») : forme animée ---------- */
  // Cinq langues de flamme : position, hauteur, largeur, phase
  const TX = [-0.37, -0.16, 0, 0.18, 0.38], TH = [0.52, 0.8, 0.95, 0.76, 0.48];
  const TW = [0.23, 0.32, 0.4, 0.31, 0.22], TP = [0, 1.7, 3.1, 4.6, 5.9];
  function fire(n) {
    const s = blank(n, 0.95), r = L.rng(67);
    s.sp = new Float32Array(n);
    s.lv = new Float32Array(n);
    s.tg = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      const q = r();
      if (q < 0.12) {                       // bûches croisées
        s.f[k] = 3;
        const t = r(), b = r() < 0.5;
        const ax = b ? -0.62 : -0.5, ay = b ? 0.98 : 0.84, bx = b ? 0.5 : 0.62, by = b ? 0.84 : 0.98;
        s.x[k] = ax + (bx - ax) * t + (r() - 0.5) * 0.02;
        s.y[k] = ay + (by - ay) * t + (r() - 0.5) * 0.07;
        s.c[k] = pick(r, [C.TAUPE, 5, C.COPPER, 2, C.CREAM, 1]);
      } else if (q < 0.22) {                // braises qui s'envolent
        s.f[k] = 4; s.x[k] = (r() - 0.5) * 2; s.y[k] = r(); s.sp[k] = 0.06 + r() * 0.08; s.c[k] = C.GOLD;
      } else {                              // flammes
        s.f[k] = 5;
        s.tg[k] = pick(r, [0, 1, 1, 2, 2, 3, 3, 2, 4, 1]);
        const u = r() * 2 - 1;
        s.x[k] = Math.sign(u) * Math.pow(Math.abs(u), 0.7); s.y[k] = r(); s.sp[k] = 0.32 + r() * 0.36; s.c[k] = C.GOLD;
      }
    }
    s.dyn = (k, t, o) => {
      const f = s.f[k];
      o.a = 1; o.snap = false;
      if (f === 3) { o.x = s.x[k]; o.y = s.y[k]; o.c = s.c[k]; return; }
      const v = (s.y[k] + t * s.sp[k]) % 1;
      if (v < s.lv[k]) o.snap = true;     // retour à la base : on téléporte (invisible)
      s.lv[k] = v;
      if (f === 4) {
        o.x = s.x[k] * (0.15 + v * 0.5) + Math.sin(t * 1.3 + k) * 0.08 * v;
        o.y = 0.2 - v * 1.25;
        o.c = v < 0.45 ? C.GOLD : v < 0.75 ? C.COPPER : C.RED;
        o.a = Math.min(1, v / 0.08) * (1 - v);
        return;
      }
      // Langue de flamme : large à la base, effilée en haut, qui ondule de plus en plus en montant
      const j = s.tg[k], h = TH[j];
      const w = TW[j] * Math.pow(1 - v, 1.15) * Math.min(1, (v + 0.06) / 0.18);
      const sway = Math.sin(t * 2.7 + TP[j] + v * 5) * 0.08 * v * h + Math.sin(t * 1.3 + TP[j]) * 0.025;
      o.x = TX[j] * (1 - v * 0.55) + s.x[k] * w + sway;
      o.y = 0.8 - v * h * 1.5;
      o.c = v < 0.16 ? C.CREAM : v < 0.42 ? C.GOLD : v < 0.72 ? C.COPPER : C.RED;
      o.a = (v > 0.75 ? Math.max(0, (1 - v) / 0.25) : 1) * Math.min(1, v / 0.05);
    };
    return s;
  }

  /* ---------- Le vinyle (discographie) : forme animée ---------- */
  // Il tourne dans le sens des aiguilles d'une montre, s'emballe quand on
  // défile vers le bas et recule quand on remonte. Reflets et bras restent fixes.
  function vinyl(n) {
    const s = blank(n, 1.12), r = L.rng(71);
    const CX = -0.12, R = 0.82; // centre et rayon du disque
    s.rot = new Uint8Array(n); s.pr = new Float32Array(n); s.pa = new Float32Array(n); s.al = new Float32Array(n);
    let k = 0;
    const cnt = q => Math.round(n * q);
    const add = (x, y, c, a, spin, f) => {
      if (k >= n) return;
      s.x[k] = x; s.y[k] = y; s.c[k] = c; s.al[k] = a; s.f[k] = f || 0;
      if (spin) { s.rot[k] = 1; s.pr[k] = Math.hypot(x - CX, y); s.pa[k] = Math.atan2(y, x - CX); }
      k++;
    };
    const ring = (cx, cy, rad, m, col, a, j, spin) => {
      for (let i = 0; i < m; i++) {
        const t = ((i + r()) / m) * TAU, rr = rad + (r() - 0.5) * j;
        add(cx + Math.cos(t) * rr, cy + Math.sin(t) * rr, pick(r, col), a, spin);
      }
    };
    const line = (pts, m, col, a, spin) => along([{ pts }], m, r, 0.004).forEach(p => add(p[0], p[1], pick(r, col), a, spin));
    // Couronne pleine entre r0 et r1 (en fraction du rayon), répartie à surface égale
    const disc = (r0, r1, m, col, a0, a1, spin, f, skip) => {
      for (let i = 0, g = 0; i < m && g < m * 30; g++) {
        const q = Math.sqrt(r0 * r0 + r() * (r1 * r1 - r0 * r0));
        if (skip && skip(q)) continue;
        const t = r() * TAU;
        add(CX + Math.cos(t) * q * R, Math.sin(t) * q * R, pick(r, col), a0 + r() * (a1 - a0), spin, f);
        i++;
      }
    };
    const GAPS = [0.52, 0.62, 0.71, 0.8, 0.88]; // les silences entre les plages
    const inGap = q => GAPS.some(g => Math.abs(q - g) < 0.012);
    const GROOVE = [C.TAUPE, 4, C.CREAM, 2, C.COPPER, 1];

    ring(CX, 0, R, cnt(0.075), [C.CREAM, 4, C.TAUPE, 3], 0.9, 0.008, true);       // tranche
    ring(CX, 0, R * 0.42, cnt(0.025), [C.TAUPE, 3, C.GOLD, 1], 0.6, 0.006, true);  // sillon de fin
    disc(0.43, 0.96, cnt(0.4), GROOVE, 0.16, 0.5, true, 4, inGap);                 // sillons
    // Étiquette : disque rouge, bague dorée, deux lignes de texte et le triangle
    const LR = R * 0.35, TY = LR * 0.45, TS = LR * 0.22;
    ring(CX, 0, LR, cnt(0.045), [C.GOLD, 4, C.CREAM, 1], 0.95, 0.006, true);
    disc(0.06, 0.33, cnt(0.11), [C.RED, 6, C.COPPER, 2], 0.42, 0.62, true, 0, null);
    line([[CX - LR * 0.55, -LR * 0.42], [CX + LR * 0.55, -LR * 0.42]], cnt(0.016), [C.CREAM, 1], 0.95, true);
    line([[CX - LR * 0.34, -LR * 0.2], [CX + LR * 0.34, -LR * 0.2]], cnt(0.01), [C.CREAM, 1], 0.8, true);
    line([[CX, TY - TS], [CX + TS * 0.87, TY + TS * 0.5], [CX - TS * 0.87, TY + TS * 0.5], [CX, TY - TS]], cnt(0.016), [C.GOLD, 1], 0.95, true);
    ring(CX, 0, R * 0.035, cnt(0.01), [C.CREAM, 1], 0.95, 0.002, true);            // trou central
    // Reflets de lumière : ils ne tournent pas avec le disque
    const sheen = (a0, a1, m) => {
      for (let i = 0; i < m; i++) {
        const u = r(), t = a0 + (a1 - a0) * u, q = 0.45 + r() * 0.49, w = 1 - Math.abs(u - 0.5) * 2;
        add(CX + Math.cos(t) * q * R, Math.sin(t) * q * R, pick(r, [C.CREAM, 3, C.TAUPE, 1]), 0.1 + 0.62 * w * w, false, 4);
      }
    };
    sheen(-2.5, -1.85, cnt(0.04));
    sheen(0.64, 1.29, cnt(0.04));
    // Bras de lecture : pivot, contrepoids, bras et tête posée dans les sillons
    ring(0.83, -0.64, 0.075, cnt(0.03), [C.GOLD, 3, C.COPPER, 1], 0.95, 0.006, false);
    ring(0.83, -0.64, 0.03, cnt(0.012), [C.CREAM, 1], 0.9, 0.004, false);
    line([[0.79, -0.85], [0.87, -0.85], [0.87, -0.76], [0.79, -0.76], [0.79, -0.85]], cnt(0.018), [C.TAUPE, 2, C.CREAM, 1], 0.85, false);
    line([[0.83, -0.76], [0.79, 0.12], [0.47, 0.37]], cnt(0.06), [C.CREAM, 3, C.TAUPE, 2], 0.9, false);
    line([[0.44, 0.32], [0.54, 0.4], [0.5, 0.45], [0.4, 0.37], [0.44, 0.32]], cnt(0.02), [C.CREAM, 2, C.GOLD, 1], 0.95, false);
    disc(0.43, 0.96, n - k, GROOVE, 0.16, 0.45, true, 4, inGap);                   // le reste : encore des sillons
    while (k < n) add(CX + R, 0, C.CREAM, 0.9, true);

    s.th = 0; s.w = 0.45; s.tt = -1;
    s.dyn = (k, t, o) => {
      if (t !== s.tt) { // une fois par image
        const dt = s.tt < 0 ? 0 : L.clamp(t - s.tt, 0, 0.1);
        s.tt = t;
        const want = 0.45 + L.clamp((L.state.velocity || 0) * 0.004, -5, 5);
        s.w += (want - s.w) * (1 - Math.exp(-3 * dt));
        s.th += s.w * dt;
      }
      o.c = s.c[k]; o.a = s.al[k]; o.snap = false;
      if (s.rot[k]) {
        const a = s.pa[k] + s.th;
        o.x = CX + Math.cos(a) * s.pr[k]; o.y = Math.sin(a) * s.pr[k];
      } else { o.x = s.x[k]; o.y = s.y[k]; }
    };
    return s;
  }

  /* ---------- Le galion de Caribbean Bay : forme animée ---------- */
  // Il roule sur la houle, le pavillon claque au vent, les mouettes battent des ailes.
  function ship(n) {
    const s = blank(n, 1), r = L.rng(83);
    s.g = new Uint8Array(n); s.al = new Float32Array(n); s.ph = new Float32Array(n);
    let k = 0;
    const cnt = q => Math.round(n * q);
    const add = (x, y, c, a, g, ph) => {
      if (k >= n) return;
      s.x[k] = x; s.y[k] = y; s.c[k] = c; s.al[k] = a; s.g[k] = g; s.ph[k] = ph || 0;
      k++;
    };
    const loop = p => p.concat([p[0]]);
    // Groupes : 0 navire, 1 houle, 2 pavillon, 3 mouettes, 4 soleil
    const P = [];
    const path = (pts, g, col, w, a, j, ph) => P.push({ pts, g, col, w, a, j, ph });
    const MZ = -0.44, MM = -0.06, MF = 0.33, WL = 0.34; // mâts et ligne de flottaison
    const HULL = [[-0.72, -0.04], [-0.48, -0.04], [-0.46, 0.08], [0.36, 0.08], [0.4, 0.02], [0.66, 0.02], [0.63, 0.12],
      [0.55, 0.24], [0.43, 0.33], [-0.5, 0.35], [-0.63, 0.25], [-0.7, 0.1]];
    // Voile carrée gonflée par le vent : haut droit, bas bombé
    const sail = (cx, hw0, y0, hw1, y1, b) => {
      const p = [[cx - hw0, y0], [cx + hw0, y0], [cx + hw1, y1]];
      for (let i = 1; i < 14; i++) { const u = i / 14; p.push([cx + hw1 - 2 * hw1 * u, y1 + Math.sin(u * Math.PI) * b]); }
      p.push([cx - hw1, y1], [cx - hw0, y0]);
      return p;
    };
    const SAILS = [
      sail(MM, 0.17, -0.8, 0.2, -0.53, 0.05), sail(MM, 0.21, -0.47, 0.25, -0.1, 0.06),
      sail(MF, 0.13, -0.66, 0.15, -0.44, 0.04), sail(MF, 0.15, -0.38, 0.18, -0.08, 0.05),
      [[MZ, -0.6], [MZ, -0.08], [MZ - 0.29, -0.08], [MZ, -0.6]],               // voile latine
      [[MF + 0.04, -0.7], [0.92, -0.12], [MF + 0.2, -0.05], [MF + 0.04, -0.7]], // foc
    ];
    const WOOD = [C.TAUPE, 4, C.COPPER, 3, C.CREAM, 1], ROPE = [C.TAUPE, 1];
    path(loop(HULL), 0, [C.TAUPE, 4, C.COPPER, 3, C.CREAM, 2], 1.2, 0.95, 1);
    path([[-0.62, 0.19], [0.57, 0.19]], 0, [C.COPPER, 3, C.TAUPE, 2], 0.6, 0.7, 0.6);
    for (let i = 0; i < 6; i++) { // sabords
      const x = -0.4 + i * 0.15, y = 0.265, h = 0.026;
      path(loop([[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]]), 0, [C.GOLD, 3, C.COPPER, 1], 1.1, 0.95, 0.4);
    }
    path([[MZ, -0.04], [MZ, -0.62]], 0, WOOD, 0.7, 0.85, 0.5);
    path([[MM, 0.08], [MM, -0.92]], 0, WOOD, 0.7, 0.85, 0.5);
    path([[MF, 0.08], [MF, -0.74]], 0, WOOD, 0.7, 0.85, 0.5);
    path([[0.64, 0.03], [0.95, -0.13]], 0, WOOD, 0.8, 0.85, 0.5); // beaupré
    SAILS.forEach((p, i) => path(p, 0, [C.CREAM, 5, C.TAUPE, 1], 1, i === 5 ? 0.72 : 0.95, 0.8));
    path([[MM, -0.88], [-0.71, -0.05]], 0, ROPE, 0.3, 0.42, 0.3); // haubans et étais
    path([[MM, -0.88], [MF, -0.72]], 0, ROPE, 0.3, 0.42, 0.3);
    path([[MZ, -0.6], [MM, -0.84]], 0, ROPE, 0.3, 0.42, 0.3);
    // Pavillon pirate : deux tibias croisés
    path(loop([[MM, -0.92], [MM + 0.21, -0.92], [MM + 0.21, -0.8], [MM, -0.8]]), 2, [C.RED, 1], 0.9, 0.95, 0.4);
    path([[MM + 0.06, -0.895], [MM + 0.15, -0.825]], 2, [C.CREAM, 1], 0.5, 0.95, 0.3);
    path([[MM + 0.06, -0.825], [MM + 0.15, -0.895]], 2, [C.CREAM, 1], 0.5, 0.95, 0.3);
    // Soleil et mouettes
    path(arc(-0.72, -0.7, 0.13), 4, [C.GOLD, 4, C.COPPER, 2], 0.9, 0.9, 0.5);
    const bird = (x, y, w) => path([[x - w, y - w * 0.3], [x - w * 0.45, y - w * 0.55], [x, y], [x + w * 0.45, y - w * 0.55], [x + w, y - w * 0.3]],
      3, [C.CREAM, 1], 0.55, 0.85, 0.2, x);
    bird(0.6, -0.8, 0.05);
    bird(0.76, -0.71, 0.035);

    along(P, cnt(0.5), r, 0.006).forEach(([x, y, pi]) => { const p = P[pi]; add(x, y, pick(r, p.col), p.a, p.g, p.ph); });
    // Toile, coque et soleil : remplissage discret
    const fillPoly = (polys, m, col, a, g) => {
      for (let i = 0, guard = 0; i < m && guard < m * 400; guard++) {
        const x = r() * 2 - 1, y = r() * 2 - 1;
        if (polys.some(p => inPoly(x, y, p))) { add(x, y, pick(r, col), a, g); i++; }
      }
    };
    fillPoly(SAILS, cnt(0.14), [C.CREAM, 3, C.TAUPE, 2], 0.3, 0);
    fillPoly([HULL], cnt(0.05), [C.COPPER, 3, C.TAUPE, 2], 0.26, 0);
    fillPoly([arc(-0.72, -0.7, 0.12)], cnt(0.025), [C.GOLD, 3, C.COPPER, 2], 0.3, 4);
    // La houle : quatre lignes en tirets, plus denses près de la coque
    const WY = [0.36, 0.5, 0.63, 0.76];
    const WC = [[C.BLUE, 3, C.CREAM, 2, C.GREEN, 1], [C.BLUE, 3, C.GREEN, 2], [C.GREEN, 3, C.BLUE, 2], [C.GREEN, 2, C.BLUE, 2, C.TAUPE, 1]];
    for (let guard = 0; k < n && guard < n * 60; guard++) {
      const i = Math.min(3, Math.floor(Math.pow(r(), 1.25) * 4)), x = r() * 1.96 - 0.98;
      if (Math.sin(x * (4.6 + i * 1.3) + i * 2.1) > 0.45) continue;
      add(x, WY[i] + (r() - 0.5) * 0.012, pick(r, WC[i]), 0.9 - i * 0.15, 1, i);
    }
    while (k < n) add(r() * 1.96 - 0.98, WY[0], C.BLUE, 0.6, 1, 0);

    const WK = [7, 5.6, 4.6, 3.8], WS = [1.3, 1, 0.8, 0.6], WA = [0.022, 0.02, 0.017, 0.014];
    s.tt = -1; s.ca = 1; s.sa = 0; s.bob = 0;
    s.dyn = (k, t, o) => {
      if (t !== s.tt) { // une fois par image : roulis et pilonnement
        s.tt = t;
        const a = Math.sin(t * 0.8) * 0.045;
        s.ca = Math.cos(a); s.sa = Math.sin(a);
        s.bob = Math.sin(t * 1.05 + 0.6) * 0.014;
      }
      const g = s.g[k];
      let x = s.x[k], y = s.y[k];
      o.c = s.c[k]; o.a = s.al[k]; o.snap = false;
      if (g === 1) { const i = s.ph[k]; o.x = x; o.y = y + Math.sin(x * WK[i] - t * WS[i] + i * 1.7) * WA[i]; return; }
      if (g === 3) { o.x = x; o.y = y + Math.sin(t * 6 + s.ph[k] * 9) * Math.abs(x - s.ph[k]) * 0.5; return; }
      if (g === 4) { o.x = x; o.y = y; return; }
      if (g === 2) y += Math.sin(x * 28 - t * 6) * 0.014 * L.clamp((x - MM) / 0.21, 0, 1);
      const dy = y - WL;
      o.x = x * s.ca - dy * s.sa;
      o.y = WL + x * s.sa + dy * s.ca + s.bob;
    };
    return s;
  }

  /* ---------- La ville de Dirty Old Town : forme animée ---------- */
  // Maisons de brique, usine et gazomètre ; les cheminées fument, la lune
  // et les fenêtres allumées se reflètent dans le canal.
  function town(n) {
    const s = blank(n, 1), r = L.rng(97);
    s.g = new Uint8Array(n); s.al = new Float32Array(n); s.sp = new Float32Array(n);
    s.src = new Uint8Array(n); s.lv = new Float32Array(n);
    let k = 0;
    const cnt = q => Math.round(n * q);
    // Groupes : 0 fixe, 5 fumée, 6 eau, 7 reflets
    const add = (x, y, c, a, g) => {
      if (k >= n) return -1;
      s.x[k] = x; s.y[k] = y; s.c[k] = c; s.al[k] = a; s.g[k] = g || 0;
      return k++;
    };
    const loop = p => p.concat([p[0]]);
    const GY = 0.56, P = [], LIT = [], SMOKE = [];
    const path = (pts, col, w, a, j) => P.push({ pts, col, w, a, j });
    const BRICK = [C.TAUPE, 4, C.CREAM, 2, C.COPPER, 1];
    // Les maisons : gauche, droite, haut du mur, faîte, cheminée
    const HOUSES = [
      [-0.96, -0.72, 0.26, 0.12, -0.79], [-0.72, -0.46, 0.22, 0.06, null], [-0.46, -0.2, 0.1, -0.08, -0.27],
      [-0.2, 0.04, 0.18, 0.02, null], [0.04, 0.3, 0.06, -0.12, 0.11], [0.76, 0.97, 0.24, 0.12, 0.83],
    ];
    const roofOf = (h, x) => h[3] + (h[2] - h[3]) * Math.abs(x - (h[0] + h[1]) / 2) / ((h[1] - h[0]) / 2);
    const roofAt = x => { const h = HOUSES.find(q => x >= q[0] && x <= q[1]); return h ? roofOf(h, x) : GY; };
    const win = (wx, wy, hw, hh, pLit) => {
      const lit = r() < pLit;
      path(loop([[wx - hw, wy - hh], [wx + hw, wy - hh], [wx + hw, wy + hh], [wx - hw, wy + hh]]),
        lit ? [C.GOLD, 3, C.COPPER, 1] : [C.TAUPE, 1], 0.7, lit ? 0.95 : 0.45, 0.3);
      if (lit) LIT.push([wx, wy, hw, hh]);
    };
    HOUSES.forEach(h => {
      const [x0, x1, wt, pk, ch] = h, xm = (x0 + x1) / 2;
      path([[x0, GY], [x0, wt]], BRICK, 0.5, 0.8, 0.5);   // murs mitoyens : deux demi-traits
      path([[x1, wt], [x1, GY]], BRICK, 0.5, 0.8, 0.5);
      path([[x0 - 0.015, wt + 0.01], [xm, pk], [x1 + 0.015, wt + 0.01]], [C.CREAM, 3, C.TAUPE, 2], 1.1, 0.95, 0.6);
      if (ch != null) {
        const top = roofOf(h, ch) - 0.09;
        path([[ch - 0.022, roofOf(h, ch - 0.022)], [ch - 0.022, top], [ch + 0.022, top], [ch + 0.022, roofOf(h, ch + 0.022)]],
          [C.COPPER, 3, C.RED, 2, C.TAUPE, 1], 0.9, 0.9, 0.4);
        SMOKE.push({ x: ch, y: top - 0.01, rise: 0.2, drift: 0.12, spread: 0.045, w: 1 });
      }
      for (let wy = wt + 0.1; wy + 0.034 < GY - 0.03; wy += 0.14) {
        win(x0 + (x1 - x0) * 0.28, wy, 0.026, 0.034, 0.42);
        win(x0 + (x1 - x0) * 0.72, wy, 0.026, 0.034, 0.42);
      }
    });
    // L'usine : toit en dents de scie, hautes fenêtres et grande cheminée
    path([[0.32, GY], [0.32, 0.06], [0.46, 0.2], [0.46, 0.06], [0.6, 0.2], [0.6, 0.06], [0.74, 0.2], [0.74, GY]], [C.TAUPE, 3, C.CREAM, 2], 1, 0.9, 0.6);
    [0.39, 0.53, 0.67].forEach(wx => win(wx, 0.38, 0.03, 0.075, 0.6));
    path([[0.618, 0.08], [0.632, -0.6], [0.688, -0.6], [0.702, 0.16]], [C.COPPER, 3, C.RED, 2, C.TAUPE, 1], 1, 0.92, 0.4);
    path([[0.629, -0.55], [0.691, -0.55]], [C.GOLD, 1], 0.6, 0.9, 0.3);
    path([[0.627, -0.5], [0.693, -0.5]], [C.GOLD, 1], 0.6, 0.9, 0.3);
    SMOKE.push({ x: 0.66, y: -0.62, rise: 0.28, drift: 0.24, spread: 0.07, w: 3 });
    // Le gazomètre, en arrière-plan : montants, ceintures, croisillons et dôme
    const GA = [C.TAUPE, 3, C.CREAM, 1], POSTS = [-0.9, -0.77, -0.63, -0.5];
    POSTS.forEach(x => path([[x, roofAt(x) - 0.02], [x, -0.36]], GA, 0.45, 0.5, 0.3));
    path([[-0.9, -0.36], [-0.5, -0.36]], GA, 0.45, 0.5, 0.3);
    path([[-0.9, -0.18], [-0.5, -0.18]], GA, 0.35, 0.45, 0.3);
    for (let i = 0; i < 3; i++) {
      path([[POSTS[i], -0.36], [POSTS[i + 1], -0.18]], GA, 0.25, 0.38, 0.3);
      path([[POSTS[i], -0.18], [POSTS[i + 1], -0.36]], GA, 0.25, 0.38, 0.3);
    }
    const dome = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16; dome.push([-0.88 + 0.36 * u, -0.24 - Math.sin(u * Math.PI) * 0.06]); }
    path(dome, GA, 0.5, 0.55, 0.3);
    // La lune (un croissant)
    const MX = -0.56, MY = -0.7, MR = 0.12, IX = MX + 0.055, IY = MY - 0.03, IR = 0.1;
    const keep = (pts, ok) => {
      const out = [];
      let cur = [];
      pts.forEach(p => { if (ok(p)) cur.push(p); else if (cur.length) { out.push(cur); cur = []; } });
      if (cur.length) out.push(cur);
      return out.filter(q => q.length > 1);
    };
    keep(arc(MX, MY, MR), p => Math.hypot(p[0] - IX, p[1] - IY) > IR).forEach(q => path(q, [C.GOLD, 3, C.CREAM, 2], 1, 0.95, 0.4));
    keep(arc(IX, IY, IR), p => Math.hypot(p[0] - MX, p[1] - MY) < MR).forEach(q => path(q, [C.GOLD, 2, C.CREAM, 1], 0.8, 0.85, 0.4));
    // Le quai
    path([[-0.98, GY], [0.98, GY]], [C.CREAM, 2, C.TAUPE, 2], 0.8, 0.8, 0.4);

    along(P, cnt(0.5), r, 0.005).forEach(([x, y, pi]) => add(x, y, pick(r, P[pi].col), P[pi].a, 0));
    // Fenêtres allumées et croissant : remplissage discret
    for (let i = 0, m = cnt(0.04); i < m && LIT.length; i++) {
      const w = LIT[i % LIT.length];
      add(w[0] + (r() * 2 - 1) * w[2] * 0.8, w[1] + (r() * 2 - 1) * w[3] * 0.8, pick(r, [C.GOLD, 3, C.COPPER, 1]), 0.6, 0);
    }
    for (let i = 0, m = cnt(0.03), guard = 0; i < m && guard < m * 200; guard++) {
      const x = MX + (r() * 2 - 1) * MR, y = MY + (r() * 2 - 1) * MR;
      if (Math.hypot(x - MX, y - MY) < MR && Math.hypot(x - IX, y - IY) > IR) { add(x, y, pick(r, [C.GOLD, 2, C.CREAM, 1]), 0.35, 0); i++; }
    }
    // Fumées : la grande cheminée de l'usine souffle plus que les maisons
    const wsum = SMOKE.reduce((a, q) => a + q.w, 0);
    for (let i = 0, m = cnt(0.2); i < m; i++) {
      let u = r() * wsum, j = 0;
      while (j < SMOKE.length - 1 && (u -= SMOKE[j].w) > 0) j++;
      const id = add(r() * 2 - 1, r(), C.CREAM, 0.7, 5);
      if (id < 0) break;
      s.src[id] = j; s.sp[id] = 0.05 + r() * 0.06;
    }
    // Le canal : reflets des fenêtres et de la lune, puis lignes d'eau
    const REF = LIT.concat([[MX, 0, 0.05, 0, 1]]);
    for (let i = 0, m = cnt(0.1); i < m; i++) {
      const w = REF[i % REF.length], moon = !!w[4], d = Math.pow(r(), 1.4) * 0.3;
      add(w[0] + (r() - 0.5) * (moon ? 0.08 : 0.04), GY + 0.04 + d,
        moon ? pick(r, [C.CREAM, 2, C.GOLD, 1]) : pick(r, [C.GOLD, 3, C.COPPER, 2]), 0.75 * (1 - d / 0.32), 7);
    }
    const CY = [0.63, 0.7, 0.77, 0.84, 0.91];
    for (let guard = 0; k < n && guard < n * 60; guard++) {
      const i = Math.floor(r() * CY.length), x = r() * 1.94 - 0.97;
      if (Math.sin(x * (5.2 + i * 1.7) + i * 1.3) > 0.35) continue;
      add(x, CY[i] + (r() - 0.5) * 0.01, pick(r, [C.BLUE, 3, C.GREEN, 2, C.TAUPE, 1]), 0.5 - i * 0.06, 6);
    }
    while (k < n) add(r() * 1.9 - 0.95, CY[0], C.BLUE, 0.4, 6);

    s.dyn = (k, t, o) => {
      const g = s.g[k];
      o.c = s.c[k]; o.a = s.al[k]; o.snap = false;
      if (g === 0) { o.x = s.x[k]; o.y = s.y[k]; return; }
      if (g === 5) { // la fumée monte, s'élargit, dérive avec le vent et s'efface
        const v = (s.y[k] + t * s.sp[k]) % 1, S = SMOKE[s.src[k]];
        if (v < s.lv[k]) o.snap = true; // retour à la cheminée : on téléporte (invisible)
        s.lv[k] = v;
        o.x = S.x + v * S.drift + s.x[k] * S.spread * (0.2 + v * 1.6) + Math.sin(t * 0.7 + k * 0.37) * 0.03 * v;
        o.y = S.y - v * S.rise - Math.sin(v * 3) * 0.015;
        o.c = v < 0.3 ? C.CREAM : C.TAUPE;
        o.a = Math.min(1, v / 0.07) * Math.pow(1 - v, 1.4) * 0.8;
        return;
      }
      // L'eau ondule, les reflets tremblent et scintillent
      const y = s.y[k], ref = g === 7;
      o.x = s.x[k] + Math.sin(t * 1.1 + y * 38 + (ref ? 0 : s.x[k] * 3)) * (ref ? 0.012 : 0.008);
      o.y = y;
      o.a *= 0.62 + 0.38 * Math.sin(t * 2.2 + k * 1.7);
    };
    return s;
  }

  /* =========================================================
     Formes des pages intérieures
     ========================================================= */
  const loopOf = p => p.concat([p[0]]);
  const boxOf = (x0, y0, x1, y1) => loopOf([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  // Arc d'ellipse (angles en radians, y vers le bas)
  const ell = (cx, cy, rx, ry, a0 = 0, a1 = TAU, seg = 48) => {
    const p = [];
    for (let i = 0; i <= seg; i++) { const a = a0 + ((a1 - a0) * i) / seg; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
    return p;
  };

  /* ---------- Le calendrier (page Calendrier) : forme animée ----------
     Une page de calendrier mural : deux anneaux, le bandeau du mois, la grille des jours.
     Les dates de concert (le triangle de Lockins) s'allument à tour de rôle ;
     un trait de stylo rouge entoure la prochaine, s'efface, puis recommence. */
  function calendar(n) {
    const s = blank(n, 1.06), r = L.rng(101);
    s.g = new Uint8Array(n); s.al = new Float32Array(n); s.u = new Float32Array(n);
    let k = 0;
    const cnt = q => Math.round(n * q);
    const add = (x, y, c, a, g, u) => {
      if (k >= n) return;
      s.x[k] = x; s.y[k] = y; s.c[k] = c; s.al[k] = a; s.g[k] = g || 0; s.u[k] = u || 0;
      k++;
    };
    const X0 = -0.84, X1 = 0.84, Y0 = -0.7, Y1 = 0.86, HB = -0.33, RAD = 0.07;
    const GX0 = -0.74, GX1 = 0.74, GY0 = -0.18, GY1 = 0.78, CW = (GX1 - GX0) / 7, CH = (GY1 - GY0) / 5;
    const cell = c => [GX0 + CW * ((c % 7) + 0.5), GY0 + CH * (Math.floor(c / 7) + 0.5)];
    const P = [];
    const path = (pts, col, w, a, j, g, u) => P.push({ pts, col, w, a, j, g: g || 0, u: u || 0 });
    // La page, aux coins arrondis
    const page = [];
    [[X1 - RAD, Y0 + RAD, -Math.PI / 2], [X1 - RAD, Y1 - RAD, 0], [X0 + RAD, Y1 - RAD, Math.PI / 2], [X0 + RAD, Y0 + RAD, Math.PI]]
      .forEach(([cx, cy, a0]) => { for (let i = 0; i <= 8; i++) { const a = a0 + (i / 8) * (Math.PI / 2); page.push([cx + Math.cos(a) * RAD, cy + Math.sin(a) * RAD]); } });
    path(loopOf(page), [C.CREAM, 4, C.TAUPE, 2], 1.2, 0.95, 0.6);
    // Le bandeau du mois : le nom du mois, l'année
    path([[X0, HB], [X1, HB]], [C.GOLD, 3, C.COPPER, 1], 1, 0.9, 0.5);
    path([[-0.3, -0.535], [0.3, -0.535]], [C.CREAM, 1], 1.4, 0.95, 0.4);
    path([[-0.3, -0.505], [0.3, -0.505]], [C.CREAM, 1], 1.4, 0.95, 0.4);
    path([[-0.13, -0.42], [0.13, -0.42]], [C.GOLD, 2, C.CREAM, 1], 1.2, 0.85, 0.4);
    // Les anneaux de reliure et leurs trous
    [-0.46, 0.46].forEach(xr => {
      path(ell(xr, Y0 - 0.02, 0.045, 0.1), [C.GOLD, 3, C.CREAM, 2], 1.2, 0.95, 0.4);
      path(arc(xr, Y0 + 0.075, 0.022), [C.TAUPE, 2, C.CREAM, 1], 1, 0.8, 0.3);
    });
    // Les jours de la semaine, puis la grille
    for (let i = 0; i < 7; i++) { const cx = GX0 + CW * (i + 0.5); path([[cx - 0.04, -0.25], [cx + 0.04, -0.25]], [C.TAUPE, 2, C.GOLD, 1], 1, 0.75, 0.3); }
    for (let i = 0; i <= 7; i++) path([[GX0 + CW * i, GY0], [GX0 + CW * i, GY1]], [C.TAUPE, 3, C.CREAM, 1], 0.45, 0.32, 0.3);
    for (let j = 0; j <= 5; j++) path([[GX0, GY0 + CH * j], [GX1, GY0 + CH * j]], [C.TAUPE, 3, C.CREAM, 1], 0.45, 0.32, 0.3);
    // Un petit trait par jour (le numéro), le mois commence un jeudi
    const FIRST = 3, DAYS = 31, GIGS = [8, 13, 19, 24, 31], PEN = 13;
    for (let c = FIRST; c < FIRST + DAYS; c++) {
      const [cx, cy] = cell(c), w = c - FIRST + 1 >= 10 ? 0.05 : 0.026;
      path([[cx - CW * 0.36, cy - CH * 0.3], [cx - CW * 0.36 + w, cy - CH * 0.3]], [C.CREAM, 2, C.TAUPE, 2], 1, 0.7, 0.2);
    }
    // Les dates de concert : le triangle de Lockins
    const TS = 0.055;
    const triOf = c => { const [cx, cy0] = cell(c), cy = cy0 + 0.02; return [[cx, cy - TS], [cx + TS * 0.87, cy + TS * 0.5], [cx - TS * 0.87, cy + TS * 0.5]]; };
    GIGS.forEach((c, gi) => path(loopOf(triOf(c)), [C.GOLD, 4, C.CREAM, 1], 1.8, 1, 0.3, 1, gi));
    along(P, cnt(0.6), r, 0.005).forEach(([x, y, pi]) => { const p = P[pi]; add(x, y, pick(r, p.col), p.a, p.g, p.u); });
    // Le trait de stylo, tracé à main levée autour de la prochaine date (u : avancement du trait)
    const [pcx, pcy] = cell(PEN);
    for (let i = 0, m = cnt(0.07); i < m; i++) {
      const u = (i + r()) / m, a = -2.2 + u * (TAU + 0.5), wob = 1 + Math.sin(u * 9) * 0.04 + u * 0.06, j = (r() - 0.5) * 0.008;
      add(pcx + Math.cos(a) * (CW * 0.62 * wob + j), pcy + Math.sin(a) * (CH * 0.6 * wob + j), pick(r, [C.RED, 5, C.COPPER, 1]), 0.95, 2, u);
    }
    // Remplissages discrets : les triangles, le bandeau, la page
    for (let i = 0, m = cnt(0.05); i < m; i++) {
      const gi = i % GIGS.length, T = triOf(GIGS[gi]);
      let a = r(), b = r();
      if (a + b > 1) { a = 1 - a; b = 1 - b; }
      add(T[0][0] + a * (T[1][0] - T[0][0]) + b * (T[2][0] - T[0][0]), T[0][1] + a * (T[1][1] - T[0][1]) + b * (T[2][1] - T[0][1]),
        pick(r, [C.GOLD, 3, C.COPPER, 1]), 0.5, 1, gi);
    }
    for (let i = 0, m = cnt(0.08); i < m; i++) {
      add(X0 + 0.03 + r() * (X1 - X0 - 0.06), Y0 + 0.03 + r() * (HB - Y0 - 0.05), pick(r, [C.RED, 4, C.COPPER, 2, C.GOLD, 1]), 0.28, 0);
    }
    while (k < n) add(X0 + 0.03 + r() * (X1 - X0 - 0.06), HB + 0.02 + r() * (Y1 - HB - 0.05), pick(r, [C.CREAM, 2, C.TAUPE, 3]), 0.13, 0);

    s.dyn = (k, t, o) => {
      o.x = s.x[k]; o.y = s.y[k]; o.c = s.c[k]; o.snap = false;
      const g = s.g[k];
      if (g === 1) { // les dates s'allument à tour de rôle
        const w = 0.5 + 0.5 * Math.sin(t * 1.5 - s.u[k] * 1.25);
        o.a = s.al[k] * (0.4 + 0.6 * w * w);
        return;
      }
      if (g === 2) { // le stylo entoure la date, le trait reste, s'efface, et on recommence
        const T = t % 8, p = L.clamp((T - 0.8) / 1.6, 0, 1), f = T > 7.2 ? Math.max(0, (8 - T) / 0.8) : 1;
        o.a = s.u[k] <= p ? s.al[k] * f : 0;
        return;
      }
      o.a = s.al[k];
    };
    return fit(s, 0.95);
  }

  /* ---------- La barre à roue (page Le groupe) ----------
     « À la barre » : la roue du gouvernail, huit poignées tournées, un moyeu cerclé
     de laiton ; la poignée du haut porte un tressage rouge. Elle tourne au fil du défilement. */
  function helm(n) {
    const s = blank(n, 1), r = L.rng(107), P = [];
    const path = (pts, col, w) => P.push({ pts, col, w: w || 1 });
    const WOOD = [C.TAUPE, 4, C.COPPER, 3, C.CREAM, 1], BRASS = [C.GOLD, 5, C.CREAM, 1, C.COPPER, 1];
    const R1 = 0.6, R2 = 0.53, HUB = 0.17;
    path(arc(0, 0, R1), WOOD, 1.1);
    path(arc(0, 0, R2), WOOD, 1.1);
    path(arc(0, 0, HUB), BRASS, 1.2);
    path(arc(0, 0, 0.11), BRASS, 1);
    path(arc(0, 0, 0.04), [C.GOLD, 1], 1);
    const PROF = [[R1, 0.022], [0.66, 0.03], [0.7, 0.046], [0.75, 0.03], [0.8, 0.05], [0.88, 0.052], [0.94, 0.036], [0.975, 0]];
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
      const at = (rad, off) => [ca * rad - sa * off, sa * rad + ca * off];
      path([at(HUB, -0.022), at(R2, -0.022)], WOOD, 0.8);           // le rayon : deux traits parallèles
      path([at(HUB, 0.022), at(R2, 0.022)], WOOD, 0.8);
      path(PROF.map(q => at(q[0], q[1])), i ? WOOD : BRASS, 1.1);    // la poignée tournée
      path(PROF.map(q => at(q[0], -q[1])), i ? WOOD : BRASS, 1.1);
      path(arc(ca * (R1 + R2) / 2, sa * (R1 + R2) / 2, 0.022), BRASS, 0.9); // rivet
    }
    for (let i = 0; i < 4; i++) { const y = -(0.7 + i * 0.05); path([[-0.045, y], [0.045, y - 0.025]], [C.RED, 1], 0.9); }
    const nOut = Math.round(n * 0.82), pts = along(P, nOut, r, 0.008);
    for (let k = nOut; k < n; k++) { // remplissage discret : la jante et le moyeu
      const rim = r() < 0.7, rad = rim ? R2 + r() * (R1 - R2) : 0.04 + r() * 0.07, a = r() * TAU;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad, -1]);
    }
    for (let k = 0; k < n; k++) {
      const [x, y, pi] = pts[k];
      s.x[k] = x; s.y[k] = y;
      if (pi < 0) { s.f[k] = 2; s.c[k] = pick(r, [C.COPPER, 3, C.TAUPE, 3, C.GOLD, 1]); } else s.c[k] = pick(r, P[pi].col);
    }
    return fit(s, 0.94);
  }

  /* ---------- La bobine de film (page Photos/Vidéos) : forme animée ----------
     Une bobine qui tourne et sa pellicule qui se déroule vers la droite :
     des photos (montagne et soleil) et des vidéos (triangle de lecture), image après image. */
  function reel(n) {
    const s = blank(n, 1.12), r = L.rng(113);
    s.g = new Uint8Array(n); s.al = new Float32Array(n); s.pr = new Float32Array(n); s.pa = new Float32Array(n);
    s.u = new Float32Array(n); s.wr = new Int32Array(n);
    let k = 0;
    const cnt = q => Math.round(n * q);
    const CX = -0.44, CY = -0.24, R = 0.56, V = 0.06, SPIN = -V / R;
    // Groupes : 0 fixe, 1 bobine (tourne), 2 pellicule (défile : u = abscisse, pr = écart au centre)
    const add = (x, y, c, a, g) => {
      if (k >= n) return -1;
      s.x[k] = x; s.y[k] = y; s.c[k] = c; s.al[k] = a; s.g[k] = g;
      if (g === 1) { s.pr[k] = Math.hypot(x - CX, y - CY); s.pa[k] = Math.atan2(y - CY, x - CX); }
      return k++;
    };
    // La bobine : jantes, moyeu, cinq fenêtres
    const RP = [], HOLES = [];
    const rp = (pts, col, w, a) => RP.push({ pts, col, w, a });
    rp(arc(CX, CY, R), [C.CREAM, 3, C.TAUPE, 2], 1.1, 0.95);
    rp(arc(CX, CY, R * 0.94), [C.TAUPE, 3, C.CREAM, 1], 0.7, 0.6);
    rp(arc(CX, CY, R * 0.2), [C.GOLD, 3, C.CREAM, 1], 1.2, 0.95);
    rp(arc(CX, CY, R * 0.08), [C.GOLD, 1], 1, 0.95);
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5 - Math.PI / 2, hx = CX + Math.cos(a) * R * 0.57, hy = CY + Math.sin(a) * R * 0.57;
      HOLES.push([hx, hy]);
      rp(arc(hx, hy, R * 0.21), [C.CREAM, 2, C.GOLD, 2, C.TAUPE, 1], 1, 0.9);
    }
    along(RP, cnt(0.36), r, 0.006).forEach(([x, y, pi]) => add(x, y, pick(r, RP[pi].col), RP[pi].a, 1));
    for (let i = 0, m = cnt(0.12), guard = 0; i < m && guard < m * 60; guard++) { // la tôle, autour des fenêtres
      const q = Math.sqrt(0.0484 + r() * (0.8464 - 0.0484)) * R, a = r() * TAU, x = CX + Math.cos(a) * q, y = CY + Math.sin(a) * q;
      if (HOLES.some(h => Math.hypot(x - h[0], y - h[1]) < R * 0.24)) continue;
      add(x, y, pick(r, [C.TAUPE, 3, C.CREAM, 1, C.GOLD, 1]), 0.3, 1);
      i++;
    }
    // La pellicule : une courbe qui part du bas de la bobine, échantillonnée à pas constant
    const B = [[CX + 0.02, CY + R * 0.97], [0, 0.33], [0.3, -0.12], [0.97, 0.05]];
    const bz = t => { const u = 1 - t; return [0, 1].map(d => u * u * u * B[0][d] + 3 * u * u * t * B[1][d] + 3 * u * t * t * B[2][d] + t * t * t * B[3][d]); };
    const raw = [], cum = [0];
    for (let i = 0; i <= 300; i++) raw.push(bz(i / 300));
    for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const LS = cum[cum.length - 1], M = 400, LUT = new Float32Array((M + 1) * 4);
    for (let i = 0, j = 0; i <= M; i++) {
      const d = (i / M) * LS;
      while (j < cum.length - 2 && cum[j + 1] < d) j++;
      const f = (d - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]);
      const ddx = raw[j + 1][0] - raw[j][0], ddy = raw[j + 1][1] - raw[j][1], l = Math.hypot(ddx, ddy) || 1;
      LUT[i * 4] = raw[j][0] + ddx * f; LUT[i * 4 + 1] = raw[j][1] + ddy * f;
      LUT[i * 4 + 2] = -ddy / l; LUT[i * 4 + 3] = ddx / l;   // normale : q > 0 vers le bas
    }
    const at = (d, q, out) => {
      const f = L.clamp(d / LS, 0, 1) * M, i = Math.min(M - 1, Math.floor(f)), g = f - i, a = i * 4, b = a + 4;
      out[0] = LUT[a] + (LUT[b] - LUT[a]) * g + (LUT[a + 2] + (LUT[b + 2] - LUT[a + 2]) * g) * q;
      out[1] = LUT[a + 1] + (LUT[b + 1] - LUT[a + 1]) * g + (LUT[a + 3] + (LUT[b + 3] - LUT[a + 3]) * g) * q;
      return out;
    };
    const tp = [0, 0], HW = 0.13, IW = 0.085;
    for (let i = 0, m = cnt(0.16); i < m; i++) { // bords et filets, fixes
      const which = i % 4, q = [HW, -HW, IW, -IW][which] + (r() - 0.5) * 0.006;
      at(((i + r()) / m) * LS, q, tp);
      add(tp[0], tp[1], which < 2 ? pick(r, [C.CREAM, 3, C.TAUPE, 2]) : pick(r, [C.TAUPE, 3, C.CREAM, 1]), which < 2 ? 0.9 : 0.5, 0);
    }
    // Ce qui défile, dessiné à plat (abscisse, écart) sur une période égale à la longueur de la pellicule
    const NF = Math.max(3, Math.round(LS / 0.3)), F = LS / NF, G = F / 4, MP = [];
    const mp = (pts, col, w, a) => MP.push({ pts, col, w, a });
    for (let f = 0; f < NF; f++) {
      const x0 = f * F;
      mp([[x0, -IW], [x0, IW]], [C.TAUPE, 3, C.CREAM, 1], 0.8, 0.6);                         // séparation des images
      if (f % 2 === 0) { // une photo : montagnes et soleil
        mp([[x0 + 0.07, 0.055], [x0 + 0.13, -0.025], [x0 + 0.17, 0.02], [x0 + 0.2, -0.005], [x0 + 0.24, 0.055], [x0 + 0.07, 0.055]], [C.GOLD, 3, C.COPPER, 1], 1.4, 0.95);
        mp(ell(x0 + 0.205, -0.045, 0.016, 0.016, 0, TAU, 16), [C.CREAM, 2, C.GOLD, 1], 1.4, 0.95);
      } else {           // une vidéo : le triangle de lecture
        mp([[x0 + 0.12, -0.05], [x0 + 0.12, 0.05], [x0 + 0.2, 0], [x0 + 0.12, -0.05]], [C.RED, 4, C.COPPER, 1], 1.6, 0.95);
      }
    }
    for (let h = 0; h < NF * 4; h++) { // perforations
      const x0 = h * G + G / 2;
      [-1, 1].forEach(sd => mp(boxOf(x0 - 0.012, sd * 0.1075 - 0.01, x0 + 0.012, sd * 0.1075 + 0.01), [C.CREAM, 3, C.TAUPE, 1], 0.9, 0.85));
    }
    const put = (d, q, c, a) => {
      d = ((d % LS) + LS) % LS;
      at(d, q, tp);
      const id = add(tp[0], tp[1], c, a, 2);
      if (id >= 0) { s.u[id] = d; s.pr[id] = q; }
    };
    along(MP, cnt(0.3), r, 0.003).forEach(([d, q, pi]) => put(d, q, pick(r, MP[pi].col), MP[pi].a));
    while (k < n) put(r() * LS, (r() * 2 - 1) * (IW - 0.01), pick(r, [C.CREAM, 2, C.TAUPE, 2, C.GOLD, 1]), 0.14); // le voile des images

    const tq = [0, 0];
    s.dyn = (k, t, o) => {
      const g = s.g[k];
      o.c = s.c[k]; o.a = s.al[k]; o.snap = false;
      if (g === 1) { const a = s.pa[k] + t * SPIN; o.x = CX + Math.cos(a) * s.pr[k]; o.y = CY + Math.sin(a) * s.pr[k]; return; }
      if (g === 2) {
        let d = s.u[k] + t * V;
        const w = Math.floor(d / LS);
        d -= w * LS;
        if (w !== s.wr[k]) { s.wr[k] = w; o.snap = true; } // revenu au départ : on téléporte (invisible)
        at(d, s.pr[k], tq);
        o.x = tq[0]; o.y = tq[1];
        o.a *= L.clamp(Math.min(d, LS - d) / 0.1, 0, 1);
        return;
      }
      o.x = s.x[k]; o.y = s.y[k];
    };
    return s;
  }

  /* ---------- Le journal (page Presse) ----------
     Un quotidien posé de biais sur un autre : la manchette, le gros titre « LOCKINS »,
     une photo au triangle et des colonnes de texte. */
  const GLYPH = {
    L: { w: 0.55, p: [[[0, 0], [0, 1], [0.55, 1]]] },
    O: { w: 0.72, p: [ell(0.36, 0.5, 0.36, 0.5)] },
    C: { w: 0.62, p: [ell(0.4, 0.5, 0.4, 0.5, Math.PI * 0.25, Math.PI * 1.75, 36)] },
    K: { w: 0.6, p: [[[0, 0], [0, 1]], [[0.6, 0], [0.04, 0.58]], [[0.2, 0.42], [0.6, 1]]] },
    I: { w: 0.08, p: [[[0.04, 0], [0.04, 1]]] },
    N: { w: 0.62, p: [[[0, 1], [0, 0], [0.62, 1], [0.62, 0]]] },
    S: { w: 0.58, p: [[[0.56, 0.14], [0.42, 0.02], [0.18, 0], [0.04, 0.12], [0.06, 0.34], [0.3, 0.48], [0.52, 0.62], [0.58, 0.84], [0.44, 0.98], [0.16, 1], [0, 0.86]]] },
  };
  function paper(n) {
    const s = blank(n, 1.12), r = L.rng(127), P = [];
    const path = (pts, col, w, j, txt) => P.push({ pts, col, w: w || 1, j: j || 1, txt: !!txt });
    const X0 = -0.5, X1 = 0.5, Y0 = -0.72, Y1 = 0.72;
    // La feuille de dessous, de biais : on ne garde que ce qui dépasse
    const ca = Math.cos(0.16), sa = Math.sin(0.16), BX = 0.18, BY = 0.04;
    const back = boxOf(X0, Y0, X1, Y1).map(([x, y]) => [BX + (x - BX) * ca - (y - BY) * sa, BY + (x - BX) * sa + (y - BY) * ca]);
    let run = [];
    const under = (x, y) => x > X0 - 0.01 && x < X1 + 0.01 && y > Y0 - 0.01 && y < Y1 + 0.01;
    for (let i = 0; i < back.length - 1; i++) {
      const a = back[i], b = back[i + 1], m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.01);
      for (let j = 0; j <= m; j++) {
        const x = a[0] + ((b[0] - a[0]) * j) / m, y = a[1] + ((b[1] - a[1]) * j) / m;
        if (under(x, y)) { if (run.length > 1) path(run, [C.TAUPE, 3, C.CREAM, 1], 0.9); run = []; } else run.push([x, y]);
      }
    }
    if (run.length > 1) path(run, [C.TAUPE, 3, C.CREAM, 1], 0.9);
    // La une
    path(boxOf(X0, Y0, X1, Y1), [C.CREAM, 4, C.TAUPE, 1], 1.2);
    for (let x = -0.3; x < 0.3;) { const w = 0.02 + r() * 0.035; path([[x, -0.665], [Math.min(0.3, x + w), -0.665]], [C.GOLD, 3, C.CREAM, 1], 1.2, 0.4); x += w + 0.014; }
    path([[X0 + 0.06, -0.625], [X1 - 0.06, -0.625]], [C.CREAM, 2, C.TAUPE, 1], 1, 0.4);
    path([[X0 + 0.06, -0.607], [X1 - 0.06, -0.607]], [C.CREAM, 2, C.TAUPE, 1], 1, 0.4);
    const word = 'LOCKINS', HT = 0.15, GAP = 0.2;
    let ox = -(Array.from(word).reduce((a, ch) => a + GLYPH[ch].w, 0) + GAP * (word.length - 1)) * HT / 2;
    for (const ch of word) {
      const g = GLYPH[ch];
      g.p.forEach(pl => path(pl.map(([x, y]) => [ox + x * HT, -0.575 + y * HT]), [C.CREAM, 3, C.GOLD, 1], 1.7, 0.3));
      ox += (g.w + GAP) * HT;
    }
    path([[X0 + 0.06, -0.385], [X1 - 0.06, -0.385]], [C.TAUPE, 2, C.CREAM, 1], 0.9, 0.4);
    // La photo : un triangle à l'horizon
    path(boxOf(-0.44, -0.35, 0.02, 0), [C.CREAM, 2, C.TAUPE, 2], 1.1, 0.4);
    path([[-0.42, -0.075], [0, -0.075]], [C.TAUPE, 1], 0.7, 0.4);
    path([[-0.21, -0.27], [-0.123, -0.12], [-0.297, -0.12], [-0.21, -0.27]], [C.GOLD, 4, C.COPPER, 1], 1.6, 0.3);
    path([[-0.44, 0.04], [-0.12, 0.04]], [C.TAUPE, 1], 0.7, 0.4, true);
    // Les colonnes de texte
    const lines = (x0, x1, y0, y1, step, first) => {
      for (let y = y0, i = 0; y <= y1; y += step, i++) {
        const end = r() < 0.12 ? x0 + (x1 - x0) * (0.35 + r() * 0.4) : x1;
        path([[x0, y], [end, y]], i === 0 && first ? [C.CREAM, 1] : [C.CREAM, 2, C.TAUPE, 3], i === 0 && first ? 1.1 : 0.6, 0.3, !(i === 0 && first));
      }
    };
    lines(0.07, 0.44, -0.34, -0.01, 0.033, true);
    lines(-0.44, -0.165, 0.1, 0.67, 0.034, false);
    lines(-0.135, 0.135, 0.1, 0.67, 0.034, true);
    lines(0.165, 0.44, 0.1, 0.67, 0.034, false);
    along(P, n, r, 0.004).forEach(([x, y, pi], k) => {
      s.x[k] = x; s.y[k] = y; s.c[k] = pick(r, P[pi].col);
      if (P[pi].txt) s.f[k] = 2;
    });
    return fit(s, 0.95);
  }

  /* ---------- Le plan de scène (page Pros) : forme animée ----------
     Le plan de la fiche technique, vu depuis la salle : le praticable et la batterie
     (montée en miroir : Romain est gaucher), contrebasse et violon au fond, guitare et
     banjo devant, les retours, les prises, et le public qui danse. */
  function stage(n) {
    const s = blank(n, 1.5), r = L.rng(131);
    s.g = new Uint8Array(n); s.al = new Float32Array(n); s.ph = new Float32Array(n);
    let k = 0;
    const cnt = q => Math.round(n * q);
    const add = (x, y, c, a, g, ph) => {
      if (k >= n) return;
      s.x[k] = x; s.y[k] = y; s.c[k] = c; s.al[k] = a; s.g[k] = g || 0; s.ph[k] = ph || 0;
      k++;
    };
    const P = [];
    const path = (pts, col, w, a, j) => P.push({ pts, col, w: w || 1, a: a || 0.9, j: j || 1 });
    const SX = 0.92, SY0 = -0.6, SY1 = 0.28;
    path(boxOf(-SX, SY0, SX, SY1), [C.CREAM, 3, C.TAUPE, 2], 1, 0.85, 0.5);
    path([[-SX, SY1 + 0.025], [SX, SY1 + 0.025]], [C.GOLD, 3, C.COPPER, 1], 0.9, 0.9, 0.4);   // nez de scène
    path(boxOf(-0.3, -0.58, 0.3, -0.25), [C.COPPER, 3, C.TAUPE, 2], 0.9, 0.75, 0.4);           // praticable batterie
    // La batterie : grosse caisse, caisse claire, toms, cymbales (charleston à droite, ride à gauche)
    [[0, -0.36, 0.065, [C.COPPER, 3, C.CREAM, 1]], [0.11, -0.44, 0.04, [C.CREAM, 1]], [-0.05, -0.47, 0.033, [C.CREAM, 2, C.TAUPE, 1]],
      [0.05, -0.49, 0.033, [C.CREAM, 2, C.TAUPE, 1]], [-0.15, -0.4, 0.048, [C.CREAM, 2, C.TAUPE, 1]],
      [0.21, -0.45, 0.042, [C.GOLD, 1]], [-0.22, -0.5, 0.054, [C.GOLD, 1]], [0.15, -0.53, 0.04, [C.GOLD, 2, C.COPPER, 1]]]
      .forEach(([x, y, rad, col]) => path(arc(x, y, rad), col, 1.1, 0.95, 0.3));
    path(arc(0.25, -0.31, 0.045), [C.TAUPE, 2, C.CREAM, 1], 1, 0.85, 0.3);                     // bodhrán
    // Les musiciens, vus du dessus (épaules et tête) ; un micro sur pied devant chacun
    [[-0.62, -0.36, C.GREEN], [-0.44, 0, C.GOLD], [0.44, 0, C.BLUE], [0.63, -0.36, C.VIOLET], [0, -0.555, C.RED]].forEach(([x, y, c], i) => {
      path(ell(x, y, 0.075, 0.036, 0, TAU, 30), [c, 3, C.CREAM, 1], 1, 0.95, 0.3);
      path(arc(x, y, 0.028), [c, 2, C.CREAM, 2], 1, 1, 0.2);
      if (i < 4) {
        path(arc(x, y + 0.085, 0.012), [C.CREAM, 1], 1, 0.9, 0.2);
        path([[x, y + 0.04], [x, y + 0.073]], [C.TAUPE, 1], 0.6, 0.6, 0.2);
      }
    });
    // Les retours, le pédalier, les prises 230 V
    const wedge = (x, y) => path(loopOf([[x - 0.07, y + 0.03], [x + 0.07, y + 0.03], [x + 0.05, y - 0.03], [x - 0.05, y - 0.03]]), [C.CREAM, 2, C.TAUPE, 2], 0.9, 0.8, 0.3);
    wedge(-0.44, 0.2); wedge(0.44, 0.2); wedge(0.63, -0.2);
    path(boxOf(-0.33, 0.065, -0.2, 0.105), [C.GOLD, 2, C.CREAM, 1], 0.8, 0.8, 0.2);
    path(boxOf(-0.175, 0.11, -0.15, 0.135), [C.GOLD, 1], 0.8, 0.9, 0.2);
    path(boxOf(0.29, 0.1, 0.315, 0.125), [C.GOLD, 1], 0.8, 0.9, 0.2);
    along(P, cnt(0.5), r, 0.005).forEach(([x, y, pi]) => add(x, y, pick(r, P[pi].col), P[pi].a, 0));
    for (let i = 0, m = cnt(0.1); i < m; i++) add(-SX + 0.02 + r() * (2 * SX - 0.04), SY0 + 0.02 + r() * (SY1 - SY0 - 0.04), pick(r, [C.TAUPE, 3, C.CREAM, 1]), 0.1, 0);
    // Le public : des têtes en rangs serrés, qui sautent en vague
    while (k < n) {
      const row = Math.floor(r() * 5), y = 0.39 + row * 0.058 + (r() - 0.5) * 0.03, x = (r() * 2 - 1) * (0.9 - row * 0.01);
      add(x, y, pick(r, [C.CREAM, 4, C.TAUPE, 3, C.GOLD, 2]), 0.85 - row * 0.1, 1, x * 2.4 + r() * 0.9);
    }
    s.dyn = (k, t, o) => {
      o.x = s.x[k]; o.y = s.y[k]; o.c = s.c[k]; o.a = s.al[k]; o.snap = false;
      if (s.g[k] === 1) o.y -= Math.pow(Math.abs(Math.sin(t * 2.4 - s.ph[k])), 3) * 0.028;
    };
    return s;
  }

  /* ---------- Le t-shirt sur son cintre (page Boutique) : forme animée ----------
     Un t-shirt floqué « Lockins » (l’écriture du logo), suspendu à son cintre, qui se balance doucement ;
     l'étiquette pend à la manche. */
  function shirt(n) {
    const s = blank(n, 1), r = L.rng(137);
    s.al = new Float32Array(n);
    let k = 0;
    const add = (x, y, c, a) => { if (k >= n) return; s.x[k] = x; s.y[k] = y; s.c[k] = c; s.al[k] = a; k++; };
    const P = [];
    const path = (pts, col, w, a, j) => P.push({ pts, col, w: w || 1, a: a || 0.9, j: j || 1 });
    const BODY = [[-0.14, -0.53], [-0.45, -0.45], [-0.76, -0.22], [-0.62, -0.03], [-0.43, -0.15], [-0.45, 0.76], [0.45, 0.76],
      [0.43, -0.15], [0.62, -0.03], [0.76, -0.22], [0.45, -0.45], [0.14, -0.53]];
    const OUT = BODY.concat(ell(0, -0.53, 0.14, 0.12, 0, Math.PI, 16));
    path(loopOf(OUT), [C.CREAM, 4, C.TAUPE, 2], 1.2, 0.95, 0.5);
    path(ell(0, -0.53, 0.185, 0.165, 0, Math.PI, 18), [C.TAUPE, 2, C.CREAM, 1], 0.8, 0.7, 0.4);   // côte du col
    path([[-0.72, -0.25], [-0.58, -0.06]], [C.TAUPE, 2, C.CREAM, 1], 0.7, 0.7, 0.4);             // ourlets
    path([[0.72, -0.25], [0.58, -0.06]], [C.TAUPE, 2, C.CREAM, 1], 0.7, 0.7, 0.4);
    path([[-0.45, 0.7], [0.45, 0.7]], [C.TAUPE, 2, C.CREAM, 1], 0.7, 0.7, 0.4);
    // Sur la poitrine : le nom Lockins, dans l'écriture du logo (ajouté plus bas, d'après js/logo-points.js)
    // Le cintre : crochet et col, les bras devinés sous le tissu
    const hook = [[0, -0.5], [0, -0.66]].concat(ell(0, -0.74, 0.08, 0.08, Math.PI / 2, Math.PI / 2 - Math.PI * 1.65, 26));
    path(hook, [C.GOLD, 3, C.CREAM, 2], 1.2, 0.95, 0.3);
    path([[0, -0.6], [-0.52, -0.42]], [C.TAUPE, 1], 0.5, 0.35, 0.3);
    path([[0, -0.6], [0.52, -0.42]], [C.TAUPE, 1], 0.5, 0.35, 0.3);
    // L'étiquette, pendue à la manche droite
    path([[0.61, -0.05], [0.64, 0.03], [0.66, 0.11]], [C.CREAM, 1], 0.6, 0.6, 0.2);
    path(loopOf([[0.62, 0.1], [0.7, 0.1], [0.72, 0.13], [0.72, 0.28], [0.6, 0.28], [0.6, 0.13]]), [C.GOLD, 3, C.CREAM, 1], 1, 0.95, 0.3);
    path(arc(0.66, 0.135, 0.012), [C.CREAM, 1], 0.8, 0.9, 0.2);
    path([[0.625, 0.19], [0.695, 0.19]], [C.CREAM, 1], 0.8, 0.8, 0.2);
    path([[0.625, 0.23], [0.67, 0.23]], [C.TAUPE, 1], 0.8, 0.7, 0.2);
    const D = window.LOGO_SHAPE, nLogo = D ? Math.round(n * 0.16) : 0;
    along(P, Math.round(n * 0.62) - nLogo, r, 0.005).forEach(([x, y, pi]) => add(x, y, pick(r, P[pi].col), P[pi].a));
    if (D) { // le contour des lettres du logo, réduit à la largeur de la poitrine
      const LP = D.pts, ed = [];
      for (let i = 0; i < D.count; i++) if (LP[i * 3 + 2]) ed.push(i);
      shuffle(ed, r);
      const SC = 0.31, CY = -0.13;
      for (let j = 0; j < nLogo; j++) {
        const i = ed[j % ed.length], dup = j >= ed.length;
        add(LP[i * 3] / 1000 * SC + (dup ? (r() - 0.5) * 0.004 : 0), CY + LP[i * 3 + 1] / 1000 * SC + (dup ? (r() - 0.5) * 0.004 : 0),
          pick(r, [C.GOLD, 6, C.CREAM, 3, C.COPPER, 1]), 1);
      }
    }
    // Le tissu : remplissage discret, rouge voile
    for (let guard = 0; k < n && guard < n * 80; guard++) {
      const x = r() * 1.6 - 0.8, y = r() * 1.32 - 0.56;
      if (inPoly(x, y, OUT)) add(x, y, pick(r, [C.RED, 4, C.COPPER, 2, C.TAUPE, 1]), 0.26);
    }
    while (k < n) add(0, 0.3, C.RED, 0.2);
    const HX = 0, HY = -0.82;
    s.tt = -1; s.ca = 1; s.sa = 0;
    s.dyn = (k, t, o) => {
      if (t !== s.tt) { // une fois par image : le balancement
        s.tt = t;
        const a = Math.sin(t * 1.25) * 0.045 + Math.sin(t * 0.47 + 1) * 0.02;
        s.ca = Math.cos(a); s.sa = Math.sin(a);
      }
      const x = s.x[k] - HX, y = s.y[k] - HY;
      o.x = HX + x * s.ca - y * s.sa; o.y = HY + x * s.sa + y * s.ca;
      o.c = s.c[k]; o.a = s.al[k]; o.snap = false;
    };
    return s;
  }

  /* ---------- Une chope de bière : verre à facettes, anse, mousse qui déborde ---------- */
  function mug(n) {
    const s = blank(n, 1), r = L.rng(47);
    const X0 = -0.42, X1 = 0.3, TOP = -0.35, BOT = 0.7;
    const glass = [C.GOLD, 5, C.CREAM, 3, C.COPPER, 1], foamC = [C.CREAM, 6, C.GOLD, 1];
    const half = (cx, cy, rx, ry) => {                 // demi-ellipse ouverte à gauche (l'anse)
      const p = [];
      for (let i = 0; i <= 48; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 48; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
      return p;
    };
    // mousse : des bulles posées sur le bord du verre
    const FOAM = [[-0.37, -0.4, 0.1], [-0.2, -0.47, 0.13], [0, -0.5, 0.14], [0.19, -0.45, 0.12], [0.31, -0.39, 0.08]];
    const inFoam = (x, y) => y <= TOP + 0.03 && FOAM.some(b => Math.hypot(x - b[0], y - b[1]) <= b[2]) || (y <= TOP + 0.03 && y >= TOP - 0.06 && x >= X0 - 0.02 && x <= X1 + 0.02);
    const paths = [
      // le verre : côtés, coins arrondis, fond
      { pts: [[X0, TOP], [X0, BOT - 0.08], [X0 + 0.02, BOT - 0.03], [X0 + 0.07, BOT], [X1 - 0.07, BOT], [X1 - 0.02, BOT - 0.03], [X1, BOT - 0.08], [X1, TOP]], col: glass },
      { pts: [[X0, 0.6], [X1, 0.6]], col: glass, w: 0.8 },                    // le fond épais
      // les facettes du verre
      { pts: [[-0.24, -0.22], [-0.24, 0.5]], col: [C.CREAM, 3, C.GOLD, 2], w: 0.45 },
      { pts: [[-0.06, -0.22], [-0.06, 0.5]], col: [C.CREAM, 3, C.GOLD, 2], w: 0.45 },
      { pts: [[0.12, -0.22], [0.12, 0.5]], col: [C.CREAM, 3, C.GOLD, 2], w: 0.45 },
      // l'anse : deux contours
      { pts: half(X1, 0.14, 0.32, 0.34), col: glass },
      { pts: half(X1, 0.14, 0.17, 0.2), col: glass, w: 1.2 },
      // une coulure de mousse sur le devant
      { pts: [[-0.33, TOP], [-0.33, -0.2]].concat(arc(-0.29, -0.2, 0.04, Math.PI, 0)).concat([[-0.25, -0.2], [-0.25, TOP]]), col: foamC, w: 0.9 },
    ];
    FOAM.forEach(b => paths.push({ pts: arc(b[0], b[1], b[2], Math.PI, TAU), col: foamC, w: 1.1 }));
    const nLine = Math.round(n * 0.64), nFoam = Math.round(n * 0.22), nBeer = n - nLine - nFoam;
    const line = along(paths, nLine, r, 0.016);
    const foam = fillInside(inFoam, nFoam, r, 1, 1);
    const beer = fillInside((x, y) => x > X0 + 0.03 && x < X1 - 0.03 && y > TOP + 0.04 && y < 0.57, nBeer, r, 1, 1);
    let k = 0;
    line.forEach(p => { s.x[k] = p[0]; s.y[k] = p[1]; s.c[k++] = pick(r, paths[p[2]].col); });
    foam.forEach(p => { s.x[k] = p[0]; s.y[k] = p[1]; s.c[k++] = pick(r, foamC); });
    beer.forEach(p => { s.x[k] = p[0]; s.y[k] = p[1]; s.c[k++] = pick(r, [C.GOLD, 5, C.COPPER, 4, C.TAUPE, 1]); });
    for (; k < n; k++) { const p = line[k % line.length]; s.x[k] = p[0]; s.y[k] = p[1]; s.c[k] = C.GOLD; }
    return fit(s, 0.92);
  }

  /* ---------- Une grande scène de festival, vue de la fosse ----------
     Portique en treillis, projecteurs dont les faisceaux balaient la scène,
     pieds de micro, batterie, enceintes, et le public qui saute au premier plan. */
  function festival(n) {
    const s = blank(n, 1), r = L.rng(149);
    s.g = new Uint8Array(n); s.al = new Float32Array(n); s.ph = new Float32Array(n);
    const bu = new Float32Array(n), bv = new Float32Array(n);
    let k = 0;
    const add = (x, y, c, a, g, ph) => {
      if (k >= n) return -1;
      s.x[k] = x; s.y[k] = y; s.c[k] = c; s.al[k] = a; s.g[k] = g || 0; s.ph[k] = ph || 0;
      return k++;
    };
    const P = [];
    const path = (pts, col, w, a) => P.push({ pts, col, w: w || 1, a: a || 0.9 });
    const metal = [C.CREAM, 3, C.TAUPE, 2], gold = [C.GOLD, 4, C.COPPER, 1, C.CREAM, 1];
    const SPOTS = [-0.5, 0, 0.5];
    const TOP = -0.8, TB = -0.72, FLOOR = 0.3;
    // le portique : poutre du haut et deux tours
    path([[-0.9, TOP], [0.9, TOP]], metal, 1, 0.85);
    path([[-0.82, TB], [0.82, TB]], metal, 0.8, 0.75);
    path([[-0.9, TOP], [-0.9, FLOOR]], metal, 1, 0.85);
    path([[0.9, TOP], [0.9, FLOOR]], metal, 1, 0.85);
    path([[-0.82, TB], [-0.82, FLOOR]], metal, 0.6, 0.6);
    path([[0.82, TB], [0.82, FLOOR]], metal, 0.6, 0.6);
    // les projecteurs accrochés sous la poutre
    SPOTS.forEach(x => {
      path(loopOf([[x - 0.045, TB], [x + 0.045, TB], [x + 0.06, TB + 0.13], [x - 0.06, TB + 0.13]]), gold, 1.6, 1);
    });
    // le plancher de la scène
    path([[-0.96, FLOOR], [0.96, FLOOR]], gold, 1.3, 0.95);
    path([[-0.96, FLOOR + 0.1], [0.96, FLOOR + 0.1]], [C.TAUPE, 3, C.COPPER, 1], 0.6, 0.6);
    // les enceintes de chaque côté
    [-0.76, 0.62].forEach(x => {
      path(boxOf(x, -0.05, x + 0.14, FLOOR), [C.TAUPE, 2, C.CREAM, 1], 1, 0.8);
      path(arc(x + 0.07, 0.17, 0.05), [C.CREAM, 2, C.GOLD, 1], 1.2, 0.9);
    });
    // la batterie au fond : grosse caisse et cymbales
    path(arc(0, 0.19, 0.1), [C.COPPER, 3, C.CREAM, 1], 1.4, 0.95);
    path([[-0.24, -0.02], [-0.12, -0.05]], [C.GOLD, 1], 1.4, 1);
    path([[0.12, -0.05], [0.24, -0.02]], [C.GOLD, 1], 1.4, 1);
    // les pieds de micro : trépied, mât, perche, micro
    [[-0.5, 1], [-0.27, 1], [0.27, -1], [0.5, -1]].forEach(([x, d]) => {
      path([[x - 0.06, FLOOR], [x, FLOOR - 0.05], [x + 0.06, FLOOR]], metal, 1.2, 0.9);
      path([[x, FLOOR - 0.05], [x, -0.18]], metal, 1.4, 0.95);
      path([[x, -0.18], [x + 0.13 * d, -0.28]], metal, 1.3, 0.95);
      path(arc(x + 0.145 * d, -0.29, 0.022), [C.CREAM, 2, C.GOLD, 1], 2, 1);
    });
    const cnt = q => Math.round(n * q);
    along(P, cnt(0.48), r, 0.004).forEach(([x, y, pi]) => add(x, y, pick(r, P[pi].col), P[pi].a, 0));
    // les faisceaux : chaque point garde sa place dans le cône (u le long, v en travers)
    for (let i = 0, m = cnt(0.3); i < m; i++) {
      const b = i % SPOTS.length, u = Math.sqrt(r()), v = r() * 2 - 1;
      const j = add(SPOTS[b], TB + 0.13, pick(r, [C.GOLD, 4, C.CREAM, 3, C.COPPER, 1]), 0.3 + (1 - u) * 0.4, 2, b);
      if (j >= 0) { bu[j] = u; bv[j] = v; }
    }
    // le public : des têtes en rangs, quelques bras levés, qui sautent en vague
    while (k < n) {
      const row = Math.floor(r() * 5), y = 0.56 + row * 0.085 + (r() - 0.5) * 0.03, x = (r() * 2 - 1) * 0.95;
      const ph = x * 2.6 + r() * 0.8;
      if (r() < 0.16) {                                  // un bras levé
        const t = r(), side = r() < 0.5 ? -1 : 1;
        add(x + side * (0.02 + t * 0.03), y - 0.03 - t * 0.09, pick(r, [C.CREAM, 3, C.GOLD, 2]), 0.75 - row * 0.08, 1, ph);
      } else add(x, y, pick(r, [C.CREAM, 4, C.TAUPE, 3, C.GOLD, 2]), 0.85 - row * 0.1, 1, ph);
    }
    s.dyn = (k, t, o) => {
      o.x = s.x[k]; o.y = s.y[k]; o.c = s.c[k]; o.a = s.al[k]; o.snap = false;
      const g = s.g[k];
      if (g === 1) o.y -= Math.pow(Math.abs(Math.sin(t * 2.4 - s.ph[k])), 3) * 0.03;
      else if (g === 2) {
        const b = s.ph[k], ang = Math.sin(t * 0.55 + b * 2.1) * 0.34 + (b - 1) * 0.1;
        const len = bu[k] * (FLOOR - TB - 0.13) / Math.cos(ang), w = bv[k] * bu[k] * 0.2;
        o.x = s.x[k] + Math.sin(ang) * len + Math.cos(ang) * w;
        o.y = s.y[k] + Math.cos(ang) * len - Math.sin(ang) * w;
      }
    };
    return s;
  }

  const GEN = { logo, key, triquetra, mug, rose, france, fire, vinyl, ship, town, calendar, helm, reel, paper, stage, shirt, festival };
  window.Shapes = { C, make: (name, n) => (GEN[name] ? GEN[name](n) : null) };
})();
