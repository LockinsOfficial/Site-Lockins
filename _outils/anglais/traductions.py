# -*- coding: utf-8 -*-
"""
LOCKINS — traductions des textes écrits directement dans index.html et boutique.html
(menu, boutons, légendes fixes, attributs alt et aria-label…), pour generer.py.

Les textes modifiables depuis /admin ne sont pas ici : leur anglais est dans contenu/*.json,
au champ « …_en ». Les dates (« 5 déc. ») se traduisent toutes seules.

Écriture : le texte français tel qu'il s'affiche (sans les balises), puis l'anglais.
  *mots*  : en italique (la balise <em> du HTML)
  \\n      : retour à la ligne (la balise <br>)
Les espaces, insécables ou non, n'ont pas d'importance pour retrouver le texte français.
"""

TEXTES = {
    # ---------- En-tête de page, moteurs de recherche, réseaux sociaux
    "Lockins — Groupe de musique celtique, irlandaise et chants de marins":
        "Lockins — Celtic and Irish folk band, pub songs and sea shanties",
    "Lockins, groupe de musique celtique et irlandaise : chansons de pubs, jigs, reels et chants de marins. De 3 à 6 musiciens, 35 à 45 concerts par an en France et en Europe.":
        "Lockins, a Celtic and Irish folk band from France: pub songs, jigs, reels and sea shanties. From 3 to 6 musicians, 35 to 45 shows a year in France and Europe.",
    "Chansons de pubs, ballades irlandaises, jigs, reels et sea shanties. Des pubs aux grandes scènes de festivals, en France et en Europe.":
        "Pub songs, Irish ballads, jigs, reels and sea shanties. From pubs to major festival stages, in France and Europe.",
    "Le groupe Lockins": "Lockins, the band",
    "Groupe français de néo-folk celtique : chansons de pubs, ballades irlandaises, jigs, reels et chants de marins (sea shanties). De 3 à 6 musiciens sur scène, 35 à 45 concerts par an en France et en Europe.":
        "Celtic neo-folk band from France: pub songs, Irish ballads, jigs, reels and sea shanties. From 3 to 6 musicians on stage, 35 to 45 shows a year in France and Europe.",
    "Musique celtique": "Celtic music",
    "Musique irlandaise": "Irish music",
    "Chants de marins": "Sailor songs",
    "Batterie, bodhrán, percussions, chant": "Drums, bodhrán, percussion, vocals",
    "Guitare, guitare ténor, bouzouki, chant": "Guitar, tenor guitar, bouzouki, vocals",
    "Banjo, mandoline, chœurs, MC": "Banjo, mandolin, backing vocals, MC",
    "Contrebasse, chœurs": "Double bass, backing vocals",
    "Violon, chœurs": "Fiddle, backing vocals",
    "Boutique — Lockins, groupe de musique celtique : CD, t-shirts, gobelets": "Shop — Lockins, Celtic folk band: CDs, T-shirts, cups",
    "La boutique de Lockins : CD, t-shirts et gobelets du groupe de néo-folk celtique.":
        "The Lockins shop: CDs, T-shirts and cups from the Celtic neo-folk band.",
    "Boutique — Lockins": "Shop — Lockins",
    "Boutique de Lockins": "Lockins shop",

    # ---------- Barre de navigation, menu, pied de page
    "Aller au contenu": "Skip to content",
    "Lockins, retour en haut": "Lockins, back to top",
    "Lockins, retour à l’accueil": "Lockins, back to the home page",
    "Chapitres": "Chapters",
    "Le Lock In": "The Lock-In",
    "Calendrier & Actu": "Calendar & News",
    "Discographie": "Discography",
    "Vidéos": "Videos",
    "Le groupe": "The band",
    "Pros": "Promoters",
    "Boutique": "Shop",
    "Langue du site": "Site language",
    "Ouvrir le menu": "Open the menu",
    "Naviguer": "Explore",
    "Écouter": "Listen",
    "Suivre": "Follow",
    "Rider & dossier de presse": "Rider & press kit",
    "© 2026 Lockins · Néo-folk celtique": "© 2026 Lockins · Celtic neo-folk",
    "Retour en haut": "Back to top",

    # ---------- Le Lock In (accueil)
    "Défiler": "Scroll",
    "Nous écouter": "Listen to us",
    "Programmer Lockins": "Book Lockins",
    "visites": "visits",            # compteur de visites (js/compteur.js écrit aussi « visit » au singulier)
    "Compteur de visites GoatCounter : sans cookie, aucune donnée personnelle conservée":
        "GoatCounter visit counter: no cookies, no personal data kept",
    "Biographie": "Biography",
    "Les fondateurs": "The founders",
    "Des pubs aux festivals": "From pubs to festivals",
    "Concerts par an, en France et en Europe": "Shows a year, in France and Europe",
    "Musiciens sur scène": "Musicians on stage",
    "*Back to Church*, album live enregistré dans une église": "*Back to Church*, a live album recorded in a church",
    "*Nouvel album* en": "*New album* in",
    "pré-production": "pre-production",

    # ---------- Calendrier & Actu
    "S’abonner à l’agenda": "Subscribe to the calendar",
    "Voir les dates": "See the dates",
    "Suivre Lockins sur Instagram": "Follow Lockins on Instagram",
    "Le calendrier des concerts": "Concert calendar",
    "Nous écrire": "Write to us",
    "Afficher l’agenda": "Show the calendar",
    "Agenda Google : rien n’est chargé, cookies compris, avant ce clic.":
        "Google Calendar: nothing is loaded, cookies included, until you click.",
    "Ajouter à Google Agenda": "Add to Google Calendar",
    "S’abonner sur iPhone ou Mac": "Subscribe on iPhone or Mac",
    "Ajouter à Outlook": "Add to Outlook",
    "Copier le lien iCal": "Copy the iCal link",

    # ---------- Discographie
    "Les prochaines dates": "Upcoming dates",
    "Suivre Lockins sur Bandcamp": "Follow Lockins on Bandcamp",
    "Album live": "Live album",
    "Les disques": "The records",
    "7 titres · 27 min": "7 tracks · 27 min",
    "1 titre · 5 min": "1 track · 5 min",
    "8 titres · 30 min": "8 tracks · 30 min",
    "7 titres": "7 tracks",
    "1 titre": "1 track",
    "8 titres": "8 tracks",
    "Lecteur Bandcamp : rien n’est chargé, cookies compris, avant que vous lanciez l’écoute.":
        "Bandcamp player: nothing is loaded, cookies included, until you press play.",
    "Écouter le single": "Listen to the single",
    "Écouter l’EP": "Listen to the EP",
    "Enregistré en public": "Recorded live",
    "Sorti le 25 mars 2022": "Released on 25 March 2022",
    "Fait maison": "Self-produced",
    "Écouter et acheter": "Listen and buy",
    "Écouter Back to Church sur Spotify": "Listen to Back to Church on Spotify",
    "Écouter Back to Church sur Deezer": "Listen to Back to Church on Deezer",
    "Écouter Back to Church sur YouTube Music": "Listen to Back to Church on YouTube Music",
    "Acheter Back to Church sur Bandcamp": "Buy Back to Church on Bandcamp",
    "Écouter Caribbean Bay sur Spotify": "Listen to Caribbean Bay on Spotify",
    "Écouter Caribbean Bay sur Deezer": "Listen to Caribbean Bay on Deezer",
    "Écouter Caribbean Bay sur YouTube Music": "Listen to Caribbean Bay on YouTube Music",
    "Acheter Caribbean Bay sur Bandcamp": "Buy Caribbean Bay on Bandcamp",
    "Écouter Dirty Old Town sur Spotify": "Listen to Dirty Old Town on Spotify",
    "Écouter Dirty Old Town sur Deezer": "Listen to Dirty Old Town on Deezer",
    "Écouter Dirty Old Town sur YouTube Music": "Listen to Dirty Old Town on YouTube Music",
    "Acheter Dirty Old Town sur Bandcamp": "Buy Dirty Old Town on Bandcamp",
    "Crédits": "Credits",
    "Musiciens": "Musicians",
    "Mixage et mastering": "Mixing and mastering",
    "Pochette et livret": "Cover and booklet",
    "Photographie": "Photography",
    "Chant, guitare, bouzouki": "Vocals, guitar, bouzouki",
    "Chant, batterie, guiro macho": "Vocals, drums, guiro macho",
    "Chant, banjo, guitare": "Vocals, banjo, guitar",
    "Invité": "Guest",
    "Elliot Langlois, contrebasse": "Elliot Langlois, double bass",
    "Chant, guitare, percussions": "Vocals, guitar, percussion",
    "Chant, guitare": "Vocals, guitar",
    "Chant, banjo": "Vocals, banjo",
    "Pierre Laffitte, violoncelle": "Pierre Laffitte, cello",

    # ---------- Vidéos & photos
    "En live": "Live",
    "Concerts filmés": "Filmed concerts",
    "Clips & coulisses": "Music videos & backstage",
    "Côté caméra": "On camera",
    "En photos": "In pictures",
    "Sur scène et portraits": "On stage and portraits",
    "Lecture": "Play",
    "Lancer la vidéo : Northwest Passage": "Play the video: Northwest Passage",
    "Lancer la vidéo : Caribbean Bay": "Play the video: Caribbean Bay",
    "Choisir une vidéo": "Choose a video",
    "Le concert dans l’église · 4 vidéos": "The concert in the church · 4 videos",
    "Live à La Clef, Saint-Germain-en-Laye · 1 vidéo": "Live at La Clef, Saint-Germain-en-Laye · 1 video",
    "Sur la route · 3 vidéos": "On the road · 3 videos",
    "Les prises ratées · 2 vidéos": "The outtakes · 2 videos",
    "Lecteur YouTube en mode confidentialité renforcée : aucun cookie avant que vous lanciez une vidéo. Toutes nos vidéos sur":
        "YouTube player in privacy-enhanced mode: no cookies until you start a video. All our videos on",
    "notre chaîne YouTube": "our YouTube channel",
    "Glisser": "Drag",
    "Agrandir": "Enlarge",
    "Lockins en concert sur Instagram": "Lockins live on Instagram",
    "Photos précédentes": "Previous photos",
    "Photos suivantes": "Next photos",

    # ---------- Le groupe
    "Les musiciens": "The musicians",
    "Qui joue quoi": "Who plays what",
    "Nos scènes": "Our stages",
    "Plus de 100 concerts": "Over 100 shows",
    "Ils parlent de nous": "In the press",
    "La revue de presse": "Press coverage",
    "Les cinq musiciens de Lockins posent avec leurs instruments sur le pont d’un voilier à la voile rouge. De gauche à droite : Elliott, Steph, Romain, Hugo et Pierre-Alexis.":
        "The five musicians of Lockins pose with their instruments on the deck of a sailing boat with a red sail. From left to right: Elliott, Steph, Romain, Hugo and Pierre-Alexis.",
    "De gauche à droite : Elliott, Steph, Romain, Hugo, Pierre-Alexis. Photo : Enora Jourdin.":
        "From left to right: Elliott, Steph, Romain, Hugo, Pierre-Alexis. Photo: Enora Jourdin.",
    "Banjo, mandoline · Chœurs, MC": "Banjo, mandolin · Backing vocals, MC",
    "Contrebasse · Chœurs": "Double bass · Backing vocals",
    "Batterie, bodhrán, percussions · Chant": "Drums, bodhrán, percussion · Vocals",
    "Violon · Chœurs": "Fiddle · Backing vocals",
    "Guitare, guitare ténor, bouzouki · Chant": "Guitar, tenor guitar, bouzouki · Vocals",
    "Au détour d’une rue new-yorkaise, il se surprend à n’avoir d’yeux que pour un banjo exposé dans une vitrine. Sans y réfléchir à deux fois, le voilà de retour en France, son banjo sous le bras.":
        "Turning a corner in New York, he found himself unable to take his eyes off a banjo in a shop window. Without a second thought, he was back in France with the banjo under his arm.",
    "La contrebasse et les chœurs de Lockins. Steph a rejoint le trio fondateur aux côtés de Hugo.":
        "Lockins’ double bass and backing vocals. Steph joined the founding trio alongside Hugo.",
    "Batteur de formation, il étudie à l’école Agostini, dont il sort médaillé avec les félicitations du jury. Il donne au groupe son assise rythmique et partage le chant lead avec son frère.":
        "A trained drummer, he studied at the Agostini school, graduating with a medal and the jury’s congratulations. He gives the band its rhythmic backbone and shares lead vocals with his brother.",
    "Le violon et les chœurs de Lockins. Hugo a rejoint le trio fondateur aux côtés de Steph.":
        "Lockins’ fiddle and backing vocals. Hugo joined the founding trio alongside Steph.",
    "Enfant, il attrape la guitare de son père et ne la lâchera plus. « En trois morceaux, l’on peut rire de la Mort, pleurer par Amour et trinquer à l’Avenir. »":
        "As a child, he picked up his father’s guitar and never put it down again. “In three songs, you can laugh at Death, weep for Love and drink to the Future.”",
    "Toutes nos scènes": "All our stages",
    "Les grandes scènes": "Major stages",
    "Lire": "Read",
    "Toute la revue de presse": "All press coverage",

    # ---------- Pros
    "Nous programmer": "Book us",
    "De 3 à 6 musiciens": "3 to 6 musicians",
    "45 à 150 min": "45 to 150 min",
    "Cinq voix": "Five voices",
    "Fiche technique": "Tech specs",
    "Formation 5-tet": "Five-piece line-up",
    "Langue des documents": "Document language",
    "Français": "French",
    "Version des documents": "Document version",
    "Claire": "Light",
    "Sombre": "Dark",
    "Télécharger": "Download",
    "Télécharger :": "Download:",
    ", en français, version claire": ", in English, light version",     # en anglais, les PDF anglais d'abord
    "musiciens": "musicians",
    "danseuses": "dancers",
    "Autonome en sonorisation": "Brings its own sound system",
    "Concert de 1 h 30": "90-minute show",
    "Concert de 90, 120 ou 150 min": "Sets of 90, 120 or 150 min",
    "Format festival de 45 min": "45-min festival set",
    "Son et lumière fournis par l’organisateur": "Sound and lights provided by the organiser",
    "Fiche technique et rider complets": "Full technical and hospitality rider",
    "De 3 à 6 musiciens sur scène, selon la formule.": "From 3 to 6 musicians on stage, depending on the line-up.",
    "Écrivez-nous pour en parler.": "Write to us to talk it over.",
    "En festival": "At festivals",
    "1 h 30": "1½ hours",
    "2 h": "2 hours",
    "2 h 30": "2½ hours",
    "Chant": "Vocals",
    "Chœurs": "Backing vocals",
    "Chœurs, MC": "Backing vocals, MC",
    "Batterie, bodhrán, percussions": "Drums, bodhrán, percussion",
    "Guitare, guitare ténor, bouzouki": "Guitar, tenor guitar, bouzouki",
    "Banjo, mandoline": "Banjo, mandolin",
    "Contrebasse": "Double bass",
    "Violon": "Fiddle",
    "Scène minimum": "Minimum stage",
    "8 m d’ouverture × 4 m de profondeur": "8 m wide × 4 m deep",
    "Plateau": "Line-up",
    "En formule complète, 4 musiciens debout, batteur assis (gaucher)":
        "Full line-up: 4 musicians standing, drummer seated (left-handed)",
    "Patch": "Input list",
    "19 lignes · 7 circuits de retours (IEM et wedges)": "19 channels · 7 monitor mixes (IEM and wedges)",
    "Électricité": "Power",
    # Même tension au Royaume-Uni et en Irlande (230 V, 50 Hz), mais d'autres prises (type G) : le groupe apporte ses adaptateurs
    "2 prises 230 V sur scène": "2 × 230 V sockets on stage · UK and Irish sockets are fine, we bring adapters",
    "Durée": "Set length",
    "90, 120 ou 150 min selon contrat · 45 min en festival": "90, 120 or 150 min, as agreed in the contract · 45 min at festivals",
    "Changement de plateau": "Changeover",
    "Merchandising": "Merchandise",
    "emplacement de 2 × 1 m près de la scène": "a 2 × 1 m space near the stage",
    "Véhicule": "Vehicle",
    "5,4 × 2,3 m, 2 m de haut · parking près de la scène": "5.4 × 2.3 m, 2 m high · parking near the stage",
    "Déchargement": "Load-in",
    "Installation": "Set-up",
    "Balance": "Soundcheck",
    "Concert": "Show",

    # ---------- Contact
    "Copier": "Copy",
    "ou": "or",
    # Numéros au format international (  : espace insécable, le numéro ne se coupe pas en fin de ligne)
    "Romain · 06 77 45 55 01": "Romain · +33 6 77 45 55 01",
    "Pierre-Alexis · 06 77 45 11 73": "Pierre-Alexis · +33 6 77 45 11 73",
    "06 75 74 52 84": "+33 6 75 74 52 84",
    "Écrire": "Write",
    "Écrire au groupe": "Email the band",

    # ---------- Boutique
    "La musique sur Bandcamp": "Our music on Bandcamp",
    "Je soutiens": "Support us",
    # livre d'or (les messages des visiteurs s'affichent tels qu'ils sont écrits ; js/livre-dor.js a ses propres mots)
    "Prénom ou pseudo": "First name or nickname",
    "Ville": "Town",
    "(facultatif)": "(optional)",
    "Votre message": "Your message",
    "Un souvenir de concert, votre chanson préférée…": "A gig memory, your favourite song…",
    "Site web": "Website",
    "Envoyer": "Send",
    "Ils nous ont écrit": "They wrote to us",
    "Lire d’autres messages": "Read more messages",
}

# Le même mot français, deux traductions selon l'endroit : (élément.classe, texte) → anglais
CONTEXTES = {
    ('span.sr-only', 'Écouter'): 'Listen to',      # « Écouter Northwest Passage », lu avant chaque titre
}

# Textes identiques en anglais (noms propres, titres de chansons…) : rien à traduire
GARDER = {
    'Lockins', 'Lock Ins', 'France', 'Folk', 'Sea shanties', 'Romain Courty', 'Pierre-Alexis Courty', 'Elliott Stoltz',
    'Steph', 'Hugo', 'Romain', 'Pierre-Alexis', 'Elliott', 'Contact', 'Menu', 'FR', 'EN', 'English', 'English version',
    'contact@lockins.fr', 'lockinsofficial@gmail.com', 'Bandcamp', 'Bandcamp ↗', 'Spotify', 'Spotify ↗', 'Instagram',
    'Instagram ↗', 'Facebook', 'Google', 'Outlook', 'Deezer', 'YouTube Music', 'PayPal', 'via PayPal', 'Dates', 'Single',
    'EP', 'PDF', 'Booking', 'Booking / Management', '27 min', '5 min', '30 min', '15 min minimum', 'Arrangements',
    'Mastering', 'Studio le Canyon', 'Shamime Garenne', 'Enora Jourdin', 'Urban Groove Studio', 'David Lafay',
    'Romain Courty, Pierre-Alexis Courty, Elliott Stoltz, Stephanie Colin, Hugo Van Rechem, David Suzanne',
    'Romain Courty, Pierre-Alexis Courty, Elliott Stoltz', '*Lockins Live*, EP', 'Poem – Time Passes', 'Old Maui',
    'Mandoline Suite n° 1', 'Phil the Fluter’s Ball', 'Wild Rover', 'The Town I Loved So Well', 'Star of the County Down',
    'Loch Lomond', 'Holy Ground', 'Northwest Passage', 'The Parting Glass', 'The Auld Triangle', 'Raglan Road',
}
