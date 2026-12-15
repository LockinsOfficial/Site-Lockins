/* Les vidéos : un lecteur YouTube par catégorie (section[data-reel]).
   Rien n'est chargé depuis YouTube avant le clic, hors les vignettes : le lecteur
   (youtube-nocookie.com) n'est créé qu'au lancement.
   La liste à droite choisit la vidéo : .reel__item[data-yt] pour une vidéo seule,
   .reel__item--group pour une playlist faite sur le site, qui déroule ses vidéos (.reel__sub[data-yt]). */
(function () {
  'use strict';

  // Ouverte directement depuis le disque (file://), la page n'envoie pas d'adresse d'origine à YouTube,
  // qui refuse alors de jouer la vidéo (erreur 153). Dans ce cas seulement, la vidéo s'ouvre sur YouTube.
  var local = location.protocol === 'file:';
  // Les mots écrits par ce script, en français ou en anglais (site anglais : en/)
  var EN = /^en/i.test(document.documentElement.lang);
  var W = EN ? { lecteur: 'YouTube player: ', lancer: 'Play the video: ' }
    : { lecteur: 'Lecteur YouTube : ', lancer: 'Lancer la vidéo : ' };

  function txt(el, sel) { var n = el.querySelector(sel); return n ? n.textContent : ''; }
  function title(btn) { return txt(btn, '.reel__t') || txt(btn, '.reel__sub-t'); }
  function meta(btn) { return btn.dataset.m || txt(btn, '.reel__m'); }

  document.querySelectorAll('[data-reel]').forEach(function (reel) {
    var screen = reel.querySelector('.reel__screen');
    var start = reel.querySelector('.reel__start');
    var choices = reel.querySelectorAll('.reel__item[data-yt], .reel__sub');
    var groups = reel.querySelectorAll('.reel__item--group');
    var current = reel.querySelector('.reel__item[data-yt].is-on, .reel__sub.is-on') || choices[0];

    function mark() {
      choices.forEach(function (b) { var on = b === current; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
      groups.forEach(function (g) { g.classList.toggle('has-on', !!g.parentNode.querySelector('.reel__sub.is-on')); });
    }

    function play() {
      var id = current.dataset.yt;
      if (local) { window.open('https://www.youtube.com/watch?v=' + encodeURIComponent(id), '_blank', 'noopener'); return; }
      var old = screen.querySelector('iframe');
      if (old) old.remove();
      var f = document.createElement('iframe');
      f.className = 'reel__frame';
      f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
      f.title = W.lecteur + title(current);
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      screen.appendChild(f);
      screen.classList.add('is-playing');
    }

    function pick(btn) {
      if (btn === current && screen.classList.contains('is-playing')) return;
      current = btn;
      mark();
      start.querySelector('.reel__poster').src = 'https://i.ytimg.com/vi/' + btn.dataset.yt + '/hqdefault.jpg';
      start.querySelector('.reel__now-t').textContent = title(btn);
      start.querySelector('.reel__now-m').textContent = meta(btn);
      start.setAttribute('aria-label', W.lancer + title(btn));
      play(); // choisir une vidéo, c'est vouloir la voir : on la lance tout de suite
    }

    // Une playlist : le bouton ouvre ou referme la liste de ses vidéos, sans lancer le lecteur
    groups.forEach(function (g) {
      g.addEventListener('click', function () {
        var open = g.getAttribute('aria-expanded') !== 'true';
        g.setAttribute('aria-expanded', String(open));
        g.parentNode.classList.toggle('is-open', open);
      });
    });

    start.addEventListener('click', play);
    choices.forEach(function (b) { b.addEventListener('click', function () { pick(b); }); });
    mark();
  });

  // Une seule vidéo à la fois : lancer un lecteur arrête l'autre catégorie.
  document.addEventListener('click', function (e) {
    var reel = e.target.closest && e.target.closest('[data-reel]');
    if (!reel || !e.target.closest('.reel__start, .reel__item[data-yt], .reel__sub')) return;
    document.querySelectorAll('[data-reel]').forEach(function (r) {
      if (r === reel) return;
      var f = r.querySelector('.reel__frame');
      if (f) { f.remove(); r.querySelector('.reel__screen').classList.remove('is-playing'); }
    });
  }, true);
})();
