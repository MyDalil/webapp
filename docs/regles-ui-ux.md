# Règles de présentation de DALIL

Décision de Rad, 24 décembre 2026 : « On représente un pays. Le standard doit être international. »
Ces règles valent pour toute page, toute catégorie, toute IA et tout humain qui modifie le site.
Une règle marquée **contrôlée** est vérifiée par `e2e/presentation.spec.ts`, à l’ordinateur et au téléphone, avant toute mise en ligne. Un échec bloque la fusion. On corrige la page, jamais le contrôle.

## 1. Une page = une action principale
- Jamais deux fois le même bouton sur une page. **Contrôlée.** Un bouton répété dans une liste (« Appeler » de chaque ligne) est normal.
- Jamais deux façons de choisir la même chose : si des pastilles choisissent le type, la recherche ne le redemande pas.
- Jamais deux messages pour la même absence. Liste vide = une phrase et une sortie.
- Un contenu n’apparaît qu’une fois (exemple : les prestations sont dans la demande, pas répétées plus bas).

## 2. Une liste = des lignes
- Un seul dessin : `Line` (`src/platform/ui/Line.tsx`) ou `ResultLine`. Pictogramme en couleur ou petite photo, nom, métier · ville, un détail, l’action.
- Pas de grosse case, pas de case dans une case. Hauteur d’une ligne : 220 px au plus au téléphone, 190 px à l’ordinateur. **Contrôlée.**
- Un choix de rubrique ou de catégorie = des tuiles photo (`PhotoTiles`), comme sur l’accueil. Sans photo propre : la couleur du métier. Jamais une tuile seule sur la dernière ligne à l’ordinateur.
- **La page `/praticiens` est le modèle des listes : on la copie, on ne la modifie jamais sans demande de Rad** (24 déc. 2026). Toute autre liste reprend son dessin de ligne, ses couleurs et son regroupement par ville.
- Liste nationale : adresses groupées par ville, grandes villes d’abord (`byCity`). Jamais de villes mélangées.
- Un exemple est annoncé comme exemple et n’est jamais compté comme un résultat.

## 3. Une fiche = toujours le même ordre
1. Carte en haut ; un appui ouvre l’itinéraire. **Contrôlée.** 2. Identité et trois actions. 3. Action propre à la catégorie. 4. Photos. 5. En bref. 6. Infos pratiques. 7. Autour.
- Seule exception : une annonce avec photos les montre en haut, car on achète l’objet. Sans photo, elle montre la carte de sa ville.
- Une donnée absente n’a pas de ligne.

## 3 ter. Cartes
- Une seule carte sur le site : celle de la fiche praticien — bandeau large, niveau des rues, bas fondu, repère en goutte. **Contrôlée** sur l’annuaire.
- Une liste : une goutte par adresse, couleur et pictogramme du métier. Goutte pleine = position exacte ; goutte blanche en pointillés = approximative ; une légende le dit.
- Bulle d’un seul métier : sa couleur. Métiers mélangés : vert.
- Un appui sur une goutte ouvre la même ligne que dans la liste (« Appeler », « Itinéraire »).
- « Autour de moi » : demandé par un bouton, position arrondie à 100 m, jamais enregistrée.

## 3 quater. Liste et carte (exemple du 24 déc. 2026)
- Ordinateur : la liste au premier écran, la carte à côté, qui suit le défilement. Téléphone : carte basse au-dessus, première adresse visible sans défiler. **Contrôlée.**
- Liste nationale : quatre adresses par ville puis « Tout voir (nombre) », comme `/praticiens`. Un nombre n’est écrit que s’il est exact.
- Recherche, wilaya, « Filtres ». Un filtre qui ne changerait rien n’est pas proposé. Un filtre posé se lit au-dessus de la liste et s’enlève d’un geste.
- Une adresse ne répète pas le nom du lieu et ne montre pas de code de carte (« QF22+MG »).

## 3 bis. Toutes les pages, sans exception
- La page d’accueil donne la direction artistique : grandes photos, tuiles photo, dégradés de couleur, recherche en verre. Jamais une page fade en deux couleurs.
- Une photo derrière le titre de chaque page, même avec un formulaire (`HeadPhoto`, choix dans `headPhotos.ts`), auteur affiché. **Contrôlée.** Exceptions : `/praticiens` (modèle), fiches (carte en haut) et parcours connecté.
- Une correction de présentation vaut pour toutes les pages du même modèle et pour tous les liens qui y mènent. **Contrôlée** : chaque lien du menu et chaque catégorie de l’annuaire est ouvert et vérifié.
- Une catégorie n’a qu’une adresse et qu’une présentation. **Contrôlée.**
- Un seul grand titre par page, 52 px au plus ; en-tête photo de 520 px au plus (sauf l’accueil). **Contrôlée.**
- Aucun texte sous 12 px. **Contrôlée.** Aucun bouton inactif (« À venir »).
- Chaque catégorie a son pictogramme ; un métier garde la même couleur partout.

## 4. Prix
- Aucun prix public en santé, services et accompagnement. **Contrôlée.** Les annonces gardent leur prix : il fait partie de l’objet.

## 5. Proportions
- Rien ne dépasse, à 320, 390 et 1 440 px. **Contrôlée** (WCAG 2.2, critère 1.4.10).
- Au téléphone : les filtres secondaires sont repliés (`MoreFilters`), les pastilles tiennent sur une ligne à glisser.
- Espaces et tailles : `src/styles/proportions.css`, un seul endroit. Pas de style posé page par page.

## 6. Lisible et utilisable par tous
- Boutons de 44 px au moins au téléphone. **Contrôlée** (WCAG 2.5.5, recommandation d’Apple). Toute autre cible : 24 px au moins. **Contrôlée** (WCAG 2.5.8).
- Texte : contraste de 4,5 pour 1 au moins, en clair et en sombre. **Contrôlée** (WCAG 1.4.3).
- Titres dans l’ordre, bouton et image nommés. **Contrôlée.**
- Même qualité en français, anglais et arabe (miroir de droite à gauche).

## 7. Rapide
- Objectifs de Google : contenu principal en 2,5 s, réponse en 200 ms, décalage visuel de 0,1 au plus.

## Avant de livrer
1. Lancer `pnpm test:e2e e2e/presentation.spec.ts`.
2. Regarder les captures au téléphone et à l’ordinateur, en clair et en sombre, de **toutes** les pages du même type.
3. Une page nouvelle entre dans la liste `PAGES` du contrôle.

## Sources
- WCAG 2.2, W3C : https://www.w3.org/TR/WCAG22/
- Taille des cibles, W3C : https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- 44 et 48 px (Apple, Material) : https://shopify.dev/docs/storefronts/themes/best-practices/performance/increase-tap-target-size
- Core Web Vitals, Google : https://web.dev/articles/defining-core-web-vitals-thresholds
