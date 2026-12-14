/* =========================================================
   LOCKINS — constellation
   Un canvas fixe derrière le contenu : des milliers de petits
   triangles au trait. Ils se rassemblent dans les zones
   .viz[data-shape] (logo, clé, triquetra, rosace, carte, feu ;
   vinyle, galion et ville sur la page discographie ; calendrier,
   barre à roue, bobine, journal, plan de scène et t-shirt sur les
   autres pages, voir js/shapes.js) au fil du
   défilement et redeviennent poussière d'étoiles entre deux sections.
   API : window.Constellation.{intro, highlight, starPos, active, pause, burst, measure}
   ========================================================= */
(function () {
  'use strict';
  const L = window.L, SHP = window.Shapes;
  const root = document.documentElement;
  const canvas = document.querySelector('.sky');
  const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  if (!L || !SHP || !ctx) { root.classList.add('no-sky'); return; }

  const TAU = Math.PI * 2;
  const C = SHP.C;
  // crème, or, rouge voile, vert celte, bleu vitrail, taupe, cuivre, violet :
  // les teintes viennent de l'ambiance de la page (--sky-… dans base.css)
  const DEF = ['#f4ece2', '#e8b04a', '#e44a60', '#2bb48e', '#5f8cf2', '#c8b19c', '#df7b3e', '#9d70ff'];
  const css = getComputedStyle(root);
  const PAL = ['cream', 'gold', 'red', 'green', 'blue', 'taupe', 'copper', 'violet']
    .map((k, i) => css.getPropertyValue('--sky-' + k).trim() || DEF[i]);
  const rgbOf = (hex, dflt) => {
    const m = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!m) return dflt;
    const v = parseInt(m[1], 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255].join(',');
  };
  // Niveaux d'opacité : on regroupe les traits par couleur × opacité (peu d'appels de dessin)
  const LEV = [0.07, 0.14, 0.24, 0.36, 0.5, 0.66, 0.83, 1];
  const NC = PAL.length, NA = LEV.length, NB = NC * NA;
  const QA = new Uint8Array(101);
  for (let i = 0; i <= 100; i++) {
    let b = 0;
    for (let j = 1; j < NA; j++) if (Math.abs(LEV[j] - i / 100) < Math.abs(LEV[b] - i / 100)) b = j;
    QA[i] = b;
  }
  const C1 = -0.5, S1 = Math.sqrt(3) / 2; // rotation de 120°

  // ---------- Combien de particules ----------
  let N = L.fine && window.innerWidth >= 900 ? 2600 : 1150;
  if ((navigator.hardwareConcurrency || 8) <= 4) N = Math.round(N * 0.72);
  const S = Math.round(N * 0.87); // particules des formes ; les autres sont des étoiles libres
  // Sur le papier (page Boutique), les étoiles du fond (libres et poussière) sont deux fois moins nombreuses : une sur deux reste éteinte
  const THIN = document.documentElement.dataset.theme === 'papier';

  // ---------- Formes ----------
  const shapes = [];
  document.querySelectorAll('.viz[data-shape]').forEach(el => {
    const name = el.dataset.shape;
    const d = SHP.make(name, S);
    if (!d) { if (name === 'logo') root.classList.add('no-logo'); return; }
    // Chaque particule garde son rang horizontal d'une forme à l'autre : les métamorphoses coulent
    const ord = Uint16Array.from(Array.from({ length: S }, (_, i) => i).sort((a, b) => d.x[a] - d.x[b] || d.y[a] - d.y[b]));
    // live : zone dans un bloc collant (position: sticky), mesurée à chaque image
    const live = !!el.closest('[data-sticky]');
    shapes.push({ name, el, d, ord, live, fold: el.closest('details'), x: 0, y: 0, w: 0, h: 0, ratio: 0, cx: 0, cy: 0, pcy: NaN, dcy: 0, sc: 1, ca: 1, sa: 0, exit: 0 });
  });

  // Étoiles de la carte (lieux de concert)
  const FR = shapes.findIndex(o => o.name === 'france');
  const starRank = [], starOf = new Int16Array(N).fill(-1);
  if (FR >= 0) {
    const o = shapes[FR];
    for (let i = 0; i < S; i++) if (o.ord[i] < o.d.stars) { starRank[o.ord[i]] = i; starOf[i] = o.ord[i]; }
  }
  // Une tournée en pointillés entre les grandes scènes (ordre : data-route dans la page)
  const ROUTE = (FR >= 0 && shapes[FR].d.route || []).filter(k => starRank[k] !== undefined);
  // Les grandes scènes (liste principale) sont dessinées plus grandes que les autres
  const MAJOR = FR >= 0 ? shapes[FR].d.major || 0 : 0;

  // ---------- Particules ----------
  const F32 = () => new Float32Array(N);
  const px = F32(), py = F32(), vx = F32(), vy = F32(), al = F32();
  const sz = F32(), rot = F32(), spin = F32(), tw = F32(), ph = F32(), dep = F32();
  const hx = F32(), hy = F32(), jit = F32(), fa = F32(), rel = F32(), since = F32(), wy = F32();
  const dx = F32(), dy = F32(), ds = F32(), da = F32(), dr = F32();
  const col = new Uint8Array(N), bk = new Uint8Array(N), wasAmb = new Uint8Array(N);
  const sh = new Int8Array(N).fill(-1), pend = new Int8Array(N).fill(-1);
  const counts = new Uint16Array(NB), starts = new Uint16Array(NB), fillp = new Uint16Array(NB), idx = new Uint16Array(N);

  let W = canvas.clientWidth || window.innerWidth, H = canvas.clientHeight || window.innerHeight, dpr = 1;
  const R = L.rng(2025);
  const logoI = shapes.findIndex(o => o.name === 'logo');
  for (let i = 0; i < N; i++) {
    hx[i] = R(); hy[i] = R(); dep[i] = 0.25 + R() * 0.75; jit[i] = R();
    sz[i] = 0.72 + R() * 0.6; rot[i] = R() * TAU; spin[i] = (R() - 0.5) * 1.2;
    tw[i] = 0.5 + R() * 2.4; ph[i] = R() * TAU; fa[i] = 0.16 + R() * 0.42;
    px[i] = hx[i] * W; py[i] = hy[i] * H * 1.2 - H * 0.1;
    if (i >= S) {
      const q = R();
      col[i] = q < 0.48 ? C.CREAM : q < 0.68 ? C.TAUPE : q < 0.86 ? C.GOLD : [C.RED, C.GREEN, C.BLUE, C.VIOLET][(R() * 4) | 0];
    } else col[i] = logoI >= 0 ? shapes[logoI].d.c[shapes[logoI].ord[i]] : C.CREAM;
  }

  // Halo doré des étoiles de la carte
  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  (function () {
    const g = glow.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    const gold = rgbOf(PAL[C.GOLD], '232,176,74');
    gr.addColorStop(0, 'rgba(255,224,160,.95)');
    gr.addColorStop(0.2, 'rgba(' + gold + ',.45)');
    gr.addColorStop(1, 'rgba(' + gold + ',0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  })();

  // ---------- Mesures ----------
  function measure() {
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    const y = window.scrollY;
    for (const o of shapes) {
      const r = o.el.getBoundingClientRect();
      o.x = r.left; o.y = r.top + y; o.w = r.width; o.h = r.height;
    }
  }
  function resize() {
    measure();
    dpr = Math.min(window.devicePixelRatio || 1, L.fine ? 2 : 1.6);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  resize();
  L.onResize(resize);
  window.addEventListener('load', measure);
  if ('ResizeObserver' in window) {
    let queued = false;
    new ResizeObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; measure(); });
    }).observe(document.body);
  }
  setInterval(measure, 2500);
  // Un disque de la discographie s'ouvre ou se ferme : on remesure tout de suite (sa constellation part ou arrive)
  document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details.disc')) measure(); }, true);

  // ---------- État ----------
  const ALL = 99;
  const waves = [], tmp = { x: 0, y: 0, c: 0, a: 1, snap: false };
  let cur = -1, started = false, t0 = 0, hl = -1, paused = false, frT = 0, routeP = 0;
  // Naissance depuis le vrai logo (image .hero__mark) : les triangles apparaissent sur place,
  // d'abord dans les ors et le rouge du logo, puis prennent leurs couleurs (swap = l'instant du changement)
  const markEl = document.querySelector('.hero__mark');
  const born = new Uint8Array(N), swap = F32();
  let lastScroll = window.scrollY;

  // Quelle forme est à l'écran ? (avec hystérésis pour éviter les allers-retours)
  function choose(scroll) {
    let best = -1, br = 0;
    for (let s = 0; s < shapes.length; s++) {
      const o = shapes[s];
      o.ratio = 0;
      // .is-covered : un lecteur recouvre la zone (discographie), la forme se disperse
      // un menu déroulant fermé (les disques de la discographie) : sa forme est cachée
      if (o.w < 8 || o.h < 8 || o.el.classList.contains('is-covered') || (o.fold && !o.fold.open)) continue;
      const top = o.y - scroll, vis = Math.min(top + o.h, H) - Math.max(top, 0);
      if (vis > 0) o.ratio = vis / Math.min(o.h, H);
      if (o.ratio > br) { br = o.ratio; best = s; }
    }
    if (cur >= 0 && shapes[cur].ratio > 0.28 && (best === cur || br < shapes[cur].ratio + 0.25)) return cur;
    return br >= 0.5 ? best : -1;
  }

  // Les particules partent l'une après l'autre, de gauche à droite
  function retarget(nw, t, first) {
    for (let i = 0; i < S; i++) {
      pend[i] = nw;
      const r = i / S;
      rel[i] = t + (L.reduced ? 0
        : first ? 0.15 + r * 1.3 + jit[i] * 0.5
        : nw < 0 ? jit[i] * 0.35
        : 0.03 + r * 0.45 + jit[i] * 0.22);
    }
  }

  // Position, échelle et rotation de chaque forme pour cette image
  function prep(o, t, scroll, dS) {
    if (o.live) {
      const r = o.el.getBoundingClientRect();
      o.x = r.left; o.y = r.top + scroll; o.w = r.width; o.h = r.height;
    }
    o.cx = o.x + o.w / 2;
    o.cy = o.y - scroll + o.h / 2;
    // De combien la forme a bougé à l'écran depuis l'image précédente :
    // tout le défilement pour une zone normale, rien pour une zone collée
    o.dcy = o.live ? (o.pcy === o.pcy ? o.cy - o.pcy : 0) : -dS;
    o.pcy = o.cy;
    o.sc = Math.min(o.w / 2, (o.h / 2) * o.d.aspect);
    const off = L.clamp((o.cy - H / 2) / H, -1.5, 1.5);
    let a = 0;
    if (!L.reduced) {
      if (o.name === 'key') a = -0.2 * off;                       // la clé tourne dans la serrure
      else if (o.name === 'triquetra') a = t * 0.05 + off * 0.6;  // le nœud tourne lentement
      else if (o.name === 'rose') a = t * 0.03 - off * 0.45;      // la rosace aussi
      else if (o.name === 'helm') a = t * 0.035 + off * 0.9;      // la barre : on tient le cap au fil du défilement
      else if (o.name === 'paper') a = -0.07 + off * 0.12;        // le journal, posé de biais
    }
    o.ca = Math.cos(a); o.sa = Math.sin(a);
    // Le logo se dissout en poussière quand on quitte le héro
    o.exit = o.name === 'logo' && !L.reduced ? L.clamp(scroll / (H * 0.75), 0, 1) : 0;
  }

  // ---------- Boucle ----------
  L.on(st => {
    if (paused) return;
    const t = st.time, dt = st.dt, scroll = st.scroll;
    const dS = scroll - lastScroll;
    lastScroll = scroll;
    for (let s = 0; s < shapes.length; s++) prep(shapes[s], t, scroll, dS);

    if (started) {
      const nw = choose(scroll);
      if (nw !== cur) {
        retarget(nw, t, t - t0 < 0.6);
        if (markEl && nw === logoI && t - t0 < 0.6) {
          // Éclatement : tous les triangles naissent presque ensemble, du centre du logo vers les bords
          born.fill(1, 0, S);
          const d = shapes[logoI].d, ord = shapes[logoI].ord;
          if (!L.reduced) for (let i = 0; i < S; i++) {
            const k = ord[i];
            rel[i] = t + 0.02 + Math.min(1, Math.hypot(d.x[k], d.y[k] * 1.6)) * 0.14 + jit[i] * 0.05;
          }
        }
        cur = nw;
        if (nw === FR) frT = t;
      }
    }
    if (cur !== FR) routeP = 0;
    else if (t - frT > 1.3) routeP = Math.min(ROUTE.length - 1, routeP + dt * 2.4);

    const f = Math.min(3, dt * 60), damp = Math.pow(0.84, f), K = 0.052, kA = 1 - Math.exp(-3.4 * dt);
    const m = L.mouse, mOn = L.fine && m.inside && !L.reduced, mx = m.x, my = m.y;
    const MR = 120, MR2 = MR * MR, GR = 170, GR2 = GR * GR;
    const pox = L.reduced ? 0 : m.sx * 12, poy = L.reduced ? 0 : m.sy * 9;
    const R0 = W >= 900 ? 2.4 : 1.8, HH = H * 1.2;

    for (let i = 0; i < N; i++) {
      let birth = false;
      // Le moment du départ vers la nouvelle forme
      if (i < S && pend[i] !== sh[i] && t >= rel[i]) {
        sh[i] = pend[i];
        since[i] = t;
        if (sh[i] >= 0) {
          const o = shapes[sh[i]];
          if (!o.d.dyn) col[i] = o.d.c[o.ord[i]];
          const b = born[i]; born[i] = 0;
          if (b && sh[i] === logoI) {
            birth = true;
            if (!L.reduced) {
              col[i] = jit[i] < 0.6 ? C.GOLD : jit[i] < 0.8 ? C.COPPER : C.RED;
              swap[i] = t + 0.9 + ((ph[i] / TAU) * 1.5); // la couleur change pendant le vol de retour
            }
          } else if (!L.reduced) { vx[i] += (jit[i] - 0.5) * 7; vy[i] += Math.sin(ph[i]) * 4 - 2; }
        }
      }
      // Fin de la naissance : le triangle prend sa vraie couleur
      if (swap[i] && t >= swap[i]) {
        swap[i] = 0;
        if (sh[i] >= 0 && !shapes[sh[i]].d.dyn) col[i] = shapes[sh[i]].d.c[shapes[sh[i]].ord[i]];
      }

      const s = i < S ? sh[i] : -1;
      let tx, ty, ta, size = R0 * sz[i], follow = 0, snap = birth; // né sur le logo : apparaît sur place

      if (s < 0) {
        // Fond : étoiles libres et poussière, en parallaxe avec le défilement
        let yy = (hy[i] * HH - scroll * 0.1 * dep[i]) % HH;
        if (yy < 0) yy += HH;
        if (wasAmb[i] && Math.abs(yy - wy[i]) > HH * 0.5) snap = true; // bouclage hors champ
        wy[i] = yy;
        wasAmb[i] = 1;
        tx = hx[i] * W + Math.sin(t * 0.05 * tw[i] + ph[i]) * 16 * dep[i];
        ty = yy - H * 0.1 + Math.cos(t * 0.04 * tw[i] + ph[i]) * 12 * dep[i];
        if (i >= S) { ta = started && t - t0 > 0.2 + jit[i] * 1.8 && !(THIN && i & 1) ? fa[i] : 0; size *= 0.8; }
        else { ta = started && !(THIN && i & 1) ? 0.07 : 0; size *= 0.75; }
      } else {
        wasAmb[i] = 0;
        const o = shapes[s], d = o.d, k = o.ord[i];
        let nx, ny;
        if (d.dyn) {
          d.dyn(k, L.reduced ? 2.5 : t, tmp);
          nx = tmp.x; ny = tmp.y; col[i] = tmp.c;
          ta = tmp.a * (d.f[k] === 4 ? 1 : 0.92);
          if (d.f[k] === 4) size *= 0.8;
          if (tmp.snap && t - since[i] > 1.6) snap = true;
        } else {
          nx = d.x[k]; ny = d.y[k];
          ta = d.f[k] === 2 ? (s === FR ? (hl === ALL ? 0.6 : 0.22) : 0.4) : 0.92;
        }
        tx = o.cx + (nx * o.ca - ny * o.sa) * o.sc;
        ty = o.cy + (nx * o.sa + ny * o.ca) * o.sc;
        if (!L.reduced) { tx += Math.sin(t * 0.9 + ph[i]) * 0.9; ty += Math.cos(t * 0.75 + ph[i] * 1.3) * 0.9; }
        if (o.exit > 0) {
          const e = o.exit, e2 = e * e;
          tx += (tx - o.cx) * e * 0.35 + Math.cos(ph[i]) * e2 * 240 * dep[i];
          ty += (ty - o.cy) * e * 0.2 + Math.sin(ph[i]) * e2 * 200 * dep[i] - e * 50;
          ta *= 1 - e * 0.6;
        }
        follow = o.dcy * 0.9; // les formes suivent le défilement, avec une légère traîne
      }

      if (L.reduced) {
        px[i] = tx; py[i] = ty; al[i] = ta;
      } else {
        if (snap) { px[i] = tx; py[i] = ty; vx[i] = vy[i] = 0; if (s >= 0) al[i] = 0; }
        if (birth) {
          // Le triangle naît visible, à sa place dans le logo, puis est projeté vers l'extérieur ;
          // le ressort habituel le ramène ensuite à sa place dans la constellation
          const o = shapes[s], ex = tx - o.cx, ey = ty - o.cy, dd = Math.hypot(ex, ey) || 1;
          const a = Math.atan2(ey, ex) + (ph[i] / TAU - 0.5) * 1.2;
          const sp = (18 + jit[i] * 40) * (0.5 + 0.5 * Math.min(1, dd / (o.w * 0.35)));
          al[i] = 0.95;
          vx[i] = Math.cos(a) * sp;
          vy[i] = Math.sin(a) * sp * 0.85 - 3;
        }
        if (follow) py[i] += follow;
        const ex = tx - px[i], ey = ty - py[i];
        // Juste après l'éclatement, le ressort est presque relâché : les triangles s'envolent avant de revenir
        const kk = swap[i] && t - since[i] < 0.55 ? K * (0.08 + 0.92 * ((t - since[i]) / 0.55) ** 2) : K;
        let ax = ex * kk, ay = ey * kk;
        if (s >= 0) {
          const e2 = ex * ex + ey * ey;
          if (e2 > 1600) { // en vol : un courant les fait onduler
            const n = L.noise(px[i] * 0.0032 + 7.1, py[i] * 0.0032 + t * 0.13) * TAU;
            const fo = Math.min(1, Math.sqrt(e2) / 300) * 1.8;
            ax += Math.cos(n) * fo; ay += Math.sin(n) * fo;
          }
        }
        if (mOn) { // la souris écarte les étoiles
          const mdx = px[i] - mx, mdy = py[i] - my, md2 = mdx * mdx + mdy * mdy;
          if (md2 < MR2 && md2 > 0.01) {
            const md = Math.sqrt(md2), q = 1 - md / MR, fo = q * q * 2.8;
            ax += (mdx / md) * fo; ay += (mdy / md) * fo;
          }
        }
        let nvx = vx[i] * damp + ax * f, nvy = vy[i] * damp + ay * f;
        const v2 = nvx * nvx + nvy * nvy;
        if (v2 > 4900) { const q = 70 / Math.sqrt(v2); nvx *= q; nvy *= q; }
        vx[i] = nvx; vy[i] = nvy;
        px[i] += nvx * f; py[i] += nvy * f;
        al[i] += (ta - al[i]) * kA;
      }

      // Données de rendu : scintillement, profondeur, halo autour du curseur
      let a = al[i];
      if (!L.reduced) a *= 0.74 + 0.26 * Math.sin(t * tw[i] + ph[i]);
      const x = px[i] + pox * dep[i], y = py[i] + poy * dep[i];
      if (mOn) {
        const gx = x - mx, gy = y - my, g2 = gx * gx + gy * gy;
        if (g2 < GR2) { const q = 1 - Math.sqrt(g2) / GR; a = Math.min(1, a + q * 0.45); size *= 1 + q * 0.8; }
      }
      dx[i] = x; dy[i] = y; ds[i] = size; da[i] = a;
      dr[i] = rot[i] + (L.reduced ? 0 : t * spin[i]);
    }
    draw(t);
  });

  // ---------- Rendu ----------
  function triPath(x, y, s, r) {
    const c = Math.cos(r) * s, sn = Math.sin(r) * s;
    ctx.moveTo(x + c, y + sn);
    ctx.lineTo(x + c * C1 - sn * S1, y + sn * C1 + c * S1);
    ctx.lineTo(x + c * C1 + sn * S1, y + sn * C1 - c * S1);
    ctx.closePath();
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Tri par seau (couleur × opacité)
    counts.fill(0);
    for (let i = 0; i < N; i++) {
      const a = da[i], x = dx[i], y = dy[i];
      if (a < 0.035 || x < -10 || y < -10 || x > W + 10 || y > H + 10 || (FR >= 0 && i < S && sh[i] === FR && starOf[i] >= 0)) { bk[i] = 255; continue; }
      const b = col[i] * NA + QA[a >= 1 ? 100 : (a * 100) | 0];
      bk[i] = b;
      counts[b]++;
    }
    let acc = 0;
    for (let b = 0; b < NB; b++) { starts[b] = fillp[b] = acc; acc += counts[b]; }
    for (let i = 0; i < N; i++) if (bk[i] !== 255) idx[fillp[bk[i]]++] = i;

    ctx.lineWidth = 1;
    ctx.lineJoin = 'round';
    for (let b = 0; b < NB; b++) {
      const n = counts[b];
      if (!n) continue;
      ctx.globalAlpha = LEV[b % NA];
      ctx.strokeStyle = PAL[(b / NA) | 0];
      ctx.beginPath();
      for (let j = starts[b], e = starts[b] + n; j < e; j++) {
        const i = idx[j], s = ds[i], r = dr[i], c = Math.cos(r) * s, sn = Math.sin(r) * s, x = dx[i], y = dy[i];
        ctx.moveTo(x + c, y + sn);
        ctx.lineTo(x + c * C1 - sn * S1, y + sn * C1 + c * S1);
        ctx.lineTo(x + c * C1 + sn * S1, y + sn * C1 - c * S1);
        ctx.closePath();
      }
      ctx.stroke();
    }

    if (FR >= 0) drawMap(t);
    if (waves.length) drawWaves(t);
    ctx.globalAlpha = 1;
  }

  function drawMap(t) {
    // La tournée, en pointillés qui avancent
    if (routeP > 0 && ROUTE.length > 1) {
      ctx.save();
      ctx.setLineDash([1, 6]);
      ctx.lineDashOffset = -t * 8;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = PAL[C.GOLD];
      ctx.globalAlpha = hl === ALL ? 0.85 : 0.42;
      ctx.beginPath();
      const i0 = starRank[ROUTE[0]];
      ctx.moveTo(dx[i0], dy[i0]);
      for (let j = 1; j <= Math.ceil(routeP); j++) {
        const a = starRank[ROUTE[j - 1]], b = starRank[ROUTE[j]], q = Math.min(1, routeP - (j - 1));
        ctx.lineTo(dx[a] + (dx[b] - dx[a]) * q, dy[a] + (dy[b] - dy[a]) * q);
      }
      ctx.stroke();
      ctx.restore();
    }
    // Les étoiles des lieux de concert
    for (let k = 0; k < starRank.length; k++) {
      const i = starRank[k];
      if (i === undefined || sh[i] !== FR) continue;
      const a = Math.min(1, al[i]);
      if (a < 0.03) continue;
      const big = k < MAJOR, x = dx[i], y = dy[i], on = hl === k || (hl === ALL && big);
      const pulse = L.reduced ? 1 : 0.85 + 0.15 * Math.sin(t * 2.2 + k * 1.7);
      const g = (on ? 80 : big ? 36 : 16) * pulse;
      ctx.globalAlpha = a * (on ? 0.95 : big ? 0.6 : 0.45);
      ctx.drawImage(glow, x - g / 2, y - g / 2, g, g);
      ctx.globalAlpha = a;
      ctx.lineWidth = on ? 1.6 : 1.3;
      ctx.strokeStyle = on ? PAL[C.CREAM] : PAL[C.GOLD];
      ctx.beginPath();
      triPath(x, y, on ? 7.5 : big ? 5.2 : 3.2, -Math.PI / 2 + (on && !L.reduced ? t * 0.8 : 0));
      ctx.stroke();
      if (hl === k && !L.reduced) { // ondes triangulaires autour du lieu survolé
        ctx.lineWidth = 1;
        ctx.strokeStyle = PAL[C.GOLD];
        for (let j = 0; j < 2; j++) {
          const q = (t * 0.7 + j * 0.5) % 1;
          ctx.globalAlpha = a * (1 - q) * 0.75;
          ctx.beginPath();
          triPath(x, y, 10 + q * 32, -Math.PI / 2);
          ctx.stroke();
        }
      }
    }
  }

  function drawWaves(t) {
    ctx.strokeStyle = PAL[C.GOLD];
    ctx.lineWidth = 1;
    for (let w = waves.length - 1; w >= 0; w--) {
      const q = (t - waves[w].t) / 0.9;
      if (q >= 1) { waves.splice(w, 1); continue; }
      ctx.globalAlpha = (1 - q) * 0.6;
      ctx.beginPath();
      triPath(waves[w].x, waves[w].y, 8 + L.ease.outCubic(q) * 150, -Math.PI / 2 + q * 0.8);
      ctx.stroke();
    }
  }

  // ---------- Clic : onde de choc ----------
  function burst(x, y) {
    if (L.reduced) return;
    const RB = 260, RB2 = RB * RB;
    for (let i = 0; i < N; i++) {
      const ddx = px[i] - x, ddy = py[i] - y, d2 = ddx * ddx + ddy * ddy;
      if (d2 < RB2 && d2 > 0.01) {
        const d = Math.sqrt(d2), q = 1 - d / RB;
        vx[i] += (ddx / d) * q * 24;
        vy[i] += (ddy / d) * q * 24;
      }
    }
    waves.push({ x, y, t: L.state.time });
  }
  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest && e.target.closest('a, button, input, textarea, select, label, img, iframe, .photo__frame, .shot, .album__stage, .menu, .lightbox, .agenda__frame')) return;
    burst(e.clientX, e.clientY);
  });

  // ---------- API ----------
  const api = {
    intro() {
      if (started) return;
      started = true;
      t0 = L.state.time;
      // Le logo d'origine se dissout de gauche à droite pendant que les triangles naissent
      if (markEl) markEl.classList.add('is-out');
    },
    highlight(k) {
      hl = k === 'all' ? ALL : k == null || k === '' || isNaN(+k) || +k < 0 ? -1 : +k;
    },
    starPos(k) {
      const i = starRank[k];
      if (FR < 0 || i === undefined) return null;
      return { x: dx[i], y: dy[i], on: cur === FR && sh[i] === FR && al[i] > 0.45 };
    },
    get active() { return cur >= 0 ? shapes[cur].name : null; },
    pause(on) { paused = !!on; },
    burst,
    measure,
  };
  window.Constellation = api;
  if (L.reduced) api.intro();
  setTimeout(api.intro, 5000); // filet de sécurité si main.js ne démarre pas l'intro
})();
