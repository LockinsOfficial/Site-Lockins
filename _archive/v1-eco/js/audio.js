/* =========================================================
   LOCKINS — ambiance sonore générative (Web Audio)
   Bourdon en ré (comme une cornemuse) + mélodie modale
   ornementée façon low whistle. Uniquement sur clic.
   ========================================================= */
(function () {
  'use strict';

  const btn = document.querySelector('.sound');
  if (!btn) return;
  const stateEl = btn.querySelector('.sound__state');

  let ctx = null, master, analyser, data, melBus;
  let playing = false, timer = null, stopTimer = null;
  let lvl = 0, idx = 3;

  // Ré dorien / mixolydien pentatonique
  const SCALE = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99];

  function impulse(sec, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * sec);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    data = new Uint8Array(analyser.fftSize);
    master.connect(comp);
    comp.connect(analyser);
    analyser.connect(ctx.destination);

    const verb = ctx.createConvolver();
    verb.buffer = impulse(3.4, 2.4);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    verb.connect(wet);
    wet.connect(master);

    // Bourdon
    const drone = ctx.createGain();
    drone.gain.value = 0.13;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 560;
    lp.Q.value = 0.7;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 240;
    lfo.connect(lfoAmt);
    lfoAmt.connect(lp.frequency);
    lfo.start();
    [[73.42, -5, .3], [73.42, 6, .3], [110, -3, .26], [110, 4, .26], [146.83, 2, .14]].forEach(([fq, cents, g]) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = fq;
      o.detune.value = cents;
      const gn = ctx.createGain();
      gn.gain.value = g;
      o.connect(gn);
      gn.connect(lp);
      o.start();
    });
    lp.connect(drone);
    drone.connect(master);
    drone.connect(verb);

    // Bus mélodique avec écho
    melBus = ctx.createGain();
    melBus.gain.value = 1;
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.43;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2200;
    melBus.connect(master);
    melBus.connect(verb);
    melBus.connect(delay);
    delay.connect(tone);
    tone.connect(fb);
    fb.connect(delay);
    tone.connect(master);
    return true;
  }

  function note(freq, when, dur, peak = 0.11) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.4;
    const vibAmt = ctx.createGain();
    vibAmt.gain.setValueAtTime(0, when);
    vibAmt.gain.linearRampToValueAtTime(14, when + Math.min(0.35, dur * 0.6));
    vib.connect(vibAmt);
    vibAmt.connect(o.detune);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.05);
    g.gain.setTargetAtTime(peak * 0.7, when + 0.1, 0.2);
    g.gain.setTargetAtTime(0, when + dur, 0.18);
    o.connect(f);
    f.connect(g);
    g.connect(melBus);
    o.start(when);
    vib.start(when);
    o.stop(when + dur + 1.2);
    vib.stop(when + dur + 1.2);
  }

  function phrase() {
    if (!playing) return;
    const now = ctx.currentTime + 0.05;
    if (Math.random() < 0.22) {
      timer = setTimeout(phrase, 700 + Math.random() * 900);
      return;
    }
    const steps = [-2, -1, -1, 1, 1, 2, 0];
    idx = Math.max(0, Math.min(SCALE.length - 1, idx + steps[Math.floor(Math.random() * steps.length)]));
    const dur = [0.42, 0.42, 0.84, 1.26][Math.floor(Math.random() * 4)];
    let t = now;
    if (Math.random() < 0.3 && idx < SCALE.length - 1) {
      note(SCALE[idx + 1], t, 0.06, 0.07); // ornement (cut)
      t += 0.07;
    }
    note(SCALE[idx], t, dur);
    timer = setTimeout(phrase, (dur + 0.07) * 1000);
  }

  function start() {
    if (!ctx && !build()) return;
    clearTimeout(stopTimer);
    ctx.resume();
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0.85, t + 2.5);
    playing = true;
    clearTimeout(timer);
    timer = setTimeout(phrase, 2200);
    btn.classList.add('is-on');
    btn.setAttribute('aria-pressed', 'true');
    if (stateEl) stateEl.textContent = 'on';
  }

  function stop() {
    playing = false;
    clearTimeout(timer);
    btn.classList.remove('is-on');
    btn.setAttribute('aria-pressed', 'false');
    if (stateEl) stateEl.textContent = 'off';
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0, t + 1.2);
    stopTimer = setTimeout(() => ctx.suspend(), 1400);
  }

  btn.addEventListener('click', () => (playing ? stop() : start()));
  btn.setAttribute('aria-label', 'Ambiance sonore (bourdon génératif)');

  window.LockinsAudio = {
    level() {
      if (!ctx || !analyser || ctx.state !== 'running') { lvl *= 0.92; return lvl; }
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / (data.length / 4));
      lvl += (Math.min(1, rms * 3.2) - lvl) * 0.15;
      return lvl;
    },
    get playing() { return playing; },
  };
})();
