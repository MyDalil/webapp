# Décisions — Annuaire & Lieux

Format : `- AAAA-MM-JJ — décision — raison`. Ne jamais réécrire une entrée : en ajouter une nouvelle qui la remplace.

- **24 déc. 2026 — Annuaire refait (demande de Rad)** : recherche en haut, catégories en pastilles, lignes, carte à côté. Une catégorie n’a qu’une page : tout lien `?category=` ouvre `/annuaire/<rubrique>/<catégorie>` (`directCategory`, `src/categoryLinks.test.ts`). Erreur à ne pas refaire : contrôler des pages types et oublier celles que le menu ouvre ; le contrôle suit maintenant tous les liens du menu et toutes les catégories.
- **24 déc. 2026 — Présentation (demande de Rad)** : Fiche : carte toujours en haut, photos dans un bloc dessous. Liste nationale d’un métier groupée par ville, grandes wilayas d’abord (`byCity`). Règles : `docs/regles-ui-ux.md`.
- 2026-10-06 — module créé lors de la réorganisation par métiers — chaque métier évolue indépendamment avec sa mémoire.
- 2026-10-06 — le champ de statut s’appelle `verification`, pas `status` — `status` entrait en collision avec l’enum `_status` des brouillons Payload.
- 2026-10-06 — seule `verifiedAt` est affichée comme date sur une fiche — la date de mise à jour technique (seed) trompait le visiteur.
- 2026-10-06 — fichier de requêtes renommé `queries.ts` — `places.ts` et `Places.ts` entraient en conflit sur les systèmes insensibles à la casse (macOS).
- 2026-10-08 — annuaire pré-rempli depuis Wikidata/Commons (aucune copie de Tripadvisor ni de photos sans licence) ; publication seulement avec photo libre + texte DALIL ; textes rédigés à partir des faits, Wikipédia gardé en note interne — demande de Rad, cadre légal validé.
- 2026-10-08 — photos Commons affichées depuis upload.wikimedia.org avec crédit (pas de copie dans Vercel Blob) — préserve le quota et garde l’attribution à jour.
- 2026-10-08 — tri par `score` descendant ; toute fiche reçoit un score à l’enregistrement (sinon les NULL passent en tête en Postgres).

## 2026-10-16 — Carte : OpenFreeMap + MapLibre
- **Décision** : fond de carte OpenFreeMap (positron, dark en thème sombre), moteur MapLibre, repères regroupés en bulles chiffrées qui s’ouvrent au clic.
- **Raison** : CARTO exige désormais une clé (« API KEY REQUIRED ») ; 314 repères Leaflet empilés étaient illisibles. OpenFreeMap : gratuit, sans clé ni compte, données OpenStreetMap. Leaflet retiré.
- **À ne pas refaire** : dépendre d’un fond de carte tiers « gratuit » sans vérifier ses conditions d’accès.

## 2026-10-17 — Document maître UI/UX (décisions de Rad)
- Accueil : 8 entrées photo (week-end, à découvrir, près de chez vous, nature & bien-être, vivre dans ma ville, bonnes adresses, quotidien, coups de cœur) à la place des 3 cartes ; photos des fiches publiées uniquement.
- « Que faire ce week-end ? » : collection Événements + lieux à visiter en attendant ; filtres wilaya, dates, distance (depuis la wilaya choisie, jamais de géolocalisation), budget, famille, accessibilité, type.
- Coups de cœur : case cochée par l’équipe. Destination à l’honneur : réglage /admin, une seule à la fois, pas de carrousel.
- À ne pas refaire : nommer un champ `status` dans une collection avec brouillons (conflit d’énumération avec `_status`) → `reliability`.

## 2026-10-17 — Remplir toutes les catégories (demande de Rad)
- **Décision** : trois sources de fiches, jamais Google ni Tripadvisor : (1) recherche documentaire sur les sites officiels (ministères, wilayas, universités, CHU, offices du tourisme) → `data/research-places.json` ; (2) OpenStreetMap (ODbL) via l’action « Import OSM » → `osm-places.json`, filtré par `scripts/import/select-osm.mjs` → `osm-selected.json` ; (3) Wikidata existant. Import par migration (`importPlaces`), idempotent, statut « Repérée — à vérifier ».
- **Photos** : une fiche importée sans photo libre est publiée avec la photo de sa ville (crédit affiché) — exception assumée à « pas de publication sans photo » pour les repères pratiques (écoles, mosquées, mairies, bureaux de poste, gares).
- **Licence OSM** : chaque fiche OSM cite « OpenStreetMap — © les contributeurs OpenStreetMap (ODbL) » avec lien vers l’objet ; seuls les faits sont repris ; présentation rédigée par DALIL.
- **Qualité** : un lieu OSM est retenu s’il est un repère essentiel (hôpital, université, école, mosquée, mairie, bureau de poste, gare, ambassade, office du tourisme, secours) ou s’il porte au moins un fait pratique (téléphone, site, adresse, horaires, email). Doublons retirés (nom + wilaya).
- **Échelle** : l’annuaire cherche côté serveur (`searchPlaces`, `/api/annuaire`) ; les compteurs viennent de `getPlaceCounts` ; les pages statiques sont limitées aux 400 fiches les mieux classées (les autres sont rendues à la demande).
- **Nouvelle catégorie** « Bureaux de poste » (repérés au nom ou à l’opérateur Algérie Poste).
- **À ne pas refaire** : charger toutes les fiches dans le navigateur ; copier un texte ou une photo d’un annuaire commercial.

## 2026-10-21 — Accueil : toutes les rubriques, pas seulement le voyage (décision de Rad)
- **Constat** : l’accueil montrait surtout des lieux touristiques ; santé, services, démarches et Vie musulmane étaient absents. Les recherches des Algériens portent d’abord sur l’emploi, la santé, les études et les démarches.
- **Décision** : ordre unique partout (menu, portes, sections) : Vie musulmane, Services — Santé en tête —, Découvrir (tourisme, sorties, divertissement), Démarches, Vivre en Algérie. Annonces (immobilier, emploi, véhicules, objets) arrive au lot 2, avec sa porte et sa section.
- **Accueil** : diaporama mixte (mosquée, santé, sortie, bureau officiel) avec photos propres aux fiches uniquement ; portes = rubriques du menu, mêmes mots ; incontournables, envies et villes regroupés dans un seul bloc Découvrir ; trois guides pour Démarches et pour Vivre.
- **Recherche** : suggestions directes hors tourisme (dentiste à Alger, pédiatre, plombier, pharmacie, papiers, mosquée).
- **À ne pas refaire** : afficher une porte vers une rubrique vide ; laisser un seul module (annuaire) composer seul l’accueil.
- 2026-10-24 — coordonnées des adresses du prototype cherchées dans OpenStreetMap (`scripts/import/fetch-prototype-coords.mjs`, action « Coordonnées du prototype », résultat dans `data/prototype-coords.json`) : 9 adresses absentes d’OSM, « Mega Pizza » présente deux fois dans la wilaya de Constantine, aucune à Boussouf. Aucun point attribué (règle 3 : ne rien inventer) ; position approximative signalée conservée ; saisie par l’équipe dans /admin (aide « Coordonnées ») après vérification sur place. Darna a déjà un point.
- 2026-10-22 — données géographiques dans Neon avec PostGIS (colonne générée `geom` + index GiST, `placesNear`) ; jeux bruts (`osm-places.json` 16 Mo, `open-places.json` 10 Mo) retirés du code du site : branche `import-data` + archive Vercel Blob ; lots sélectionnés gardés pour les migrations mais exclus des fonctions serveur — `osm-selected.json` était embarqué dans ~70 fonctions. Usages vérifiés avant : les bruts ne servent qu’aux scripts d’import, jamais au site ni aux migrations.

## 2026-10-26 — Catégorie sans fiche : jamais une liste vide (décision de Rad)
- **Décision** : une catégorie sans fiche affiche d’autres adresses réelles de la même rubrique, plus « proposer une adresse ». Aucune adresse inventée.
- **À faire** : remplir les 21 catégories sans fiche par l’import OpenStreetMap (tags à ajouter), Vie musulmane validée par Saïd.

## 2026-10-26 — Fiche lieu : un modèle unique (maquette validée par Rad)
- **Décision** : toutes les fiches suivent la maquette « Fiche lieu » (ordinateur et mobile) : galerie, identité (nom, statut, Itinéraire / Enregistrer / Partager), infos pratiques et carte, Présentation, « En bref », « Vous connaissez ce lieu ? », À proximité, provenance discrète en bas.
- **Statut** : deux niveaux seulement (« À vérifier · visite DALIL à venir » / « Vérifiée par DALIL le … »).
- **En bref** : seulement les faits connus (`factsOf`, `present.ts`, testé) — jamais une case « à confirmer » ; bouton « Compléter une information » pour le reste.
- **Texte** : présentation professionnelle ; la provenance n’apparaît plus dans le texte (`presentIntro`), elle reste dans « Sources » ; attribution OpenStreetMap (ODbL) toujours visible en bas de fiche.
- **Faits** : champ `facts` (libellé, valeur, source). Rempli par `scripts/import/build-facts.mjs` depuis OpenStreetMap (ODbL) et Wikidata (CC0) — action « Import des faits » sur `import-data` → `data/place-facts.json` → migration `20261026_213000_faits_lieux_donnees` (remplace seulement les faits importés, jamais ceux saisis dans /admin). Une valeur inconnue n’est jamais traduite au hasard : elle est omise.
- **Photos** : sans photo du lieu, photo de la ville si DALIL en a une (« Photo d’illustration »), sinon visuel neutre `/images/lieu.svg`. **À ne pas refaire** : montrer la photo d’Alger pour une autre ville.
- **À proximité** : lieux à moins de 3 km, sauf ceux à moins de 25 m (même bâtiment ou doublon) ; lieux avec vraie photo d’abord.
- **Corrections** : Djamaâ El Kebir (texte faux « époque ziride », minaret daté au XIVe siècle faute d’accord des sources) ; doublon « Grande Mosquée d’Alger (Djamaa El Kebir) » dépublié ; écoles étiquetées `religion=muslim` dans OSM sans « coranique » dans le nom reclassées de « Écoles coraniques » vers « Écoles ».

## 2026-10-26 — Retraits (décision de Rad)
- **Retirés de DALIL** : écoles et instituts de musique ; toutes les zaouïas et écoles coraniques soufies ou chiites ; tout lieu qui sert de l’alcool.
- **Méthode** : migration `20261026_230000_retraits` — fiches dépubliées (restaurables), motif dans les notes ; un import futur ne les recrée pas.
- **Repérage** : nom (français et arabe) dans les catégories religieuses et éducatives seulement — une ville ou un quartier « Zaouia » ne suffit pas (bureaux de poste, écoles publiques gardés) ; alcool : étiquettes OpenStreetMap (bar, pub, boîte de nuit, caviste, `drink:*`) via `scripts/import/fetch-alcohol.mjs` (branche `import-data`) → `data/alcohol-osm.json`.
- **Limite** : OpenStreetMap ne signale l’alcool que pour 33 lieux en Algérie (aucun dans DALIL au 2026-10-26). Les hôtels et restaurants sans information restent publiés ; à contrôler lors des visites DALIL.
- **À ne pas refaire** : importer `amenity=bar|pub|nightclub`, `shop=alcohol|wine`, `amenity=music_school`, ni une zaouïa.
- **Puis, même jour (demande de Rad)** : suppression définitive des 56 fiches retirées (migration `20261026_235900_suppression_retraits`, via Payload : versions, index et journal d’audit à jour). Restauration seulement par la sauvegarde quotidienne ou l’historique Neon. Règle unique `exclusions.ts` (testée) appliquée par `importPlaces` : ces lieux ne sont plus jamais importés.

## 2026-10-27 — Couverture « comme Google » (demande de Rad)
- **Constat** : « mosquée Draria » donnait 5 mosquées ; Google en montre une vingtaine. OpenStreetMap ne gardait que les lieux nommés.
- **Décision** : Overture Maps (licence CDLA Permissive 2.0, stockage permis) pour tout DALIL — 20 555 fiches proposées, 1 087 fiches existantes complétées (téléphone, site, email, Facebook, Instagram, adresse) ; plus toutes les mosquées OSM, y compris sans nom (4 833). Autour de Draria (3 km) : 9 → 21 mosquées.
- **Jamais** de données Google copiées (licence) ; jamais d’alcool, de musique, de culte non musulman ni de zaouïa (filtres à la sélection et `exclusions.ts` à l’import).
- **Doublons** : même nom proche à moins de 80 m ; même catégorie à moins de 15 m (même écriture) ou 80 m (arabe / latin).
- **À ne pas refaire** : dédoublonner par nom seul dans une wilaya (toutes les « Mosquée · nom à compléter » d’une wilaya fusionnaient).
- 2026-10-30 — Carte : OpenFreeMap « Liberty » (clair) et « Dark » (sombre), noms en français, arabe ou anglais (bouton FR · ع · EN sur chaque carte, choix mémorisé ; /ar et /en le règlent aussi), repli lettres latines puis nom local. Raison : la carte grise « Positron » aux noms anglais faisait amateur (Rad). MapTiler écarté (offre gratuite non commerciale, 5 000 sessions/mois) ; VersaTiles écarté (arabe mal rendu, lettres détachées).
- 2026-11-02 — Audit (D05, D06, A08). Cause du défaut de Timgad : l’import complétait une fiche homonyme de la même wilaya sans regarder le secteur (le bureau de poste « TIMGAD » a rempli le site archéologique). Désormais : même nom + même wilaya + même secteur. Coordonnées d’Algérie Poste hors services publics mises en quarantaine (note interne). Santé : catégorie corrigée quand le nom la contredit (`healthCategory.ts`, testé), nouvelle catégorie « Vétérinaires ». Wilayas 59 à 69 : codes du décret 26-206 ; les fiches rangées selon l’ancienne liste sont renumérotées une fois (migration `20261102_190000_audit_donnees`), noms anciens acceptés à l’import (`WILAYA_ALIASES`).
- 2026-11-02 — Les 69 wilayas sont proposées dans tous les filtres et formulaires, sans mention « en transition » (décision de Rad : « en transition ne veut rien dire »). Le décret 26-206 ne publie pas la liste des communes : un prestataire d’une nouvelle wilaya intervient dans toute la wilaya jusqu’à sa publication.
- 2026-11-14 — corbeille 30 jours sur les adresses (`trash: true`) : « supprimer » met de côté, la fiche sort de l’index et du site, se restaure ; la tâche quotidienne supprime définitivement après 30 jours (`src/platform/trash`). Toute requête SQL brute sur `places` filtre `deleted_at IS NULL`.
- 2026-11-15 — les fiches au nom provisoire (« nom à compléter », 3 327) sortent des listes et des vitrines ; leur page reste accessible. Raison : une liste publique ne montre pas de fiche sans nom.

## 2026-11-15 — Villes en français
- Décision : les villes importées en arabe ou en écritures mêlées passent en français par `cityName.ts` (partie latine déjà présente, sinon commune du référentiel avec le même nom arabe). Migration `20261115_100000_villes_en_francais`.
- Raison : 2 140 fiches montraient une ville en arabe dans les pages françaises. Résultat mesuré sur la base de test : 2 140 → 292.
- Règle : aucune translittération automatique. Les 292 fiches restantes gardent leur valeur ; un humain les corrige dans /admin.

## 2026-11-15 — Rubriques rangées par sous-catégorie
- Décision (Rad) : une page de rubrique ou de catégorie n’affiche plus le nombre d’adresses ni la liste des wilayas. Elle montre trois villes en raccourci (Alger, Oran, Constantine) et les sous-catégories en cases (`ui/CategoryTiles.tsx`). L’interface validée reste : même langage que le menu.
- Décision (Rad) : « Écoles » est rangé par niveau — Écoles primaires, Collèges, Lycées, Auto-écoles (dans Éducation, pas dans Transports), plus Crèches, Universités, Formation professionnelle, Écoles de langues. Les écoles coraniques vont dans Vie musulmane et gardent une case dans Éducation.
- Règle : le niveau se lit dans le nom (`schoolCategory.ts`). Un nom qui ne le dit pas reste dans « Écoles », affiché « Autres écoles ». Mesure sur la base de test : 8 216 → 3 526 non classées.
- Accueil : le diaporama ne prend plus de bureau officiel (photo de cérémonie en première image).
- 2026-11-15 — **Photos d’illustration par catégorie** (lieux publics) : sans vraie photo, la fiche et sa vignette montrent une photo haut de gamme de sa catégorie (Pexels, licence gratuite à usage commercial, ou photo du site), créditée « Photo d’illustration ». Ordre : photo DALIL → photo libre du lieu → illustration de catégorie → photo de la ville → pictogramme. Choix à l’œil : paysage, net, sans visage d’enfant, jamais un monument identifiable pour un autre lieu — demande de Rad (« niveau Shutterstock »). **À ne pas refaire** : prendre une photo sur sa seule description (ex. « Arc de Constantin » de Pexels = Rome).

## 2026-11-15 — Fourre-tout rangés, photos libres relues
- Décision (Rad) : « Médecins », « Services automobiles » et « Administrations » sont rangés d’après le nom (`categoryRules.ts`) : Dentistes ; Stations-service, Lavage auto, Pièces et accessoires auto ; Tribunaux, Sécurité sociale, Impôts et douanes, Wilayas et daïras. Sans indice dans le nom, la fiche garde sa catégorie.
- Photos libres (#32) : retirées avant intégration — photos de zaouïa, de mausolée de cheikh, plans, cartes, vignette sans nom (10 images). Règle : une photo libre montre le lieu, jamais un plan ni un lieu exclu de DALIL.

## 2026-11-15 — Repère sur la carte d’une fiche
- Défaut : la carte d’une fiche restait cadrée sur toute l’Algérie, sans repère. Cause : le cadrage n’était appliqué qu’une fois, après un événement « idle » ; quand la carte était recréée, il était perdu.
- Correction (`ui/DirectoryMap.tsx`) : le cadrage se refait à chaque chargement du style et à la création ; une adresse seule reçoit un vrai repère (marqueur), vert plein si la position est exacte, vert clair si elle est approximative.

## 2026-11-16 — Logo officiel, carte sans recadrage
- Décision (Rad) : les entreprises et organismes peuvent avoir leur logo officiel (champ `logo`, taille média `logo` non recadrée), affiché à côté du nom sur la fiche, jamais à la place d’une photo du lieu. Le logo vient de l’établissement ou de son site officiel ; aucun logo n’est récupéré en masse.
- Carte : la caméra est calculée avant la création de la carte (adresse seule → centrée ; plusieurs → toutes visibles). Plus de recadrage au chargement : un seul jeu de tuiles, et le visiteur qui déplace la carte n’est plus ramené en arrière. Le repère est posé à part, sans bouger la caméra.
- Contrôle de coût (`e2e/cout.spec.ts`) : compte à part les requêtes vers DALIL (ce que Vercel et Neon facturent), seuils = mesure du 16/11 + 15 % ; le total, tuiles et photos tierces comprises, garde ses seuils d’origine (120 / 60).
- Méthode : lot relu par Fable avant le passage sur preview (défauts relevés : recadrages multiples de la carte, faux avis sur les fiches d’exemple, « Bientôt disponible » sans source).

## 2026-11-16 — Fond de carte gris : worker MapLibre introuvable
- Constat : sur preview et en production, fond de carte gris. Console : « Worker failed to load », le serveur renvoie du HTML.
- Cause : MapLibre 6 cherche `maplibre-gl-worker.mjs` à côté de son fichier. Next le regroupe dans un chunk : le worker n'y est pas.
- Décision : `scripts/copy-map-worker.mjs` copie le worker dans `public/` au début de `build` et `dev` ; `DirectoryMap` appelle `setWorkerUrl`. Fichier copié ignoré par git.
- Garde-fou : le test « la carte porte le repère » exige le worker en 200, type JavaScript, sans erreur console.
- À ne pas refaire : un repère visible ne prouve pas que la carte se dessine. Vérifier aussi le fond.
- 2026-11-16 (Rad) : un clic sur le repère d'une fiche ouvre l'itinéraire, comme le bouton « Itinéraire ». Une seule fonction `directionsUrl` pour les deux. Testé dans le même parcours.
- 2026-11-24 — 50 adresses pré-construites au build (au lieu de 400), les autres en ISR à la première visite — le build générait 1 200 pages d’adresses sur 1 720 ; l’annuaire compte 48 000+ fiches et ne doit pas alourdir chaque déploiement (Rad, chantier performance).
- 2026-11-24 — remplace l’entrée du 2026-10-08 sur les photos Commons : les photos libres sont copiées dans Vercel Blob (tailles WebP de la médiathèque, crédit et licence conservés) par une tâche quotidienne bornée — depuis début 2026 Wikimedia limite fortement les tailles non standard et le lien direct alourdissait l’accueil (37 Mo mesurés) ; décision de Rad du 24 novembre.
- 2026-11-24 — tâche quotidienne `photos-libres` (`photosLibres.ts`, branchée en dernier dans `/api/taches`) : pour chaque adresse publiée sans photo de la médiathèque, par score décroissant, la première photo libre exploitable est téléchargée en 1280 px (User-Agent DALIL, 15 s et 4 Mo au plus, hôtes `wikimedia.org` seulement), créée dans Media avec auteur (`credit`), `license` et `sourceUrl`, puis posée en tête de `photos` par une mise à jour technique (ni brouillon ni dépublication). Plafond `PHOTOS_IMPORT_DAILY_MAX` (60), budget 60 s, arrêt net au premier 429 ou 503. Même fichier (empreinte SHA-256) = photo réutilisée. Règles d’affichage isolées dans `photos.ts` (pures, testées) : une photo de la médiathèque qui porte une licence ou une page source affiche son crédit en couverture et en galerie ; la photo libre déjà copiée n’est plus montrée en lien direct. **À ne pas refaire** : `coverCredit` renvoyait `null` dès qu’une photo Media existait — une copie aurait perdu l’attribution CC BY-SA. `externalPhotos` est conservé (trace de la source ; les photos suivantes restent en lien direct tant qu’elles ne sont pas copiées).
- 2026-11-24 — fiche sans photo ni illustration (catégorie, ville) : la carte en couleur prend le cadre 4:3 de la photo, la mini-carte des infos pratiques n’est plus doublée — demande de Rad (visuel neutre jugé vide alors que la carte existait plus bas).
- 2026-12-04 (Rad) — signalements d’erreur : aller directement à la fiche par la valeur fautive (requête filtrée, 6 lignes au plus), changer UNIQUEMENT ce qui est demandé, en brouillon ; un humain publie ; réponse proposée par gabarit fixe (sans IA). Collection `signalements`, actions `traiter_signalement`, `modifier_signalement`, `envoyer_reponse_signalement` (envoi unique, garde `reponseEnvoyeeAt`). Cas d’origine : « Mairie de Batna » affichait le téléphone et le site du commerce Princesse Sabrina Batna (import OpenStreetMap/Overture).
- 2026-12-04 — **erreur corrigée** : `importPlaces` complétait tout champ vide d’un homonyme ; un champ vidé par une correction aurait été rempli à nouveau. Les valeurs retirées par un signalement publié ou répondu sont désormais bloquées par fiche (comparaison normalisée : 9 derniers chiffres, hôte du site, email). Règles pures dans `signalementRules.ts`, testées.- 2026-12-07 (Rad) — aucune fiche `/adresses/[slug]` construite au build (avant : les 50 mieux classées × 3 langues). Chaque fiche est créée à sa première visite, gardée en cache 30 jours, rafraîchie à l’enregistrement. Raison : build plus court, aucune écriture de cache inutile. `generateStaticParams` reste présent et vide : sans lui, Next 16 recalcule la page à chaque visite.

- 2026-12-11 (Rad) — appliquer le prototype carte urbaine validé sur preview et main si coût et performances préservés. Même fournisseur OpenFreeMap, mêmes sources vectorielles, aucune dépendance ni requête serveur ajoutée. Bâtiments 2D, axes hiérarchisés, quatre icônes calculées localement, commerces progressifs au zoom. Conserver les lieux patrimoniaux et religieux, les langues, les repères exacts/approximatifs, clusters et itinéraires.
- 2026-12-11 — fiche d’un établissement inscrit (compte rattaché) : téléphone et WhatsApp masqués sur la page publique (gardés en base) ; `specialHours` affichés sous les horaires ; `messagingEnabled` (désactivée par défaut) ouvre la messagerie sur la fiche. Vues par photo comptées dans `metrics_daily` (collection `media`).


## 12 décembre 2026 — Parcours de lancement

En cas de refus de WebGL2 à l’initialisation, garder la fiche et les résultats. Le lien d’itinéraire du repli nécessite un point exact. Localiser les commandes principales et conserver la langue des liens.

## 2026-12-19 — Fiches propres (demande de Rad après l’audit Muse)
- **Noms** : `tidyName` (`platform/referentiel/accents.ts`, testé) dans `splitPlaceName` — première lettre et nom après « Dr / Pr / Me » en majuscule ; nom tout en minuscules mis en forme mot à mot (sigles connus en capitales, petits mots en minuscules) ; espaces et guillemets en trop retirés. Rien d’inventé. Migration `20261219_100000_noms_adresses_propres` (fiches, versions, index de recherche ; slug inchangé).
- **Adresses** : `cleanAddress` (testé) — « anywhere », pays seul, nom de la ville ou de la wilaya → vide ; appliqué au crochet `prepare` et par la même migration.
- **Doublons** : seulement même nom + même ville à moins de 150 m (62 fiches sur preview). Le même nom loin (« Pharmacie », « Dentiste ») n’est pas un doublon. La fiche la plus complète reste et reçoit les coordonnées manquantes ; l’autre passe en brouillon avec motif, restaurable (`20261219_101000_doublons_proches`, `down`).
- **Compteurs** : `getPlaceCounts` en une requête, avec `wilayaCategory` ; la page d’une wilaya affiche le même total que l’accueil (avant : 600, taille de la liste chargée).
- **Vitrine des wilayas** : lieu des secteurs `VISIT_SECTORS` seulement (jamais une administration) ; toutes les wilayas qui ont des lieux (avant : 53 sur 69) ; sans photo, fond vert DALIL (`.city-tile-img.is-plain`).
- **Fiche** : « Fiche gérée par l’établissement » quand elle est revendiquée.
- **Non traité, décision de Rad ou Saïd** : 3 327 mosquées « nom à compléter » (import voulu en octobre, Vie musulmane = Saïd).

- 2026-12-22 — **Doublon mis de côté : redirection permanente** vers la fiche gardée (`keptPlaceSlug`, note `Doublon mis de côté`), au lieu de « page introuvable ». Raison : les liens existants et leur poids chez Google sont gardés. Compte exact : 58 fiches (et non 62), dont une dizaine de vrais doublons ; les autres sont des mosquées « nom à compléter » très proches, à trancher.
- 2026-12-22 (Rad, « peigne fin ») — 8 461 fiches corrigées par `20261222_190000_peigne_fin_fiches` (règles pures : `cleaning.ts`) : numéros d’urgence composables (17, 1055, 1023), une seule écriture par ville (3 438 → 1 886), exploitants arabes nommés en français, sites et adresses illisibles, catégories écrites dans le nom, numéros étrangers retirés. 149 doublons (même nom, catégorie, wilaya et téléphone, moins de 2 km) mis de côté : leur adresse redirige (`duplicates.ts`). Erreur corrigée du lot du 19 déc. : trois lieux de catégories différentes n’étaient pas des doublons. Copie de chaque valeur dans `sauvegardes.places_peigne_fin_20261222` ; `down` vérifié à l’identique.
- 2026-12-22 — listes plus légères : `listCard` (ni couverture, ni crédit, ni score), 60 adresses affichées puis « Voir plus », `weekendPool` (8 lieux par wilaya et catégorie). Week-end : 914 → 164 Ko ; annuaire : 693 → 391 Ko.
- 2026-12-22 — photo de pompiers réservée à la protection civile (`categoryPhoto(catégorie, nom)`) : un commissariat sans photo reçoit le pictogramme.
- 2026-12-23 (Rad, exemple A validé sur image) — un seul style de nom dans les listes (`appellation.ts`) : « Cabinet dentaire Dr Barkat », « Clinique dentaire Deramchi ». Affichage seulement : la base et la fiche gardent le nom de l’enseigne. Aucun mot inventé ; une boutique mal rangée en « Médecins » garde son nom.
- 2026-12-23 — adresse écrite contre position GPS (`lieuEcrit.ts`) : « …, Dely Ibrahim » placé au centre d’Alger par la source ; l’adresse écrite l’emporte pour la ville, la distance et l’itinéraire (295 fiches). Rien n’est écrit en base.
- 2026-12-23 — numéros dans les résultats : même règle que la fiche (`showContacts`, établissement non inscrit). En attente de Rad : afficher les autres numéros à tous. 417 fiches mal rangées listées pour lui, aucune déplacée.
- 2026-12-23 — un seul modèle de fiche sur tout le site (Rad : « corrige cela sur le site entier, garde les spécificités de chaque catégorie ») : lieux, prestataires et annonces prennent la fiche « Docteur Démo ». Ordre fixe : carte ou vraie photo, identité, action propre à la catégorie (`contact.ts`), « En bref », « Infos pratiques », même métier à proximité. Blocs communs : `platform/ui/Fiche.tsx`, `platform/ui/Tile.tsx`, `styles/praticien.css`. Une photo d’illustration ne passe plus pour une photo du lieu.
- 2026-12-23 — « Appeler » sur chaque fiche et chaque ligne qui a un numéro : public, il se compose ; réservé (`showContacts` décoché), la connexion est demandée puis le numéro se compose. La règle `contactField` ne change pas ; seuls des oui/non sortent (`withContact`, `ficheContact`).
- 2026-12-23 — appuyer sur la carte d’une fiche ouvre le même itinéraire que le bouton ; un seul repère. Les listes de l’annuaire, des villes et des services prennent la ligne des résultats de recherche ; « Proposer une adresse » passe en fin de liste.
- 2026-12-23 — les démarches gardent leur propre modèle (27 oct.) : une procédure se lit par étapes, elle n’a ni adresse, ni carte, ni numéro.
- 2026-12-23 — erreur à ne pas refaire : une donnée gardée par `unstable_cache` survit au déploiement ; changer sa forme oblige à changer sa clé.

## 2026-12-24 — Carte de l’annuaire et laboratoires (demande de Rad)
- « Je veux la même carte que chez praticien, une vraie belle carte ; des points de couleur pour les points autour de soi. » La petite carte de côté est remplacée par le bandeau de la fiche praticien, au-dessus de la liste, ouvert au niveau des rues dans le quartier le plus fourni (`mapDrops.ts`). « Autour de moi » : `/api/annuaire?pos=…`, 80 adresses à 40 km au plus.
- Laboratoires : 82 fiches (copie de test) rangées en Médecins, Dentistes ou Cliniques parce que leur nom le prouve (`reclassify`). « Dr X » seul ne prouve rien : inchangé.
- Erreur à ne pas refaire : refaire une page sans reprendre sa légende.

## 24 déc. 2026 — Métiers, lecture partagée, base coupée
- Rad : aucune fiche mal rangée, dans aucune catégorie ; un nom qui ne dit pas le métier se cherche en ligne, on décide, on ne rend pas de liste « à vérifier ». Règle unique `metierEcrit.ts` (import + migration `20261224_230000`), métiers trouvés en ligne `data/metiersTrouves.ts`. 889 fiches rangées, 13 mises de côté.
- Offre gratuite Neon : 5 Go de lecture par mois et par projet. Cause du dépassement de preview : le même compteur relu 274 fois par envoi (105 Mo). Désormais `platform/lecture.ts` : une lecture sert toutes les pages, les trois langues et les envois suivants (5 Mo). Ne jamais lire la base dans une page prérendue sans passer par elle.
- Erreur à ne pas refaire : une lecture qui avale l’erreur et rend une liste vide (« Aucune adresse » gardé 7 jours alors que la base était coupée). Une lecture lève son erreur ; Next garde la dernière bonne page.
- Mesure du 24 déc. sur www : un robot déguisé en Chrome Linux (1 607 adresses en 3 jours) tenait la base éveillée 24 h sur 24. Sans lui, le même trafic l’éveille 9 h par jour, soit 66 h de calcul par mois pour 100 offertes. Avant de proposer un plan payant : chercher qui réveille la base (requêtes par navigateur et par réseau, observabilité Vercel).
- Un visiteur sans session n’interroge jamais la base (`sessionPresente`). Une vue de fiche se compte au premier geste (`sendViewOnGesture`), jamais au chargement.
