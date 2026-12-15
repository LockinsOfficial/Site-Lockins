/* =========================================================
   LOCKINS — calendrier : l'agenda Google des concerts

   MISE EN PLACE (une seule fois)
   1. Dans Google Agenda, sur ordinateur : créer un agenda dédié,
      par exemple « Lockins · Concerts » (Paramètres > Ajouter un agenda
      > Créer un agenda).
   2. Dans les paramètres de cet agenda, « Autorisations d'accès aux
      événements » : cocher « Rendre disponible publiquement »
      et choisir « Afficher tous les détails des événements ».
   3. Toujours dans ses paramètres, rubrique « Intégrer l'agenda » :
      copier l'« ID de l'agenda » (…@group.calendar.google.com).
   4. Le coller dans l'en-tête de index.html :
        <meta name="lockins:gcal-id" content="…l'ID ici…">
   Le chapitre Calendrier propose alors de s'abonner (Google Agenda, iPhone et Mac,
   Outlook, lien iCal) et affiche l'agenda Google lui-même, chargé
   seulement quand le visiteur le demande (aucun cookie avant).

   EN OPTION : les dates en liste, aux couleurs du site
   5. Sur console.cloud.google.com : créer un projet, activer
      « Google Calendar API », puis créer une clé d'API
      (Identifiants > Créer des identifiants > Clé API). La restreindre :
      référents HTTP = l'adresse du site (par exemple https://www.lockins.fr/*)
      et API = Google Calendar API uniquement.
   6. La coller dans <meta name="lockins:gcal-key" content="…">.
   Le chapitre affiche alors les dates à venir, mois par mois.

   POUR CHAQUE CONCERT, dans Google Agenda : un titre (le nom de
   l'événement), le lieu (une adresse complète : elle sert au lien
   « Itinéraire »), l'heure, et dans la description un lien vers
   l'événement ou la billetterie (il devient « Infos & billets »).
   Toute modification apparaît d'elle-même chez les abonnés.
   ========================================================= */
(function () {
  'use strict';
  const root = document.documentElement;
  const meta = n => {
    const m = document.querySelector('meta[name="lockins:' + n + '"]');
    return m ? m.content.trim() : '';
  };
  const ID = meta('gcal-id'), KEY = meta('gcal-key');
  root.classList.toggle('gcal-on', !!ID);
  root.classList.toggle('gcal-off', !ID);
  if (!ID) return; // pas encore d'agenda : la page annonce qu'il arrive

  const TZ = 'Europe/Paris';
  const NB = ' ';
  const enc = encodeURIComponent;
  // Les mots écrits par ce script, en français ou en anglais (site anglais : en/)
  const EN = /^en/i.test(root.lang);
  const W = EN ? {
    locale: 'en-GB', hl: 'en_GB', titre: 'Lockins concert calendar (Google Calendar)', jusqua: 'Until ', des: 'From ',
    infos: 'Info & tickets', route: 'Directions', agenda: 'Google Calendar', charge: 'Loading dates…',
    vide: 'No dates announced yet. Subscribe to the calendar: new dates will show up there automatically.',
    desc: 'A Lockins concert. Lockins is a Celtic and Irish folk band: pub songs, jigs, reels and sea shanties.',
  } : {
    locale: 'fr-FR', hl: 'fr', titre: 'Agenda des concerts de Lockins (Google Agenda)', jusqua: 'Jusqu’au ', des: 'À partir de ',
    infos: 'Infos & billets', route: 'Itinéraire', agenda: 'Google Agenda', charge: 'Chargement des dates…',
    vide: 'Aucune date annoncée pour le moment. Abonnez-vous à l’agenda' + NB + ': les prochaines y apparaîtront d’elles-mêmes.',
    desc: 'Concert de Lockins, groupe de musique celtique et irlandaise : chansons de pubs, jigs, reels et chants de marins.',
  };
  const ARROW = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8.5 7H17v8.5"/></svg>';

  /* ---------- S'abonner ---------- */
  const ics = 'https://calendar.google.com/calendar/ical/' + enc(ID) + '/public/basic.ics';
  let cid = '';
  try { cid = btoa(unescape(enc(ID))).replace(/=+$/, ''); } catch (_) { cid = ''; }
  const LINKS = {
    // le lien de partage que donne Google Agenda : l'ID de l'agenda, encodé en base 64
    google: cid ? 'https://calendar.google.com/calendar/u/0?cid=' + enc(cid) : 'https://calendar.google.com/calendar/render?cid=' + enc(ID),
    apple: ics.replace(/^https:/, 'webcal:'),
    outlook: 'https://outlook.live.com/calendar/0/addfromweb?url=' + enc(ics) + '&name=' + enc('Lockins · Concerts'),
  };
  document.querySelectorAll('[data-gcal-link]').forEach(a => {
    const u = LINKS[a.dataset.gcalLink];
    if (u) a.href = u;
  });
  document.querySelectorAll('[data-gcal-copy]').forEach(b => { b.dataset.copy = ics; });

  /* ---------- Les dates ---------- */
  const box = document.querySelector('[data-agenda]');
  if (!box) return;
  const state = box.querySelector('.agenda__state');
  const list = box.querySelector('.agenda__list');
  const frameBox = box.querySelector('.agenda__frame');
  const say = t => { if (state) state.textContent = t; };

  // Sans clé d'API (ou si la liste ne se charge pas) : l'agenda Google lui-même, au clic
  function embed() {
    if (!frameBox) return;
    frameBox.hidden = false;
    const btn = frameBox.querySelector('.agenda__start');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.className = 'agenda__iframe';
      f.title = W.titre;
      f.src = 'https://calendar.google.com/calendar/embed?' + [
        'src=' + enc(ID), 'ctz=' + enc(TZ), 'mode=AGENDA', 'hl=' + W.hl, 'wkst=2',
        'showTitle=0', 'showPrint=0', 'showTabs=0', 'showCalendars=0', 'showTz=0',
      ].join('&');
      btn.replaceWith(f);
      f.focus();
    }, { once: true });
  }

  const fmt = o => new Intl.DateTimeFormat(W.locale, Object.assign({ timeZone: TZ }, o));
  const F = {
    wd: fmt({ weekday: 'short' }), d: fmt({ day: 'numeric' }), m: fmt({ month: 'short' }),
    month: fmt({ month: 'long', year: 'numeric' }), dm: fmt({ day: 'numeric', month: 'long' }),
    hm: fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  };
  // Un jour entier (« date ») ou une heure précise (« dateTime »)
  const dayOf = s => {
    const p = String(s).split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2], 12));
  };
  const when = s => (s && s.dateTime ? new Date(s.dateTime) : s && s.date ? dayOf(s.date) : new Date(NaN));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  // 20 h 30, 21 h (en anglais : 20:30, 21:00)
  const hour = d => {
    if (EN) return F.hm.format(d);
    const p = {};
    F.hm.formatToParts(d).forEach(x => { p[x.type] = x.value; });
    return +p.hour + NB + 'h' + (p.minute && p.minute !== '00' ? NB + p.minute : '');
  };
  const sameDay = (a, b) => F.dm.format(a) === F.dm.format(b);
  // Le premier lien web de la description (http ou https seulement)
  const firstUrl = s => {
    const m = /https?:\/\/[^\s"'<>]+/i.exec(String(s || '').replace(/&amp;/g, '&'));
    return m ? m[0].replace(/[).,;!?]+$/, '') : '';
  };
  const el = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };
  const link = (href, txt) => {
    const a = el('a', null, txt);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.insertAdjacentHTML('beforeend', ARROW);
    return a;
  };

  function timeLine(ev, start) {
    const end = ev.end ? when(ev.end) : null;
    if (!(ev.start && ev.start.dateTime)) {          // journée entière (la fin est le lendemain du dernier jour)
      if (end && !isNaN(end)) {
        const last = new Date(end.getTime() - 864e5);
        if (last - start > 864e5 / 2) return W.jusqua + F.dm.format(last);
      }
      return '';
    }
    if (end && !isNaN(end) && end > start && sameDay(start, end)) return hour(start) + ' – ' + hour(end);
    return W.des + hour(start);
  }

  function item(ev, start) {
    const li = el('li', 'date');
    const day = el('p', 'date__day');
    day.append(el('span', 'date__wd', F.wd.format(start).replace('.', '')), el('span', 'date__d', F.d.format(start)), el('span', 'date__m', F.m.format(start)));
    const info = el('div', 'date__info');
    info.appendChild(el('h4', 'date__t', ev.summary || 'Concert'));
    if (ev.location) info.appendChild(el('p', 'date__p', ev.location));
    const h = timeLine(ev, start);
    if (h) info.appendChild(el('p', 'date__h', h));
    const links = el('p', 'date__links');
    const url = firstUrl(ev.description);
    if (url) links.appendChild(link(url, W.infos));
    if (ev.location) links.appendChild(link('https://www.google.com/maps/search/?api=1&query=' + enc(ev.location), W.route));
    if (ev.htmlLink && /^https:\/\/(www\.google\.com|calendar\.google\.com)\/calendar\//.test(ev.htmlLink)) links.appendChild(link(ev.htmlLink, W.agenda));
    li.append(day, info);
    if (links.childNodes.length) li.appendChild(links);
    return li;
  }

  /* ---------- Données structurées : chaque concert à venir devient un « Event » (schema.org),
     que Google peut afficher directement dans ses résultats de recherche ---------- */
  function structured(evs) {
    const old = document.getElementById('ld-concerts');
    if (old) old.remove();
    const data = evs.filter(o => o.ev.location).slice(0, 30).map(({ ev, start }) => {
      const timed = !!(ev.start && ev.start.dateTime);
      const o = {
        '@type': 'MusicEvent',
        name: (ev.summary || 'Concert') + (/lockins/i.test(ev.summary || '') ? '' : ' — Lockins'),
        startDate: timed ? ev.start.dateTime : ev.start.date,
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        location: { '@type': 'Place', name: ev.location.split(',')[0].trim(), address: ev.location },
        performer: { '@id': 'https://www.lockins.fr/#lockins', '@type': 'MusicGroup', name: 'Lockins' },
        organizer: { '@type': 'Organization', name: ev.location.split(',')[0].trim() },
        image: ['https://www.lockins.fr/assets/img/og.jpg'],
        description: W.desc,
      };
      if (ev.end) o.endDate = ev.end.dateTime || ev.end.date;
      const url = firstUrl(ev.description);
      if (url) { o.url = url; o.offers = { '@type': 'Offer', url: url, availability: 'https://schema.org/InStock' }; }
      return o;
    });
    if (!data.length) return;
    const tag = document.createElement('script');
    tag.type = 'application/ld+json';
    tag.id = 'ld-concerts';
    tag.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': data });
    document.head.appendChild(tag);
  }

  function render(items) {
    list.textContent = '';
    const evs = items
      .map(ev => ({ ev, start: when(ev.start) }))
      .filter(o => o.ev.status !== 'cancelled' && !isNaN(o.start));
    structured(evs);
    if (!evs.length) {
      list.appendChild(el('p', 'agenda__empty body', W.vide));
      list.hidden = false;
      say('');
      return;
    }
    let month = '', ul = null, count = null, n = 0;
    evs.forEach(({ ev, start }) => {
      const mk = F.month.format(start);
      if (mk !== month) {
        if (count) count.textContent = n + (n > 1 ? ' dates' : ' date');
        month = mk;
        n = 0;
        const h = el('h3', 'agenda__month', cap(mk) + ' ');
        count = el('span');
        h.appendChild(count);
        ul = el('ul', 'dates');
        ul.setAttribute('role', 'list');
        list.append(h, ul);
      }
      n++;
      ul.appendChild(item(ev, start));
    });
    if (count) count.textContent = n + (n > 1 ? ' dates' : ' date');
    list.hidden = false;
    say('');
    // Les dates apparaissent au fil du défilement
    const rows = Array.from(list.querySelectorAll('.date'));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        let k = 0;
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          e.target.style.setProperty('--i', k++);
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        });
      }, { rootMargin: '0px 0px -6% 0px' });
      rows.forEach(r => io.observe(r));
    } else rows.forEach(r => r.classList.add('is-in'));
  }

  async function load() {
    say(W.charge);
    const q = new URLSearchParams({
      key: KEY, timeMin: new Date().toISOString(), singleEvents: 'true', orderBy: 'startTime',
      maxResults: '60', timeZone: TZ,
      fields: 'items(summary,location,description,start,end,htmlLink,status)',
    });
    try {
      const r = await fetch('https://www.googleapis.com/calendar/v3/calendars/' + enc(ID) + '/events?' + q, { credentials: 'omit' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      render(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      // la liste ne vient pas (clé refusée, réseau…) : on propose l'agenda Google lui-même
      say('');
      list.hidden = true;
      embed();
    }
  }

  if (KEY && list && window.fetch) load();
  else embed();
})();
