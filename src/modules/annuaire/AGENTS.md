# Annuaire & Lieux

Département responsable : **Product & UX + Editorial**. Lire aussi `AGENTS.md` à la racine (règles communes).

## Rôle
Les adresses de DALIL : fiches, secteurs, carte, pages /annuaire, /annuaire/[secteur], /adresses/[slug].

## Contenu du module
- Collection `places` (Adresses) — `Places.ts`, champs Fiche / Localisation / Contacts & horaires ; l’onglet Vérification vient de `confiance`.
- `fiches.ts` (carte des fiches pilotées : statut, nom, corbeille, chemin) + `actionsFiches.ts` (7 déc. 2026) : `recenser_fiches` (tous statuts, total par statut, filtres), `modifier_fiches` et `supprimer_fiches` (administrateur, un clic signé, 200 fiches au plus ; corbeille 30 jours pour adresses, praticiens, prestataires).
- `queries.ts` : lecture des fiches publiées (brouillons via Aperçu), position exacte ou approximative (centre-ville).
- `listings.ts/json` : 10 adresses reprises du prototype (seed initial).
- `photos.ts` : règles d’affichage des photos d’une fiche (couverture, galerie, crédit) ; `photosLibres.ts` : tâche quotidienne qui copie les photos libres dans la médiathèque, crédit et licence conservés (testée, `photosLibres.test.ts`).
- `ranking.ts` : règle de classement écrite (vérification > complétude > patrimoine > notoriété), calculée à chaque enregistrement, jamais liée à un paiement.
- `data/` : import des lieux depuis des sources ouvertes —
  - `open-places.json` : jeu brut (Wikidata CC0 + photos Commons + notes Wikipédia internes), produit par `scripts/import/fetch-places.mjs` via l’action GitHub « Import des lieux » — **hors du code du site** : branche `import-data` + archive Vercel Blob `imports/wikidata/` ;
  - `descriptions-*.json` : textes DALIL rédigés à partir des faits (jamais copiés) ;
  - `open-places-selected.json` : lot publiable (`node scripts/import/select-places.mjs`) = photo libre + texte DALIL, doublons retirés, corrections manuelles ;
  - importé par migration, mise à jour par identifiant Wikidata.
  - `research-places.json` : fiches documentées sur les sites officiels (`scripts/import/select-research.mjs`) ;
  - `osm-places.json` (brut, action « Import OSM », **hors du code du site** : branche `import-data` + archive Vercel Blob `imports/osm/`) → `osm-selected.json` (`scripts/import/select-osm.mjs`, lancé sur `import-data`), ODbL ;
  - les lots sélectionnés (`*-selected.json`, `research-places.json`) restent versionnés : les migrations en ont besoin pour reconstruire une base ; ils sont exclus des fonctions serveur (`outputFileTracingExcludes`).
  - Neon / PostGIS : colonne `geom` (point calculé depuis lat/lng, index spatial GiST) ; `placesNear` pour la proximité.
  - `overture-selected.json` / `overture-complete.json` : lieux Overture Maps (CDLA Permissive 2.0, sources Meta, Microsoft…) — action « Import des lieux (Overture Maps) » sur `import-data` (`fetch-overture.py` puis `select-overture.mjs`) : nouvelles fiches (catégorie donnée par la taxonomie Overture, confiance ≥ 0,6, lieux de culte ≥ 0,5) et champs manquants des fiches existantes ; brut archivé dans Vercel Blob `imports/overture/` ;
  - `osm-mosques-selected.json` : toutes les mosquées et salles de prière OSM absentes, y compris sans nom (« Mosquée · nom à compléter », hors moteurs de recherche) — `fetch-mosques.mjs` puis `scripts/import/select-mosques.mjs` ;
  - `importPlaces.ts` : import idempotent, complète sans écraser ; deux homonymes à plus de 300 m sont deux lieux ; jamais un lieu exclu (`exclusions.ts`).
- `searchPlaces` / `getPlaceCounts` + `/api/annuaire` : recherche et compteurs côté serveur.
- `filters.ts` : règle unique des filtres de l’annuaire (wilaya, thème nature, coups de cœur, critères vérifiés…), testée (`filters.test.ts`).
- `Events.ts` (Événements) + `weekend.ts` : page « Que faire ce week-end ? » — week-end algérien (vendredi-samedi, heure d’Alger), jamais d’événement terminé, confirmés séparés des incomplets, un filtre n’est jamais satisfait par une information inconnue ; testé (`weekend.test.ts`).
- `FeaturedDestination.ts` : réglage /admin « Destination à l’honneur » (bloc panoramique de l’accueil, repli Sahara).
- Champ `favorite` (Coup de cœur DALIL, sélection éditoriale) et `contributor` (habitant cité) sur les fiches.
- `ui/` : Directory (filtres + liste + carte), DirectoryMap (MapLibre + OpenFreeMap, regroupement des repères), PlaceMap, PlaceActions, HomeEntries (portes de l’accueil, une par rubrique du menu), WeekendExplorer ; `admin/CoordsHelp`.

## Dépend de
`confiance` (vérification), `membres/ui` (SaveButton), `platform` (référentiel, accès, stockage).

## Événements
Enregistrer une fiche rafraîchit /annuaire, le secteur et la fiche (revalidatePath) — sans redéploiement.

## Règles propres
- Une fiche n’affiche une date que si `verifiedAt` est renseigné (jamais la date de mise à jour technique).
- Sans coordonnées GPS, la carte montre une position approximative, signalée comme telle.
- Les coordonnées ne s’affichent à tous que si `showContacts` est coché.
- Aucune copie de Tripadvisor, Google ou autre site : uniquement des sources ouvertes ou nos propres contenus.
- Pas de publication sans photo sous licence ; auteur et licence toujours affichés (couverture comprise). Exception : repères pratiques importés (photo de la ville, créditée).
- Fiche OpenStreetMap : attribution « © les contributeurs OpenStreetMap (ODbL) » toujours visible ; fiche Overture : « © Overture Maps Foundation ».
- Aucune donnée Google (licence) : la couverture « comme Google » vient d’Overture Maps et d’OpenStreetMap.
- Un lieu importé est publié « Repérée — à vérifier », avec ses sources.
- Un événement « confirmé » cite sa source (validation dans /admin) ; sinon il s’affiche « À confirmer ».
- Coup de cœur, destination à l’honneur et classement : jamais liés à un paiement.

## Accès
Neon (lecture), Vercel Blob (photos).

## Skills
- `skills/ajouter-une-adresse` — Ajouter ou compléter une adresse de l’annuaire DALIL dans /admin (fiche, localisation, photos, publication).

## Prochaines étapes
- Photos des adresses reprises du prototype ; coordonnées : absentes d’OSM (vérifié le 2026-10-24), à relever sur place.
- Bouton carte sur mobile (à valider avec Rad).

Décisions et erreurs à ne pas refaire : `DECISIONS.md`.

## Signalements d’erreur (4 déc. 2026)
- Collection `signalements` (/admin › Annuaire › Signalements) : fiche, champs changés (ancienne → nouvelle valeur), texte reçu, réponse proposée, envoi unique. Gestes /admin = gestes Telegram (liens signés `/api/confirmer`).
- Actions `traiter_signalement` (recherche ciblée par la valeur fautive, brouillon des seuls champs fautifs), `modifier_signalement`, `envoyer_reponse_signalement` (admin, bouton ou lien signé). Règles pures : `signalementRules.ts`.
- `importPlaces` ne remet jamais une valeur retirée par un signalement publié ou répondu.
- Skill : `skills/traiter-un-signalement`.
