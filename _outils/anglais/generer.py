#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
LOCKINS — fabrique la version anglaise du site : en/index.html et en/boutique.html

    python3 _outils/anglais/generer.py            (Windows : python _outils\\anglais\\generer.py)

Python 3.8 ou plus récent, rien à installer. Le dossier _outils/ n'est pas publié sur le site.

Les pages françaises (index.html, boutique.html) restent la référence : le script les relit
et remplace chaque texte par sa traduction.
  - Textes modifiables dans /admin : la traduction est dans le même fichier contenu/*.json,
    au champ « …_en » (titre → titre_en, texte_2 → texte_2_en…).
  - Autres textes (menu, boutons, pied de page, attributs alt…) : traductions.py, à côté.
  - Dates (« 5 déc. », « juil. 2024 ») : traduites d'office (mêmes règles que js/contenu.js).
Il corrige aussi les chemins (assets/ → ../assets/), la langue, l'adresse canonique et le
sélecteur FR / EN, puis signale tout texte qui semble resté en français.

Après une modification d'index.html ou de boutique.html : relancer le script. S'il signale un
texte, ajouter sa traduction dans traductions.py (ou le champ _en du JSON) et relancer.

Options :
    --verifier    n'écrit rien, signale seulement ce qui manque (code de sortie 1 s'il manque quelque chose)
    --tout        signale aussi les textes sans traduction qui n'ont pas l'air français
    --inutiles    liste les entrées de traductions.py qui ne servent plus
"""
import html
import json
import os
import re
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.normpath(os.path.join(ICI, '..', '..'))
sys.path.insert(0, ICI)
sys.dont_write_bytecode = True      # pas de dossier __pycache__ à côté des traductions
import traductions  # noqa: E402

PAGES = ('index.html', 'boutique.html')
TOUT = '--tout' in sys.argv          # signale tous les textes sans traduction, même ceux qui n'ont pas l'air français
URL = 'https://www.lockins.fr/'

# ---------------------------------------------------------------------------
# Découpage du HTML en morceaux : texte, balises, commentaires, scripts entiers
# ---------------------------------------------------------------------------
JETON = re.compile(
    r'<!--.*?-->'
    r'|<(script|style)\b(?:[^>"\']|"[^"]*"|\'[^\']*\')*>.*?</\1\s*>'
    r'|<![^>]*>'
    r'|</?[A-Za-z][^\s/>]*(?:[^>"\']|"[^"]*"|\'[^\']*\')*>',
    re.S | re.I)
VIDES = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
# Balises qui restent dans une même phrase (le reste coupe le texte en morceaux traduits séparément)
EN_LIGNE = {'em', 'i', 'b', 'strong', 'br', 'small', 'sup', 'sub', 'abbr', 'cite', 'q', 'mark', 'wbr'}
ATTR = re.compile(r'(\s)([^\s"\'>/=]+)(?:(\s*=\s*)("[^"]*"|\'[^\']*\'|[^\s"\'>]+))?')
NOM = re.compile(r'</?([A-Za-z][^\s/>]*)')


def jetons(src):
    """[(genre, texte)] : genre = 'texte', 'ouvre', 'ferme', 'autre' (commentaire, doctype), 'script'."""
    out, pos = [], 0
    for m in JETON.finditer(src):
        if m.start() > pos:
            out.append(['texte', src[pos:m.start()]])
        t = m.group(0)
        if t.startswith('<!'):
            out.append(['autre', t])
        elif m.group(1):
            out.append(['script', t])
        elif t.startswith('</'):
            out.append(['ferme', t])
        else:
            out.append(['ouvre', t])
        pos = m.end()
    if pos < len(src):
        out.append(['texte', src[pos:]])
    assert ''.join(t for _, t in out) == src, 'découpage du HTML incomplet'
    return out


def nom(balise):
    m = NOM.match(balise)
    return m.group(1).lower() if m else ''


def attributs(balise):
    """{nom: (valeur décodée, début, fin de la valeur brute dans la balise)}"""
    d = {}
    corps_debut = NOM.match(balise).end()
    for m in ATTR.finditer(balise, corps_debut):
        if m.group(4) is None:
            d[m.group(2).lower()] = ('', m.end(), m.end())
            continue
        brut = m.group(4)
        if brut[0] in '"\'':
            d[m.group(2).lower()] = (html.unescape(brut[1:-1]), m.start(4) + 1, m.end(4) - 1)
        else:
            d[m.group(2).lower()] = (html.unescape(brut), m.start(4), m.end(4))
    return d


def remplace_attr(balise, nom_attr, valeur_html):
    a = attributs(balise)
    if nom_attr not in a:
        return balise
    _, i, j = a[nom_attr]
    return balise[:i] + valeur_html + balise[j:]


# ---------------------------------------------------------------------------
# Textes : forme commune pour comparer le français du HTML et celui des JSON
# ---------------------------------------------------------------------------
BALISE_EN_LIGNE = re.compile(r'<(/?)(%s)\b[^>]*>' % '|'.join(sorted(EN_LIGNE)), re.I)


def cle(s, depuis_html=False):
    """Le texte réduit à l'essentiel : *italique*, \\n pour les retours à la ligne, espaces simples."""
    if depuis_html:
        morceaux, pos, out = BALISE_EN_LIGNE, 0, []
        for m in morceaux.finditer(s):
            out.append(html.unescape(s[pos:m.start()]))
            tag = m.group(2).lower()
            out.append('*' if tag in ('em', 'i') else '\n' if tag == 'br' else m.group(0))
            pos = m.end()
        out.append(html.unescape(s[pos:]))
        s = ''.join(out)
    s = s.replace(' ', ' ').replace(' ', ' ')
    s = re.sub(r'[ \t\r\f\v]*\n[ \t\r\f\v\n]*', '\n', s)
    s = re.sub(r'[ \t\r\f\v]+', ' ', s)
    return s.strip()


def vers_html(s):
    """Texte anglais (forme JSON : *italique*, retours à la ligne) → HTML, comme txt() de js/contenu.js en anglais."""
    out, pos = [], 0
    for m in BALISE_EN_LIGNE.finditer(s):      # une balise écrite telle quelle dans traductions.py passe intacte
        out.append(_esc_txt(s[pos:m.start()]))
        out.append(m.group(0))
        pos = m.end()
    out.append(_esc_txt(s[pos:]))
    return ''.join(out)


def _esc_txt(s):
    s = s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    s = re.sub(r'\*([^*\n]+)\*', r'<em>\1</em>', s)
    s = s.replace('\n', '<br>').replace(' ', '&nbsp;')
    return s


def vers_attr(s):
    return s.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;').replace('>', '&gt;').replace(' ', '&nbsp;')


# ---------------------------------------------------------------------------
# Dates : mêmes règles que dateEn() dans js/contenu.js
# ---------------------------------------------------------------------------
MOIS = {
    'janv.': 'Jan', 'janvier': 'January', 'févr.': 'Feb', 'février': 'February', 'mars': 'March',
    'avr.': 'Apr', 'avril': 'April', 'mai': 'May', 'juin': 'June', 'juil.': 'July', 'juillet': 'July',
    'août': 'Aug', 'sept.': 'Sept', 'septembre': 'September', 'oct.': 'Oct', 'octobre': 'October',
    'nov.': 'Nov', 'novembre': 'November', 'déc.': 'Dec', 'décembre': 'December',
    'printemps': 'spring', 'été': 'summer', 'automne': 'autumn', 'hiver': 'winter',
}


def date_en(s):
    """« 5 déc. » → « 5 Dec », « 1er avril » → « 1 April », « Mars 2025 » → « March 2025 »."""
    if not isinstance(s, str):
        return s
    parts = re.split(r'(\s+|–|-)', s)
    out = []
    for p in parts:
        low = p.lower()
        if re.fullmatch(r'\d{1,2}er', low):
            out.append(p[:-2])
        elif low in MOIS:
            en = MOIS[low]
            out.append(en[0].upper() + en[1:] if p[:1].isupper() else en)
        else:
            out.append(p)
    return ''.join(out)


EST_DATE = re.compile(r'^(?:\d{1,2}(?:er)?(?:[–-]\d{1,2}(?:er)?)?\s+)?(?:%s)(?:\s+\d{4})?$' % '|'.join(re.escape(k) for k in MOIS), re.I)


# ---------------------------------------------------------------------------
# Le dictionnaire : JSON (champs _en) + traductions.py + dates
# ---------------------------------------------------------------------------
# Les champs des listes JSON qui ont une version anglaise (…_en). Vide = même texte qu'en français.
CHAMPS_LISTES = {'nom', 'lieu', 'resume', 'annee', 'contexte', 'titre', 'texte', 'texte2', 'source',
                 'info', 'alt', 'legende', 'categorie', 'version'}
CHAMPS_DATES = {'date'}


class Dico:
    def __init__(self):
        self.d = {}           # clé française → anglais (forme JSON)
        self.origine = {}     # clé → d'où vient la traduction
        self.conflits = []
        self.utilise = set()
        self.selon = {}       # (élément.classe, clé) → anglais : traductions.CONTEXTES

    def ajoute(self, fr, en, origine, prioritaire=False):
        if not isinstance(fr, str) or not isinstance(en, str) or not fr.strip():
            return
        k = cle(fr)
        if k in self.d and cle(self.d[k]) != cle(en):
            if prioritaire:
                self.d[k] = en
                self.origine[k] = origine
                return
            if not self.origine[k].startswith('JSON') or not origine.startswith('JSON'):
                return    # le JSON l'emporte sur traductions.py, sans bruit
            self.conflits.append((fr, self.d[k], en, self.origine[k], origine))
            return
        self.d.setdefault(k, en)
        self.origine.setdefault(k, origine)

    def cherche(self, fr_cle, contexte=''):
        if (contexte, fr_cle) in self.selon:
            self.utilise.add((contexte, fr_cle))
            return self.selon[(contexte, fr_cle)]
        if fr_cle in self.d:
            self.utilise.add(fr_cle)
            return self.d[fr_cle]
        if EST_DATE.match(fr_cle):
            return date_en(fr_cle)
        return None


def lit_json(chemin):
    with open(chemin, encoding='utf-8') as f:
        return json.load(f)


def textes_json():
    """{'pros': {...}, ...} : les fichiers contenu/textes/*.json"""
    T = {}
    dossier = os.path.join(SITE, 'contenu', 'textes')
    for f in sorted(os.listdir(dossier)):
        if f.endswith('.json'):
            T[f[:-5]] = lit_json(os.path.join(dossier, f))
    return T


def paires_json(dico):
    """Chaque texte des JSON et sa version anglaise (champ _en), pour reconnaître ces textes dans le HTML."""
    def parcours(x, fichier):
        if isinstance(x, dict):
            for k, v in x.items():
                if k.endswith('_en'):
                    continue
                if isinstance(v, str):
                    en = x.get(k + '_en')
                    if isinstance(en, str) and en.strip():
                        dico.ajoute(v, en, 'JSON ' + fichier, prioritaire=True)
                    elif k in CHAMPS_DATES:
                        dico.ajoute(v, date_en(v), 'JSON ' + fichier + ' (date)')
                    elif k in CHAMPS_LISTES and fichier != 'textes':
                        dico.ajoute(v, v, 'JSON ' + fichier + ' (identique)')
                else:
                    parcours(v, fichier)
        elif isinstance(x, list):
            for v in x:
                parcours(v, fichier)
    for f in ('actualites', 'scenes', 'presse', 'photos', 'videos'):
        parcours(lit_json(os.path.join(SITE, 'contenu', f + '.json')), f)
    for nom_f, d in textes_json().items():
        parcours(d, 'textes')


def charge_dico():
    dico = Dico()
    paires_json(dico)
    for fr, en in traductions.TEXTES.items():
        dico.ajoute(fr, en, 'traductions.py')
    for s in traductions.GARDER:
        dico.ajoute(s, s, 'traductions.py (identique)')
    for (ctx, fr), en in getattr(traductions, 'CONTEXTES', {}).items():
        dico.selon[(ctx, cle(fr))] = en
    return dico


# ---------------------------------------------------------------------------
# Détecteur de français oublié
# ---------------------------------------------------------------------------
MOTS_FR = re.compile(
    r"(?<![\w’'-])(le|la|les|des|du|de|et|en|au|aux|un|une|pour|avec|sur|dans|est|sont|nous|vous|notre|nos|votre|vos|"
    r"ou|par|plus|chez|sans|qui|que|quoi|ce|cette|ces|son|sa|ses|leur|leurs|à|où|très|tout|tous|toutes|"
    r"concert|concerts|groupe|musique|musiciens|scène|scènes|soirée|fête|mariage|privé|privée|écouter|voir|lire|"
    r"télécharger|fermer|ouvrir|suivant|précédent|retour|haut|accueil|chapitres|naviguer|suivre|bientôt)(?![\w’'-])", re.I)
ACCENTS = re.compile(r"[éèêëàâîïôûùçœÉÈÊÀÂÎÔÛÇŒ]|(?<![\w])[ldjnmcsqu]’|qu’")


def semble_francais(s):
    return bool(MOTS_FR.search(s) or ACCENTS.search(s))


# ---------------------------------------------------------------------------
# Traduction d'une page
# ---------------------------------------------------------------------------
ATTR_TEXTE = {'alt', 'aria-label', 'title', 'data-cursor', 'placeholder', 'data-m', 'aria-roledescription',
              'data-label', 'data-copied'}
META_TEXTE = {'description', 'og:title', 'og:description', 'og:image:alt', 'twitter:title', 'twitter:description',
              'twitter:image:alt'}
ATTR_CHEMIN = {'src', 'href', 'srcset', 'poster', 'data-src', 'data-suite', 'data-fr-clair', 'data-fr-sombre',
               'data-en-clair', 'data-en-sombre', 'action', 'data-poster'}
DOSSIERS = ('assets/', 'css/', 'js/', 'documents/', 'contenu/', 'admin/')


def chemin_en(v):
    """Une adresse relative vers un dossier du site, vue depuis en/ : un niveau plus haut."""
    def un(u):
        return '../' + u if u.startswith(DOSSIERS) else u
    if ',' in v or ' ' in v.strip():     # srcset, data-suite : plusieurs adresses
        return re.sub(r'(^|[\s,])((?:%s)[^\s,]*)' % '|'.join(re.escape(d) for d in DOSSIERS),
                      lambda m: m.group(1) + '../' + m.group(2), v)
    return un(v)


class Page:
    def __init__(self, fichier, dico, T):
        self.fichier = fichier
        self.dico = dico
        self.T = T                      # textes JSON (data-txt)
        self.manques = []               # (ligne, contexte, texte)
        self.src = open(os.path.join(SITE, fichier), encoding='utf-8').read()

    def ligne(self, pos):
        return self.src.count('\n', 0, pos) + 1

    def signale(self, pos, contexte, texte):
        self.manques.append((self.ligne(pos), contexte, texte))

    def traduit_cle(self, k, contexte=''):
        return self.dico.cherche(k, contexte)

    # --- un attribut de texte
    def attr_texte(self, balise, pos, pile):
        a = attributs(balise)
        n = nom(balise)
        for att, (v, _, _) in list(a.items()):
            if not v.strip():
                continue
            vise = att in ATTR_TEXTE or (n == 'meta' and att == 'content' and
                                          (a.get('name', ('',))[0] in META_TEXTE or a.get('property', ('',))[0] in META_TEXTE))
            if vise and not v.startswith(('http', '#', '/')):
                en = self.traduit_cle(cle(v))
                if en is None:
                    if TOUT or semble_francais(v):
                        self.signale(pos, '%s[%s]' % (n, att), v)
                    continue
                balise = remplace_attr(balise, att, vers_attr(cle(en)))
            if att in ATTR_CHEMIN or (att == 'content' and n == 'meta' and a.get('property', ('',))[0] == 'og:image'):
                nv = chemin_en(v)
                if nv != v:
                    balise = remplace_attr(balise, att, vers_attr(nv))
            if att == 'style' and 'url(' in v:
                balise = remplace_attr(balise, att, vers_attr(re.sub(r'url\((["\']?)(%s)' % '|'.join(re.escape(d) for d in DOSSIERS), r'url(\1../\2', v)))
        return balise

    def contexte(self, pile):
        for tag, a in reversed(pile):
            c = a.get('class', ('',))[0]
            if c:
                return '%s.%s' % (tag, c.split()[0])
        return pile[-1][0] if pile else ''

    def valeur_txt(self, chemin):
        p = chemin.split('/')
        try:
            d = self.T[p[0]][p[1]]
        except (KeyError, TypeError):
            return None
        v = d.get(p[2] + '_en') if isinstance(d, dict) else None
        return v if isinstance(v, str) and v.strip() else None

    def traduit(self):
        J = jetons(self.src)
        pos_de = []
        p = 0
        for g, t in J:
            pos_de.append(p)
            p += len(t)
        pile = []            # [(balise, attributs)]
        morceau = []         # indices des jetons du morceau de texte en cours
        saute = 0            # profondeur dans un <svg> ou un élément data-txt déjà traité

        def ferme_morceau():
            if not morceau:
                return
            brut = ''.join(J[i][1] for i in morceau)
            k = cle(brut, depuis_html=True)
            if re.search(r'[A-Za-zÀ-ÿ0-9]', k):      # les chiffres seuls (téléphone) peuvent aussi avoir une traduction
                en = self.traduit_cle(k, self.contexte(pile))
                if en is None:
                    if re.search(r'[A-Za-zÀ-ÿ]', k) and (TOUT or semble_francais(k)):
                        self.signale(pos_de[morceau[0]], self.contexte(pile), k)
                else:
                    debut = re.match(r'\s*', brut).group(0)
                    fin = re.search(r'\s*$', brut).group(0)
                    J[morceau[0]][1] = debut + vers_html(en) + fin
                    for i in morceau[1:]:
                        J[i][1] = ''
            morceau.clear()

        i = 0
        while i < len(J):
            g, t = J[i]
            if g == 'texte':
                if not saute and not any(tag in ('script', 'style', 'svg') for tag, _ in pile):
                    morceau.append(i)
            elif g == 'script':
                ferme_morceau()
                J[i][1] = self.script(t, pos_de[i])
            elif g == 'autre':
                pass
            elif g == 'ouvre':
                n = nom(t)
                if n in EN_LIGNE and not saute:
                    morceau.append(i)
                    J[i][1] = self.attr_texte(t, pos_de[i], pile)
                    i += 1
                    continue
                ferme_morceau()
                a = attributs(t)
                J[i][1] = self.attr_texte(t, pos_de[i], pile)
                autoferme = t.rstrip().endswith('/>') or n in VIDES
                if 'data-txt' in a and not autoferme:
                    # tout le contenu de l'élément vient du JSON (champ _en)
                    en = self.valeur_txt(a['data-txt'][0])
                    fin = self.fin_element(J, i, n)
                    if en is not None:
                        J[i + 1][1] = vers_html(en) if J[i + 1][0] == 'texte' else J[i + 1][1]
                        if J[i + 1][0] != 'texte':
                            J.insert(i + 1, ['texte', vers_html(en)])
                            pos_de.insert(i + 1, pos_de[i])
                            fin += 1
                        for k in range(i + 2, fin):
                            J[k][1] = ''
                        i = fin      # la balise fermante sera lue au tour suivant
                        continue
                    self.signale(pos_de[i], 'data-txt ' + a['data-txt'][0], 'pas de champ _en : texte traduit morceau par morceau')
                if not autoferme:
                    pile.append((n, a))
            elif g == 'ferme':
                n = nom(t)
                if n in EN_LIGNE and not saute:
                    morceau.append(i)
                    i += 1
                    continue
                ferme_morceau()
                for k in range(len(pile) - 1, -1, -1):
                    if pile[k][0] == n:
                        del pile[k:]
                        break
            i += 1
        ferme_morceau()
        return ''.join(t for _, t in J)

    def fin_element(self, J, i, n):
        prof = 0
        for k in range(i, len(J)):
            g, t = J[k]
            if g == 'ouvre' and nom(t) == n and not t.rstrip().endswith('/>'):
                prof += 1
            elif g == 'ferme' and nom(t) == n:
                prof -= 1
                if prof == 0:
                    return k
        raise ValueError('élément %s jamais refermé' % n)

    # --- scripts : chemins de data-suite, données structurées (JSON-LD)
    def script(self, t, pos):
        m = re.match(r'(<script\b(?:[^>"\']|"[^"]*"|\'[^\']*\')*>)(.*?)(</script\s*>)$', t, re.S | re.I)
        if not m:
            return t
        ouv, corps, fer = m.groups()
        ouv = self.attr_texte(ouv, pos, [])
        if 'application/ld+json' in ouv:
            corps = self.json_ld(corps, pos)
        return ouv + corps + fer

    def json_ld(self, corps, pos):
        d = json.loads(corps)

        def parcours(x, cle_parent=''):
            if isinstance(x, dict):
                return {k: parcours(v, k) for k, v in x.items()}
            if isinstance(x, list):
                return [parcours(v, cle_parent) for v in x]
            if isinstance(x, str) and cle_parent in ('description', 'genre', 'roleName', 'alternateName', 'name') \
                    and not x.startswith('http'):
                en = self.traduit_cle(cle(x))
                if en is None:
                    if TOUT or semble_francais(x):
                        self.signale(pos, 'JSON-LD ' + cle_parent, x)
                    return x
                return cle(en)
            return x
        d = parcours(d)
        page = '' if self.fichier == 'index.html' else self.fichier
        if d.get('@type') == 'WebSite':
            d['@id'] = URL + 'en/#site'
            d['url'] = URL + 'en/'
            d['inLanguage'] = 'en'
        if d.get('@type') == 'WebPage':
            d['url'] = URL + 'en/' + page
            d['inLanguage'] = 'en'
            if isinstance(d.get('isPartOf'), dict) and d['isPartOf'].get('@id') == URL + '#site':
                d['isPartOf']['@id'] = URL + 'en/#site'
        retrait = re.match(r'\s*', corps).group(0)
        fin = re.search(r'\s*$', corps).group(0)
        return retrait + json.dumps(d, ensure_ascii=False, indent=2) + fin


# ---------------------------------------------------------------------------
# Réglages propres aux pages anglaises : langue, adresses, sélecteur FR / EN
# ---------------------------------------------------------------------------
def remplace_un(s, avant, apres, quoi):
    n = s.count(avant)
    if n != 1:
        raise SystemExit('%s : « %s » trouvé %d fois au lieu d’une' % (quoi, avant[:80], n))
    return s.replace(avant, apres)


def reglages_anglais(s, fichier):
    page = '' if fichier == 'index.html' else fichier
    s = remplace_un(s, '<html lang="fr"', '<html lang="en"', fichier)
    s = remplace_un(s, '<link rel="canonical" href="%s%s">' % (URL, page),
                    '<link rel="canonical" href="%sen/%s">' % (URL, page), fichier)
    s = remplace_un(s, '<meta property="og:url" content="%s%s">' % (URL, page),
                    '<meta property="og:url" content="%sen/%s">' % (URL, page), fichier)
    s = remplace_un(s, '<meta property="og:locale" content="fr_FR">\n  <meta property="og:locale:alternate" content="en_GB">',
                    '<meta property="og:locale" content="en_GB">\n  <meta property="og:locale:alternate" content="fr_FR">', fichier)
    # Le sélecteur de langue : en anglais, « FR » devient le lien, « EN » la langue affichée
    m = re.search(r'<div class="lang"[^>]*>.*?</div>', s, re.S)
    if not m:
        raise SystemExit(fichier + ' : sélecteur de langue (<div class="lang">) introuvable')
    retrait = re.search(r'\n([ \t]*)<a class="lang__alt"', m.group(0)).group(1)
    bloc = ('<div class="lang" role="group" aria-label="Site language">\n'
            '{r}<a class="lang__alt" href="../{p}" hreflang="fr" lang="fr" title="Version française" data-lang-switch>FR</a>\n'
            '{r}<span class="lang__on" lang="en" aria-current="true">EN</span>\n'
            '{f}</div>').format(r=retrait, p=page, f=retrait[:-2])
    s = s[:m.start()] + bloc + s[m.end():]
    # Les documents à télécharger (chapitre Pros) : en anglais, les PDF anglais sont proposés d'abord
    # (comme js/documents.js le fait ensuite sur la page)
    if 'name="docs-langue"' in s:
        s = remplace_un(s, '<input type="radio" name="docs-langue" value="fr" checked>',
                        '<input type="radio" name="docs-langue" value="fr">', fichier)
        s = remplace_un(s, '<input type="radio" name="docs-langue" value="en">',
                        '<input type="radio" name="docs-langue" value="en" checked>', fichier)
        s = re.sub(r'(<a class="doc" href=")[^"]*("[^>]*\bdata-en-clair="([^"]+)")', r'\1\3\2', s)
        s = s.replace('<span class="doc__lang">FR</span>', '<span class="doc__lang">EN</span>')
    return s


def ecrit(chemin, texte):
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin, 'w', encoding='utf-8', newline='\n') as f:
        f.write(texte)


def main():
    verifier = '--verifier' in sys.argv
    dico = charge_dico()
    T = textes_json()
    manque = 0
    for c in dico.conflits:
        print('CONFLIT : « %s » → « %s » (%s) ou « %s » (%s)' % (c[0], c[1], c[3], c[2], c[4]))
    for f in PAGES:
        p = Page(f, dico, T)
        sortie = reglages_anglais(p.traduit(), f)
        for ligne, ctx, txt in p.manques:
            print('%s:%d  [%s]  %s' % (f, ligne, ctx, txt.replace('\n', ' ⏎ ')))
        manque += len(p.manques)
        if not verifier:
            ecrit(os.path.join(SITE, 'en', f), sortie)
    if '--inutiles' in sys.argv:
        inutiles = [k for k, o in dico.origine.items() if o.startswith('traductions.py') and k not in dico.utilise]
        inutiles += ['%s | %s' % c for c in dico.selon if c not in dico.utilise]
        for k in inutiles:
            print('inutilisé dans traductions.py : « %s »' % k)
    print('%d texte(s) à traduire%s.' % (manque, '' if verifier else ' ; pages écrites dans en/'))
    return 1 if (manque or dico.conflits) else 0


if __name__ == '__main__':
    sys.exit(main())
