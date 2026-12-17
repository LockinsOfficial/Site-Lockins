# Mode d'emploi de l'espace d'administration — Site Lockins

L'espace d'administration se trouve à l'adresse **votre-site/admin** (`https://www.lockins.fr/admin`).
Il permet de mettre à jour le site sans toucher au code : vous remplissez des formulaires, vous cliquez sur **Enregistrer**, et le site en ligne se met à jour tout seul en une minute environ.

---

## 1. Ce que vous pouvez modifier

| Rubrique de l'admin | Ce qu'elle contient sur le site |
|---|---|
| **Actualités** | Les cartes « Les dernières nouvelles » (chapitre Calendrier & Actu) : date, titre, image, textes, boutons. |
| **Scènes** | Le menu « Toutes nos scènes » (chapitre Le groupe) et les étoiles de la carte de France. |
| **Vidéos** | Les deux lecteurs du chapitre Vidéos : « En live » et « Clips & coulisses », avec leurs listes déroulantes. |
| **Photos** | Les photos du bandeau « Sur scène », qui défile à l'horizontale. |
| **Revue de presse** | Les articles « À la une » et toute la revue de presse. |
| **Textes du site** | Les titres et les textes de chaque chapitre, rangés par chapitre puis par section. Chaque champ rappelle le début du texte d'origine. |
| **Réglages** | L'agenda Google (pour le calendrier des concerts), le lien PayPal du bouton « Je soutiens », le compteur de visites et l'adresse du livre d'or (partie 6). |

**Les dates de concert** ne passent pas par l'admin : elles viennent directement de votre **Google Agenda**. Dès que l'identifiant de l'agenda est renseigné dans *Réglages*, ajouter un concert dans Google Agenda suffit pour qu'il apparaisse sur le site.

**Les messages du livre d'or** (page Boutique) ne passent pas non plus par l'admin : ils arrivent dans un tableur Google, où vous choisissez ceux qui s'affichent. Voir la partie 6.

**La clé d'accès Google (API)**, dans *Réglages* elle aussi, change l'affichage des dates. Sans elle, le site montre l'agenda Google lui-même, chargé au clic. Avec elle, les dates s'affichent aux couleurs du site, et Google peut montrer vos concerts dans ses résultats de recherche. Pour la créer :
1. Sur [console.cloud.google.com](https://console.cloud.google.com), créez un projet, puis activez **Google Calendar API**.
2. *Identifiants* → *Créer des identifiants* → **Clé API**. (Pas l'assistant « Aidez-moi à choisir » : ni « Données utilisateur » ni « Données d'application » ne créent une clé API.)
3. Restreignez la clé : *Restrictions relatives aux applications* → **Sites Web** → `https://www.lockins.fr/*` ; *Restrictions relatives aux API* → **Google Calendar API**.
4. Collez-la dans *Réglages* → *Clé d'accès Google (API)*.

Cette clé est visible dans le code du site : c'est normal, ce sont ses restrictions qui la protègent.

Dans Google Agenda, remplissez le champ **Lieu** de chaque concert (l'adresse de la salle) : il ajoute un lien « Itinéraire », et seuls les concerts qui ont un lieu sont transmis à Google pour ses résultats de recherche. Un lien dans la description (la billetterie, par exemple) ajoute un bouton « Infos & billets ».

Ce qui reste dans le code (à me demander) : la présentation des disques de la discographie, les fiches des musiciens, les menus, le pied de page, les adresses e-mail et les effets visuels.

Chaque texte de l'admin a aussi sa **version anglaise**, juste en dessous : voir la partie 5, *Le site en anglais*.

---

## 2. La mise en ligne (une seule fois)

Le site est hébergé gratuitement par **GitHub Pages**. Le nom de domaine **lockins.fr** reste chez **OVH**, avec la messagerie. L'admin enregistre vos modifications dans le **dépôt GitHub** (un dossier en ligne qui garde l'historique de chaque version du site), et GitHub Pages republie le site après chaque modification, en une à deux minutes.

> Ne résiliez pas l'offre OVH : c'est elle qui porte le nom de domaine et la messagerie @lockins.fr. Seul son hébergement web ne sert plus.

Dans les étapes ci-dessous, `VOTRE-NOM` est votre nom d'utilisateur GitHub.

### a) Créer le compte GitHub
1. Sur [github.com](https://github.com), cliquez sur *Sign up*. Si possible, prenez le nom du groupe comme nom d'utilisateur (par exemple `lockins`) : il apparaît dans l'adresse provisoire du site.
2. Photo de profil → *Settings* → *Emails* → cochez **Keep my email addresses private**. Le dépôt sera public : votre adresse n'apparaîtra pas dans son historique.

### b) Mettre le dossier du site sur GitHub
1. Installez **GitHub Desktop** ([desktop.github.com](https://desktop.github.com)) et connectez-vous avec le compte GitHub.
2. *File → Options → Git* : choisissez l'adresse qui finit par `@users.noreply.github.com`.
3. *File → Add local repository…* → choisissez le dossier `Site Lockins`. GitHub Desktop répond que ce n'est pas un dépôt : cliquez sur **create a repository**.
4. Dans la fenêtre suivante, *Name* : `Site Lockins`, et *Local path* : le **Bureau**, c'est-à-dire le dossier qui *contient* `Site Lockins`. GitHub Desktop ajoute le nom au chemin : si le chemin est déjà le dossier du site, il crée un second dossier `Site Lockins` à l'intérieur du premier. Laissez *Initialize this repository with a README* décoché, *Git ignore* et *License* sur *None*. Cliquez sur **Create repository**.
5. Vérifiez que la centaine de fichiers du site (`index.html`, `css`, `js`…) se trouve soit déjà dans le premier enregistrement de l'onglet *History*, soit dans l'onglet *Changes*. Dans ce dernier cas, écrivez « Première version du site » dans *Summary*, puis cliquez sur **Commit to main**. Si *Changes* est vide et que *History* ne montre qu'un seul fichier, le dépôt a été créé dans un dossier vide : arrêtez-vous et demandez-moi.
6. Cliquez sur **Publish repository**. Nom : `site-lockins`. **Décochez** *Keep this code private* : GitHub Pages gratuit ne publie que les dépôts publics. Validez.

Le fichier `.gitignore` tient à l'écart de GitHub les fichiers système et les réglages des sessions Claude. Les dossiers dont le nom commence par « _ » (`_archive`, `_captures-mobile`) sont sur GitHub mais pas sur le site.

### c) Activer GitHub Pages
1. Sur github.com, ouvrez le dépôt `site-lockins` → *Settings* → *Pages*.
2. *Build and deployment* → *Source* : **Deploy from a branch**. *Branch* : **main**, dossier **/ (root)**. Cliquez sur *Save*.
3. Une à deux minutes plus tard, le site est en ligne à son adresse provisoire, `https://VOTRE-NOM.github.io/site-lockins/`, affichée en haut de la page *Pages*.

### d) Relier lockins.fr
Toujours dans cet ordre : GitHub d'abord, OVH ensuite. Côté OVH, tout se passe dans l'espace client : *Web Cloud* → *Noms de domaine* → `lockins.fr` → onglet **Zone DNS**.

> Dans la zone DNS, ne touchez à aucune ligne **MX**, ni aux lignes de la messagerie (`mail`, `imap`, `smtp`, `pop3`, `autodiscover`, `autoconfig`…) ni à la ligne **SPF** : ce sont elles qui font marcher contact@lockins.fr.

1. **Protéger le domaine.** Sur GitHub : photo de profil → *Settings* → *Pages* → **Add a domain** → `lockins.fr`. GitHub affiche une ligne **TXT** : un nom qui commence par `_github-pages-challenge-`, et une valeur. Chez OVH : *Ajouter une entrée* → **TXT** → collez ce nom dans *Sous-domaine* et la valeur dans *Valeur*. Revenez sur GitHub et cliquez sur **Verify** (si ça échoue, réessayez une demi-heure plus tard). Personne d'autre ne pourra alors publier un site sur vos adresses.
2. **Donner l'adresse au site.** Dans le dépôt : *Settings* → *Pages* → *Custom domain* : `www.lockins.fr` → *Save*. GitHub ajoute au dépôt un fichier `CNAME` : dans GitHub Desktop, cliquez sur **Fetch origin**, puis sur **Pull origin**.
3. **Le domaine seul** (la ligne dont la colonne *Domaine* affiche `lockins.fr.`, sans rien devant). Chez OVH, modifiez la ligne **A** (bouton *…* → *Modifier l'entrée*) pour qu'elle pointe vers `185.199.108.153`. Puis ajoutez trois lignes **A**, sous-domaine vide : `185.199.109.153`, `185.199.110.153` et `185.199.111.153`. S'il existe une ligne **AAAA** pour le domaine seul, supprimez-la. Vous pouvez aussi la remplacer par les quatre adresses IPv6 de GitHub : `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153` et `2606:50c0:8003::153`.
4. **www.** Supprimez toutes les lignes `www.lockins.fr.` (A, AAAA, TXT…). Puis *Ajouter une entrée* → **CNAME** : sous-domaine `www`, cible `VOTRE-NOM.github.io.`, **avec le point final**.
5. **Attendre.** Comptez de quelques minutes à quelques heures. Sur la page *Pages* du dépôt, GitHub affiche alors que la vérification DNS a réussi. `lockins.fr` renverra automatiquement vers `www.lockins.fr`.
6. **Le cadenas.** Cochez **Enforce HTTPS** dès que la case est disponible : le certificat peut demander jusqu'à une journée.

### e) Brancher l'admin
1. Dans `admin/config.yml`, ligne `repo:`, remplacez `COMPTE-GITHUB/site-lockins` par `VOTRE-NOM/site-lockins` (ou demandez-le-moi). Dans GitHub Desktop, cliquez sur **Commit to main**, puis sur **Push origin**.
2. Créez le **jeton d'accès** (une sorte de mot de passe propre au site). Sur GitHub : photo de profil → *Settings* → *Developer settings* → *Personal access tokens* → **Fine-grained tokens** → *Generate new token*.
3. Nom : « Admin Lockins ». Expiration : jusqu'à un an. *Repository access* : **Only select repositories** → `site-lockins`. Dans *Permissions*, donnez à **Contents** l'accès **Read and write**. Générez le jeton, puis copiez-le.
4. Allez sur `https://www.lockins.fr/admin` → **Se connecter avec un jeton d'accès** → collez le jeton.

Le navigateur s'en souvient : vous n'aurez à le refaire que sur un autre appareil, ou quand le jeton expire. Chaque membre du groupe peut avoir son propre accès : invitez-le sur le dépôt GitHub (*Settings → Collaborators*), puis il crée son propre jeton.

> Gardez le jeton pour vous, comme un mot de passe : ne l'envoyez à personne, pas même à Claude. En cas de doute, supprimez-le sur GitHub et créez-en un autre.

### f) Google
1. **La clé Google.** Sur [console.cloud.google.com](https://console.cloud.google.com) → *API et services* → *Identifiants* → votre clé → *Sites Web*, vérifiez que `https://www.lockins.fr/*` y figure. Ajoutez `https://VOTRE-NOM.github.io/*` si vous voulez voir les dates sur l'adresse provisoire avant le branchement du domaine.
2. **Google Search Console.** Sur [search.google.com/search-console](https://search.google.com/search-console) → *Ajouter une propriété* → **Domaine** → `lockins.fr`. Google donne une ligne **TXT** à ajouter chez OVH, sous-domaine vide, puis cliquez sur *Valider*. Ensuite, dans *Sitemaps*, envoyez `https://www.lockins.fr/sitemap.xml`. Google indexera le site en quelques jours plutôt qu'en quelques semaines.
3. **Vos pages.** Ajoutez le lien `www.lockins.fr` à vos pages Linkaband, Live Tonight, Instagram, Facebook, YouTube, Spotify et Bandcamp, et à votre fiche Google.

### g) Ensuite : l'admin et l'ordinateur
- Ce que vous changez dans l'admin est enregistré sur GitHub, pas dans le dossier de l'ordinateur. Avant de modifier ce dossier, ouvrez GitHub Desktop et cliquez sur **Fetch origin**, puis sur **Pull origin**. Une fois les modifications faites, cliquez sur **Commit to main**, puis sur **Push origin** : le site se met à jour.
- Sur un autre ordinateur, ne copiez plus le dossier : installez GitHub Desktop, puis *File → Clone repository* → `site-lockins`.

---

## 3. Au quotidien

1. Ouvrez `votre-site/admin` et choisissez une rubrique à gauche.
2. Modifiez les champs. Sous chaque champ, une petite aide explique quoi mettre.
3. Cliquez sur **Enregistrer** en haut à droite. Le site en ligne est à jour une minute plus tard environ (rechargez la page).

### Astuces
- **Italique** : entourez les mots d'astérisques, par exemple `*Back to Church*`.
- **Retour à la ligne** : touche Entrée dans les grands champs de texte.
- **Ordre** : dans une liste, faites glisser un élément (ou utilisez les flèches) ; le premier apparaît en premier sur le site.
- **Ajouter / supprimer** : bouton « Ajouter … » sous une liste ; la croix d'un élément le supprime.
- **Photos** : prenez des photos en JPEG, de bonne qualité. L'admin les réduit automatiquement avant l'envoi. Remplissez toujours la **description** (lue aux personnes malvoyantes et par Google). Pour les photos *Sur scène*, précisez si elle est horizontale ou verticale.
- **Vidéos** : collez simplement l'adresse de la vidéo YouTube (bouton *Partager* sur YouTube). Dans chaque lecteur, la première vidéo de la liste est celle affichée en grand. Choisissez « Une liste déroulante de vidéos » pour regrouper plusieurs vidéos (comme Back to Church).
- **Scènes et carte** : pour qu'un concert ait son étoile sur la carte, collez ses coordonnées GPS. Dans Google Maps, faites un clic droit sur le lieu, puis cliquez sur les chiffres en haut du menu : ils sont copiés. Collez-les dans « Coordonnées GPS » (exemple : `48.3904, -4.4861`).
- **Liens dans le site** : un bouton peut mener à une page externe (`https://…`) ou à un passage du site : `#discographie`, `#calendrier`, `#back-to-church`, `#caribbean-bay`, `#contact`, `#documents`…
- **Rider et dossier de presse** : *Textes du site* → *Pros* → *Documents à télécharger*. Chaque document y a quatre PDF : français ou anglais, version claire ou sombre. Pour publier une nouvelle version, remplacez le PDF dans son champ, puis mettez à jour « Version ou date ». Un PDF laissé vide : sur le site, la ligne indique « Bientôt disponible » pour ce choix.

### Revenir en arrière
Chaque enregistrement est gardé dans l'historique du dépôt GitHub. En cas d'erreur, il suffit de remettre le texte précédent dans l'admin, ou de me demander de restaurer une version.

---

## 4. Bon à savoir

- **Le site ouvert en double-clic** (le fichier `index.html` sur votre ordinateur) montre le contenu d'origine écrit dans le code, pas vos modifications faites dans l'admin. Le site en ligne, lui, affiche toujours la dernière version.
- Les données modifiées par l'admin sont rangées dans le dossier `contenu/` (un fichier par rubrique) ; les photos envoyées vont dans `assets/img/envois/`, les PDF (rider, dossier de presse) dans `documents/`.
- L'outil d'administration s'appelle **Sveltia CMS**, gratuit. Il se charge depuis internet : il faut une connexion pour utiliser l'admin.
- **L'admin ne s'ouvre pas en double-clic** sur `admin/index.html` : il refuse de démarrer (message « The configuration file URL must use HTTPS protocol or a localhost address »). Il s'ouvre par une adresse : `votre-site/admin` une fois le site en ligne.
- **L'admin sur votre ordinateur, sans GitHub** : le bouton « Travailler avec un dépôt local » modifie directement le dossier du site, à trois conditions : utiliser **Chrome** ou **Edge** ; ouvrir l'admin par un serveur local (`http://localhost:…/admin/`), pas en double-clic ; et que le dossier du site soit un **dépôt Git** (le dossier caché `.git`, que GitHub Desktop crée à l'étape 2b). Sinon, l'admin répond que le dossier n'est pas « a repository root directory ».

---

## 5. Le site en anglais

Le site existe en deux langues : le français à `www.lockins.fr`, l'anglais à `www.lockins.fr/en/`. Le bouton **FR | EN**, en haut à droite (à côté du menu sur téléphone), passe d'une langue à l'autre en restant sur le même chapitre. Google montre à chaque visiteur la version de sa langue.

**Dans l'admin**, chaque texte traduit a son jumeau juste en dessous, marqué « en anglais ». Quand vous changez un texte français, changez aussi son anglais :
- **Textes du site** : un champ anglais laissé vide, la page anglaise garde son texte actuel.
- **Actualités, Scènes, Vidéos, Photos, Revue de presse** : un champ anglais laissé vide, le texte français s'affiche aussi sur le site anglais. C'est voulu pour les noms propres (« Festival Salera », « Ouest-France », « Brest (29) ») : inutile de les recopier.
- **Les dates** (« 12 déc. », « juin 2024 », « 1er avril ») se traduisent toutes seules (« 12 Dec », « June 2024 », « 1 April ») : rien à écrire.
- **Les concerts de Google Agenda** s'affichent tels qu'ils sont écrits dans l'agenda, sur les deux sites. Les mots ajoutés par le site (« Itinéraire », les jours et les mois) sont, eux, traduits.
- **Rider et dossier de presse** : le site anglais propose d'abord les PDF anglais.

**Ce qui est écrit dans le code** (menus, boutons, fiches des musiciens, disques, infos techniques, pied de page) : les pages anglaises `en/index.html` et `en/boutique.html` sont fabriquées à partir des pages françaises par un petit programme, `_outils/anglais/generer.py`, qui prend ses traductions dans `_outils/anglais/traductions.py`. Après chaque modification d'`index.html` ou de `boutique.html`, relancez-le (ou demandez-le-moi), sinon la page anglaise garde l'ancienne version. Depuis le dossier du site :
- Mac : `python3 _outils/anglais/generer.py`
- Windows : `python _outils\anglais\generer.py`

S'il signale un texte sans traduction, ajoutez-la dans `traductions.py` (ou dans le champ « en anglais » de l'admin), puis relancez-le. Ne modifiez pas les fichiers du dossier `en/` à la main : le programme les réécrit à chaque passage.

---

## 6. Le livre d'or

En bas de la page Boutique, le livre d'or permet aux visiteurs d'écrire un message au groupe. **Rien ne s'affiche sans votre accord.** Chaque message arrive d'abord dans un tableur Google du groupe, et un mail vous prévient à contact@lockins.fr. Vous cochez la case **Publier** des messages que vous gardez : ils apparaissent sur le site. Les autres, vous supprimez leur ligne, ou vous les laissez de côté.

Tant que le livre d'or n'est pas branché, sa section reste cachée : les visiteurs ne voient rien.

### a) Le brancher (une seule fois, une dizaine de minutes)

Connectez-vous d'abord au compte Google du groupe.

1. Sur [sheets.google.com](https://sheets.google.com), créez un tableur vide et nommez-le « Lockins — Livre d'or ».
2. Menu *Extensions* → **Apps Script**. Un éditeur s'ouvre dans un nouvel onglet. Effacez les quelques lignes qu'il contient, puis collez tout le contenu du fichier `_outils/livre-dor/livre-dor.gs` du dossier du site (ouvrez-le avec le Bloc-notes, ou TextEdit sur Mac). En haut à gauche, renommez le projet « Livre d'or Lockins », puis cliquez sur l'icône **Enregistrer** (la disquette).
3. Dans la barre du haut, choisissez **installer** dans la liste des fonctions, puis cliquez sur **Exécuter**. Google demande des autorisations : *Examiner les autorisations* → le compte du groupe → *Paramètres avancés* → *Accéder à Livre d'or Lockins (non sécurisé)* → *Autoriser* (ou *Tout sélectionner*, puis *Continuer*). « Non sécurisé » veut seulement dire que Google n'a pas examiné ce petit script, écrit pour vous : il ne touche qu'à ce tableur et n'envoie que les mails d'alerte. Dans le tableur, un onglet **Messages** apparaît.
4. En haut à droite : **Déployer** → **Nouveau déploiement** → roue dentée à côté de *Sélectionner le type* → **Application Web**. Description : « Livre d'or ». *Exécuter en tant que* : **Moi**. *Qui a accès* : **Tout le monde**. Cliquez sur **Déployer**, puis copiez l'**URL de l'application Web** : elle commence par `https://script.google.com/macros/s/` et finit par `/exec`.
5. Collez cette adresse dans l'admin : *Réglages* → *Livre d'or — adresse du script Google* → **Enregistrer** (ou envoyez-la-moi). Une minute plus tard, le livre d'or apparaît sur la page Boutique.

« Tout le monde » permet aux visiteurs du site d'écrire, sans compte Google. Ils ne voient pas le tableur pour autant : le script ne leur donne que les messages cochés, réduits au prénom, à la ville, au message et à la date.

### b) Modérer les messages

- **Un nouveau message** : un mail arrive à contact@lockins.fr, avec le texte et le lien du tableur. Le message attend dans l'onglet *Messages*, case *Publier* décochée.
- **Le publier** : cochez sa case *Publier*. Il apparaît sur le site aussitôt (rechargez la page).
- **Le retirer** : décochez la case. **Le supprimer pour de bon** : clic droit sur le numéro de sa ligne → *Supprimer la ligne*. Le site suit en deux minutes au plus.
- **Corriger une faute de frappe** : modifiez le texte dans sa cellule, comme dans n'importe quel tableur.
- Si quelqu'un demande le retrait de son message (l'adresse est donnée sous le formulaire), supprimez sa ligne.

Le site montre les soixante derniers messages publiés, les plus récents d'abord, six par six. Les liens et les adresses e-mail sont refusés dès l'envoi, et la plupart des robots sont écartés avant d'atteindre le tableur. Au-delà de trente messages en une heure, le formulaire fait une pause d'une heure.

### c) Changer le script

Pour changer l'adresse qui reçoit les alertes, modifiez la ligne `const EMAIL = …` en haut du script (`''` : plus de mail). Après toute modification du script, ou si je vous en envoie une nouvelle version : enregistrez, puis **Déployer** → **Gérer les déploiements** → crayon → *Version* : **Nouvelle version** → **Déployer**. L'adresse du script ne change pas : rien à modifier sur le site. (Un *Nouveau déploiement*, lui, crée une nouvelle adresse, à recoller dans *Réglages*.)
