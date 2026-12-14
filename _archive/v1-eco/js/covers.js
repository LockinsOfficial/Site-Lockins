/* =========================================================
   LOCKINS — pochettes génératives (canvas)
   tan : feu · mor : mer · avel : vent · samhain : éclipse
   L'animation accélère au survol.
   ========================================================= */
(function () {
  'use strict';
  if (!window.L) return;

  const TAU = Math.PI * 2;

  const DRAW = {
    // Feu : anneaux qui montent comme une flamme
    tan(ctx, w, h, t) {
      ctx.fillStyle = '#0f111a';
      ctx.fillRect(0, 0, w, h);
      const N = 30, cx = w * 0.5, cy = h * 0.7;
      for (let i = 1; i <= N; i++) {
        const k = i / N;
        const r = k * w * 0.4;
        ctx.beginPath();
        for (let j = 0; j <= 90; j++) {
          const a = (j / 90) * TAU;
          const up = Math.sin(a) < 0;
          const n = L.noise(Math.cos(a) * 1.4 + k * 2.2, Math.sin(a) * 1.4 - t * 0.9);
          const rr = r + n * r * 0.22;
          const x = cx + Math.cos(a) * rr + Math.sin(t * 0.6 + k * 3) * k * 6;
          const y = cy + Math.sin(a) * rr * (up ? 1 + k * 1.5 : 0.62);
          j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(255,255,255,${(0.75 - k * 0.6).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    },

    // Mer : lignes de houle
    mor(ctx, w, h, t) {
      ctx.fillStyle = '#0f111a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(w * 0.72, h * 0.24, w * 0.08, 0, TAU);
      ctx.stroke();
      const N = 34;
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1);
        const y0 = h * (0.38 + k * 0.58);
        const amp = 2 + k * k * h * 0.05;
        ctx.beginPath();
        for (let x = -4; x <= w + 4; x += 6) {
          const y = y0 + Math.sin(x * 0.014 + t * 1.1 + i * 0.45) * amp * 0.6 + L.noise(x * 0.008, i * 0.23 + t * 0.25) * amp * 1.6;
          x > -4 ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = `rgba(255,255,255,${(0.18 + k * 0.6).toFixed(3)})`;
        ctx.stroke();
      }
    },

    // Vent : lignes de courant
    avel(ctx, w, h, t, seed) {
      ctx.fillStyle = '#0f111a';
      ctx.fillRect(0, 0, w, h);
      const r = L.rng(seed);
      const N = Math.round((w * h) / 1900);
      ctx.lineWidth = 1;
      for (let i = 0; i < N; i++) {
        let x = r() * w, y = r() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 22; s++) {
          const a = L.noise(x * 0.0045, y * 0.0045 + t * 0.12) * TAU * 0.9 + 0.3;
          x += Math.cos(a) * 5;
          y += Math.sin(a) * 5;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(255,255,255,${(0.12 + r() * 0.35).toFixed(3)})`;
        ctx.stroke();
      }
    },

    // Samhain : éclipse et couronne
    samhain(ctx, w, h, t) {
      ctx.fillStyle = '#0f111a';
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5, cy = h * 0.46, R = w * 0.2;
      ctx.lineWidth = 1;
      for (let i = 0; i < 160; i++) {
        const a = (i / 160) * TAU + t * 0.05;
        const n = L.noise(Math.cos(a) * 1.6, Math.sin(a) * 1.6 + t * 0.5) * 0.5 + 0.5;
        const len = R * (0.15 + n * 0.95);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * R * 1.04, cy + Math.sin(a) * R * 1.04);
        ctx.lineTo(cx + Math.cos(a) * (R + len), cy + Math.sin(a) * (R + len));
        ctx.strokeStyle = `rgba(255,255,255,${(0.1 + n * 0.45).toFixed(3)})`;
        ctx.stroke();
      }
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, R * (2.1 + i * 0.22), 0, TAU);
        ctx.strokeStyle = `rgba(166,184,209,${0.22 - i * 0.045})`;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx + Math.sin(t * 0.3) * R * 0.04, cy, R, 0, TAU);
      ctx.fillStyle = '#0f111a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.stroke();
    },
  };

  const items = Array.from(document.querySelectorAll('.cover[data-cover]')).map((el, i) => {
    const canvas = el.querySelector('canvas');
    return {
      el, canvas,
      ctx: canvas.getContext('2d'),
      type: el.dataset.cover,
      big: el.classList.contains('cover--xl'),
      w: 0, h: 0,
      t: 3 + i * 7.3,
      speed: 0.2,
      hover: false,
      visible: false,
      seed: 100 + i * 17,
    };
  }).filter(it => DRAW[it.type]);

  function size(it) {
    const r = it.el.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    it.w = r.width; it.h = r.height;
    it.canvas.width = Math.round(r.width * dpr);
    it.canvas.height = Math.round(r.height * dpr);
    it.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(it);
  }
  function draw(it) {
    if (!it.w) return;
    DRAW[it.type](it.ctx, it.w, it.h, it.t, it.seed);
  }

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const it = items.find(x => x.el === e.target);
      if (it) it.visible = e.isIntersecting;
    });
  }, { rootMargin: '100px' });

  const ro = new ResizeObserver(entries => {
    entries.forEach(e => {
      const it = items.find(x => x.el === e.target);
      if (it) size(it);
    });
  });

  items.forEach(it => {
    io.observe(it.el);
    ro.observe(it.el);
    const host = it.el.closest('a') || it.el;
    host.addEventListener('pointerenter', () => (it.hover = true));
    host.addEventListener('pointerleave', () => (it.hover = false));
  });

  L.on(st => {
    for (const it of items) {
      if (!it.visible) continue;
      const target = it.hover ? 1.4 : it.big ? 0.35 : 0.12;
      it.speed = L.damp(it.speed, L.reduced ? 0 : target, 3, st.dt);
      if (it.speed < 0.002 && it.drawn) continue;
      it.t += st.dt * it.speed;
      draw(it);
      it.drawn = true;
    }
  });
})();
