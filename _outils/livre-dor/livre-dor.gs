/**
 * @OnlyCurrentDoc
 *
 * LOCKINS — le livre d'or du site (page Boutique)
 * Script Google Apps Script, à coller dans le tableur « Lockins — Livre d'or »
 * (Extensions → Apps Script). Mode d'emploi : MODE-D-EMPLOI-ADMIN.md, partie 6.
 *
 * Ce qu'il fait :
 *  - il reçoit les messages envoyés depuis le site et les range dans l'onglet « Messages »,
 *    case « Publier » décochée, puis prévient le groupe par mail ;
 *  - il donne au site les messages dont la case « Publier » est cochée, et rien d'autre.
 *
 * Modération : cocher « Publier » affiche le message sur le site ; décocher la case,
 * ou supprimer la ligne, l'enlève. Le site suit en deux minutes au plus.
 *
 * Après une modification de ce script : Déployer → Gérer les déploiements → crayon →
 * Version : « Nouvelle version » → Déployer. L'adresse du site (…/exec) ne change pas.
 */

const EMAIL = 'contact@lockins.fr';   // l'adresse prévenue à chaque nouveau message ('' : aucun mail)
const ONGLET = 'Messages';            // l'onglet du tableur où arrivent les messages
const ENTETES = ['Date', 'Prénom', 'Ville', 'Message', 'Langue', 'Publier'];
const C = { date: 0, prenom: 1, ville: 2, message: 3, langue: 4, publier: 5 };   // les colonnes (0 = A)
const LIMITES = { prenom: 40, ville: 60, message: 800 };                          // en caractères
const AU_SITE = 60;      // messages publiés envoyés au site, au plus : les plus récents
const CACHE_S = 120;     // le site relit le tableur toutes les deux minutes au plus
const PAR_HEURE = 30;    // au-delà, le formulaire refuse les messages pendant une heure (envois en masse)
// Les liens sont refusés (presque tous les messages indésirables en contiennent), et les adresses e-mail
// aussi : un visiteur ne publie pas la sienne par mégarde. js/livre-dor.js prévient avant l'envoi.
const LIEN = /(https?:\/\/|www\.|[^\s@]+@[^\s@]+\.[a-z]{2,}|\b[a-z0-9-]+\.(com|net|org|ru|cn|xyz|top|info|biz|io|co|ly|gl|cc|tk|app|shop|store|site|online|club|link|click|live|vip|win)\b)/i;


/** À lancer une fois depuis l'éditeur (choisir « installer », puis Exécuter) : prépare l'onglet
 *  « Messages ». Google demande alors les autorisations de tout le script (le tableur, les mails d'alerte). */
function installer() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = onglet_(ss);
  // l'onglet vide créé avec le tableur ne sert à rien
  ss.getSheets().forEach(f => {
    if (f.getName() !== ONGLET && /^(Feuille|Sheet) ?1$/.test(f.getName()) && f.getLastRow() === 0 && ss.getSheets().length > 1) {
      ss.deleteSheet(f);
    }
  });
  ss.setActiveSheet(sh);
  ss.toast('Le livre d’or est prêt. Étape suivante, dans Apps Script : Déployer → Nouveau déploiement.', 'Livre d’or', 15);
}


/** Le site envoie un message (formulaire du livre d'or). */
function doPost(e) {
  let d = null;
  try { d = JSON.parse((e && e.postData && e.postData.contents) || ''); } catch (err) { d = null; }
  if (!d || typeof d !== 'object') return json_({ ok: false, erreur: 'format' });

  // Pièges à robots : le champ caché « site » rempli, ou un envoi moins de 3 secondes après
  // l'ouverture de la page. On répond « merci » sans rien garder.
  if (d.site || !(Number(d.t) >= 3000)) return json_({ ok: true });

  const prenom = ligne_(d.prenom, LIMITES.prenom);
  const ville = ligne_(d.ville, LIMITES.ville);
  const message = paragraphes_(d.message, LIMITES.message);
  if (!prenom || message.length < 2) return json_({ ok: false, erreur: 'vide' });
  if (LIEN.test([prenom, ville, message].join(' '))) return json_({ ok: false, erreur: 'lien' });

  const cache = CacheService.getScriptCache();
  const n = Number(cache.get('envois') || 0);
  if (n >= PAR_HEURE) return json_({ ok: false, erreur: 'trop' });
  cache.put('envois', String(n + 1), 3600);

  const langue = d.langue === 'en' ? 'en' : 'fr';
  const verrou = LockService.getScriptLock();
  verrou.waitLock(15000);
  try {
    const sh = onglet_();
    sh.appendRow([new Date(), texte_(prenom), texte_(ville), texte_(message), langue, false]);
    sh.getRange(sh.getLastRow(), C.publier + 1).insertCheckboxes();
  } finally {
    verrou.releaseLock();
  }
  alerte_(prenom, ville, message, langue);
  return json_({ ok: true });
}


/** Le site demande les messages publiés (case « Publier » cochée), les plus récents d'abord. */
function doGet() {
  const cache = CacheService.getScriptCache();
  let s = cache.get('publies');
  if (!s) {
    s = JSON.stringify({ ok: true, messages: publies_() });
    try { cache.put('publies', s, CACHE_S); } catch (err) { /* trop long pour le cache : il sera relu la prochaine fois */ }
  }
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.JSON);
}


/** Une case cochée ou un texte corrigé à la main dans l'onglet : le site le voit tout de suite. */
function onEdit(e) {
  try {
    if (e && e.range && e.range.getSheet().getName() === ONGLET) CacheService.getScriptCache().remove('publies');
  } catch (err) { /* le site suivra dans deux minutes */ }
}


// ---------------------------------------------------------------------------
// Outils
// ---------------------------------------------------------------------------
function publies_() {
  const sh = onglet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, ENTETES.length).getValues()
    .filter(r => r[C.publier] === true && String(r[C.prenom]).trim() && String(r[C.message]).trim())
    .map(r => ({ r: r, t: r[C.date] instanceof Date ? r[C.date].getTime() : 0 }))
    .sort((a, b) => b.t - a.t)
    .slice(0, AU_SITE)
    .map(x => ({
      prenom: String(x.r[C.prenom]).trim(),
      ville: String(x.r[C.ville]).trim(),
      message: String(x.r[C.message]).trim(),
      date: x.t ? Utilities.formatDate(new Date(x.t), 'Europe/Paris', 'yyyy-MM-dd') : ''
    }));
}

function onglet_(ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ONGLET);
  if (sh) return sh;
  sh = ss.insertSheet(ONGLET, 0);
  sh.getRange(1, 1, 1, ENTETES.length).setValues([ENTETES]).setFontWeight('bold').setBackground('#ece5d4');
  sh.setFrozenRows(1);
  [130, 120, 120, 480, 70, 80].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange('A2:A').setNumberFormat('dd/mm/yyyy hh:mm');
  sh.getRange('D2:D').setWrap(true);
  sh.getRange('A2:F').setVerticalAlignment('top');
  sh.getRange('F1').setNote('Cochez la case pour publier le message sur le site. Décochez-la, ou supprimez la ligne, pour le retirer.');
  return sh;
}

function alerte_(prenom, ville, message, langue) {
  if (!EMAIL) return;
  try {
    MailApp.sendEmail({
      to: EMAIL,
      name: 'Site Lockins',
      subject: 'Livre d’or : un message de ' + prenom,
      body: prenom + (ville ? ' (' + ville + ')' : '') + ' a écrit dans le livre d’or, depuis la page ' +
        (langue === 'en' ? 'anglaise' : 'française') + ' du site :\n\n' + message + '\n\n' +
        '—\nPour le publier : cochez « Publier » sur sa ligne du tableur.\n' +
        'Pour l’écarter : supprimez la ligne, ou ne faites rien.\n' +
        SpreadsheetApp.getActiveSpreadsheet().getUrl()
    });
  } catch (err) {
    console.warn('Alerte non envoyée : ' + err);   // le message est quand même rangé dans le tableur
  }
}

// Un texte qui commence par = + - @ serait lu comme une formule par le tableur : l'apostrophe le garde en texte
function texte_(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// Une ligne de texte : sans caractères de contrôle, espaces simples, longueur limitée
function ligne_(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
}

// Un texte sur plusieurs lignes : au plus une ligne vide entre deux paragraphes
function paragraphes_(s, max) {
  return String(s == null ? '' : s).replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ')
    .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim().slice(0, max).trim();
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
