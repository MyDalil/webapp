# Décisions — Contenus

Format : `- AAAA-MM-JJ — décision — raison`. Ne jamais réécrire une entrée : en ajouter une nouvelle qui la remplace.

- **24 déc. 2026 — Pages de contenu (demande de Rad)** : en-têtes photo à la même hauteur et au même titre partout (l’accueil garde le sien), postes consulaires en lignes, aucun bouton « À venir » inactif sur les démarches, aucun texte sous 12 px, bouton d’inscription rond sur l’accueil seulement.
- 2026-10-06 — module créé lors de la réorganisation par métiers — chaque métier évolue indépendamment avec sa mémoire.
- 2026-10-24 — `/en` et `/ar` : vraies pages d’accueil dans leur langue (traduction fidèle des rubriques de l’accueil français, liens vers chaque service), au lieu de pages d’attente ; indexées. Les pages suivantes restent en français, ce qui est dit sur la page ; noms, adresses et horaires jamais traduits (affichés comme publiés par leur source).

## 2026-10-27 — Porte « Vie musulmane » (demande de Rad)
- L’image « Vie musulmane » de l’accueil et le menu ouvrent `/vie-musulmane` (page de rubrique, comme /services, /explorer), plus le guide : six entrées du menu (validées par Saïd), nombre d’adresses, photo réelle, « Mosquées autour de moi ». Le guide reste accessible depuis la page.
- Guides du prototype : lien retour et rubrique sur deux lignes, étapes numérotées, sans grand vide.
- Mobile : bulle « Créer mon compte » sur l’accueil seulement.

## 2026-10-27 — Page Démarches (demande de Rad)
- `/demarches` dédiée (remplace la page « parcours de démonstration » du prototype) : texte qui explique comment DALIL aide, essentiels du menu (nombre d’adresses officielles), sites officiels, guides pratiques.
- Sites officiels (`officialSites.ts`) : équivalents algériens des sites publics gratuits français ; seulement des adresses relevées dans une source citée et datée (relevé du 27 octobre 2026). Avertissement contre les copies (.com, .online) et les intermédiaires payants.
- À compléter après vérification : CNAS (El Hanaa), ANEM, CNR, AADL, ONEC, CNRC, ANAE — adresses non encore relevées dans une source fiable.
- 2026-10-27 — Guide CCR (`demarches/ccr.ts`, page `/demarches/ccr`) : chaque fait renvoie à ses sources numérotées, relevées le 27/10/2026 ; la presse est marquée « à recouper avec le Journal officiel ». Corrections des maquettes de Rad : 3 ans de résidence (pas 1), plafond étudiants/stagiaires 8 M DA, véhicule neuf ou de moins de 5 ans (LF 2026). Projet LF 2027 (redevance 20 000 DA) signalé comme non adopté.
- 2026-10-27 — /demarches : la mention « DALIL ne vous demande jamais de payer une démarche » devient « Les démarches se font gratuitement sur les sites de l’État » (cohérent avec les packs payants d’aide humaine).
- 2026-10-27 — Démarches phares en fiches sourcées (`demarches/`: passeport, auto-entrepreneur, CCR) rendues par `/demarches/[slug]` : visuel icône (pas d’illustration inventée), points clés sourcés, guide pas à pas, liens officiels, FAQ, sources. Page /demarches : recherche, catégories populaires, démarches phares (maquettes de Rad).
- 2026-10-27 — Tout le site au format « application » (demande de Rad) : guides (`/guides`, `/guides/[slug]`, contenu lu dans les pages du prototype par `guides.ts`), rubriques `/explorer`, `/vie-pratique`, `/business-emploi` (`hubs.ts` + `ui/HubView`), cartes illustrées de même taille, défilement au doigt sur mobile.
- 2026-10-27 — Photos réelles libres (Wikimedia Commons) choisies une à une pour leur sujet (`platform/referentiel/photos.ts`, sources dans `photos-sources.json`, crédits sur /credits-photos). Refusées : photos hors Algérie ou hors sujet (ex. « banque » = Algiers en Louisiane). Sans photo juste : pictogramme sur dégradé, jamais une image approximative. Passeport : vraie photo du passeport algérien posée sur un dégradé DALIL.
- 2026-10-27 — Rubriques, guides et démarches reconstruits avec les briques de l’accueil (`platform/ui/Xp.tsx` : héros plein écran à diaporama ou parallaxe, grandes tuiles photo en carrousel, bande parallaxe, apparitions au défilement) — retour de Rad : « des images superbes comme sur la main page ». Peu de tuiles (≤ 4) : grille pleine largeur sur ordinateur. Guides regroupés en 4 grands thèmes (aucune rangée d’une seule tuile).
- 2026-10-27 — Photos HD choisies dans les catégories Commons (Grande Poste d’Alger, pont de Constantine, Hoggar, Université d’Alger, BNA, port d’Alger…) ; photos documentaires médiocres retirées (mairies, bureaux de poste, aéroport…).
- 2026-10-31 — `/en` et `/ar` (remplace la décision du 2026-10-24) : même accueil que le français (`app/(site)/HomeView.tsx`, mêmes sections, liens et photos), textes traduits dans `homeText.ts` ; en-tête, menu, sélecteur de wilaya, recherche, bulle d’inscription, assistant et pied de page (`footerI18n.ts`) suivent la langue de l’adresse. Arabe : `dir="rtl"` posé avant l’affichage, police IBM Plex Sans Arabic, carrousels et flèches inversés. Les pages suivantes restent en français pour l’instant. Noms, adresses et horaires jamais traduits.
- 2026-11-01 — démarches officielles dans Neon : collections `procedures`, `platforms`, `representations` (`officiel/`), import rejouable `importData.ts` (migration différée `20261101_090000_demarches_donnees`), pages `/demarches/theme/[theme]`, `/demarches/[slug]` (repli sur la base), `/demarches/consulats` ; index de recherche types `demarche` et `consulat` — demande de Rad. Toute valeur contenant « à vérifier » est retirée à l’import.

## 2026-11-15 — Accueil court (demande de Rad, à valider sur preview)
- Décision : l’accueil garde six blocs — recherche, rubriques, annonces, découvrir, professionnels, newsletter. Les blocs par rubrique (Santé, À domicile, Vie musulmane, destination, Papiers, Repères, Installation) sont retirés : ils répétaient le menu et les six portes.
- Diaporama : mosquée, monument, site naturel, puis incontournables. Plus de lieu de santé ni de bureau officiel (photos libres non relues).

## 2026-11-16 — Standard des pages guide (maquette validée par Rad)
- Décision : onglets fixes, frise des étapes, catégories en puces (modèle de l'accueil), cartes photo en bande, sources en grille 2 × 2, bandeau d'action vert ; grille de 8 px ; boutons de 40 px ; sur mobile, carrousels, rien d'empilé.
- Portée (Rad) : norme de toutes les pages similaires (guides, démarches, rubriques d'information). Hors norme : Services, Santé et pages d'usage comparable, qui demandent une présentation propre à leur usage — à définir avec Rad avant tout code.
- Maquette : https://claude.ai/artifact/WydWifCueg4g656ZNRsh9r
- 2026-11-19 — pied de page refait sur la maquette validée par Rad : marque + phrase d’accueil + canal Telegram (affiché seulement si `NEXT_PUBLIC_TELEGRAM_CHANNEL_URL` est renseignée), colonnes Rubriques (six univers du menu, pictogrammes en couleur), Professionnels, Confiance, Informations légales ; langues (même page) en bas. Newsletter retirée du pied de page (bloc de l’accueil conservé). « Revendiquer ma fiche » absent : pas de page générale, la revendication se fait depuis chaque fiche.
- 2026-11-19 — mentions légales réécrites selon la loi 18-07 modifiée par la loi 25-11 : champs société laissés en blanc (« — ») jusqu’à réception des informations (raison sociale, RC, NIF, NIS, directeur de la publication, DPD, déclaration et autorisation de transfert ANPDP) ; hébergeurs réels (Vercel, Neon Francfort, Vercel Blob, Resend, Gandi) — l’ancienne mention « Cloudflare via ChatGPT Sites » était fausse. Nouvelle page /securite et `/.well-known/security.txt` (contact salam@mydalil.com).


## 12 décembre 2026 — Parcours de lancement

Corriger à l’affichage les formulations historiques du formulaire professionnel et de la newsletter. Aucune réécriture en base. À préserver lors de la prochaine édition des contenus.
- 2026-12-22 — démarches sans étapes ni pièces (36) : 16 complétées depuis les pages actuelles du ministère de l’Intérieur (`officiel/data/etapes-20261222.json`, source datée sur chaque fiche) ; les 20 autres affichent un bouton vers la page officielle, jamais une liste inventée. Légalisation : trois fiches de la même démarche réunies en une, anciennes adresses redirigées.

## 2026-12-22 — Site public en anglais et en arabe (demande de Rad : « finis tous ces points »)
- Pages, listes, filtres, guides, 87 démarches (étapes et pièces comprises), consulats : traduits dans le code, sans appel d’IA ni coût. Restent tels quels : noms propres, adresses, titres et auteurs des photos, sources officielles, annonces des utilisateurs.
- `/conditions` (ancienne page du prototype) redirige vers `/conditions-utilisation`.
- « 7 900 personnes » retiré de `/rejoindre` : aucun chiffre public sans source.
- Plan du site : les pages générales y figurent dans les trois langues.

## 2026-12-24 — Direction artistique de l’accueil sur toutes les pages (demande de Rad)
- « Un arrière avec une image, même s’il y a le formulaire » ; « ressembler à la DA de la main page et pas juste une liste ». Photo d’en-tête partout (`HeadPhoto`), tuiles photo pour choisir (`PhotoTiles`), listes au dessin de `/praticiens`, page modèle qui ne change pas. Règles et contrôle : `docs/regles-ui-ux.md`, `e2e/presentation.spec.ts`.
