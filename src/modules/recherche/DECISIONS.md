# Décisions — Recherche & Assistant

Format : `- AAAA-MM-JJ — décision — raison`. Ne jamais réécrire une entrée : en ajouter une nouvelle qui la remplace.

- 2026-10-06 — module créé lors de la réorganisation par métiers — chaque métier évolue indépendamment avec sa mémoire.
- 2026-10-17 — une seule barre, texte ou voix ; la dictée devient un brouillon propre et modifiable avant envoi ; reformulation sans omettre aucune idée ; validation au moment d’agir — décision de Rad.
- 2026-10-17 — IA Claude Haiku 4.5 via l’API Anthropic, réservée aux comptes vérifiés, 20/jour/compte, plafond 10 $/mois, nettoyage simple au-delà — décision de Rad ; argument à mettre dans les offres.
- 2026-10-17 — dictée du navigateur avec choix de langue (FR, عربي, EN) maintenant, moteur spécialisé (type Whisper) plus tard — décision de Rad.
- 2026-10-17 — la barre comprend et ouvre la page pré-remplie, sans préparer de réservation — décision de Rad (option A).
- 2026-10-17 — texte tapé : bouton ✦ « Améliorer » facultatif et annulable, jamais de reformulation automatique — décision de Rad.
- 2026-10-17 — « Demandez à DALIL » : conversation guidée dans un panneau (échanges gardés, question de précision, page proposée), contexte autorisé = titre de la page + wilaya choisie ; fermer (× ou Échap) ne déplace pas la page ; pas de réponses rédigées librement — décision de Rad.
- 2026-10-22 — IA passée de Claude Haiku 4.5 à Claude Haiku 5.5 (successeur direct, 10 fois moins cher : 0,10 $ / 0,50 $ par million de jetons). Haiku 5.5 refuse `temperature` : retirée, effort `low` à la place ; marge de 1 024 jetons pour sa réflexion ; un refus du modèle bascule sur le nettoyage simple. Quotas et plafond inchangés.
- 2026-10-22 — plan du site dynamique (`sitemap.ts`) : index + fichiers par type, contenus publiés seulement, annonces en ligne et non expirées, fiches de démonstration exclues, pages privées et d’attente (`/ar`, `/en`) exclues ; robots fermé hors production — le contenu (22 000 adresses, wilayas, pros) évolue sans redéploiement.

## 2026-10-26 — /recherche montre de vrais résultats (constat de Rad)
- **Constat** : « hopital » depuis l’accueil ne montrait que deux guides. La page /recherche (prototype) ne cherchait que dans les guides.
- **Décision** : `searchEverything` comprend la demande par mots-clés (`localIntent`, sans IA, sans accent) puis interroge l’annuaire, les praticiens, les prestataires et les annonces. Bouton « Affiner » vers la page pré-remplie. La recherche guidée reste en dessous.
- **À ne pas refaire** : une barre de recherche qui ne cherche pas dans les contenus réels.

## 2026-10-26 — Recherche complète et indexation (décision de Rad : « absolument complet + indexation »)
- **Index interne** : table `search_index` (Neon), extensions `unaccent` et `pg_trgm`, colonnes générées (texte sans accent, `tsvector` français pondéré titre/texte). Toutes les rubriques, catégories et sous-catégories y figurent, avec des synonymes courants (hopital → Hôpitaux, plombier → Plomberie, f3 → Appartement…).
- **Classement** : plein texte par préfixes + similarité du titre + bonus (vérifiée, label, vrai prestataire) ; exemples classés après le réel. Une requête par groupe pour que les catégories restent visibles.
- **Lieu** : wilaya ou commune reconnue dans la phrase, retirée de la recherche, contenus de la wilaya d’abord ; une catégorie trouvée avec un lieu ouvre « catégorie × wilaya ».
- **Google** : pages catégorie et catégorie × wilaya avec titre, description et adresse canonique ; fichier `categories` du plan du site.
- **Testé** sur une base neuve complète (22 653 adresses) : « hopital oran », « pharmasie » (faute), « pediatre alger », « avocat constantine », « f3 », « voiture » donnent la bonne catégorie et de vrais contenus.
- **Donnée à corriger** : le référentiel des communes contient une commune « Alger » rattachée à la wilaya 34 (à vérifier) ; la wilaya l’emporte désormais.

## 2026-10-27 — Recherche par quartier et « Autour de moi » (demande de Rad)
- Commune ou quartier nommé (« mosquée Draria ») : catégorie reconnue (`category.ts`, testé) → toutes les adresses de la catégorie dans 5 km, de la plus proche à la plus lointaine, distance affichée ; rayon élargi à 15 km sous 8 résultats. Sinon, bonus de proximité dans le classement plein texte.
- Index : colonnes `lat`, `lng` dans `search_index` (migration `20261027_090000_index_position`).
- « Autour de moi » (`ui/NearMe`) : position du navigateur, arrondie à ~100 m, passée dans l’adresse (`pos=lat,lng`), acceptée seulement en Algérie, jamais enregistrée.
- Bulle « Créer mon compte » masquée sur /recherche.

## 2026-10-27 — Homonymes et mise en page des résultats (demande de Rad)
- Nom porté par des lieux de plusieurs wilayas (« Mosquée Bachir El Ibrahimi », ~35) : rangée « Précisez la wilaya » (compte par wilaya) ; la wilaya choisie dans l’en-tête (`w=`) passe devant.
- Catégorie + nom + lieu (« mosquée cheick brahim ibrahimi draria ») : adresses proches de la catégorie, les plus ressemblantes au nom d’abord (`categoryPrefix`, `nameMatch`, fautes légères tolérées, testés).
- Page /recherche : une colonne centrée, liste groupée à filets fins (icône, nom, catégorie · commune, distance), actions de même hauteur, pistes et wilayas en défilement horizontal, « Afficher N de plus » (`styles/recherche.css`).
- Communes écrites en arabe par la source affichées en lettres latines (`latinCity`).
- 2026-10-31 — Barres de recherche et barre « Demandez à DALIL » sans pièce jointe ni bouton de langue (Rad : standard ChatGPT / Wispr Flow) : champ, micro (dictée dans la langue du site), envoi visible seulement avec du texte. Fichiers, photos et photos de profil : uniquement dans les profils membres et professionnels.
- 2026-11-02 — Audit (A09, A10, D02). Une panne de l’index n’est plus affichée « aucun résultat » : bandeau « recherche momentanément indisponible » et erreur journalisée. Le nombre d’adresses est un total SQL exact (« N adresses, 12 affichées »), avec pages suivantes. La recherche guidée (accompagnement) n’apparaît que sans résultat ou pour un projet professionnel (« je suis dentiste et je veux exercer ») ; un seul titre principal. Plan du site : 503 en cas de panne, jamais un fichier amputé. GraphQL désactivé (inutilisé, schéma en échec) : une seule API publique, REST.
- 2026-11-14 — recherches sans résultat (lot 10b du cockpit) : table `search_misses` (texte normalisé, compteur, dates), alimentée par `searchEverything` (1re page, index disponible, aucun résultat). Jamais d’email ni de numéro de 6 chiffres ou plus ; aucune donnée sur la personne ; purge à 90 jours par la tâche quotidienne.
- 2026-11-15 — domaine canonique unique `https://www.mydalil.com` ; `mydalil.com` et les alias publics redirigent en 308, Preview reste protégée et non indexée. Les pages dédiées sont classées dans `platform/siteRoutes.ts` et le test échoue si une nouvelle page n’est pas enregistrée ; les exclusions robots dérivent du même registre.
- 2026-11-19 — lieux : variantes réelles des 69 wilayas (arabe, anglais, darija, ancien nom) dans `platform/referentiel/placeNames.ts` ; hamza et voyelles arabes ignorées ; une faute tolérée sur un nom de wilaya de 5 lettres et plus, jamais devinée si deux wilayas sont possibles. Recherche : au plus 2 résultats sponsorisés, déjà trouvés, retirés de leur groupe et montrés à part (groupe `sponsorise`, `sponsored: true`) — lot E.
- 2026-11-19 — liste de propositions de l’accueil (maquette validée par Rad) : pastilles de catégories en couleur, une seule par sujet (`dedupeCategories`), lien déjà filtré sur la wilaya nommée ; groupes « Rendez-vous en ligne », « Adresses »… avec vignette en couleur ou initiales et un badge ; 6 lignes au plus, puis « Voir tous les résultats ». Liste plus coupée par le hero (`overflow` visible quand elle est ouverte, diaporama rogné). Wilaya de l’en-tête (`w=`) passée à `/api/recherche` : ses contenus d’abord, sans écarter les autres. Catégorie + mots génériques (« école pour les enfants ») : contenus de la catégorie, pas un nom qui contient « enfants » (`isGenericRest`). Accents des noms importés rétablis (`accentFr`, migration `20261119_190000_noms_accents`).
- 2026-11-19 — noms d’adresses homogènes (constat de Rad sur mobile) : nom en plusieurs langues séparées par « | » réduit au français, anglais et arabe rangés dans leurs champs ; noms tout en majuscules en casse normale (sigles connus gardés) ; accents rétablis (`splitPlaceName`, `tidyCase`, `accentFr`).
- 2026-11-24 — recherche floue dans le corps (`q.p <% norm`, src/platform/search/store.ts) seulement si les correspondances exactes (mots ou titre proche) sont moins de 40, pour la liste comme pour le total — mesuré sur 48 000 lignes : « restaurant oran » 462 + 283 ms → 114 + 13 ms, « hopital constantine » 247 + 224 ms → 25 + 22 ms ; mêmes 20 premiers résultats sur 7 requêtes sur 8 (la 8e, « plombier », garde le flou car < 40 résultats exacts) ; les totaux ne comptent plus le bruit du flou (« restaurant oran » 3 518 → 933). Moteur BM25 externe (pg_search) non retenu : la recherche Postgres actuelle (tsvector + trigrammes) suffit à ce volume.
- 2026-11-24 — commune nommée dans la recherche (« médecin aït chafâa ») : +4 au score des adresses de cette commune (sous-titre « Catégorie · Commune »), propositions et page de résultats — le bonus de distance seul (≤ 3, décroissant sur ~2,5 km depuis le centre de la commune) laissait passer devant un nom plus proche de la demande à 20 km (« Spécialiste Medecine interne · Freha ») ; signalé par Rad sur preview. Les adresses alentour restent proposées après.
- 2026-12-07 (Rad) — la lecture de document (PDF, TXT) de la recherche guidée est **gardée**, même débranchée (décision du 31 oct. : barres sans pièce jointe) : elle pourra servir aux clients. Règle : une fonction produit n’est jamais retirée sans l’accord de Rad, même inutilisée ; seul le code mort technique est nettoyé. Paramètre inutilisé retiré de `localizeHit`.
- 2026-12-08 — Amzn-SearchBot (Alexa) exclu dans `robots.txt` (décision de Rad) : premier lecteur des fiches d’adresses (58 600 lectures du 1er au 8 déc., devant Applebot 23 700 et Meta 20 700), principal poste « ISR Writes » de la facture Vercel, sans visiteur en retour. Restent autorisés : Google, Bing, OpenAI, Perplexity, Claude, Apple, Meta.

- 2026-12-10 — la recherche publique ne propose que des destinations publiques déclarées ; la navigation privée garde ses raccourcis et les contrôles d’accès restent au serveur.

- 2026-12-16 — Recherche plus courte (plan point 28). `querySearch` : sans décalage, la liste exacte sert de pré-comptage (une requête au lieu de deux). `searchEverything` : homonymes et total lancés en parallèle des groupes. Résultats identiques (mêmes règles FUZZY_MIN). Raison : 20–40 requêtes par recherche, base réveillée plus longtemps.

## 2026-12-19 — Recherche : tous les mots d’abord (audit Muse)
- **Constat** : « renouveler mon passeport » → « Annonces » puis « Ministère des Énergies renouvelables ». Cause : chaque groupe repliait seul sur « un des mots » (`renouvel:*`).
- **Décision** : `querySearch(..., { anyWords: false })` dans tous les groupes ; repli « un des mots » seulement si aucun groupe ne trouve rien (recherche complète et suggestions). Une démarche qui répond mieux passe avant les adresses.
- **Un métier, une entrée** : `oneEntryPerTrade` — « Dentistes » (annuaire) et « Chirurgien-dentiste » (Santé) → une seule pastille, celle de la Santé (sa page liste aussi l’annuaire). Idem Hijama.
- **Intention** : une catégorie de l’annuaire dont tous les mots sont dans la demande passe avant un service trouvé par un seul mot (« pharmacie de garde » → Pharmacies, plus « Garde d’enfants ») ; `intent.test.ts`.
