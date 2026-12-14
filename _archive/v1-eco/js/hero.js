/* =========================================================
   LOCKINS — Hero : landes au crépuscule (canvas génératif)
   Ciel, étoiles, lune à sa phase réelle, crêtes en couches,
   cromlech, menhir, brume et poussières — parallaxe souris
   et « travelling » au défilement.
   ========================================================= */
(function () {
  'use strict';

  const hero = document.querySelector('.hero');
  if (!hero || !window.L) return;

  const stage = hero.querySelector('.hero__stage');
  const bg = hero.querySelector('.hero__canvas--bg');
  const fg = hero.querySelector('.hero__canvas--fg');
  const bctx = bg.getContext('2d');
  const fctx = fg.getContext('2d');
  const word = hero.querySelector('.hero__word');
  const letters = Array.from(hero.querySelectorAll('.hero__letter'));
  const ui = hero.querySelector('.hero__ui');
  const shade = hero.querySelector('.hero__shade');
  const manifesto = document.querySelector('.manifesto');

  letters.forEach((el, i) => el.firstElementChild.style.setProperty('--i', i));

  const LAYERS = [
    { base: .60, amp: .22, freq: 1.5, seed: 11, c1: '#2b3140', c2: '#202532', depth: .07, ridged: true },
    { base: .70, amp: .15, freq: 2.3, seed: 23, c1: '#1c212c', c2: '#161a23', depth: .2, ridged: true },
    { base: .80, amp: .09, freq: 3.0, seed: 37, c1: '#12151e', c2: '#0e1118', depth: .42, stones: true },
    { base: .96, amp: .07, freq: 2.0, seed: 51, c1: '#08090d', c2: '#040507', depth: .95, front: true, menhir: true },
  ];
  const FOG = [
    { after: 0, y: .63, h: .34, a: .32, speed: 7 },
    { after: 1, y: .73, h: .30, a: .38, speed: 11 },
    { after: 2, y: .84, h: .26, a: .44, speed: 16 },
    { after: 3, y: .95, h: .2, a: .5, speed: 24, front: true },
  ];
  const SPEED = [0.62, 0.9, 0.72, 1.0, 0.7, 0.92, 0.66];

  let W = 0, H = 0, AH = 0, DPR = 1, layerW = 0;
  let canvases = [];
  let stars = [];
  let motes = [];
  let fogTex = null;
  let shoot = null, nextShoot = 5;
  let progress = 0, intro = 0, ready = false, active = true;
  const moon = L.moon();

  /* ---------- Construction ---------- */

  function ridgeY(cfg, x) {
    // échelle indépendante du format : pas de pics « aiguilles » sur mobile
    const nx = (x / Math.max(W, 1000)) * cfg.freq;
    let n = L.fbm(nx, cfg.seed, 5);
    if (cfg.ridged) n = 1 - Math.abs(n) * 1.6 - 0.25;
    else n = n * 1.1 + 0.4;
    n = L.clamp(n, -0.2, 1.1);
    return cfg.base * H - n * cfg.amp * AH;
  }

  function buildLayer(cfg) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(layerW * DPR);
    c.height = Math.ceil(H * DPR);
    const x = c.getContext('2d');
    x.scale(DPR, DPR);

    const ys = [];
    for (let px = 0; px <= layerW + 4; px += 3) ys.push([px, ridgeY(cfg, px)]);

    const top = Math.min(...ys.map(p => p[1]));
    const g = x.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, cfg.c1);
    g.addColorStop(1, cfg.c2);

    x.beginPath();
    x.moveTo(0, H);
    ys.forEach(p => x.lineTo(p[0], p[1]));
    x.lineTo(layerW, H);
    x.closePath();
    x.fillStyle = g;
    x.fill();

    // liseré de lune sur la crête
    x.beginPath();
    ys.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
    x.strokeStyle = cfg.front ? 'rgba(166,184,209,.10)' : 'rgba(166,184,209,.16)';
    x.lineWidth = 1;
    x.stroke();

    const rand = L.rng(cfg.seed * 97);

    // Cromlech sur la colline la plus haute (côté lune)
    if (cfg.stones) {
      let best = null;
      ys.forEach(p => {
        if (p[0] > layerW * 0.56 && p[0] < layerW * 0.74 && (!best || p[1] < best[1])) best = p;
      });
      if (best) {
        const cx = best[0];
        const unit = Math.max(2.4, Math.min(W, H) * 0.0058);
        for (let i = -4; i <= 4; i++) {
          if (i === 0 && rand() > 0.5) continue;
          const sx = cx + i * unit * 3.1 + (rand() - .5) * unit;
          const gy = ridgeY(cfg, sx) + unit * 0.6;
          const h = unit * (2.4 + rand() * 2.2) * (1 - Math.abs(i) * 0.05);
          const w = unit * (1 + rand() * 0.7);
          x.beginPath();
          x.moveTo(sx - w / 2, gy);
          x.lineTo(sx - w / 2, gy - h + w * .4);
          x.quadraticCurveTo(sx - w / 2, gy - h, sx, gy - h - unit * .2);
          x.quadraticCurveTo(sx + w / 2, gy - h, sx + w / 2, gy - h + w * .5);
          x.lineTo(sx + w / 2, gy);
          x.closePath();
          x.fillStyle = cfg.c1;
          x.fill();
          x.strokeStyle = 'rgba(166,184,209,.18)';
          x.stroke();
        }
      }
    }

    // Menhir au premier plan
    if (cfg.menhir) {
      const mx = layerW * (W < 700 ? 0.2 : 0.15);
      const gy = ridgeY(cfg, mx) + H * 0.03;
      const h = H * (W < 700 ? 0.14 : 0.2);
      const w = Math.max(18, W * 0.028);
      x.beginPath();
      x.moveTo(mx - w * .55, gy);
      x.bezierCurveTo(mx - w * .62, gy - h * .5, mx - w * .5, gy - h * .85, mx - w * .1, gy - h);
      x.bezierCurveTo(mx + w * .25, gy - h * 1.03, mx + w * .45, gy - h * .8, mx + w * .52, gy - h * .5);
      x.bezierCurveTo(mx + w * .56, gy - h * .3, mx + w * .6, gy - h * .1, mx + w * .6, gy);
      x.closePath();
      x.fillStyle = cfg.c1;
      x.fill();
      x.strokeStyle = 'rgba(166,184,209,.12)';
      x.stroke();
    }
    return c;
  }

  function buildFog() {
    const c = document.createElement('canvas');
    const w = 1024, h = 256;
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    const r = L.rng(7);
    for (let i = 0; i < 110; i++) {
      const bx = r() * w, by = h * (0.3 + r() * 0.45), rad = 30 + r() * 120;
      for (const ox of [-w, 0, w]) {
        const g = x.createRadialGradient(bx + ox, by, 0, bx + ox, by, rad);
        g.addColorStop(0, `rgba(196,206,222,${0.05 + r() * 0.04})`);
        g.addColorStop(1, 'rgba(196,206,222,0)');
        x.fillStyle = g;
        x.fillRect(bx + ox - rad, by - rad, rad * 2, rad * 2);
      }
    }
    return c;
  }

  function buildStars() {
    const r = L.rng(3);
    const n = Math.round(Math.min(260, (W * H) / 5200));
    stars = Array.from({ length: n }, () => ({
      x: r() * W,
      y: Math.pow(r(), 1.4) * H * 0.62,
      s: r() < 0.9 ? 0.6 + r() * 0.8 : 1.4 + r() * 0.8,
      a: 0.15 + r() * 0.7,
      sp: 0.4 + r() * 2.2,
      ph: r() * Math.PI * 2,
    }));
  }

  function buildMotes() {
    const r = L.rng(9);
    const n = W < 700 ? 34 : 70;
    motes = Array.from({ length: n }, () => newMote(r, true));
  }
  function newMote(r = Math.random, anywhere = false) {
    return {
      x: r() * W,
      y: anywhere ? H * (0.35 + r() * 0.65) : H * (0.9 + r() * 0.15),
      vx: (r() - 0.5) * 6,
      vy: -(4 + r() * 14),
      s: 0.5 + r() * 1.5,
      a: 0.12 + r() * 0.45,
      ph: r() * 10,
      px: 0, py: 0,
    };
  }

  function resize() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    AH = Math.min(H, Math.max(W, 520) * 0.8);
    DPR = Math.min(window.devicePixelRatio || 1, 1.75);
    layerW = W * 1.22;
    [bg, fg].forEach(c => {
      c.width = Math.round(W * DPR);
      c.height = Math.round(H * DPR);
    });
    canvases = LAYERS.map(buildLayer);
    if (!fogTex) fogTex = buildFog();
    buildStars();
    buildMotes();
  }

  /* ---------- Dessin ---------- */

  function drawSky(ctx, t, dolly) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#06070b');
    g.addColorStop(0.35, '#0d1019');
    g.addColorStop(0.62, '#1d2230');
    g.addColorStop(1, '#2a3040');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const sx = -L.mouse.sx * 6, sy = -L.mouse.sy * 4 + dolly * H * 0.04;
    ctx.fillStyle = '#fff';
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
      ctx.globalAlpha = s.a * tw;
      ctx.fillRect(s.x + sx, s.y + sy, s.s, s.s);
    }
    ctx.globalAlpha = 1;

    // étoile filante
    nextShoot -= L.state.dt;
    if (!shoot && nextShoot <= 0 && !L.reduced) {
      shoot = { x: W * (0.3 + Math.random() * 0.6), y: H * (0.05 + Math.random() * 0.2), life: 0, dur: 0.9 + Math.random() * 0.5, ang: Math.PI * (0.78 + Math.random() * 0.1) };
      nextShoot = 6 + Math.random() * 9;
    }
    if (shoot) {
      shoot.life += L.state.dt;
      const p = shoot.life / shoot.dur;
      if (p >= 1) shoot = null;
      else {
        const len = 140 * Math.sin(p * Math.PI);
        const hx = shoot.x + Math.cos(shoot.ang) * p * W * 0.25;
        const hy = shoot.y + Math.sin(shoot.ang) * p * W * 0.25;
        const gr = ctx.createLinearGradient(hx, hy, hx - Math.cos(shoot.ang) * len, hy - Math.sin(shoot.ang) * len);
        gr.addColorStop(0, 'rgba(255,255,255,.85)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = gr;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - Math.cos(shoot.ang) * len, hy - Math.sin(shoot.ang) * len);
        ctx.stroke();
      }
    }
  }

  function drawMoon(ctx, dolly, level) {
    const R = L.clamp(Math.min(W, H) * 0.048, 16, 58);
    const mx = W * (W < 700 ? 0.74 : 0.73) - L.mouse.sx * 10;
    const my = H * (W < 700 ? 0.3 : 0.27) - L.mouse.sy * 6 + dolly * H * 0.06;

    // halo
    const halo = ctx.createRadialGradient(mx, my, R * 0.8, mx, my, R * (7 + level * 2));
    halo.addColorStop(0, `rgba(200,214,235,${0.14 + level * 0.08})`);
    halo.addColorStop(1, 'rgba(200,214,235,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(mx - R * 10, my - R * 10, R * 20, R * 20);

    // disque sombre (lumière cendrée)
    ctx.beginPath();
    ctx.arc(mx, my, R, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1e29';
    ctx.fill();

    // partie éclairée selon la phase réelle
    const k = moon.illum;
    const waxing = moon.phase < 0.5;
    ctx.save();
    ctx.translate(mx, my);
    if (!waxing) ctx.scale(-1, 1);
    ctx.beginPath();
    ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false);
    ctx.ellipse(0, 0, Math.max(0.01, Math.abs(R * (1 - 2 * k))), R, 0, Math.PI / 2, -Math.PI / 2, k < 0.5);
    ctx.closePath();
    const lg = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
    lg.addColorStop(0, '#f2f5f9');
    lg.addColorStop(1, '#c9d2df');
    ctx.fillStyle = lg;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = 'rgba(30,36,50,.10)';
    [[-.3, -.2, .28], [.25, .15, .2], [-.05, .4, .16], [.35, -.35, .12]].forEach(c => {
      ctx.beginPath();
      ctx.arc(c[0] * R, c[1] * R, c[2] * R, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawLayer(ctx, i, t, dolly) {
    const cfg = LAYERS[i];
    const d = cfg.depth;
    const s = 1 + dolly * d * 0.6 + (1 - intro) * d * 0.18;
    const ox = -L.mouse.sx * d * 48 + Math.sin(t * 0.08) * d * 10;
    const oy = -L.mouse.sy * d * 14 + dolly * d * H * 0.42 + (1 - intro) * d * H * 0.06;
    const dw = layerW * s, dh = H * s;
    ctx.drawImage(canvases[i], (W - dw) / 2 + ox, H - dh + oy, dw, dh);
  }

  function drawFog(ctx, f, t, dolly) {
    if (!fogTex) return;
    const h = H * f.h * (1 + dolly * 0.6);
    const w = h * 4;
    const y = H * f.y - h / 2 + (f.front ? 0 : dolly * H * 0.1 * (f.after + 1));
    const off = ((t * f.speed + L.mouse.sx * 30 * (f.after + 1) * 0.3) % w + w) % w;
    ctx.globalAlpha = L.clamp(f.a + dolly * 0.5, 0, 1);
    for (let x = -off; x < W; x += w) ctx.drawImage(fogTex, x, y, w, h);
    ctx.globalAlpha = 1;
  }

  function drawMotes(ctx, t, dt, level) {
    const mx = L.mouse.x, my = L.mouse.y;
    ctx.fillStyle = '#fff';
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.x += (m.vx + Math.sin(t * 0.7 + m.ph) * 6) * dt;
      m.y += m.vy * dt * (1 + level * 1.5);
      const dx = m.x - mx, dy = m.y - my, dd = dx * dx + dy * dy;
      if (dd < 16000) {
        const k = (1 - dd / 16000) * 80 * dt;
        const inv = 1 / Math.sqrt(dd + 0.01);
        m.px += dx * inv * k;
        m.py += dy * inv * k;
      }
      m.px *= 0.95; m.py *= 0.95;
      if (m.y < H * 0.25 || m.x < -20 || m.x > W + 20) motes[i] = newMote();
      const fl = 0.6 + 0.4 * Math.sin(t * 2.3 + m.ph * 3);
      const lifeFade = L.clamp((m.y - H * 0.25) / (H * 0.2));
      ctx.globalAlpha = m.a * fl * lifeFade * (1 + level);
      ctx.beginPath();
      ctx.arc(m.x + m.px, m.y + m.py, m.s * (1 + level * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Boucle ---------- */

  function measure(st) {
    const dist = Math.max(1, hero.offsetHeight - window.innerHeight);
    const top = hero.offsetTop;
    return L.clamp((st.scroll - top) / dist, 0, 1.2);
  }

  L.on(st => {
    progress = measure(st);
    const covered = progress >= 1;

    if (covered && active) { active = false; stage.style.visibility = 'hidden'; }
    else if (!covered && !active) { active = true; stage.style.visibility = ''; }
    if (!active) return;

    const t = st.time, dt = st.dt;
    if (ready && intro < 1) intro = Math.min(1, intro + dt / 2.6);
    const ie = L.ease.outCubic(intro);
    const level = window.LockinsAudio ? window.LockinsAudio.level() : 0;
    const dolly = L.ease.inOutSine(L.clamp(progress));

    const introSave = intro; intro = ie;

    // arrière-plan
    bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSky(bctx, t, dolly);
    drawMoon(bctx, dolly, level);
    for (let i = 0; i < 3; i++) {
      drawLayer(bctx, i, t, dolly);
      FOG.filter(f => f.after === i).forEach(f => drawFog(bctx, f, t, dolly));
    }

    // premier plan
    fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    fctx.clearRect(0, 0, W, H);
    drawLayer(fctx, 3, t, dolly);
    FOG.filter(f => f.after === 3).forEach(f => drawFog(fctx, f, t, dolly));
    drawMotes(fctx, t, dt, level);

    intro = introSave;

    // mot « Lockins » : parallaxe + envol des lettres
    const wx = -L.mouse.sx * 0.6 * 30, wy = -L.mouse.sy * 0.6 * 10;
    word.style.transform = `translate3d(${wx.toFixed(2)}px, ${(wy + dolly * H * 0.12).toFixed(2)}px, 0)`;
    const pl = L.clamp(progress / 0.55);
    letters.forEach((el, i) => {
      const e = L.ease.inOutCubic(pl);
      const y = -e * H * SPEED[i] * 0.9;
      const x = (i - 3) * e * W * 0.035;
      const r = (i - 3) * e * 4;
      const o = 1 - L.clamp((pl - 0.25) / 0.6);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg)`;
      el.style.opacity = o.toFixed(3);
    });

    ui.style.opacity = (1 - L.clamp(progress * 3.4)).toFixed(3);
    ui.style.transform = `translate3d(0, ${(-progress * 140).toFixed(1)}px, 0)`;
    shade.style.opacity = (L.clamp((progress - 0.28) / 0.72) * 0.8).toFixed(3);

    if (manifesto) {
      const rr = 18 * (1 - L.clamp((progress - 0.5) / 0.5));
      manifesto.style.setProperty('--radius-top', rr.toFixed(1) + 'px');
    }
  });

  resize();
  L.onResize(resize);
  document.addEventListener('lockins:ready', () => { ready = true; });

  // texte de phase de lune dans le hero
  const moonEl = document.querySelector('.js-moon');
  if (moonEl) moonEl.textContent = `${moon.name} · ${Math.round(moon.illum * 100)} %`;
})();
