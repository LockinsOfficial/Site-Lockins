/* =========================================================
   LOCKINS — discographie : lecteurs Bandcamp à la demande
   Rien n'est chargé depuis Bandcamp (ni cookies) avant un clic.
   Un seul lecteur à la fois : en ouvrir un referme le précédent,
   la musique ne se superpose jamais.
   La pochette s'ouvre depuis le bouton de lecture, à l'endroit
   même où Bandcamp place le sien. Choisir un titre recharge le
   lecteur sur ce titre ; l'ancien reste visible en attendant.
   Si Bandcamp tarde à répondre, la note propose d'écouter
   directement sur Bandcamp.
   Refermer un disque arrête sa musique. Faire défiler la page ne
   coupe rien : le disque reste ouvert et la musique continue.
   ========================================================= */
(function () {
  'use strict';
  const L = window.L;
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const NB = ' ';
  const BASE = 'https://bandcamp.com/EmbeddedPlayer/';
  // Lecteur « minimal » : la pochette en grand, lecture en bas à gauche
  const OPTS = 'size=large/bgcol=333333/linkcol=e8b04a/minimal=true/';
  const reduced = !!(L && L.reduced);
  const SLOW = 7000;   // ms sans réponse de Bandcamp avant de proposer le lien direct
  // Les mots écrits par ce script, en français ou en anglais (site anglais : en/)
  const EN = /^en/i.test(document.documentElement.lang);
  const W = EN ? {
    tarde: 'Bandcamp is slow to respond… ', direct: 'Listen directly on Bandcamp ↗', lecteur: 'Bandcamp player: ',
    pret: t => 'Ready: ' + quote(t) + '. Press play on the cover.', charge: t => 'Loading ' + quote(t) + '…',
  } : {
    tarde: 'Bandcamp tarde à répondre… ', direct: 'Écouter directement sur Bandcamp' + NB + '↗', lecteur: 'Lecteur Bandcamp' + NB + ': ',
    pret: t => 'Prêt' + NB + ': ' + quote(t) + '. Lancez la lecture sur la pochette.', charge: t => 'Chargement de ' + quote(t) + '…',
  };

  const players = $$('.player[data-bc]').map(el => {
    // Le disque entier : sur la page unique, le menu déroulant <details class="disc"> ; « .release »
    // était le bloc des anciennes pages séparées. Sans lui, les titres restaient sans effet.
    const rel = el.closest('.disc, .release');
    const note = rel ? rel.querySelector('.player__note') : null;
    return {
      el,
      id: el.dataset.bc,                       // « album=… » ou « track=… »
      name: el.dataset.name || '',
      start: el.querySelector('.player__start'),
      note,
      noteTxt: note ? note.textContent : '',
      tracks: rel ? $$('.track[data-t]', rel) : [],
      frame: null,
      src: '',
    };
  });
  if (!players.length) return;
  let live = null;

  const srcFor = (p, t) => BASE + p.id + '/' + OPTS +
    (t > 1 && p.id.indexOf('album=') === 0 ? 't=' + t + '/' : '') + 'transparent=true/';
  const say = (p, txt) => { if (p.note) p.note.textContent = txt; };
  function quote(s) { return EN ? '“' + s + '”' : '«' + NB + s + NB + '»'; }

  // Bandcamp répond parfois lentement : on laisse une porte de sortie
  function late(p) {
    if (!p.note) return;
    say(p, W.tarde);
    const a = document.createElement('a');
    a.href = p.start ? p.start.href : 'https://lockins.bandcamp.com/';
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = W.direct;
    p.note.appendChild(a);
  }

  function close(p) {
    $$('.player__frame', p.el).forEach(f => f.remove());
    p.frame = null;
    p.src = '';
    p.el.classList.remove('is-covered', 'is-loaded');
    say(p, p.noteTxt);
    p.tracks.forEach(b => b.classList.remove('is-cued'));
  }

  function frame(p, src, title, swap, byKey) {
    const f = document.createElement('iframe');
    f.className = 'player__frame' + (swap ? ' is-swap' : '');
    f.title = W.lecteur + p.name;
    f.setAttribute('allow', 'autoplay; encrypted-media');
    const wait = setTimeout(() => { if (p.frame === f) late(p); }, SLOW);
    f.addEventListener('load', () => {
      clearTimeout(wait);
      if (p.frame !== f) return;               // remplacé entre-temps par un autre titre
      f.classList.add('is-shown');
      p.el.classList.add('is-loaded');
      say(p, W.pret(title));
      // l'ancien lecteur s'en va une fois le nouveau affiché
      setTimeout(() => $$('.player__frame', p.el).forEach(o => { if (o !== p.frame) o.remove(); }), 550);
      if (byKey) f.focus();
    }, { once: true });
    f.src = src;
    p.el.appendChild(f);
    p.frame = f;
    p.src = src;
  }

  function open(p, t, byKey) {
    if (live && live !== p) close(live);
    live = p;
    const src = srcFor(p, t);
    const tr = p.tracks.find(b => +b.dataset.t === t);
    const title = tr ? tr.querySelector('.track__t').textContent.replace(/^\s*(Écouter|Listen to)\s*/, '').trim() : p.name;
    p.tracks.forEach(b => b.classList.toggle('is-cued', b === tr && p.tracks.length > 1));
    if (src === p.src) return;
    say(p, W.charge(title));
    if (!p.frame) {
      frame(p, src, title, false, byKey);
      p.el.classList.add('is-covered');      // la constellation lâche la forme…
      const S = window.Constellation;
      if (S && !reduced) {                   // … dans une onde de choc
        const r = p.el.getBoundingClientRect();
        S.burst(r.left + r.width * 0.12, r.top + r.height * 0.88);
      }
    } else {
      frame(p, src, title, true, byKey);
    }
  }

  players.forEach(p => {
    if (p.start) p.start.addEventListener('click', e => { e.preventDefault(); open(p, 1, e.detail === 0); });
    p.tracks.forEach(b => b.addEventListener('click', e => open(p, +b.dataset.t || 1, e.detail === 0)));
    // Le disque refermé (un clic sur son titre), son lecteur s'en va et la musique s'arrête.
    // Le site ouvre parfois un disque tout seul (lien direct), il n'en ferme jamais : une
    // fermeture vient toujours du visiteur.
    const disc = p.el.closest('details');
    if (disc) disc.addEventListener('toggle', () => {
      if (disc.open || !p.frame) return;
      close(p);
      if (live === p) live = null;
    });
  });
})();
