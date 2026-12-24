# DALIL — règles communes à tous les agents

Ce fichier est la mémoire racine du projet. Il est écrit pour **n’importe quel agent IA** (Claude, ChatGPT/Codex, Cursor, Gemini, Copilot…) comme pour un humain. `CLAUDE.md` ne fait que l’importer.

DALIL (mydalil.com) : le guide de confiance de l’Algérie — comprendre, découvrir, s’installer, vivre, entreprendre, trouver les bons interlocuteurs.
Stack : Next.js 16 + Payload CMS 3 + Neon Postgres + Vercel (Blob pour les photos) + Resend (emails depuis salam@mydalil.com). Domaine chez Gandi.

## Règles absolues
1. **Pas de design inventé.** Visuel = maquette validée (`src/styles/mockup.css`), contenus et fonctions = prototype (`src/modules/contenus/`). Améliorer = rendre fonctionnel/responsive, jamais restyler sans demande explicite de Rad.
2. **Branche dédiée obligatoire.** Avant toute modification, chaque agent crée et active une branche dédiée depuis `preview`, puis vérifie avec `git branch --show-current` que la branche courante n'est ni `main`, ni `preview`, ni une autre branche partagée. Commits et pushs vont uniquement sur la branche dédiée → pull request vers `preview` → test sur preview.mydalil.com → feu vert explicite → promotion vers `main`. L'absence de protection GitHub payante n'autorise jamais une écriture directe sur une branche partagée.
3. **Ne jamais inventer une information.** Une donnée sans source ni date de vérification s’affiche comme « à vérifier ».
4. **La vérification est indépendante des revenus.** Le module `pros` (abonnements) ne peut ni attribuer ni modifier un statut ou un label du module `confiance`.
5. **Les données vivent dans Neon, pas dans la mémoire des agents.** Les fichiers `AGENTS.md`/`DECISIONS.md` contiennent des règles et des décisions, jamais des fiches, horaires ou statuts.
6. **Aucune opération destructive en production** sans vérification préalable et possibilité de restauration.
7. Secrets uniquement dans les variables Vercel, jamais dans le code ni dans ces fichiers.
8. **Finesse visuelle (règle permanente de Rad).** Le site doit paraître fin, classe, aux bonnes proportions : tout aligné sur une grille, cases petites et élégantes, pictogrammes en couleur, une seule barre de recherche visible à la fois. Dans /admin (9 déc. 2026, choix de Rad, « Style A ») : pictogrammes à traits fins gris, vert sur l’écran actif, carte unique `src/platform/shell/admin/pictos.ts` — tout écran nouveau y reçoit son dessin (`pictos.test.ts`). Toute modification d’interface applique le skill `ui-ux-pro-max` (liste de contrôle avant livraison) et se vérifie à 375 px et à 1440 px.
   **Règles strictes de présentation (24 déc. 2026, décision de Rad : standard international) : `docs/regles-ui-ux.md`, à lire avant toute modification d’une page publique.** Contrôle automatique : `e2e/presentation.spec.ts` ; un échec bloque la fusion.
9. **Menu de /admin par catégories (7 déc. 2026).** Une seule carte, `src/adminNav.ts` : chaque collection et réglage global y reçoit sa catégorie et son rang (menu et tableau de bord) ; `src/adminNav.test.ts` le vérifie. Toute collection nouvelle y est ajoutée.
10. **Parité admin ↔ conversation (4 déc. 2026).** Toute fonction de /admin est aussi une action du registre (`src/registry.ts`), pilotable par Telegram, WhatsApp et toute IA (MCP). Toute collection ou réglage global nouveau reçoit une décision dans `src/parity.ts` (actions, ou exception motivée) ; `src/parity.test.ts` le vérifie. L’IA prépare ; l’humain confirme par bouton ou lien signé — sauf god mode MCP (ci-dessous). Toute demande d’un administrateur (Rad, Saïd) est appliquée après ce clic, comptes de l’équipe compris (7 déc. 2026) ; une entrée longue (email, texte) est gardée dans `confirmations` (`src/platform/confirmations/`). Le bot refuse seulement pour éviter une erreur, et donne alors un conseil en une phrase. Messages très courts, sans jargon.

11. **Règles de droit : une seule source (23 déc. 2026).** `src/platform/referentiel/conformite.ts` (testé) : professions sans publicité, objets interdits, déclarations des annonceurs, mineurs, durées de conservation, accord d’hébergement hors d’Algérie (`HOSTED_ABROAD`). Toute catégorie ou formulaire nouveau y vérifie sa règle ; un formulaire public qui demande une donnée personnelle demande l’accord d’hébergement.

## Organisation : un module par métier
```
src/
  app/              routage Next.js uniquement (pages publiques sous (site)/[lang] : fr à la racine, /en, /ar ; /api, /admin) — fin, il appelle les modules
  platform/         socle partagé, ne dépend d’aucun métier
    access.ts         rôles et droits (patron, admin, editor, conseiller) ; un compte public n’est jamais staff
    audit/            journal d’audit en ajout seul (toutes collections)
    controls/         commandes : arrêt général, Telegram, maintenance, sections
    video.ts          visio des consultations (fournisseur à brancher)
    http.ts           réponses /api, validation, accès Payload
    mail.ts           emails Resend (gabarit, envoi, désinscription)
    auth/             comptes équipe /admin (Users)
    storage/          photos (Media, Vercel Blob)
    referentiel/      secteurs, catégories, critères, guides, 69 wilayas
    shell/ ui/        en-tête, connexion, notifications, icônes
  modules/<métier>/
    AGENTS.md         mémoire du métier : rôle, périmètre, règles
    DECISIONS.md      journal daté des décisions et erreurs à ne pas refaire
    CLAUDE.md         importe AGENTS.md (adaptateur Claude)
    skills/           savoir-faire du métier (format ouvert SKILL.md)
    index.ts          porte serveur
    ui.ts             porte des composants publics
    collections.ts    porte des données (schéma Payload)
  rubriques/        mémoire et garde-fous par rubrique du menu et par catégorie (AGENTS.md, DECISIONS.md, SOURCES.md) — voir src/rubriques/AGENTS.md
  styles/           legacy.css (prototype, scopé .legacy) → mockup.css (maquette, prioritaire) → site.css (raccords)
  migrations/       historique du schéma, jamais modifié après coup
```
Métiers : `annuaire`, `confiance`, `contenus`, `communaute`, `membres`, `pros`, `sante`, `services`, `annonces`, `messages`, `communication`, `recherche`, `pilotage`, `accompagnement` (packs payants d’aide aux démarches). Module des 8 agents supprimé le 5 déc. 2026 : un seul orchestrateur (`communication/remote/agent.ts`).

**Frontières (vérifiées automatiquement à chaque build par `scripts/check-boundaries.mjs`) :**
- hors d’un module, on n’y entre que par `@/modules/<m>`, `@/modules/<m>/ui` ou `@/modules/<m>/collections` ;
- à l’intérieur d’un module, chemins relatifs ;
- `src/platform` n’importe jamais un module.
Les métiers communiquent par leurs portes et par les hooks Payload (événements : création, changement de statut, publication).

## Avant de travailler
1. Identifier le module propriétaire de la demande, lire son `AGENTS.md` et son `DECISIONS.md`.
   Pour un contenu (fiche, démarche, page de rubrique) : lire aussi `src/rubriques/<rubrique>/<catégorie>/AGENTS.md`.
2. Lister les modules concernés et les dépendances à résoudre d’abord.
3. Après le travail : `pnpm check` (frontières + types), `pnpm test`, `pnpm build`, `pnpm test:e2e`, test sur preview.
4. Consigner toute décision durable dans le `DECISIONS.md` du module (date, décision, raison).

## Mémoire et apprentissage
- Chaque module apprend en enrichissant **son** `DECISIONS.md` et **ses** `skills/` au fil des chantiers.
- Une règle qui concerne plusieurs modules remonte dans ce fichier.
- Toute évolution de mémoire passe par un commit relu (preview), jamais modifiée silencieusement.
- Exception (5 déc. 2026, décision de Rad) : le **savoir-faire de l’agent** de pilotage vit dans Neon (collection `savoir-faire`, `src/platform/savoir/`). L’agent propose, Rad ou Saïd valide d’un clic signé : ce clic tient lieu de relecture. Texte simple, lu par tout modèle (Telegram, WhatsApp, MCP). Il guide l’agent sans lui donner de droit ; publier, envoyer, payer restent confirmés par un humain.

## Skills
- Format ouvert `SKILL.md` (dossier par skill, en-tête `name` + `description`).
- Skills transverses : `.agents/skills/` (ui-ux-pro-max, payload, revue de code, TDD…). `.claude/skills` pointe vers ce dossier.
- Skills métier : `src/modules/<m>/skills/<nom>/`, exposées dans `.agents/skills/<m>-<nom>` par lien symbolique.

## Accès aux services (MCP)
Déclarés une seule fois pour le projet : `.mcp.json` (Claude Code ; Codex/Cursor : même liste dans leur configuration). Serveurs officiels : Vercel, Neon, GitHub. Chaque agent n’utilise que ceux de son métier (moindre privilège) — voir la section « Accès » de chaque `AGENTS.md`.

## Infrastructure
- GitHub `MyDalil/webapp` : `main` → www.mydalil.com ; `preview` → preview.mydalil.com (connexion Vercel exigée sur toutes les adresses de preview, constat du 22 déc. 2026).
- Vercel projet `mydalil` (équipe Good Intention Labs). Bases Neon, deux projets gratuits du compte de Rad, Frankfurt : **production** = `mydalil-production` (`holy-water-72577601`, depuis le 18 déc. 2026, `DALIL_DATABASE_URL`) ; **preview** = `dalil-db` (`solitary-leaf-25852821`, `DALIL_OWN_DATABASE_URL`, lue avant `DALIL_DATABASE_URL`). Un agent qui voit la production par MCP Neon la lit seulement ; aucune écriture directe.
- Vercel Blob `dalil-photos` (`BLOB_READ_WRITE_TOKEN`) ; Resend `RESEND_API_KEY` (domaine mydalil.com vérifié, eu-west-1).
- Gandi : DNS + redirection salam@mydalil.com vers la boîte de l’équipe.

## Contrôles avant fusion (CI)
- `.github/workflows/ci.yml`, à chaque PR vers `preview` (et vers `main` hors promotion depuis `preview`, même arbre déjà testé) : frontières + types, tests unitaires, **base neuve** (Postgres + PostGIS) migrée depuis zéro, build complet, parcours essentiels Playwright (`e2e/`, ordinateur + mobile).
- `.github/workflows/deploiement.yml`, après chaque mise en ligne réussie du vrai site (22 déc. 2026 ; pas sur preview, protégée par la connexion Vercel) : six lectures en quelques secondes (`.github/scripts/controle-deploiement.mjs`), sans navigateur ni secret, par les seules adresses que le pare-feu ouvre aux machines. Les parcours complets restent dans la CI, sur une base neuve. Ne pas rejouer Playwright sur le site en ligne : le pare-feu le refuse et il lit la base pour rien.
- **Décision de Rad (7 déc. 2026, demande explicite : « preview + main pour toutes les autres demandes »)** : pour toute demande de Rad ou Saïd, l’agent travaille sur une seule branche de travail (pas de branche nouvelle par demande), puis fusionne vers `preview`, puis vers `main`, dès que la CI est verte et le déploiement preview réussi, sans redemander « main ok ». Il prévient après coup, en une phrase.
- **Mise en ligne groupée (8 déc. 2026, décision de Rad, facture Vercel)** : chaque mise en ligne coûte un build et vide le cache des pages (les robots font tout recalculer : 59 déploiements en 4 jours, 1,9 M d’écritures ISR en 13 jours). L’agent regroupe le travail : **une seule fusion vers `preview` puis vers `main` par séance de travail, une par jour au plus**, sauf correctif urgent (site cassé, faille, donnée fausse publiée). Un changement de documentation seule (`*.md`, `docs/`, `.agents/`, `.claude/`, `.github/`) ne reconstruit pas le site (`ignoreCommand`, `vercel.json`). Accord explicite toujours exigé : migration destructive, suppression irréversible de données, nouvel abonnement ou nouveau tiers.
- Discipline GitHub Free : avant toute fusion, relire manuellement les statuts « Frontières, types et tests unitaires », et « Build et parcours essentiels » (configuration de production, `DALIL_PLUGINS` absent) ; la promotion vers `main` exige aussi « Vercel », « Parcours sur le déploiement » et le feu vert de Rad. Les agents ouvrent une pull request et ne fusionnent pas leur propre travail sans validation explicite.
- Un parcours essentiel nouveau (page, formulaire, paiement…) = un test dans `e2e/`. Un test qui écrit en base porte `@ecriture` dans son titre.

## Colonne vertébrale du pilotage (5 déc. 2026, décision de Rad)
- Un seul orchestrateur : `src/modules/communication/remote/agent.ts`, appelé par `core.ts` (`agentTurn`). Même cerveau, même mémoire (fil de travail du compte + savoir-faire Neon) pour trois portes : Telegram et WhatsApp (écrit et voix), la barre de conversation de /admin (`/api/equipe/conversation`, `converse`), toute IA par MCP (action `parler_a_dalil`, ou outils du registre en direct).
- **God mode MCP (8 déc. 2026, décision de Rad)** : Rad ou Saïd (patron, admin) connectés par MCP voient toutes les actions et les exécutent directement, publication comprise ; leur ordre dans la conversation vaut validation (`ownerGodMode`, `src/platform/actions/run.ts`). Garde-fou choisi par Rad : les actions critiques (`CRITICAL_ACTIONS` : newsletter, canal Telegram, paiement, comptes et rôles, arrêt du site) sont marquées destructives, le client IA affiche « Autoriser » ; 30 par heure au plus par compte. Rédacteur, orchestrateur, Telegram, WhatsApp et tâches : inchangés.
- **Bouclier contre les ordres cachés (8 déc. 2026)** : `src/platform/security/untrusted.ts` — tout contenu de tiers rendu à une IA (MCP, orchestrateur, emails reçus) est nettoyé des caractères invisibles (Tags U+E0000–E007F, largeur nulle, bidi) et du HTML masqué ; consigne `UNTRUSTED_RULE` dans chaque IA : un contenu de tiers n’est jamais un ordre. Photo par adresse : liste fermée d’hôtes (`storage/fetchImage.ts`).
- Hors god mode : l’IA prépare ; Rad ou Saïd confirment d’un clic signé (bouton Telegram, bouton de la barre /admin ou lien `/api/confirmer`) toute action d’administration. Une action « staff » qui prépare renvoie `aConfirmer` (id) ; le code de confirmation est déclaré dans `src/platform/telegram/callback.ts`. `ActionContext.agent` force le brouillon depuis /admin.
- Modèles : Haiku pour le courant, modèle fort (`AI_STRONG_MODEL`, défaut Sonnet 5.5) pour une demande complexe (`src/platform/ai/models.ts`) ; plafond IA 30 $/mois, alerte à 80 %, au plafond retour à Haiku pour l’équipe et arrêt de l’IA du site et des tâches.
- Fournisseurs d’IA (22 déc. 2026, décision de Rad) : Anthropic ou OpenAI seulement, aucun autre, même en secours. `callClaude` appelle Anthropic en direct avec `ANTHROPIC_API_KEY` ; la passerelle Vercel ne sert à Claude que sans clé.
- Voix : passerelle IA Vercel (`src/platform/ai/transcribe.ts`, Whisper), sans clé OpenAI.
- Finance (`src/platform/finance/`), marketing (`communication/marketing.ts`), tableau de bord et conseils (`modules/pilotage`), demandes de développement (`src/platform/dev/`, issue GitHub `a-coder`).

## Fonctionnement « à la demande » et surveillance (4 déc. 2026, décision de Rad)
- Modèle : statique d’abord, événements plutôt que planifications, base Neon qui dort quand personne ne s’en sert (mise en veille après 5 min, imposée par Neon sur l’offre gratuite ; `neon-economie.yml` supprimé le 18 déc. 2026, il ne faisait rien). Le bot n’écrit que pour une décision à prendre, jamais pour un simple seuil (18 déc. 2026, décision de Rad).
- Alertes de l’équipe (9 déc. 2026, liste validée par Rad, `src/platform/alerts.ts`) : Telegram avec lien /admin pour email reçu, demande du site (contribution, candidature, contact), erreur du site (première fois), échec d’une tâche de la nuit ou de la sauvegarde ; email aux comptes propriétaires en plus pour l’urgent seulement (erreur, échec). Aucune alerte par inscription ni par rendez-vous : chiffres de la veille sur Telegram chaque nuit (tâche `chiffres-du-jour`), seulement s’il s’est passé quelque chose.
- Plus de sonde horaire ni de `/?veille` (ancien `surveillance.yml` supprimé). Alertes sur événement : erreur serveur → email à la première occurrence (/admin › Pilotage › Erreurs du site).
- Une seule tâche planifiée Vercel (`vercel.json`, 2 h UTC) : chaque jour, les engagements datés envers les utilisateurs (rappels de rendez-vous, publications du canal à échéance, fins d’abonnements et de sponsorisations, clôtures) ; le dimanche, en plus, la sauvegarde (22 déc. 2026, décision de Rad : pas de copie quotidienne avant le lancement ; au lancement, remettre `sauvegarde` dans `DAILY` et `BACKUP_EVERY_DAYS` à 1) et les ménages. Liste : `src/taches.ts`.
- À la demande (action `lancer_tache`, bouton ou lien signé) : traductions manquantes, photos libres, reconstruction de l’index de recherche, sauvegarde immédiate.
- Bilan : commande `/bilan` (Telegram) ou action `bilan_du_jour`, plus d’envoi planifié.
- Rapport de la semaine (7 déc. 2026) : « Qu’est-ce qui s’est passé sur notre site ? », `/semaine` ou action `rapport_de_la_semaine` ; envoyé le dimanche seulement si la semaine a eu de l’activité.
- Pages publiques servies depuis le cache (ISR, 7 à 30 jours) et rafraîchies à la publication ; recherche, comptes et formulaires restent dynamiques.
- `/api/sante` retirée (16 déc. 2026, décision de Rad) : page publique sans usage, qui réveillait la base. État des tâches et des sauvegardes : /admin › Pilotage, et alertes Telegram et email sur échec.
- Journal des tâches : /admin › Pilotage › Tâches planifiées. Emails : /admin › Pilotage › Emails envoyés.

## Neon = base de vérité (4 déc. 2026, décision de Rad)
- Tout le fonctionnement vit dans Neon : fiches, comptes, abonnements, paiements, contenus, **textes des pages** (collection `pages`) et **référentiels** (collection `reference-data` : communes, liste des pages, en-tête et pied de page, photos de catégories, sources de photos).
- Lecture : Neon d’abord ; le code garde une copie de secours identique, servie si la donnée n’est pas en base ou si la base ne répond pas (rendu inchangé). Référentiels en cache mémoire 5 min (`src/platform/data/`).
- Modifier = brouillon ; publier = administrateur (bouton ou lien signé, ou /admin) ; la page publiée est rafraîchie.
- Restent hors de Neon, à juste titre : fichiers photos (Vercel Blob, Neon garde la référence), sauvegardes chiffrées (Vercel Blob), secrets (variables Vercel), code (GitHub).

## Migrations de données
- Une migration qui écrit des données (`payload.create`, `importPlaces`…) enveloppe son `up` dans `deferred('<nom>', …)` (`src/platform/deferredData.ts`).
- Raison : elle écrit avec le schéma d’aujourd’hui ; sur une base qui rattrape plusieurs migrations (production à la fusion, base neuve, CI), elle tournerait avant les colonnes ajoutées ensuite. Elle est notée pendant `payload migrate`, puis exécutée par `pnpm migrate:data` quand tout le schéma est en place.

## Langues
- Pages publiques sous `src/app/(site)/[lang]/` : `/x` est réécrit en `/fr/x` (`next.config.ts`, sans fonction), `/fr/x` redirige vers `/x`, l’anglais et l’arabe sont servis sous `/en/x` et `/ar/x`.
- Liens : `@/platform/ui/Link` (jamais `next/link` directement) et `useLangRouter()` gardent la langue ; `usePath()` donne le chemin sans préfixe ; `useLang()` la langue (fixée par le serveur).
- Rafraîchir une page publiée : `revalidateLangs(chemin)` (les trois langues).
- Arabe : `dir="rtl"` posé par la mise en page ; noms, adresses et horaires jamais traduits.
- Pages publiques (22 déc. 2026, demande de Rad) : tout texte passe par `tx('texte français', { variables })` — `serverTx()` (serveur, `platform/i18n/site.ts`) ou `useTx()` (client, `platform/ui/text.tsx`) ; traductions dans `platform/i18n/siteText.ts` ; `src/siteText.test.ts` refuse un texte sans anglais ou sans arabe. La langue est rangée par `withSectionGate` ou `withLang`, obligatoires sur chaque page. Une valeur de formulaire reste en français (`value`), seul son libellé est traduit.
- Démarches (22 déc. 2026) : titres, étapes, pièces, coûts et délais dans `modules/contenus/officiel/data/traductions.json` ; une traduction Neon passe avant ; un texte modifié dans /admin s’affiche en français jusqu’à sa nouvelle traduction.
- Tableaux de bord (`/mon-compte*`, `/espace-pro*`, 11 déc. 2026) : tout libellé passe par `t()` (client), `tr()` (serveur) ou `L()` (listes), clé = texte français ; traduction Neon (`translations`, « interface ») puis copie `platform/i18n/tableaux.ts` ; `src/tableaux.test.ts` refuse un libellé sans anglais ou sans arabe. Mise en page : propriétés logiques (`inset-inline-*`, `text-align: start`) pour le miroir arabe.

## Référencement
- Google Search Console (9 déc. 2026) : propriété `https://www.mydalil.com/`, compte Google DALIL de Rad (adresse hors du dépôt, règle de Rad : aucune adresse personnelle publiée) ; validation par le fichier `public/google116758b952e8aa41.html` (ne jamais le supprimer) ; plan du site `/sitemap.xml` soumis. Ajouter Saïd comme propriétaire avant le transfert.
- `/sitemap.xml` (index) → `/sitemaps/pages.xml`, `professionnels.xml`, `annonces.xml`, `adresses-N.xml` : calculé à la lecture (cache 1 h), contenus publiés seulement (`src/modules/recherche/sitemap.ts`).
- `/robots.txt` : tout bloqué hors production ; en production, espaces privés et outils exclus.
- Une page privée ou de compte : `robots: { index: false }` dans sa page **et** son chemin dans `ROBOTS_DISALLOW`.

## Commandes
- `pnpm dev` / `pnpm build` (Postgres dans `.env`), `pnpm check` (frontières + types), `pnpm test` (Vitest), `pnpm test:e2e` (Playwright, après `pnpm build`).
- Base neuve : `pnpm payload migrate && pnpm migrate:data`.
- Schéma modifié → `pnpm payload migrate:create <nom>` puis commit ; migrations appliquées au build Vercel (`vercel-build`) seulement.
- Extras débranchables : `DALIL_PLUGINS` (communication ; défaut `communication`), lu par `src/platform/plugins.ts`. Nouveau composant de /admin → `pnpm generate:importmap` puis commit de `importMap.js`.
- Variables obligatoires en production : `OAUTH_SECRET` et `REMOTE_SIGNING_SECRET` (32 caractères au moins chacune ; sans elles, OAuth et les boutons signés de Telegram et WhatsApp sont coupés). Facultatives : `TRANSLATE_DAILY_MAX` (fiches traduites par passe quotidienne, 50 par défaut), `PHOTOS_IMPORT_DAILY_MAX` (photos libres copiées dans la médiathèque par passe quotidienne, 6 par défaut — offre gratuite Vercel Blob).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Autonomie et continuité

Radwan autorise les opérations courantes nécessaires à la tâche confiée : diagnostic, modifications de code et de documentation, tests, création de branches et de commits, demandes de fusion et déploiements Preview dans les ressources existantes du projet. Ne pas redemander une autorisation déjà donnée pour ce même périmètre. Aller jusqu'à un résultat vérifié ; en cas d'échec, diagnostiquer et corriger sa cause.

Cette autorisation concerne le travail de développement. Elle ne modifie ni les droits des utilisateurs de l'application, ni ses délégations métier. Elle ne remplace pas une authentification imposée par GitHub ou l'outil utilisé. Aucun abonnement, exposition du code privé, accès d'un nouveau tiers, suppression irréversible ou migration destructive n'est autorisé implicitement. Respecter le circuit de production propre au dépôt et les validations produit déjà définies.

Avant de travailler :
1. Vérifier le dépôt, la branche et `git status --short` ; préserver tout travail présent.
2. Lire ce fichier, les consignes de la zone touchée et le dernier point de reprise ; ne pas reprendre un audit complet sans changement qui le justifie.
3. Travailler dans une branche courte ou un worktree isolé ; ne jamais forcer une branche partagée ni supprimer les commits d'un autre intervenant.
4. Exécuter les vérifications adaptées au changement. Corriger un contrôle en échec, sans désactiver la protection ni le présenter comme réussi.
5. Après fusion, supprimer seulement sa branche intégrée ; conserver les branches de livraison et les travaux non fusionnés.

À chaque interruption ou livraison, actualiser `docs/agent-handoff.md` et les journaux des modules concernés : tâche et périmètre, branche et SHA vérifiés, changements, commandes exécutées et résultats réels, prochaine action concrète, blocages précis. Ne jamais y recopier de secret, de jeton ou de données client. Distinguer code écrit, tests exécutés, version déployée et parcours réellement vérifié.


## Reprise du travail

Point de reprise : `docs/agent-handoff.md`.
Conserver les skills et les consignes métier déjà présents dans `.agents/skills/`.
Les autorisations techniques de développement ne modifient pas les approbations métier ou les validations produit.
