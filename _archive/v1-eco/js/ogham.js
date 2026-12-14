/* =========================================================
   LOCKINS — Ogham & symboles celtiques (SVG générés)
   window.Ogham.render(svg, texte, options)
   window.Symbols.render(svg, nom)
   ========================================================= */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const f = n => Math.round(n * 100) / 100;

  /* ---------------------------------------------------------
     OGHAM — 4 familles (aicmí) de 1 à 5 traits
     b : sous la ligne · h : au-dessus · m : en travers (obliques)
     a : encoches (voyelles)
     --------------------------------------------------------- */
  const MAP = {
    B: ['b', 1], L: ['b', 2], F: ['b', 3], V: ['b', 3], W: ['b', 3], S: ['b', 4], N: ['b', 5], P: ['b', 1],
    H: ['h', 1], D: ['h', 2], T: ['h', 3], C: ['h', 4], K: ['h', 4], Q: ['h', 5],
    M: ['m', 1], G: ['m', 2], Z: ['m', 4], R: ['m', 5],
    A: ['a', 1], O: ['a', 2], U: ['a', 3], E: ['a', 4], I: ['a', 5], Y: ['a', 5], J: ['a', 5],
  };

  function parse(text) {
    const t = String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    const out = [];
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (ch === ' ' || ch === '-') { if (out.length && out[out.length - 1].space !== true) out.push({ space: true, src: ' ' }); continue; }
      if (ch === 'N' && t[i + 1] === 'G') { out.push({ src: 'NG', glyphs: [['m', 3]] }); i++; continue; }
      if (ch === 'X') { out.push({ src: 'X', glyphs: [['h', 4], ['b', 4]] }); continue; }
      if (MAP[ch]) out.push({ src: ch, glyphs: [MAP[ch]] });
    }
    while (out.length && out[out.length - 1].space) out.pop();
    return out;
  }

  function build(text, o = {}) {
    const u = o.u || 7;          // écart entre deux traits
    const len = o.len || 15;     // longueur d'un trait
    const gap = o.gap || 13;     // écart entre deux lettres
    const sw = o.sw || 1.5;
    const items = parse(text);
    const strokes = [];
    let x = 0;

    // marque d'ouverture (plume)
    const feather = u * 1.4;
    strokes.push([x - feather, -len * 0.5, x, 0], [x - feather, len * 0.5, x, 0]);
    x += gap * 0.9;

    items.forEach((it, idx) => {
      if (it.space) { x += gap * 1.4; return; }
      it.glyphs.forEach((g, gi) => {
        const [fam, n] = g;
        for (let k = 0; k < n; k++) {
          const sx = x + k * u;
          if (fam === 'b') strokes.push([sx, 0, sx, len]);
          else if (fam === 'h') strokes.push([sx, -len, sx, 0]);
          else if (fam === 'a') strokes.push([sx, -len * 0.38, sx, len * 0.38]);
          else strokes.push([sx - len * 0.32, len * 0.85, sx + len * 0.32, -len * 0.85]);
        }
        x += (n - 1) * u + (fam === 'm' ? len * 0.3 : 0);
        if (gi < it.glyphs.length - 1) x += gap * 0.8;
      });
      if (idx < items.length - 1) x += gap;
    });

    x += gap * 0.9;
    const end = x;
    strokes.push([end, 0, end + feather, -len * 0.5], [end, 0, end + feather, len * 0.5]);

    const stem = [-feather * 0.2, 0, end + feather * 0.2, 0];
    const total = end + feather * 2;
    const m = sw + 2;

    const line = (s, cls, i) =>
      `<line class="${cls}"${i != null ? ` pathLength="1" style="--i:${i}"` : ''} x1="${f(s[0])}" y1="${f(s[1])}" x2="${f(s[2])}" y2="${f(s[3])}"/>`;

    const all = [stem, ...strokes];
    const ink = all.map((s, i) => line(s, 'og-s', i)).join('');
    const ghost = o.ghost ? all.map(s => line(s, 'og-g')).join('') : '';

    let inner = (o.ghost ? `<g class="og-ghost">${ghost}</g>` : '') + `<g class="og-ink">${ink}</g>`;
    let viewBox;
    if (o.dir === 'v') {
      // lecture de bas en haut, comme sur les pierres levées
      inner = `<g transform="rotate(-90)" stroke-width="${sw}">${inner}</g>`;
      viewBox = [-len - m, -(end + feather) - m, (len + m) * 2, total + m * 2];
    } else {
      inner = `<g stroke-width="${sw}">${inner}</g>`;
      viewBox = [-feather - m, -len - m, total + m * 2, (len + m) * 2];
    }
    return { inner, viewBox: viewBox.map(f).join(' '), count: all.length, items, length: total, raw: `<g class="og-ink">${ink}</g>` };
  }

  function render(svg, text, o = {}) {
    if (!svg) return null;
    const dir = o.dir || svg.getAttribute('data-ogham-dir') || 'h';
    const res = build(text, Object.assign({}, o, { dir }));
    svg.setAttribute('viewBox', res.viewBox);
    svg.setAttribute('preserveAspectRatio', o.align || (dir === 'v' ? 'xMidYMax meet' : 'xMidYMid meet'));
    svg.classList.add('ogham-svg');
    svg.innerHTML = res.inner;
    return res;
  }

  const translit = text => parse(text).map(it => (it.space ? '·' : it.src)).join(' ');

  window.Ogham = { parse, build, render, translit };

  /* ---------------------------------------------------------
     SYMBOLES — repère [-100, 100]
     --------------------------------------------------------- */
  const P = (cls, d, extra = '') => `<path class="${cls}" pathLength="1" d="${d}"${extra}/>`;
  const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

  // Triskèle : trois spirales reliées au centre
  function triskele() {
    const D = 44, Rs = 34, turns = 2.15, T = turns * Math.PI * 2;
    let out = '';
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3;
      const pts = [];
      // courbe de liaison centre -> bord extérieur de la spirale
      const p0 = [0, 0], p1 = rot(15, -6, 0), p2 = [Rs, -D + 34], p3 = [Rs, -D];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, mt = 1 - t;
        pts.push([
          mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0],
          mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1],
        ]);
      }
      // spirale, de l'extérieur vers son centre
      for (let i = 1; i <= 160; i++) {
        const t = 1 - i / 160;
        const th = -T * (1 - t);
        const r = Rs * Math.pow(t, 0.92);
        pts.push([r * Math.cos(th), -D + r * Math.sin(th)]);
      }
      const d = pts.map((p, i) => {
        const q = rot(p[0], p[1], a);
        return (i ? 'L' : 'M') + f(q[0]) + ' ' + f(q[1]);
      }).join('');
      out += P('s-draw', d);
    }
    out += `<circle class="s-draw" pathLength="1" r="94"/>`;
    return out;
  }

  // Triquetra : trois vesica piscis entrelacées + cercle
  function triquetra() {
    const d = 45, rho = d * Math.sqrt(3);
    let out = `<circle class="s-draw" pathLength="1" r="${f(d * 1.33)}"/>`;
    for (let m = 0; m < 3; m++) {
      const th = Math.PI / 2 + (m * 2 * Math.PI) / 3;
      const inner = [d * Math.cos(th), d * Math.sin(th)];
      const tip = [2 * d * Math.cos(th + Math.PI), 2 * d * Math.sin(th + Math.PI)];
      out += P('s-draw',
        `M${f(inner[0])} ${f(inner[1])}A${f(rho)} ${f(rho)} 0 0 1 ${f(tip[0])} ${f(tip[1])}A${f(rho)} ${f(rho)} 0 0 1 ${f(inner[0])} ${f(inner[1])}Z`);
    }
    return out;
  }

  // Awen : trois rayons de lumière, trois points, deux cercles
  function awen() {
    return [
      `<circle class="s-draw" pathLength="1" r="92"/>`,
      `<circle class="s-draw" pathLength="1" r="80"/>`,
      P('s-draw', 'M0 -46 L0 62'),
      P('s-draw', 'M-14 -40 L-46 50'),
      P('s-draw', 'M14 -40 L46 50'),
      `<circle class="s-dot" cx="0" cy="-60" r="5.5"/>`,
      `<circle class="s-dot" cx="-24" cy="-52" r="5.5"/>`,
      `<circle class="s-dot" cx="24" cy="-52" r="5.5"/>`,
    ].join('');
  }

  // Cromlech : cercle de pierres levées sous la lune
  function cromlech() {
    const r = L.rng(42);
    let out = '';
    out += P('s-draw', 'M-96 28 L96 28');
    out += `<circle class="s-draw" pathLength="1" cx="0" cy="-52" r="17"/>`;
    out += `<ellipse class="s-draw" pathLength="1" cx="0" cy="34" rx="84" ry="24"/>`;
    const stones = [];
    const N = 11;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + 0.2;
      const depth = (Math.sin(a) + 1) / 2; // 0 = fond, 1 = devant
      stones.push({
        x: 84 * Math.cos(a),
        y: 34 + 24 * Math.sin(a),
        w: 8 + depth * 7 + r() * 2,
        h: 20 + depth * 24 + r() * 8,
        tilt: (r() - 0.5) * 0.12,
        depth,
      });
    }
    stones.sort((a, b) => a.depth - b.depth).forEach(s => {
      const hw = s.w / 2, top = s.y - s.h;
      const lean = s.tilt * s.h;
      const d =
        `M${f(s.x - hw)} ${f(s.y)}` +
        `L${f(s.x - hw + lean * 0.6)} ${f(top + s.w * 0.6)}` +
        `Q${f(s.x - hw + lean)} ${f(top)} ${f(s.x + lean * 0.4)} ${f(top - 1)}` +
        `Q${f(s.x + hw + lean)} ${f(top + 1)} ${f(s.x + hw + lean * 0.6)} ${f(top + s.w * 0.7)}` +
        `L${f(s.x + hw)} ${f(s.y)}Z`;
      out += P('s-draw s-stone', d);
    });
    return out;
  }

  // Roue de l'année (aperçu des concerts)
  function wheel() {
    let out = `<defs><linearGradient id="wheelMark" x1="0" x2="1"><stop offset="0" stop-color="#1c53bd"/><stop offset="1" stop-color="#53adfe"/></linearGradient></defs>`;
    out += `<circle r="40"/><circle r="24"/>`;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      out += `<line x1="${f(Math.cos(a) * 24)}" y1="${f(Math.sin(a) * 24)}" x2="${f(Math.cos(a) * 40)}" y2="${f(Math.sin(a) * 40)}"/>`;
    }
    out += `<g class="w-rot"><rect class="w-dot" x="-5" y="-37" width="10" height="10" rx="2"/></g>`;
    return out;
  }

  const LIB = { triskele, triquetra, awen, cromlech, wheel };
  window.Symbols = {
    render(svg, name) {
      const fn = LIB[name || svg.getAttribute('data-symbol')];
      if (!fn) return;
      svg.innerHTML = fn();
    },
  };
})();
