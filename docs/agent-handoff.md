# Reprise — 24 décembre 2026, pilotage de l’équipe

- Branche `codex/pilotage-lancement`. Les deux migrations ajoutent le registre des connexions et les contraintes de la file de développement. Aucun changement de rythme des sauvegardes ni d’indexation.
- Parcours, limites et reprise dans [le guide MCP](mcp.md). Contrôler la CI, la migration sur base neuve et la Preview. Le passage en production reste coordonné avec la validation du chantier d’interface.
- Sur chaque ordinateur, autoriser chaque application individuellement. La présence d’une configuration ne prouve ni le consentement ni le renouvellement. Garder les données privées hors du dépôt public.

# Reprise — 23 décembre 2026, après-midi (voix en direct, résultats clairs)

- Demande de Rad : texte en direct sans choix de langue, résultats bien présentés, noms uniformes, fiches mal rangées. Images validées avant (exemple A) ; « ne prends pas de décision seule » : rien n’est fusionné sans son oui.
- Branche `bot/voix` (base preview 21ddbee) : `/api/voix`, `voixDirecte.ts`, `demande.ts`, `metiers.ts`, `appellation.ts`, `lieuEcrit.ts`, `ResultLine.tsx`, `CityPicker.tsx`. Une migration, réversible : phrase de la page « Confidentialité ».
- Vérifié en local, sur une copie complète des fiches : `pnpm check`, 1 086 tests, build, 175 parcours (ordinateur et mobile), écrans à 375 et 1440 px.
- Non vérifié : `/api/voix` avec une vraie voix (jeton Vercel, seulement en ligne) ; le modèle seul a été essayé en ligne le 23 déc. (français et darija).
- Suite du 23 déc. (soir) : écran de la voix validé remis en entier, sans les langues ; pictogrammes en couleur par métier (maquette du 19 nov.). Tests de la voix verts. Carte urbaine (validée le 11 déc.) dans les résultats : exemple en image envoyé, pas codée.
- Attend Rad : carte dans les résultats ; mise sur preview (son « Ok » du 23 déc. est donné, une seule mise en ligne prévue avec la carte) ; numéros visibles par tous ou non ; bouton rond de la barre sur ordinateur ; déplacement de 417 fiches (à écrire en migration avec copie, sans réindexation complète : transfert Neon de preview presque épuisé jusqu’au 1er janvier).

# Reprise — 22 décembre 2026, soir (voix)

- En ligne sur `main` : #191 (site public en anglais et en arabe), d8a1a51, contrôle après mise en ligne réussi, aucune erreur.
- 23 déc. 2026 : #192 et #193 en ligne (0387028). Branche `bot/voix`, suite : choix « Darija » au micro sur toutes les pages (`VoicePanel.tsx`, `speech.ts`), tests verts en local. Image validée par Rad le 23 déc. ; relecture : micro qui pouvait se rallumer, mot tardif, texte perdu — corrigés. Mise en ligne : preview puis main.
- Branche `bot/voix` (base preview f65d9ba) : `/voix` dans le bot, comparaison à l’aveugle de Whisper et GPT-Transcribe sur 20 phrases (`remote/voix.ts`). Aucune migration. Le moteur habituel ne change pas.
- Même branche : correction parlée, villes proches, mots-clés des wilayas (`platform/referentiel/voix.ts`) ; écran de la voix (`recherche/ui/VoicePanel.tsx`, maquette validée le 23 déc.) ; recherche en darija (`recherche/darija.ts`) ; bot en darija. Tests : `e2e/voix.spec.ts`, `voix.test.ts`, `darija.test.ts`. Reste après mise en ligne : test `/voix` par Rad et Saïd (20 phrases).
- Vérifié en local : types, frontières, tests de `communication`, `ai`, `telegram`. Non vérifié : appel réel à GPT-Transcribe par la passerelle (possible seulement en ligne).
- Suite : mise en ligne (une par jour au plus), test par Rad et Saïd, puis choix du moteur (`TRANSCRIBE_MODEL_DEFAULT`).

# Reprise — 22 décembre 2026, fin (anglais, arabe, mise en ligne)

- En ligne sur `main` : #189 (fiches, démarches, recherche, référencement, vitesse), CI verte, sauvegarde relue avant.
- Branche `bot/langues` (base preview 6512ee7) : pages publiques en anglais et en arabe (`platform/i18n/siteText.ts`, `tx`), 87 démarches traduites (`officiel/data/traductions.json`), plan du site trilingue, `/conditions` redirigée. Aucune migration, aucune écriture en base.
- Vérifié en local : types, frontières, 929 tests, build, lecture automatique de 43 pages en anglais et en arabe (aucune erreur d’affichage), contrôle visuel à 375 et 1440 px.
- Suite : mentions légales (identité de l’éditeur, Rad) ; 3 327 mosquées « nom à compléter » (Saïd) ; 20 démarches sans étapes (lien vers la page officielle) ; bloc lancement.

# Reprise — 22 décembre 2026, nuit (audit « peigne fin »)

- Demande de Rad : audit complet du projet et du site, puis « fais tout […] finis tous ces points ».
- En ligne sur `main` : #186 (un seul secret de signature, sauvegardes relues). Sauvegarde du 22 déc. 13 h 26 UTC : 124 tables, 145 170 lignes, relue à l’identique.
- Branche `bot/peigne-fin` (base preview e0ee694, `main` compris) : fiches (`20261222_190000_peigne_fin_fiches`), démarches (`20261222_200000_demarches_etapes`), référencement des pages fixes, pages allégées, mobile, code et fichiers morts retirés, dépendances à jour.
- Vérifié en local : base reconstruite depuis zéro (toutes les migrations), `down` des fiches identique à l’état d’avant, `pnpm check`, 920 tests, build, contrôle visuel à 375 et 1440 px.
- Essai local d’un site complet : PostgreSQL 16 et `postgresql-16-postgis-3` (paquets Ubuntu), puis `pnpm payload migrate && pnpm migrate:data && pnpm search:index && pnpm build`.
- Suite : textes encore en français sur les pages anglaises et arabes ; mentions légales (identité de l’éditeur, Rad) ; 3 327 mosquées « nom à compléter » (Saïd) ; bloc lancement (pare-feu, `LAUNCHED`, sauvegarde quotidienne).

# Reprise — 22 décembre 2026, soir (doublons, restauration)

- Demande de Rad : deux corrections sur preview seulement, puis audit complet en lecture seule (rien d’autre avant sa validation du rapport).
- Branche `bot/restauration-et-doublons` (PR #185, base preview a6d3d69) : `keptPlaceSlug` (redirection 308 d’un doublon vers la fiche gardée, jamais pour une mosquée « nom à compléter ») ; restauration : `dalil_deferred_data` vidée dans la même transaction.
- Vérifié : `pnpm check`, 884 tests ; CI : sauvegarde puis restauration sur base neuve, 0 import en attente.
- Attend Rad : contrôle visuel de #159, #160, #171, #179 sur preview, preuve de la sauvegarde de la nuit, puis son « ok » pour `main`.

# Reprise — 22 décembre 2026 (IA du bot, sauvegarde, contrôle)

- Demande de Rad : « corrige tous les points » + pas de sauvegarde quotidienne avant le lancement. Branche `bot/ia-sauvegarde-controle` (base preview acd5a31).
- Code : `platform/ai/claude.ts` (Anthropic en direct avec la clé de Rad ; Mistral refusé par Rad), `platform/backup/` (rythme hebdomadaire, cases tournantes), `taches.ts`, `.github/workflows/deploiement.yml` et `.github/scripts/controle-deploiement.mjs`.
- Vercel : `BACKUP_SECRET` créée (production). Ancienne équipe `soualjawab1-6994` : abonnement Pro annulé ; Vercel refuse de supprimer la dernière équipe gratuite d’un compte, elle reste vide.
- Preview : au plus une mise en ligne d’ici le 1er janvier (transfert Neon de `dalil-db` : 3,9 Go sur 5).
- Attend Rad : nouvelle `ANTHROPIC_API_KEY` dans Vercel (production et preview), puis remise en ligne ; contrôle visuel de #159, #160, #171 et #179 sur preview avant `main`.

# Reprise — 19 décembre 2026 (fiches propres, audit Muse)

- Demande de Rad : « corrige tout ce qu’on s’est dit » (audit public Muse + constats du 19 déc.). Branche `claude/fiches-propres` (base preview 0776e17).
- Code : recherche (tous les mots d’abord, démarche avant adresses, une pastille par métier, « pharmacie de garde »), noms (`tidyName`), adresses (`cleanAddress`), doublons proches (brouillon, restaurable), compteurs réels des wilayas, vitrine des wilayas, « Fiche gérée par l’établissement ». Détails : `annuaire/DECISIONS.md`, `recherche/DECISIONS.md`.
- Migrations de données : `20261219_100000_noms_adresses_propres`, `20261219_101000_doublons_proches` (différées, `pnpm migrate:data`).
- Vérifié en local : `pnpm check` OK ; Vitest annuaire, recherche, référentiel, search (23 fichiers) OK ; simulation des noms sur 1 728 noms réels de la base preview. Non vérifié en local : build, Playwright (CI).
- Déjà corrigé sur preview, en attente de `main` : filtre de spécialité de /praticiens et bouton « Voir la fiche » sans numéro (#171).
- Attend Rad : maquette des médecins à confirmer ; mentions légales (identité de l’éditeur) ; 3 327 mosquées « nom à compléter » (Saïd).

# Reprise — 16 décembre 2026, nuit (plan, bloc D vitesse)

- Branche `vitesse-bloc-d` (base preview 474b4de) : points 22 (migration `20261216_230000_index_annuaire`, ajout seul), 23 (`CARD_SELECT`), 24 (`getPlace` en `cache()`), 25 (photos en lien direct du Blob), 26 (`attachDatabasePool`, `@vercel/functions` 4.0.3).
- Vérifié en local : `pnpm check` OK ; Vitest `annuaire` OK. Build, migration depuis zéro et Playwright : CI.
- PR #163 vers `main` : bloc A seul (sans #159 et #160, qui attendent le feu vert visuel de Rad).
- Restent : pare-feu (points 2–4 : la connexion Vercel refuse l'écriture, 403), lien About (18 : proxy GitHub), branches fusionnées (19 : suppression bloquée), points 27 (CSS) et 28 (recherche) : contrôle visuel nécessaire.

# Reprise — 16 décembre 2026, soir (plan de correction, bloc A)

- Plan complet validé par Rad : `claude/plan-correction-lancement-2026-12-16.md` (projet claude.ai). Arrêt avant le bloc « Lancement ».
- Branche `retrait-api-sante` (PR #162, base preview 280a8c7) : en plus du retrait de `/api/sante`, caches sans durée (`pros/subscriptions.ts`, `pros/sponsoring.ts`, `controls/offSections.ts`), robots.txt d’avant lancement (`LAUNCHED = false`), `.yarnrc` supprimé, `legacy/` hors statistiques GitHub.
- Vérifié en local : `pnpm check` OK ; Vitest `robots`, `pros`, `controls` (20 fichiers) OK. Build et Playwright : CI.
- Mesuré, sans changement de code : `/api/m` 51 appels/24 h, `/api/compte` 100 : pas un réveil notable de la base.

# Reprise — 16 décembre 2026 (retrait de /api/sante)

- Demande de Rad : « mets fin à /api/sante ». Branche `retrait-api-sante` (base preview 280a8c7).
- Preuves : route publique `force-dynamic`, `SELECT 1` + lecture `task_runs` à chaque appel ; aucun appel automatique (`surveillance.yml` supprimé) ; montrait le commit et l’âge de la sauvegarde.
- Code : route supprimée ; `/api/test-erreur` (404 sans lire la base hors CI) garde le test du journal des erreurs ; `e2e/surveillance.spec.ts` et `e2e/securite.spec.ts` adaptés (404 attendu sur `/api/sante`) ; `AGENTS.md`, `platform/AGENTS.md`, `platform/DECISIONS.md` à jour.
- Vérifié en local : `pnpm check` OK (frontières, actions, types). Non lancé en local : Vitest, build, Playwright (CI de la PR).
- Constats de la séance, sans changement fait : base de production (Neon `raspy-sound-17577700`) et domaine `mydalil.com` encore dans l’équipe Vercel `soualjawab1-6994` ; base de production active 24 h/24 depuis le 24 nov. (6 CU-h/jour, 10–15 déc.) ; règle du pare-feu « Machines autorisées » qui exempte tout `/api/` de la protection anti-robots.
- Prochaine action : CI verte → fusion vers preview → vérifier 404 sur preview.mydalil.com/api/sante ; `main` après le feu vert de Rad.

# Reprise — 12 décembre 2026 (connexion de Saïd)

- Constat : compte `users` de Saïd verrouillé sur la base preview (`dalil-db`, 8 essais ratés, verrou expiré). Compteur remis à zéro par SQL (`login_attempts = 0`, `lock_until = NULL`, id 1). La production a sa propre base, non touchée.
- Constat : preview.mydalil.com est ouvert sans connexion Vercel (`ssoProtection.deploymentType = all_except_custom_domains`). Aucun réglage changé : décision de Rad attendue (protection « standard » + Saïd en siège Viewer gratuit de l’équipe Vercel).
- Code (branche `fix/connexion-equipe`, base preview 5360bed) : `membres/otp.ts` — adresse de l’équipe dans la connexion publique → email avec lien `/admin/login`, aucun code, aucune inscription en double. Test `membres/otp.test.ts` (échoue sans le correctif, passe avec).
- Vérifié : `pnpm check` OK ; Vitest `src/modules/membres/` (4 fichiers, 14 tests) OK. Non vérifié en local : build complet et Playwright (CI de la PR).
- Prochaine action : CI verte → fusion vers preview → essai sur preview.mydalil.com/connexion avec une adresse de l’équipe ; `main` après le feu vert de Rad.

# Reprise — 11 décembre 2026, soir (tableaux de bord : limites connues)

- Demande de Rad (8 points, décidés par lui) sur les tableaux de bord de la PR #155. Branche `claude/dashboards-limites` (base preview fbf78a2), une seule PR vers `preview`, rien vers `main`.
- 1. Paramètres › Notifications : 5 interrupteurs, « Rappels Santé » retiré de l’écran ; `notifs.sante` gardé tel quel en base (sprint dédié, `membres/DECISIONS.md`).
- 2. « Non honoré » : Activité › Passés, boutons « Non honoré » / « Honoré » (praticien titulaire de l’agenda seulement) → `/api/rdv/[id]/presence`, `sante/booking.ts › setAttendance`, règles `sante/attendance.ts` (testées) ; le patient voit le vrai statut.
- 3. Demandes d’un établissement : boutons Nouveau / Transmis / Traité dans Activité → `/api/pro/demandes`, `pros/fichePro.ts › setLeadStatus` (propriétaire de la fiche seulement ; « Indésirable » reste à l’équipe).
- 4. Mes listes complètes (`FavView.tsx`, `/api/collections` + PATCH renommer) : ouvrir, ajouter depuis la grille, retirer, renommer, supprimer.
- 5. Ma fiche › Prestations : « Ajouter une prestation » (mêmes champs et même `saveMyProvider` que l’ancien parcours).
- 6. Anglais et arabe : `t()`/`tr()`/`L()` (`platform/shell/dashboard/textCore.ts`, `text.tsx`), Neon d’abord (`translations`, « interface »), copie `platform/i18n/tableaux.ts` (559 libellés, `src/tableaux.test.ts`), dates `fr-FR`/`en-GB`/`ar-DZ`, miroir arabe (propriétés logiques, flèches retournées). Pipeline Haiku : `translateInterface` (tâche « Traductions manquantes » + passe d’arrière-plan quand un libellé manque dans Neon). Passerelle IA refusée depuis la session (401) : la copie du code a été rédigée pendant la séance ; aucune ligne « interface » n’est encore dans Neon.
- 7. 429 en production : protection anti-robots Vercel (« challenge », 25 nov.) face au robot GitHub, pages hors `/api/` ; secret `VERCEL_AUTOMATION_BYPASS_SECRET` vide (preview « verte » = sautée). Étape « Accès du robot » ajoutée (`deploiement.yml`) ; parcours sécurité du webhook Resend corrigé (404 attendu sans secret).
- 8. Emails « Un créneau s’est libéré » et « Nouveau message » réduits à l’utile.
- Aucune migration (aucun changement de schéma).
- Vérifié en local (Postgres 16 + PostGIS, base neuve migrée) : `pnpm check` OK ; Vitest des zones touchées (40 fichiers, 232 tests) OK ; `pnpm build` OK ; Playwright `tableaux-de-bord`, `pro`, `membre`, `securite` (ordinateur + mobile) OK ; captures 1440 et 375 px (Activité, Mes listes, Prestations, accueil et paramètres en arabe).
- À faire par Rad : (a) Vercel › projet mydalil › Settings › Deployment Protection › Protection Bypass for Automation › créer un secret et le copier ; GitHub › MyDalil/webapp › Settings › Secrets and variables › Actions › New repository secret `VERCEL_AUTOMATION_BYPASS_SECRET` ; (b) traductions Haiku dans Neon : `lancer_tache` « traductions » (MCP, Telegram ou barre de /admin), ou simple visite de `/en/mon-compte` ou `/ar/mon-compte` (passe d’arrière-plan) ; ensuite un agent lance `pnpm payload run scripts/copie-libelles.ts` et commit.
- Prochaine action : CI de la PR, fusion vers preview, contrôle visuel de Rad sur preview.mydalil.com (fr, /en, /ar) ; `main` seulement après son feu vert.
# Reprise — 11 décembre 2026 (coût Neon sans interruption)

- Base : branche `codex/neon-idle` depuis `preview` à `fbf78a208deec244f792b7b1d3703c1798342d72` ; `main` et production inchangés.
- Payload 3.93.0 → 3.94.1 pour tous ses modules ; l’adaptateur PostgreSQL installé contient `result.release()` après la connexion initiale. Minimum Node aligné sur l’exigence Payload (22.23.5 ou 24.22.3). Renommage du composant SEO pour lever une collision de casse locale, sans changement de rendu.
- Local après rebase : `pnpm check` OK (frontières, actions, TypeScript) et `pnpm test` OK (130 fichiers, 836 tests) avec Node 24.22.3. `pnpm build` avait compilé et passé TypeScript avant le rebase, puis échoué au prérendu faute de `PAYLOAD_SECRET` local ; aucune base ni clé de production n’a été utilisée.
- GitHub CLI a été réauthentifié avec son accès OAuth existant au compte `GoodIntentionLabs`. La branche a été publiée et la [PR #158](https://github.com/MyDalil/webapp/pull/158) est ouverte vers `preview`. CI du commit `e9e6ea7` : contrôles, lint et tests unitaires OK ; migrations, restauration dans une base neuve, build et parcours Playwright OK ([run 48807275152](https://github.com/MyDalil/webapp/actions/runs/48807275152)). Aucun parcours sur `preview.mydalil.com` encore exécuté.
- Prochaine action : après la cadence de mise en ligne quotidienne, fusionner la PR vers `preview`, vérifier les parcours sur le déploiement réel, puis mesurer les heures CU et le transfert Neon. Ne pas descendre Vercel en Hobby : les dépôts privés de l’organisation GitHub ne peuvent y être déployés. Ne pas descendre Neon Production en Free tant que son usage dépasse ses quotas. Production inchangée.

# Reprise — 11 décembre 2026 (tableaux de bord particulier et pro)

- Demande de Rad : « code les deux, push sur preview » (maquettes Main, Mobile, RendezVous, Parametres, ProEspace validées le 11 déc.). Branche `claude/dashboards-compte-pro` (base preview d609a3d), une seule PR vers `preview`, rien vers `main`.
- Code : coque `platform/shell/dashboard/` (Shell, icônes, `styles/dashboard.css`) ; particulier `membres/ui/espace/` + `app/(site)/[lang]/mon-compte/espace.ts` (assemblage des métiers) ; pro `pros/ui/espace/` + `espace-pro/pro.ts`, `pros/ficheRules.ts` (testé), `pros/fichePro.ts` ; `messages/fiches.ts` (collection `fiche-messages`) ; santé (motifs, consignes, Pour, liste d’attente, demandes de patients), services (messagerie, horaires exceptionnels), numéros masqués des pros inscrits, vues par photo (`metrics_daily`, `media`) ; en-tête et cercle d’inscription masqués sur /mon-compte* et /espace-pro* (cercle relu à chaque page).
- Migration unique `20261211_081156_dashboards_compte_pro` (générée par `payload migrate:create`, sans base) ; appliquée en local sur une base neuve Postgres 16 + PostGIS depuis zéro, puis `pnpm migrate:data` : OK.
- Vérifié en local : `pnpm check`, Vitest des zones touchées (47 fichiers, 314 tests), `pnpm build` OK, Playwright `tableaux-de-bord.spec.ts`, `pro.spec.ts`, `membre.spec.ts` (ordinateur + mobile) OK ; captures 375 et 1440 px, clair et sombre, de l’accueil, des rendez-vous, des paramètres, de l’aperçu pro et de Ma fiche.
- Nouveaux emails (textes à valider par Rad avant la production) : « Un créneau s’est libéré » (liste d’attente), « Nouveau message — {fiche} » (échanges des fiches), « Consignes du cabinet » ajoutées à la confirmation de rendez-vous.
- Prochaine action : CI de la PR, fusion vers preview, contrôle sur preview.mydalil.com ; `main` seulement après le feu vert de Rad.

# Reprise — 10 décembre 2026 (formulaires et cloisonnement)

- Périmètre : branche dédiée depuis preview `c602800`. Déployer sur preview uniquement, aucune promotion main.
- Contacts, candidatures, leads, contributions, accompagnement : succès après écriture uniquement, conservation des liens, preuve anti-robot, quotas et conditions métier inchangés. Aucun nouveau défi utilisateur.
- Recherche publique : destinations locales publiques contrôlées à l’indexation et à la lecture. Rôles d’équipe et droits des dossiers vérifiés en test.
- Dépendances : versions corrigées de cross-spawn, ws et DOMPurify verrouillées. Pas de nouvelle dépendance directe ni de migration.
- Validation : rejouer Vitest, contrôle des types et parcours CI dédiés sur base isolée avant publication. Parcours lecture seule sur le déploiement preview.

# Reprise — 9 décembre 2026 (boîte de réception lisible)

- Demande de Rad : « Contenu reçu » s’affichait en JSON brut (« \n », guillemets) dans /admin › Demandes reçues. Cause : rendu par défaut de Payload pour un champ `json`, pas un choix.
- Branche `fix/messages-contenu-recu` (base preview). Code : `messages/contenu.ts` (+ test), `messages/admin/ContenuRecu.tsx` (champs `data` et `thread` de `Submissions.ts`), `importMap.js` régénéré.
- Vérifié : `pnpm check`, `pnpm test` (125 fichiers, 780 tests), eslint du module. Non vérifié : rendu réel dans /admin (375 px et 1440 px), build complet (CI).
- Ajout (même séance) : expéditeur « L’Équipe MyDalil » sur tous les emails, signatures alignées.
- Ajout (même séance) : style télégraphique des échanges internes (agent, MCP, `noter_au_fil` ≤ 500 caractères).
- Accord de Rad : mise en ligne immédiate (preview puis main).

# Reprise — 9 décembre 2026 (nuit : alertes, chiffres du jour, pictogrammes)

- Demandes de Rad (9 déc.) : alertes pour l’important, « chiffres par jour » pour les inscriptions, pictogrammes fins « Style A, traits fins gris » partout dans /admin, frais au plus bas.
- Branche `claude/sauvegarde-quotidienne`. Code : `src/platform/alerts.ts` (`alertTeam`, `ownerEmails`) ; `messages/record.ts` (Telegram au lieu de l’email à salam@, qui revenait dans la boîte de réception) ; `messages/inbox.ts` (Telegram à chaque email reçu) ; `monitoring/errors.ts` (Telegram + email aux propriétaires) ; `/api/taches` (alerte d’échec des tâches de la nuit, sauvegarde comprise) ; `pilotage/semaine.ts › dailyFigures` + tâche `chiffres-du-jour` (dernière de la passe quotidienne, Telegram seul, rien si journée vide) ; `shell/admin/pictos.ts` (CSS seul, injecté par `LiensEquipe`), `icons.tsx` en couleur supprimé.
- Vérifié : `pnpm check`, `pnpm test` (774 tests), lint sans erreur ; rendu des pictogrammes contrôlé sur maquette statique à 1440 px (clair) et 375 px (sombre). Non vérifié avant déploiement : rendu dans le vrai /admin.
- Prochaine action : vérifier sur preview puis production le menu de /admin, puis attendre la première passe de nuit (2 h UTC) : message « 📊 Hier sur DALIL » seulement s’il y a eu de l’activité.
- Ensuite (demande de Rad, 9 déc.) : agent proactif (mémoire, conseils, idées) — plan à présenter avant de coder.

# Reprise — 9 décembre 2026 (soir : base, admin@, boîte de réception)

- Base de production (Neon `raspy-sound-17577700`, organisation gérée par Vercel) : plafond de calcul 8 → 0,25 CU (point de terminaison et réglage par défaut du projet), mise en veille 5 min. Avant : ≈ 44 000 CU·s par jour (toujours éveillée, robots). Redémarrage de quelques secondes ; `etat_du_site` sans erreur après.
- Gandi : renvoi `admin@mydalil.com` → boîtes de Rad et de Saïd (adresses hors du dépôt) ; `salam@` → boîte de Saïd + `boite@aagalealdo.resend.app` (réception Resend).
- Resend : webhook créé vers `https://www.mydalil.com/api/resend/evenements`, tous les événements email. `RESEND_WEBHOOK_SECRET` absent : route modifiée pour relire chaque événement chez Resend (aucun secret à recopier).
- Vérifié : email de test vers salam@ → demande n° 88 « Email reçu » dans /admin (Membres et messages › Demandes reçues) en moins d’une minute. Ajouté ensuite : alerte Telegram à chaque email reçu (lien direct), case « Boîte de réception » sur l’accueil de /admin.
- Prochaine action : vérifier dans Resend › Webhooks que les livraisons répondent 200 (le pare-feu anti-robots de Vercel ne doit pas les bloquer) et qu’un email à salam@ apparaît dans /admin › Boîte de réception.

# Reprise — 9 décembre 2026 (code privé, bases, contrôle, Google)

- Demande de Rad (9 déc.) : finir les 4 points (dépôt privé sans payer, vraie base de production, contrôle à 7 jours, Google Search Console).
- Bases : production = base de l’intégration Neon de Vercel ; preview = `dalil-db` (compte Neon de Rad) ; le MCP Neon des agents ne voit que la preview (`AGENTS.md` › Infrastructure corrigé). Aucune copie inutile.
- CI : plus de passe au push sur `preview` ni sur la promotion `preview` → `main` ; documentation seule ignorée (`paths-ignore`). Mesure : un passage ≈ 9 min facturées ; ≈ 950 min d’horloge du 1er au 7 déc. (quota 2 000 min/mois atteint le 7 déc. en privé).
- Google Search Console : propriété `https://www.mydalil.com/` créée sur le compte Google DALIL de Rad ; fichier `public/google116758b952e8aa41.html`.
- Livré : PR #140 (preview) et #141 (main), production verte ; promotion sans CI en double (contrôles « skipped »).
- Google : propriété validée (fichier HTML servi en production), `/sitemap.xml` soumis : « Index de sitemaps — Opération effectuée » ; Googlebot l’a lu (200) dans l’heure.
- Contrôle programmé (tâche planifiée Claude, une fois) : 16 déc. 2026, 9 h 43 (Paris) — facture Vercel, robots, sauvegardes, rapport à Rad.
- Bloqué : passage du dépôt en privé. Le proxy GitHub de la session refuse les réglages du dépôt, et le compte GitHub ouvert dans Chrome (Good Intention Labs) n’a pas les droits d’administration (« You don't have access to repository options »). À faire par un propriétaire de l’organisation MyDalil : Settings › Danger Zone › Change visibility › Private ; puis lancer la CI à la main (Actions › CI › Run workflow) : si `startup_failure`, quota du mois épuisé → repasser en public jusqu’à la remise à zéro.
- Adresses personnelles retirées des fichiers du dépôt (demande de Rad) ; elles restent dans l’historique tant que le dépôt est public.

# Reprise — 9 décembre 2026 (langue en drapeau dans l’en-tête)


## 24 déc. 2026 — Règles strictes de présentation
- Branche `bot/voix` vers `preview`. Règles : `docs/regles-ui-ux.md`. Contrôle : `e2e/presentation.spec.ts` (54 pages types, tous les liens du menu et toutes les catégories, ordinateur et téléphone).
- Fait : lignes uniques (`Line`), carte en haut de toutes les fiches, aucun prix hors annonces, filtres repliés au téléphone, un seul bouton par action, contrastes et tailles aux normes.
- 24 déc. (soir) : annuaire refait sur le même modèle, liens de catégorie unifiés, en-têtes et anciennes pages alignés.
- Suite : accord de Rad avant `main`. Aucune migration.

## 23 déc. 2026 (nuit) — mise en règle, sur preview
- Branche `bot/voix`. Règles : `platform/referentiel/conformite.ts`. Migration `20261223_230000_conformite` (4 colonnes ajoutées, 3 pages légales).
- Vérifié en local : `pnpm check`, tests unitaires, build, `e2e/conformite.spec.ts` et parcours voisins (31 réussis). Le site complet tourne hors Vercel (`next start` + Postgres seul, environ 1 Go de mémoire).
- Prochaine action : accord de Rad pour `main` ; choix de l’hébergement en Algérie avant l’ouverture.

## Choix de langue — branche `claude/langue-drapeau` (base preview 51167b0)
- Demande de Rad (9 déc.) : choix de langue en drapeau à gauche du soleil sur mobile, retiré du menu ; feu vert : push preview.
- Code : `mockup.css` (drapeau plus masqué sous 460 px ; liste ouverte avec `inset-inline-end`, correcte en arabe), `Header.tsx` (rangée des drapeaux retirée du bas du menu), `i18n.ts` (texte « Langue » devenu inutile, retiré).
- Tests : `pnpm check` vert ; `pnpm test` 122 fichiers, 766 tests verts. Rendu 375 px et 1440 px : à vérifier sur preview.mydalil.com.
- Prochaine action : contrôle visuel sur preview, puis promotion vers `main` après feu vert de Rad.

# Reprise — 8 décembre 2026 (facture Vercel)

## Coûts Vercel — branche `claude/sauvegarde-quotidienne` (base preview 13b15dd)
- Constat (facturation FOCUS 7 nov. → 7 déc. : 47,30 $ dont Pro 22,84 $ ; observabilité Vercel) : « ISR Writes » 1,92 M d’unités du 25 nov. au 8 déc., 93 % sur `/[lang]/adresses/[slug]` (63 %) et son image d’aperçu (30 %, supprimée le 5 déc.) ; lecteurs des fiches du 1er au 8 déc. : Amzn-SearchBot 58 632, Applebot 23 706, meta-webindexer 20 657 ; 59 déploiements en 4 jours (27 en production).
- Fait : Amzn-SearchBot exclu (`src/app/robots.ts`) ; `ignoreCommand` (`vercel.json`, testé en local : doc seule → 0 = pas de build, code → 1, sans SHA précédent → 1) ; règle « mise en ligne groupée, une par jour au plus » (`AGENTS.md`).
- Prochaine action : dans 3 à 7 jours, relire les écritures ISR par jour et les lectures Amzn-SearchBot (observabilité Vercel) ; attendu : forte baisse.

# Reprise — 8 décembre 2026 (sauvegarde quotidienne à coût quasi nul)

## Sauvegarde v3 — branche `claude/sauvegarde-quotidienne` (base preview a231834)
- Demande de Rad (8 déc.) : sauvegarde qui marche, « à moindre coût », travail allégé ; feu vert : push preview et main.
- Constat (MCP `etat_du_site`) : « EN RETARD, 60 h ». Cause : sauvegarde passée au dimanche le 4 déc., alarmes restées à 36 h ; ≈ 130 fichiers Blob par sauvegarde (quota gratuit Hobby 2 000 écritures/mois, partagé avec les photos).
- Code : `backup/core.ts` (format v3 un fichier, `slots`, `isSlot`, `BACKUP_MAX_AGE_HOURS` = 27, lecture v2 gardée), `backup/run.ts` (cases `jour-1..7`, `mois-1..3`, ménage mensuel), `taches.ts` (sauvegarde dans `DAILY`), seuil 27 h dans `controls/state.ts`, `ops/security.ts`, `api/sante`, scripts `backup.ts` / `restore-backup.ts`, CI (aller-retour sur `/tmp/sauvegarde.enc`).
- Tests : `pnpm check` vert, `pnpm typecheck` vert, `pnpm test` 122 fichiers, 765 tests verts (dont `backup/core.test.ts`). Aller-retour Postgres réel : CI.
- Livré : PR #133 (preview) et #134 (main), production verte ; sauvegarde lancée à la main en production à 14 h 35 UTC : `jour-2.enc` + `mois-3.enc`, 115 tables, 13 Mo ; `etat_du_site` sans retard.
- Écart : ce premier passage a effacé seul 174 vieux fichiers (> 30 jours). Correctif (même branche) : liste envoyée sur Telegram chaque mois, effacement après clic signé (`effacer_vieilles_sauvegardes`, code `x`, `backup/actions.ts`). Tests : `pnpm check`, `pnpm typecheck` verts, `pnpm test` 766 verts.
- Prochaine action : demain, vérifier `etat_du_site` (sauvegarde < 27 h) ; le 1er janv., vérifier que la liste arrive sur Telegram avant tout effacement.

# Reprise — 8 décembre 2026 (god mode MCP + bouclier)

## God mode MCP, bouclier, changer_image, page 405 — branche `claude/mcp-god-mode` (base preview 6645028)
- Demandes de Rad (8 déc.) : « le MCP admin doit permettre tout ordre, Saïd et Radwan co-owners, god mode » ; garde-fou retenu : « Autoriser » sur les actions critiques ; contrer les ordres cachés ; « /api/mcp/admin ne s’ouvre pas, erreur 405 ».
- Code : `ownerGodMode` (`platform/actions/run.ts`), `CRITICAL_ACTIONS` (`types.ts`), route `api/mcp/admin` (tout listé pour patron/admin, `confirmed`, 30 critiques/h), `mcp.ts` (destructiveHint, consignes propriétaire + sécurité, résultats nettoyés), `ops/restore.ts`, données génériques élargies aux fiches et photos (`data/actions.ts`, champs photo, liens, listes, groupes ; réglage `pricing`), `changer_image` (`storage/actions.ts`, `fetchImage.ts`), bouclier (`security/untrusted.ts`) branché sur MCP, orchestrateur (`remote/agent.ts`) et emails reçus (`messages/inbound.ts`), page lisible au GET navigateur (`api/mcp/http.ts`).
- 405 : normal pour un navigateur (transport MCP en POST) ; l’adresse se colle dans Claude ou ChatGPT.
- Tests : `pnpm check` vert ; `pnpm test` 121 fichiers, 762 tests verts ; `e2e/mcp.spec.ts` mis à jour (non exécuté en local : pas de base).
- Prochaine action : push unique après accord de Rad, PR vers `preview`, CI, essai réel du connecteur Claude et ChatGPT avec le compte de Rad et de Saïd.

# Reprise — 7 décembre 2026 (base Neon personnelle)

## Promotion vers main — PR #123 fusionnée (7 déc. 2026, 20 h UTC, feu vert de Rad « push main 100% »)
- Contenu : PR #120, #121, #122. Production `dpl_FfWKpQW6zQqjCJuYHPoRTsudK5oB` READY (commit 3ff8cad) ; migrations appliquées au build ; aucune erreur d’exécution dans l’heure.
- Blocage : GitHub Actions ne démarre plus aucun travail depuis 19 h 20 UTC (`startup_failure`, run 47900062976 en file). Cause probable : quota mensuel de minutes Actions (offre gratuite, dépôt privé) ; non vérifiable depuis la session (facturation hors de portée).
- Contournement vérifié : arbre de `preview` identique (52fada5) à celui de la PR #122, dont la CI était verte ; « Parcours sur le déploiement » non exécuté pour ces deux déploiements.
- Prochaine action : Rad vérifie GitHub › Settings › Billing › Actions ; ensuite relancer la CI de `main` et le contrôle du déploiement ; essayer sur Telegram la création d’un compte et un test de newsletter vers Gmail.

## Comptes par la conversation et demandes gardées — branche `claude/gracious-davinci-2x8u4z`
- Décision de Rad (7 déc.) : création et retrait de comptes par le bot, administrateurs seulement, après clic signé. Toute demande d’un administrateur est appliquée ; refus seulement pour éviter une erreur, avec conseil.
- Code : `src/platform/auth/actions.ts`, `team.ts` ; `src/platform/confirmations/` (collection + migration `20261207_190442_confirmations_gardees`) ; `askOrHold` et branche « p-<n> » de `applySigned` (`remote/core.ts`).
- Corrigé : suppression d’un compte avec fil de travail (échouait) ; refus métier affichés en clair.
- Vérifié en local (Postgres) : refus sans clic, création après clic, second clic « Déjà utilisé », retrait de soi refusé, retrait d’un autre fait, ménage avant suppression.
- Tests : `pnpm check` vert ; vitest communication + platform + parity + adminNav : 478 verts.
- Prochaine action : PR vers `preview`, essai sur Telegram, puis « main ok » de Rad.

## Test de newsletter vers toute adresse — branche `claude/gracious-davinci-2x8u4z`
- Demande de Rad : tester l’arrivée hors spam sur des boîtes extérieures à l’équipe.
- `tester_newsletter` : 1 à 5 adresses ; hors équipe → clic signé d’un administrateur (code `y`), 20 par jour. Champ `adressesTest` sur `campaigns` (migration `20261207_185638_test_newsletter_adresses`, ajout de colonne seul).
- Preview : noms des comptes corrigés dans Neon (Saïd et Rad ; rôles inchangés).
- Tests : `pnpm check` vert ; vitest communication, telegram, parity verts (92).
- Prochaine action : PR vers `preview`, puis feu vert de Rad pour `main`.

## Orchestrateur : outils visibles, réponses courtes, suppression — branche `claude/gracious-davinci-2x8u4z`
- Constat (captures de Rad et Saïd) : refus de supprimer un praticien, de tester une newsletter, de retenir une consigne ; réponses longues ; coût élevé.
- Cause : catalogue des outils tronqué (30 000 sur 52 000 caractères). Correctif : `catalogue()` à deux niveaux dans `remote/agent.ts` (85 outils nommés, ~15 000 caractères).
- `supprimer_donnee` : + places, practitioners, providers, classifieds ; code signé `t` (`callback.ts`) ; `parity.ts` à jour.
- Consignes : 3 phrases au plus ; « retiens / dorénavant » → `proposer_savoir_faire`.
- Tests : `agent.test.ts`, `core.test.ts`, `parity.test.ts` verts ; `pnpm check` vert.
- Reste : test newsletter vers une adresse = adresse d’un compte de l’équipe seulement (garde anti-abus, inchangée).
- Prochaine action : PR vers `preview`, puis feu vert de Rad pour `main`.

## /admin par catégories et recherche ⌘K — branche `claude/gracious-davinci-2x8u4z`
- Fait : carte unique du menu `src/adminNav.ts` (11 catégories, ordre du menu et du tableau de bord) ; recherche de l’en-tête (`RechercheAdmin`), écrans + fiches.
- Vérifié localement (Postgres + PostGIS, `pnpm dev`) : `pnpm check` OK ; tests unitaires (carte complète, recherche) OK ; captures 1440 px et 375 px ; e2e `admin-recherche.spec.ts` réussi (Ctrl+K, « sante » → Praticiens, fiche brouillon trouvée et ouverte).
- PR #118 : CI verte (2 contrôles), fusionnée dans `preview` (fc1e082), déploiement prêt, aucune erreur serveur.
- Promotion vers `main` (feu vert de Rad) : PR #119, CI verte, fusionnée (3b9ccb6) ; production prête (dpl_2Z2UcTnM…), aucune erreur serveur.
- Prochaine action : aucune en cours ; points ouverts dans la section « Coûts constatés ».

## Mesure et rapport de la semaine — PR #117 (branche `claude/gracious-davinci-2x8u4z`)
- Fait : fiches construites à la première visite ; code mort technique retiré ; lecture de PDF et outils de test **gardés** (décision de Rad : aucune fonction produit retirée sans son accord).
- Fait : rapport de la semaine (`src/modules/pilotage/semaine.ts`) — « Qu’est-ce qui s’est passé sur notre site ? », `/semaine`, action `rapport_de_la_semaine` ; envoi le dimanche seulement si activité.
- Vérifié localement : `pnpm check` OK ; tests ciblés pilotage, commandes, parité : 26/26. Pas encore vérifié sur une vraie base (Neon MCP à réautoriser).
- Proposé à Rad, rien d’installé : Vercel Web Analytics (pages vues, provenance, pays, appareil ; sans cookie) et Speed Insights (vitesse réelle). Pixels publicitaires : seulement avec bannière de consentement, au lancement d’une campagne payante.
- PR #117 : CI verte (2 contrôles), fusionnée dans `preview` (8885c12).
- Comptes de preview : la base personnelle n’avait aucun compte (les comptes vivent dans la base de production). Rad et Saïd créés le 7 déc. 2026 sur la base preview, rôle patron (mêmes droits), mot de passe inconnu : chacun le choisit par « Mot de passe oublié » sur preview.mydalil.com/admin. Telegram répond à l’adresse enregistrée par /api/telegram/setup (a priori la production, un seul bot) : sur preview, l’orchestrateur se teste par la barre de conversation de /admin.
- Promotion vers `main` (feu vert de Rad) : PR #119, CI verte, fusionnée (3b9ccb6) ; production prête (dpl_2Z2UcTnM…), aucune erreur serveur.
- Prochaine action : aucune en cours ; points ouverts dans la section « Coûts constatés ».

## Preview sur la base Neon du compte de Rad — PR #115 fusionnée, PR #116 (preview → main)
- Demande de Rad : base sur son propre compte Neon, sans copie de données, toutes les tables créées.
- Fait : projet Neon `dalil-db` (`solitary-leaf-25852821`). Variable Vercel `DALIL_OWN_DATABASE_URL` (sensible, Preview, branche `preview`). Le code la lit avant `DALIL_DATABASE_URL`, car l’intégration Neon de Vercel impose sa propre `DALIL_DATABASE_URL` sur Preview.
- Vérifié : build preview `eb5e119` a migré la base neuve ; 123 tables dans `public` (requête SQL). CI preview : deux contrôles en succès.
- Production : `DALIL_OWN_DATABASE_URL` absente, production garde l’ancienne base de l’intégration Vercel. Aucune migration de schéma dans la promotion.
- Base neuve vide : aucun compte. Premier compte /admin sur preview = email `DALIL_ADMIN_EMAIL`, sinon salam@mydalil.com.
- Reste : variable Vercel `DALIL_DATABASE_URL` de branche `preview` (inutile, même base). À supprimer dans Vercel.
- Remplissage de la base neuve : 3 builds preview (le premier coupé à 45 min, `BUILD_EXCEEDED_MAXIMUM_TIME`) ; reprise sans perte grâce à `dalil_deferred_data`. Build `dpl_F4gGWHKYGkPq8jmAEjFTreChvYiW` prêt, alias preview.mydalil.com, « Contrôle du déploiement » en succès. 48 171 adresses, 92 Mo.
- PR #116 fusionnée dans `main` (a64d27d), feu vert de Rad.

## Coûts constatés (7 déc. 2026) — propositions soumises à Rad, rien d’appliqué
- Vercel, 6 nov. → 7 déc. : 47,85 $ facturés. Pro 23,48 $ ; minutes de build 8,14 $ ; écritures ISR 7,40 $ ; stockage des déploiements 2,11 $ ; calcul des fonctions 3,08 $ ; transfert 1,33 $ ; observabilité 1,04 $.
- Ancienne base Neon (intégration Vercel) : 78 CU-heures en 7 jours. `neon-economie.yml` n’a jamais agi : secrets `NEON_API_KEY` et `NEON_PROJECT_ID` absents (« rien à faire » dans le journal).
- Remplir une base neuve rejoue environ 100 migrations de données, une fiche à la fois (environ 3 s par mise à jour Payload) : plus de 45 min.

# Reprise — 7 décembre 2026 (fin)

## Deux propriétaires, chacun ses discussions — même branche
- Demande de Rad : Saïd et Rad ont chacun leurs discussions (Telegram, IA, WhatsApp) ; tous deux propriétaires, tous les droits.
- Existant confirmé : fil, mémoire et miroir par compte ; identification nominative sur chaque porte (Telegram et WhatsApp par identifiant, MCP par clé ou OAuth, /admin par session). Tous les droits = rôle `patron`.
- Fait : notifications sans l’auteur (`exceptUserId`) ; reprendre/terminer limités à son fil ; demandes en attente retirées partout après confirmation ; textes « Saïd seul » → « patron (propriétaire) » ; code mort `chatIdsOf`/`sendTelegram` supprimé.
- Vérifié en local : `pnpm check` OK ; `pnpm test` 729 tests OK ; ESLint OK.
- À faire par Saïd (aucun code ne le fait à sa place) : /admin › Comptes › compte de Rad › Rôle « Patron (propriétaire) » › Enregistrer. Puis chacun vérifie son identifiant Telegram et son numéro WhatsApp sur son propre compte.

# Reprise — 7 décembre 2026 (suite)

## Continuité Telegram ↔ téléphone ↔ /admin ↔ WhatsApp ↔ MCP — même branche
- Demande de Rad : la même discussion partout, MCP compris.
- Existant : fil de travail par compte (mémoire commune) ; Telegram synchronise déjà ordinateur et téléphone. Manquait : voir dans Telegram ce qui se fait ailleurs.
- Fait : `mirrorToOwner` (`platform/telegram/notify.ts`) ; miroir des tours /admin et MCP (`remote/core.ts` › `agentTurn`), des échanges WhatsApp de l’équipe (`staffInbound`), des écritures MCP directes et par lien signé (`registry.ts`) ; action `noter_au_fil` (fil commun + Telegram) ; consignes MCP ; parité `work-threads`.
- Sécurité : copie au seul compte concerné (son identifiant Telegram) ; coupée si Telegram ou tout est coupé ; boutons : rappels signés de 64 octets au plus ou liens https ; nom d’IA filtré ; aucune nouvelle écriture métier.
- Vérifié en local : `pnpm check` OK ; `pnpm test` 727 tests OK ; ESLint OK. Non vérifié : envoi réel à Telegram, build, e2e → CI puis preview.
- Prochaine action : sur preview, écrire dans la barre /admin, puis par MCP (`parler_a_dalil`, `noter_au_fil`) : les copies doivent arriver dans Telegram, sur l’ordinateur et le téléphone.

# Reprise — 7 décembre 2026

## Journal d’audit sans perte — branche `claude/gracious-davinci-2x8u4z` (depuis `preview` 0e1a4f0)
- Problème : `ValidationError … actionId` puis « [audit] écriture impossible » ; ligne perdue. Deux causes : (1) `ops/restore.ts` repassait `ctx.actionId` après le hook ; (2) `registry.ts` le repassait aussi en fin d’action, car `closeReqContext` ignorait les lignes écrites par `staffReq` (opérations, Commandes).
- Fait :
  - `ops/restore.ts` : lignes « restauration » sans `actionId` (commit 9e439d9).
  - `audit/used.ts` (nouveau) + `audit/audit.ts` : registre des identifiants écrits ; doublon → identifiant neuf ; refus de la base → second essai neuf. Aucune ligne perdue.
  - `actions/reqContext.ts` : `consumed` lit ce registre.
  - Tests : `ops/restore.test.ts`, `audit/audit.test.ts`, `actions/reqContext.test.ts` (rouges sans correction, verts après).
- Sécurité MCP admin relue, inchangée : clé API ou OAuth d’un compte équipe, limites par IP et par compte, outils admin d’écriture non listés, appel hors liste refusé (-32602), brouillon forcé sans clic signé, erreurs internes masquées.
- Vérifié en local : `pnpm check` OK ; `pnpm test` 113 fichiers / 718 tests OK ; ESLint OK sur les fichiers touchés. Non exécuté : `pnpm build`, e2e, base réelle (pas de PostGIS ici) → CI et preview.
- Prochaine action : PR vers `preview`, relire la CI ; sur preview, restaurer une fiche de la corbeille par le bot puis par MCP : /admin › Journal doit montrer « modification » (identifiant de l’action) + « restauration », sans « écriture impossible » dans les journaux Vercel.

# Reprise — 5 décembre 2026 (nuit)

## Colonne vertébrale du pilotage — branche `colonne-vertebrale` (depuis `preview` 46ec13f)

- Demande de Rad : finir d’un bloc A à H ; un seul push, CI, preview, puis main (accord donné).
- Questions posées : (1) lieu dans /admin → admin actuel ; (2) cockpit éteint → suppression complète (pratique de référence sourcée, « zéro dette »).
- Fait (code) :
  - A. Voix : `src/platform/ai/transcribe.ts` (passerelle Vercel, `POST /v4/ai/transcription-model`, OIDC, Whisper), Telegram, WhatsApp et dictée /admin ; `remote/media.ts`, OpenAI et Groq supprimés.
  - B. Barre /admin : `platform/shell/admin/BarreConversation*.tsx`, route `/api/equipe/conversation` (GET fil, POST écrit ou audio), `converse` dans `communication/remote/core.ts` (brouillons forcés `agent: true`), clic sur place via `/api/confirmer` (réponse JSON). Action MCP `parler_a_dalil` (registre).
  - C. Finance : `src/platform/finance/` (collection `depenses`, 6 actions, import Vercel FOCUS + IA, tâche `finance-mensuelle`).
  - D. Marketing : `communication/marketing.ts` (5 actions), ciblage et programmation dans `campaigns`, suivi par email (`sendBatch` + clés), ouvertures et clics (`email-deliveries`), tâche `campagnes-programmees`.
  - E. `modules/pilotage` : `tableau.ts` (action `tableau_de_bord`), `conseils.ts`, `admin/TableauDeBord.tsx`.
  - F. `src/platform/ai/models.ts` : Haiku / Sonnet 5.5, plafond 30 $, alertes 80 % et 100 %, `teamAiCall` ; correctif : `AI_GATEWAY_MODEL` écrasait aussi le modèle fort.
  - G. Module des 8 agents, cockpit, `company/`, réglages d’agents des Commandes, avis d’agent des annonces supprimés ; arrêt général = « Pause de l’IA » ou « Tout couper ».
  - H. `src/platform/dev/` (collection `demandes-dev`, issue GitHub `a-coder`, 5 actions).
- Migrations : `20261205_225619_colonne_vertebrale` (garde-fou : refus si une ligne de travail d’agent existe ; vérifié en local : refus avec 1 tâche, passage avec 0), `20261205_230133_commandes_orchestrateur` (« drain » → « stop »). Ancienne migration de données `20261114_140100` neutralisée.
- Vérifié en local (Postgres 16 + PostGIS, base migrée depuis zéro) : `pnpm check` OK, `vitest` 109 fichiers / 707 tests OK, ESLint 0 erreur sur les fichiers touchés, `pnpm build` OK, `/admin` connecté : barre, chiffres clés, conseils rendus (captures 1440 et 375 px), `/api/equipe/conversation` 401 sans session, 503 « IA indisponible » sans passerelle.
- Non vérifié en local : appels réels à la passerelle (IA, voix), Resend, GitHub, facturation Vercel ; e2e (navigateur Playwright non téléchargeable) → CI.
- À faire par Rad : voir le compte rendu de fin (jetons `VERCEL_BILLING_TOKEN`, `VERCEL_TEAM_ID`, `DALIL_GITHUB_TOKEN` ; webhook Resend + suivi des ouvertures ; variable `AI_GATEWAY_MODEL` devenue facultative).

# Reprise — 5 décembre 2026 (soir)

## Santé : liste /praticiens restaurée — branche `sante-liste-restauree`
- Cause : commit dff97b0 du 4 déc. (« Listes santé compactes »), refonte non demandée par Rad.
- Fait : `praticiens/page.tsx` rendu identique à dff97b0^ ; cache des listes gardé ; garde-fou e2e ajouté ; `sante/DECISIONS.md`.
- Vérifié en local : `pnpm check` OK, lint OK. Non vérifié : CI, preview.
- En attente : décision de Rad sur le moment du push, puis audit de la structure par catégorie (Rad : « structure telle que décidée pour chaque catégorie, fonctionnement, pilotage de MyDalil »). Modus operandi exigé : une question à Rad avant chaque décision.

# Reprise — 5 décembre 2026 (fin d'après-midi)

## Bot pilote, livraison 1 : mémoire et savoir-faire — branche `bot-savoir-faire`

- Base : `preview` 5fd0e86. Décision de Rad : savoir-faire dans Neon, le clic signé tient lieu de relecture (règle ajoutée à `AGENTS.md`).
- Code poussé et en production : PR #107 (fusion c69e33c dans preview), PR #108 (4229487 sur main). CI verte ; « Parcours sur le déploiement » en échec sur main, comme toutes les mises en production depuis le 25 nov. (cause probable : pare-feu Vercel face au robot GitHub ; à diagnostiquer).
- Détail :
  - `src/platform/savoir/` : collection `savoir-faire` (proposé → validé, refusé, retiré), actions `proposer_savoir_faire`, `valider_savoir_faire`, `refuser_savoir_faire`, `retirer_savoir_faire`, `lister_savoir_faire` ; sélection sans IA pour un message ; cache 5 min ; compteur d'utilisations.
  - Orchestrateur unique `remote/agent.ts` : savoir-faire validés ajoutés à la consigne ; une proposition au plus par demande ; confirmation demandée par l'action (`aConfirmer`) ; usages = numéros cités par le modèle.
  - `core.ts` : `askSavoir` — « Souhaites-tu que je mette ça en place ? » + [Oui, mets-le en place] [Non] signés + lien `/api/confirmer`.
  - Codes signés `g` (valider), `o` (refuser), `i` (retirer) ; `lien_de_confirmation` accepte valider et retirer ; parité `savoir-faire` ; consignes MCP équipe.
  - Migration additive `20261205_122025_savoir_faire_agent` (table, 2 énumérations, colonne `payload_locked_documents_rels`) ; `payload-types.ts` régénéré.
- Vérifié en local : `pnpm check` OK ; tests ciblés OK (savoir, remote, parité, actions). Non lancé en local (consigne de Rad) : suite complète, build, e2e → CI.
- Non vérifié : migration sur base neuve (CI), tour réel avec l'IA (passerelle Vercel), boutons Telegram réels.
- Prochaine action : feu vert de Rad → un seul push, PR vers `preview`, CI, essai sur preview (« corrige le numéro de … » puis [Oui]), puis promotion vers `main` regroupée avec #105 si Rad le décide.
- Livraisons suivantes (à cadrer avec Rad) : savoir-faire par domaine/rubrique, actions déclenchées par un savoir-faire, revue hebdomadaire des savoir-faire peu utilisés.

# Reprise — 5 décembre 2026 (après-midi)

## Coûts Vercel + rappels de l'équipe — branche `couts-fiches-rappels`

- En production le 5 déc. (`main` 5c57f02, PR #104) : aperçus de lien des adresses = photo hébergée (plus d'`opengraph-image` par fiche), lien « revendiquer » sans préchargement ni suivi, SE Ranking exclu dans robots.txt. Vérifié en production : robots.txt bloque SE Ranking, autorise OAI-SearchBot, Claude-SearchBot, PerplexityBot, Googlebot.
- Constat coûts (usage Vercel au 5 déc.) : ≈ 85 % des requêtes = robots ; fiches 985K écritures ISR, aperçus 575K, revendiquer 61K appels ; crédit Pro 15,08 $ / 20 $. Cause principale : chaque mise en production vide le cache ISR (48 000+ fiches × 3 langues) et les robots le réécrivent. Règle : une mise en production par semaine au plus, regroupée.
- Déjà en place, vérifié : `vercel.json` ne déploie que `main` et `preview` ; règle pare-feu « Robots inutiles refuses » (liste nommée des robots d'entraînement, aucun robot de recherche ni assistant). Non fait : rendre cette règle insensible à la casse et y ajouter SE Ranking (403 : pas de droit d'écriture pare-feu dans la session).
- Fiches : seules 50 pré-construites au build, aucune valeur volatile trouvée dans le rendu ; pas de changement.
- Ce lot (code écrit, `pnpm check` OK, tests ciblés OK — rappels 2, parité, remote) :
  - Praticiens et prestataires : aperçu de lien = photo hébergée (suppression des deux `opengraph-image.tsx`), comme les adresses.
  - Rappels de l'équipe : collection `rappels` (migration `20261205_114942_rappels_equipe`, générée sur base locale migrée depuis zéro), actions `programmer_rappel`, `lister_rappels`, `annuler_rappel` (parité), tâche quotidienne `rappels-equipe` (2 h UTC, `notifyStaff`).
  - Email : SPF (send.mydalil.com), DKIM (resend._domainkey) et DMARC (`p=none`) présents ; rien à changer.
- Compte rendu des coûts : https://claude.ai/artifact/6f51T2ah7sZBCfpceTceVf. Bilan à 7 jours programmé le 12 déc. (tâche planifiée de la session Claude).
- Prochaine action : PR vers `preview`, CI, puis promotion vers `main` (feu vert de Rad donné le 5 déc. pour ce lot). Ensuite : décision Pro ou VPS vers le 4 janv. sur 30 jours de chiffres.

# Reprise — 5 décembre 2026

## IA du bot Telegram en panne (« IA indisponible ») — branche `correctif-ia-passerelle`

- Constat (bot @MyDalil_bot, 4–5 déc.) : toute demande libre → « IA indisponible : utilisez les commandes » ; bilan : « traductions-manquantes en échec : échec de l’IA ».
- Cause 1 (journaux Vercel production) : `callClaude` préparait l’adresse de la passerelle Vercel (`ai-gateway.vercel.sh`) mais appelait toujours `api.anthropic.com` → 401 « invalid x-api-key » (jeton OIDC envoyé à Anthropic).
- Cause 2 : la fusion de la PR #86 avait effacé la journalisation des échecs et la relance sans `output_config` de la PR #84 → échecs muets.
- Correctif (`src/platform/ai/claude.ts`) : appel à `ep.url` ; passerelle = `Authorization: Bearer`, Anthropic direct = `x-api-key` ; journalisation et relance rétablies. Tests : `claude.gateway.test.ts` (4 tests, 2 échouent sans le correctif).
- Aperçus de liens des adresses (`codePointAt`, 15 occurrences du 20/11 au 01/12) : non reproduit en local ; `ficheOgImage` rend maintenant dans un `try` et sert l’aperçu de secours DALIL en cas d’échec (plus d’erreur 500).
- Hors périmètre, connu : `modules/agents/runtime/llm.ts` appelle encore Anthropic en direct avec `ANTHROPIC_API_KEY` (extra `agents`, éteint par défaut).
- Vérifié : `pnpm check` OK (757 fichiers), `pnpm test` 109 fichiers / 718 tests OK, `pnpm lint` 0 erreur. Non vérifié : appel réel à la passerelle (seulement sur Vercel), build, e2e (CI).
- Prochaine action : feu vert de Rad → push unique, PR vers `preview`, CI, essai d’une phrase libre au bot sur preview, puis promotion vers `main`.

# Reprise — 4 décembre 2026

## Pilotage par la conversation + signalements (branche `signalements-telegram`)

- Base : `preview` 4c63983 + correctif `correctif-mairie-batna` 024b275 (PR #77, migration de données `20261204_100000_correctif_mairie_batna`).
- Livré (code écrit et testé localement, NON déployé) :
  - Agent conversationnel multi-étapes (`communication/remote/agent.ts`), repli `understand`, modèle `AI_AGENT_MODEL`.
  - Fils de travail par compte (`platform/threads`, collection `work-threads`) : continuité Telegram ↔ IA (MCP) ; actions `mes_travaux_en_cours`, `voir_travail`, `reprendre_travail`, `terminer_travail`, `lien_de_confirmation`.
  - Lien de confirmation signé universel `/api/confirmer` (compte patron/admin connecté, usage unique, 7 jours) ; boutons et liens passent par `applySigned`.
  - Signalements (`annuaire` : collection `signalements`, `traiter_signalement`, `modifier_signalement`, `envoyer_reponse_signalement`), gestes /admin, blocage des valeurs retirées dans `importPlaces` (défaut corrigé).
  - Bilan du matin `/api/bilan` (cron 7 h UTC), `/bilan`, destinataires réglables (défaut patron = Saïd), interrupteur dans Commandes.
  - Parité admin ↔ conversation : `src/parity.ts` + test ; règle 9 dans `AGENTS.md`.
  - Migrations : schéma `20261204_110000_pilotage_conversationnel` ; données `20261204_120000_signalement_mairie_batna` (signalement historique qui bloque le numéro et le site du commerce).
- Vérifié en local (Postgres 16 + PostGIS, base neuve) : `payload migrate` OK ; `migrate:data` OK — « Mairie de Batna (n° 11008) : champs vidés — phone, website » puis signalement historique créé ; page `/adresses/mairie-de-batna` sans le numéro ni le site ; `/api/confirmer` 401 sans session ; `/api/bilan` 401 sans clé, `succeeded` avec clé (TELEGRAM_BOT_TOKEN absent en local) ; `/admin/collections/signalements` 200.
- Commandes : `pnpm check` OK (749 fichiers) ; `pnpm test` 107 fichiers / 711 tests OK ; `pnpm lint` 0 erreur ; `pnpm build` OK (configuration par défaut).
- Non vérifié : `pnpm test:e2e`, build avec `DALIL_PLUGINS=agents,cockpit,communication` (CI), agent avec une vraie clé IA, envoi Resend réel, boutons Telegram réels.
- Après déploiement : aucune variable obligatoire nouvelle (`AI_AGENT_MODEL` facultative) ; cron `/api/bilan` ajouté à `vercel.json` ; relier le compte de Saïd à Telegram (Identifiant Telegram) ; activer la validation en deux étapes Telegram (Saïd, Rad).
- Prochaine action : push unique de la branche, PR vers `preview`, CI, test sur preview.mydalil.com, feu vert de Rad, promotion vers `main`.

# Reprise — 25 novembre 2026

## Mise à jour — 26 novembre 2026 : deux erreurs de /etat corrigées

- Branche `agent/prestataires-filtres` (depuis `preview` acbddf7).
- Photos libres : échec « Il y a eu un problème lors du téléversement du fichier ». Cause lue dans les journaux Vercel : `column "_objectkey" does not exist` (champ ajouté par Payload 3.93 au greffon Vercel Blob, actif seulement avec `BLOB_READ_WRITE_TOKEN`, donc jamais vu en local ni en CI). Migration `20261126_090000_media_object_key` (ajout `IF NOT EXISTS`). Reproduit puis vérifié en local avec un jeton factice : lecture de `media` en erreur avant, correcte après.
- Services : « Failed query … providers ». Cause reproduite en local : valeur hors liste (catégorie, activité, wilaya, langue) dans l’adresse. `searchProviders` vérifie les valeurs avant la requête.
- `pnpm check` OK (733 fichiers), `pnpm test` 103 fichiers / 691 tests OK. Non vérifié : build et e2e (CI).
- Prochaine action : CI, fusion vers `preview`, puis vers `main` avec le feu vert de Rad ; la passe photos-libres suivante (16 h UTC) doit copier des photos.

## Mise à jour — 25 novembre 2026 : panne Vercel, retour en Pro, pare-feu

- Panne : passage de l’équipe Vercel en offre gratuite → blocage « FAIR_USE_LIMITS_EXCEEDED » (CPU 33 h 49 / 4 h, écritures ISR 3,7 M / 200 k sur 30 jours glissants), site en 402 « Deployment Paused », levée prévue le 25/12. Leçon : ne jamais rétrograder une offre sans comparer l’usage des 30 derniers jours aux limites cibles.
- Rad a repassé l’équipe en Pro (25/11). Budget « All Metered Resources » : 50 $, alertes à 40/60/100 %, **sans pause** (`pauseUsage:false`).
- Fusionnés vers `preview` puis `main` avec feu vert de Rad : #65, #66, #67, #69 (offre allégée), promotion #70 (bf46855). Déploiement production relancé à la main après le déblocage.
- Pare-feu Vercel (projet mydalil) : 1) refus des robots d’aspiration et d’entraînement ; 2) passage libre pour `/api/`, plans du site, `robots.txt`, `llms.txt`, `.well-known/`, images d’aperçu et `/?veille` (surveillance GitHub) ; 3) limite 300 requêtes/min par IP hors fichiers statiques. Protection anti-robots Vercel en « challenge » ; règle IA globale désactivée (ChatGPT, Claude, Perplexity gardent l’accès).
- Branche `agent/surveillance-cle` : la surveillance contrôle l’accueil via `/?veille` (curl est sinon refusé par la protection anti-robots).
- Prochaine étape : migration vers le serveur Hostinger de Rad (compte en création), puis retour en offre gratuite ou résiliation Pro. Les secrets GitHub ne sont pas modifiables depuis la session Claude (proxy).

## Reprise — 24 novembre 2026

## Mise à jour — 24 novembre 2026 (soir) : retours de Rad sur preview

- Branche `agent/recherche-carte`, créée depuis `preview`.
- Recherche : « médecin aït chafâa » mettait « Spécialiste Medecine interne · Freha » devant « salle de soins · Aït Chafâa ». Cause : bonus de distance trop faible (adresse à 4,4 km du centre de la commune). Correction : +4 aux adresses de la commune nommée (propositions et résultats). Vérifié sur la base locale : « salle de soins » passe en tête, les adresses alentour suivent.
- Fiche sans photo ni illustration : la carte en couleur remplace le visuel neutre dans le cadre 4:3 ; la mini-carte n’est plus doublée. Vérifié en local : `pg-main pg-map` rendu sur la fiche « salle de soins ».
- `pnpm check`, `pnpm test` (691), `pnpm lint` 0 erreur, `pnpm build` OK.

## Mise à jour — 24 novembre 2026 : chantier performance (build, images, recherche)

- Branche `agent/performance-socle`, créée depuis `preview` (a815a1a) ; deux lots codés en parallèle (`agent/perf-images`, `agent/perf-photos`) puis fusionnés. Demande de Rad : appliquer le plan et livrer sur preview pour les tests clients.
- Build : 50 adresses pré-construites (au lieu de 400). Mesuré en local sur base complète (48 169 adresses) : 1 720 → 670 pages, `pnpm build` 271 s → 175 s.
- Accueil : fonds photo chargés à l’approche de l’écran (`LazyBackgrounds`, `lazyBg`), diaporama limité à la diapo active + suivante, tuiles Wikimedia en 960 px. Mesuré sur le HTML de l’accueil : 2 photos chargées d’emblée (diaporama) au lieu d’environ 70 (37 Mo mesurés en production avant), 82 fonds différés.
- Recherche : flou dans le corps seulement en repli (< 40 correspondances exactes). Mesuré : « restaurant oran » 462 + 283 ms → 114 + 13 ms (liste + total).
- Photos libres : tâche quotidienne `photos-libres` (60 par passe, `PHOTOS_IMPORT_DAILY_MAX`) qui copie la première photo Wikimedia de chaque adresse dans Media (Blob), crédit, licence et source conservés ; ThumbHash calculé à l’envoi ; migration additive `20261124_202518_photos_libres_thumbhash`.
- Décisions sans code : pas de Cache Components, pas d’outbox emails, porte MCP unique confirmée (voir src/platform/DECISIONS.md).
- Vérifié localement : `pnpm check` OK (731 fichiers), `pnpm test` 103 fichiers / 687 tests OK, `pnpm lint` 0 erreur, `pnpm build` OK avec base. **Non vérifié en local** : e2e (Chromium non téléchargeable dans le bac à sable) → CI ; appels réels à Wikimedia et Vercel Blob (première passe de la tâche quotidienne à surveiller dans /admin › Pilotage › Tâches planifiées).
- Relecture Fable (lecture seule) : rien de bloquant ; corrigé ensuite — échecs mémorisés 30 jours (table `photos_libres_echecs`, migration `20261124_230000`), arrêt sur 401/403 et après 3 erreurs de suite, lecture bornée à 4 Mo sans `content-length`, redirection hors Wikimedia refusée, tâche notée en échec si rien n’est copié, marge de 20 s sur le budget, crédit posé si licence absente, préchargement du diaporama au survol d’un point, taille Media `large` non recadrée pour la galerie (migration `20261124_204729`), helpers de taille sortis dans `photoSizes.ts` (en-tête plus léger). Reste connu : une adresse copiée gagne jusqu’à 8 points de score à son prochain enregistrement ordinaire (photo comptée deux fois).
- Après corrections : `pnpm check` OK (732 fichiers), `pnpm test` 103 fichiers / 691 tests OK, `pnpm lint` 0 erreur, `pnpm build` OK (160 s).
- Prochaine action : CI verte → fusion dans `preview` → test client sur preview.mydalil.com ; migration à appliquer par le build preview (base Neon de preview).


## Mise à jour — 19 novembre 2026 : noyau léger + actions + MCP + télécommandes

- Branche `agent/noyau-mcp-complet`, créée depuis `preview` (a2ba53d). Code écrit par 8 lots en parallèle, fusionné à la main. **Non commité, non poussé** au moment de cette note : feu vert de Rad attendu.
- Diagnostic et liste complète des exigences : projet claude.ai MyDALIL, `claude/audit-2026-11-19-architecture-modulaire.md`.
- Décisions : pas de table `fiches` unique (les collections restent) ; une couche d'actions commune (`src/platform/actions/`, `src/registry.ts`) appelée par le site (`callAsSite`), le MCP (`/api/mcp` public lecture seule, `/api/mcp/admin` clé API ou OAuth), Telegram et WhatsApp (`src/modules/communication/remote/`) ; toute écriture hors admin = brouillon ; publication = clic patron/admin.
- Extras débranchés par `DALIL_PLUGINS` (défaut `communication`) : cockpit et agents éteints, tables conservées. `prodMigrations` retiré.
- Ajouts : PWA (manifest, `public/sw.js`, page hors-ligne), robots des IA, `llms.txt`, schema.org et aperçus de liens sur 5 fiches, barre Appeler/WhatsApp/Itinéraire/Partager, OAuth 2.1 sans base, import CSV avec doublons, contrôle de sécurité, restauration, traduction FR/EN/AR stockée dans `translations`, alt automatique, newsletter en une commande, sponsorisation marquée « Sponsorisé » (indépendante de la vérification), kit QR « Vérifié sur DALIL », variantes des 69 wilayas, pages `moments`, FAQ.
- Migration : `20261119_095728_allegement_traductions_mises_en_avant` (testée en local sans PostGIS ; la CI la prouvera depuis zéro).
- Vérifié localement : `pnpm check` OK (599 fichiers) ; `pnpm test` 68 fichiers, 491 tests OK (après corrections de la relecture de sécurité : publication à distance seulement après clic signé, lots MCP bornés à 10, erreurs internes masquées, secret Telegram en temps constant, clé API refusée si compte verrouillé, « À vérifier » jamais public, import CSV via le registre et borné à 1 Mo ; reste ouvert : révocation d’une famille de jetons OAuth réutilisée, valeurs mcp/whatsapp/site du champ canal de l’audit) ; `pnpm lint` 0 erreur ; `next build` : compilation réussie, arrêt ensuite à la collecte des pages faute de base locale (comme avant). **Non vérifié** : build complet avec base, e2e, rendu visuel à 375/1440 px, appels réels à Telegram, Meta, OpenAI, Anthropic.
- Second tour (même branche, toujours **non commité**) — lots F, G, H1, H2, I :
  - F (CI et e2e) : CI en deux passes sur base neuve — « Build et parcours essentiels » (configuration de production) et « Build et parcours des extras (cockpit, agents) » ; nouveaux parcours e2e (télécommande, MCP, import, contrôle…). En passe production, `DALIL_TEST_REMOTE=1` : `/api/telegram` renvoie le texte répondu (champ `reponse`, jamais si `VERCEL_ENV=production`) ; test `/etat` ajouté (admin : état du site ; visiteur : refus).
  - G (sécurité des canaux) : arrêt général par Telegram (`/finir`, `/relancer`, bouton Confirmer) ; boutons signés à usage unique avec expiration ; limites par compte ; secrets dédiés `OAUTH_SECRET` et `REMOTE_SIGNING_SECRET` (32 caractères au moins, obligatoires en production) ; révocation de toute la famille d’un jeton OAuth réutilisé. WhatsApp : un message en erreur est journalisé (`recordError`) et reçoit « Erreur, réessayez. » sans bloquer les suivants.
  - H1 (traductions et import) : traductions rafraîchies à la modification + rattrapage quotidien (`TRANSLATE_DAILY_MAX`, 50 par défaut) ; import CSV par lots de 150 lignes (`depuis`/`suite`) ; `/csv` simule un lot (avec le total), `/csv confirmer` enchaîne les lots (15 au plus, reprise `/csv confirmer depuis N`) ; limite unique `MAX_CSV_BYTES`/`MAX_CSV_LABEL`.
  - H2 (données) : cache FAQ/moments ; table `payments` ; champ `country` (liste unique `src/platform/referentiel/countries.ts`) ; expiration des sponsorisations.
  - I (admin et site) : accueil de l’équipe dans /admin, vue Contrôle (`/admin/controle`, enregistrée dans `payload.config.ts`, carte des composants régénérée), liens équipe vers `/admin/import` et `/admin/controle` ; libellés trilingues (FAQ, « Sponsorisé », « Itinéraire » via `lang`) ; barre d’actions responsive vérifiée en capture sur une page de démonstration (pas sur une vraie fiche).
  - 2 migrations : `20261119_095728` et `20261119_110529`. **À passer d’abord sur une branche Neon copiée de la production**, avant toute fusion vers `main`.
  - Vérifié localement (intégration finale) : `pnpm check` OK (627 fichiers) ; `pnpm test` 78 fichiers, 550 tests OK ; `pnpm lint` 0 erreur (1284 avertissements) ; `pnpm build` : compilation et TypeScript réussis, arrêt à la collecte des pages faute de base (attendu) ; `playwright test --list` : 326 tests, 23 fichiers. **Non vérifié** : e2e exécutés, build avec base, migrations sur copie de production, appels réels Telegram/Meta.
- Troisième tour (même branche, toujours **non commité**) — lots J, K, L1, L2, M, puis intégration finale :
  - J (bot public guidé) : sessions `bot-sessions`, brouillon d’établissement par Telegram/WhatsApp, lien signé `/finaliser` (`finalizeLink`/`verifyFinalizeToken`, 7 jours).
  - K (schéma) : `subscriptions`, `claims`, `claim-documents`, `leads`, `metrics-daily`, `bot-sessions`, global `pricing`, `Places.owner`, champs de `payments` ; vue `/admin/validation` ; actions `activer_abonnement`, `refuser_abonnement`, `decider_revendication`.
  - L1 (parcours pro) : `/inscrire`, `/revendiquer`, `/finaliser`, `/espace-pro/abonnement`, `/pro/<slug>`.
  - L2 (paiements) : Chargily (DZD), Stripe (EUR), webhooks, `valider_paiement`, `paiements_en_attente` (voir `docs/paiements.md`).
  - M : demandes `leads` (`/api/leads`), compteurs `metrics-daily` (`/api/m`), classement « Partenaire », assistant Premium, transcription configurable.
  - Intégration : bouchons L1 et M remplacés (getPricing, planOf, createCheckout, verifyFinalizeToken ; `contrats.ts` supprimé) ; règle unique du prix annuel (12 − `annualFreeMonths` mois payés pour 12 mois) ; `confirmer_paiement` supprimée au profit de `valider_paiement` ; table CONFIRM déplacée dans `src/platform/telegram/callback.ts` (codes `a`, `u`, `d-ok|no`, `v`) et boutons signés émis par L1/L2 ; une seule voie de reçu (`/api/pro/abonnement` → `submitPaymentReceipt`, `/api/paiement/recu` supprimée) ; registre : `paymentActions`, `metricsActions` ; e2e `validation.spec.ts`, `leads.spec.ts`.
  - Migrations : `20261119_112942_abonnements_revendications_demandes` et `20261119_113904_paiements_justificatif` (additive : `payments.proof_file_id`). Appliquées sur la base locale de test seulement. **À passer d’abord sur une branche Neon copiée de la production.**
  - Variables Vercel à créer : `CHARGILY_SECRET_KEY`, `CHARGILY_MODE` (test|live), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `TELEGRAM_BOT_USERNAME`, `TRANSCRIBE_PROVIDER` (openai|groq), `GROQ_API_KEY` (si groq).
  - Vérifications de l’intégration : voir le rapport de fin de tour (check, test, lint, build sans base). **Non vérifié** : e2e exécutés, build avec base, paiements réels, rendu 375/1440 px des nouvelles pages.
- Prochaine action : feu vert de Rad → commit, push, PR vers `preview` → CI → test sur preview.mydalil.com.
- À faire hors code : variables Vercel (`DALIL_MCP_KEYS`, `OAUTH_SECRET`, `REMOTE_SIGNING_SECRET`, `TELEGRAM_GROUP_ID`, `OPENAI_API_KEY`, WhatsApp), rebrancher le webhook Telegram (`/api/telegram/setup`) pour les boutons, lier un groupe au canal, domaine `mcp.mydalil.com`, compte WhatsApp Business vérifié par Meta, soumission aux répertoires ChatGPT et Claude.

## Mise à jour — 15 novembre 2026 : domaines et arborescence

- Branche `agent/domaines-arborescence`, créée depuis `preview`.
- Origine canonique unique : `https://www.mydalil.com`. Le domaine racine et l'alias technique principal redirigent en 308 vers `www` ; `preview.mydalil.com` reste protégé et non indexable.
- L'ancien prototype est passé en accès propriétaire uniquement ; son ancienne adresse technique renvoie désormais 401.
- Toutes les pages App Router sont classées dans `src/platform/siteRoutes.ts` ; le test de registre couvre 46 routes dédiées et les exclusions robots/sitemap.
- Alias de connexion et de compte normalisés dans `src/platform/routes.ts`, avec variantes françaises, anglaises et arabes.
- Vérifié localement : `pnpm check` réussi ; 222 tests unitaires réussis. La compilation Next.js et TypeScript réussit avec un secret local, puis le build s'arrête seulement faute de PostgreSQL local sur `localhost:5432`.
- Livraison : PR vers `preview`, puis build et parcours déployés à vérifier avant toute promotion vers `main`.

## Mise à jour — 14 novembre 2026 (soir) : écoles et photos des lieux publics

- PR #31 `agent/guides-annuaire-ecoles` → `preview` : les guides liés à une rubrique de l’annuaire montrent ses catégories non vides et 6 adresses. Cause corrigée : « École & famille » (Vie pratique) ne menait à aucune école. `pnpm check` OK ; build/e2e laissés à la CI.
- PR #32 (brouillon) `agent/photos-lieux-publics` → `preview` : collecte `scripts/import/fetch-place-photos.mjs` (workflow « Photos libres des lieux publics », lancé au push) puis migration différée `20261114_230000_photos_lieux_publics`.
- Sources : Wikidata, OpenStreetMap (wikimedia_commons), Commons géographique avec contrôle du nom. Pas de réseaux sociaux (conditions de Meta, droit d’auteur, décision annuaire du 2026-10-08).
- Prochaine action : attendre la fin du workflow (commit de `src/modules/annuaire/data/place-photos.json`), relire le volume trouvé, passer la PR #32 en prête, CI, test sur preview.
- Limite connue : les sources libres couvrent peu les écoles et mosquées de quartier. Couverture complète : Mapillary (compte à créer) ou Google Places (payant) — décision de Rad attendue.

## Mise à jour — 14 novembre 2026

- `MyDalil/webapp` reste inchangé comme dépôt canonique et reste sur GitHub Free.
- La règle racine impose désormais une branche dédiée à chaque agent, une pull request vers `preview` et aucune écriture directe sur `preview` ou `main`.
- Aucun code produit, secret, service cloud ni déploiement n'est modifié par ce lot.

- Chantier : rangement du dépôt et continuité entre outils de développement.
- Référence applicative avant ce changement documentaire : `preview`, `f9f538db902d9f8cdcabec247fa36b6cae9cdb60`.
- Documentation de travail : `AGENTS.md`, instructions et journaux des modules concernés.
- Ce lot modifie uniquement la documentation ; aucun skill ni réglage de permissions n’est ajouté.
- Relire les contrôles et les déploiements sur la révision courante avant toute livraison.
- Prochaine action : vérifier la branche, le diff et la dernière décision du module avant de poursuivre la tâche confiée.
- Aucun changement applicatif, migration ou lancement n’est attesté par ce rangement.

## Cockpit /admin — 14 novembre 2026 (lots 1 à 5)

- Branches empilées, chacune avec sa PR vers `preview` : lot 1 `agent/cockpit-lot1` (#19), lot 2 `agent/cockpit-lot2` (#20), lot 3 `agent/cockpit-lot3` (#21), lot 4 `agent/cockpit-lot4` (#22), lot 5 `agent/cockpit-lot5`. Aucune fusion faite : feu vert de Rad requis.
- Déploiements Vercel Preview des lots 3 et 4 : réussis après le correctif `.vercelignore` (`!company/**/*.md`).
- Lot 5 (écrans des agents) : `/admin/cockpit/{agents,taches,validation,activite,conversations,memoire,connecteurs}` dans `src/modules/pilotage/admin/views/`, enregistrés dans `payload.config.ts`, rôles dans `admin/data.ts` (`VIEW_ROLES`), textes FR/AR/EN dans `admin/i18n.ts`.
- Vérifié en local sur le lot 5 : `pnpm check` OK, `pnpm lint` 0 erreur, `pnpm test` 163 réussis, `pnpm build` OK, e2e complets 139 réussis (`TELEGRAM_WEBHOOK_SECRET=ci-telegram-secret DALIL_TEST_LLM=1`, après `pnpm search:index`).
- Non vérifié : parcours réel sur preview.mydalil.com (protégé par la connexion Vercel).
- À fournir par Rad dans Vercel : clés ANTHROPIC/OPENAI, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` ; dans /admin : budget mensuel des agents, `telegramId` des comptes, `telegramChannelId`.
- Lot 5 : CI entièrement verte et déploiement Vercel Preview réussi (PR #23).
- Lot 6 `agent/cockpit-lot6` (Médiathèque) : glisser-déposer, 4 formats WebP (`sharp` ajouté), point focal (recadrage vérifié), descriptions FR/AR/EN, doublons par SHA-256, utilisation et remplacement partout, migration `20261114_150104_cockpit_mediatheque` (ajout de colonnes seulement).
- Vérifié en local sur le lot 6 : `pnpm check` OK, lint 0 erreur, `pnpm test` 171 réussis, build OK, e2e complets 151 réussis.
- Non vérifié : recadrage du point focal avec Vercel Blob (vérifié sur disque local seulement) ; les descriptions AR/EN ne sont pas encore lues par le site public (lot 10, Traductions).
- Lot 6 : CI entièrement verte et déploiement Vercel Preview réussi (PR #24).
- Lot 7 `agent/cockpit-lot7` (Historique et corbeille) : `/admin/cockpit/historique`, corbeille 30 jours sur les adresses (`trash: true`, migration `20261114_152745_cockpit_corbeille`, ajout de colonnes), purge quotidienne, SQL brut de l’annuaire filtré sur `deleted_at`, index de recherche mis à jour.
- Vérifié en local sur le lot 7 : corbeille → page 404 et hors index ; restauration → retour ; purge 31 j supprimée, 29 j gardée ; restaurer une version crée un brouillon sans toucher la version publiée ; 173 unitaires, 156 parcours réussis.
- Limite : la corbeille couvre les adresses seulement ; les autres collections suppriment toujours définitivement (administrateur seul).
- Lot 7 : CI d’abord en échec (tests e2e fragiles en parallèle, pas le code) ; correctif `fc3ae6d` poussé sur la branche du lot 7.
- Lot 8 `agent/cockpit-lot8` (Boîte unique) : `/admin/cockpit/boite`, emails reçus → demandes « email » (webhook prêt, DNS non touché), réponses avec fil, réponses préparées, note interne ; migration `20261114_154423_boite_unique` (valeur d’énumération + colonnes).
- Vérifié en local sur le lot 8 : enregistrement idempotent, anti-boucle ; 180 unitaires, 164 parcours réussis.
- Non vérifié : réception réelle d’un email (exige Resend Inbound + MX ou redirection Gandi, décision de Rad).
- Lot 8 : CI entièrement verte, déploiement Vercel réussi (PR #26). Lot 7 : la CI a échoué sur des tests instables en parallèle (tests différents à chaque passage, lot 8 au-dessus vert) ; job relancé.
- Lot 9 `agent/cockpit-lot9` (Communauté) : `/admin/cockpit/{moderation,annonces,pros,membres}`, score anti-arnaque `src/modules/annonces/risk.ts` (testé), badges Modération et Professionnels. Aucune migration.
- Vérifié en local sur le lot 9 : 187 unitaires, 177 parcours réussis.
- Lot 10 découpé : 10a Système `agent/cockpit-lot10a` (`/admin/cockpit/{ia,sante,securite}`), aucune migration ; 187 unitaires, 185 parcours réussis en local.
- Lots 7 et 9 : CI entièrement verte (après relance du lot 7).
- Lot 10b `agent/cockpit-lot10b` : `/admin/cockpit/{analytics,newsletter,finances,seo,couverture,traductions,recherches}` ; table `search_misses` (migration `20261114_170000_recherches_sans_resultat`, création de table seulement) ; 191 unitaires, 205 parcours réussis en local.
- Non livré : « Éditeur du site » (périmètre à définir avec Rad).
- Lot 11 `agent/cockpit-lot11` : accessibilité (axe-core, 25 écrans, clair et sombre, 0 défaut) ; revue indépendante : 18 défauts (5 élevés), tous corrigés ; tests ajoutés (tâche du CEO, test à froid refusé pendant l’arrêt, GET protégé). Local : 191 unitaires, 209 parcours réussis.
- 14 novembre 2026, soir : PR #19 à #30 fusionnées dans `preview` (feu vert de Rad), dernier commit `8b5fc9c`. Sur `preview` : « Frontières, types et tests unitaires », « Build et parcours essentiels », « Vercel » et « Parcours sur le déploiement » réussis.
- Avant la fusion, la CI du lot 11 a révélé une course dans Payload (deux connexions simultanées au même compte effacent une session) : tests sécurisés par `e2e/session.ts` ; défaut d’accessibilité du kanban vide corrigé. Reproduit et vérifié sur base neuve (209 parcours réussis).
- Non vérifié à l’œil : preview.mydalil.com exige une connexion Vercel puis un compte /admin.
- Prochaine action : promotion `preview` → `main` après feu vert explicite de Rad (migrations additives seulement : colonnes, tables, valeur d’énumération ; données différées `agents_equipe_icm`).
- Décisions attendues de Rad : clés ANTHROPIC/OPENAI et budget mensuel des agents ; bot Telegram (jeton, secret, identifiants) ; réception des emails (sous-domaine ou redirection Gandi) ; suspension de membre ; périmètre de l’« Éditeur du site » ; double authentification de l’équipe.

## Production — 15 novembre 2026

- `preview` promu en production (PR #34, feu vert de Rad) : `main` = `a509c94`, déploiement Vercel et « Parcours sur le déploiement » réussis.
- Panne ancienne trouvée et corrigée : `CRON_SECRET` absent en production, donc aucune tâche quotidienne n’avait jamais tourné (sauvegardes, rappels, expirations, index). Variable ajoutée (Production, Secret), production redéployée, passe lancée depuis Vercel › Cron Jobs. `/api/sante` : `taches.ok: true`, première sauvegarde `2026-11-15T00:01:42Z`. Issue #17 fermée.
- Accès : le compte Vercel `tablenow101` est membre de l’équipe `soualjawab1-6994` (projet `mydalil`) ; le connecteur Vercel de Claude lit les déploiements et journaux, mais Vercel lui refuse les variables de production (une valeur secrète se saisit par un humain).
- Observation non corrigée : chaque bouton « favori » appelle `GET /api/favorites` séparément (N requêtes par page de liste) ; pas d’erreur, coût inutile.

## Préparation du lancement — 15 novembre 2026

- Audit : projet Claude `claude/audit-2026-11-15-lancement.md` (coût par visite, données, finition).
- Branche `agent/optimisation-cout` : coût par visite (voir `src/platform/DECISIONS.md`), page d’erreur, `/test` retirée, fiches au nom provisoire hors des listes. Local, base neuve : check OK, lint 0 erreur, 191 unitaires, 213 parcours réussis ; liste 250 → 30 requêtes.
- À vérifier après déploiement : en-tête `x-vercel-cache` des listes `/services`, `/praticiens`, `/annonces` (cache CDN de 2 min).
- Reste avant lancement : lieux officiels (complétude, contacts, villes en français), photos, finition visuelle page par page, revue du cockpit avec Rad, CSS (365 Ko chargés partout).

## 2026-11-15 — Lancement, données (branche `agent/lancement-donnees`)
- Fait : migration différée des villes en français (`src/modules/annuaire/cityName.ts` + test). Base de test : 2 140 → 292 villes en arabe. `pnpm check` et `pnpm test` (194) réussis. Build et parcours : laissés à la CI.
- Non fait : contacts manquants (22 404 fiches), photos (choix A/B de Rad en attente), revue visuelle 375/1440, revue du cockpit avec Rad.
- En attente : accord explicite de Rad pour promouvoir `preview` vers `main` (lot coût `4d89d02`).

## 2026-11-15 — Rubriques rangées (branche `agent/rubriques-rangees`)
- Production : `main` = `0bb38c2` (lot coût + villes en français), vérifié par `/api/sante`.
- Fait sur cette branche : `CategoryTiles` (villes en raccourci + sous-catégories en cases) sur les pages de rubrique et de catégorie ; écoles rangées par niveau (`schoolCategory.ts`, migration différée `20261115_120000_ecoles_par_niveau`) ; diaporama d’accueil sans bureau officiel.
- Vérifié en local : `pnpm check`, `pnpm test` (197), `pnpm build`, page Collèges vue à 375 px et 1440 px. Parcours Playwright : laissés à la CI.
- Reste : cases de catégories vides non masquées ; mêmes rangements à faire pour les autres rubriques ; PR #31, #32 (conflit), #35 à reprendre ; photos ; contrôle de rendez-vous, annonces, services.

## 2026-11-15 — Santé, liste unique (branche `agent/sante-liste-unique`)
- `preview` contient #40 (rubriques rangées, écoles par niveau, titre d’accueil). Production inchangée : `main` = `0bb38c2`.
- Fait ici : page `/praticiens` en une seule liste ; lien d’inscription sur les fiches « Médecins ».
- Vérifié en local : check, build ; parcours des 13 rubriques en 375 px — 75 pages de catégorie, 13 fiches, 13 pages de ville : toutes à 200, au moins une fiche, aucune erreur de script.
- Reste : autres fourre-tout (Administrations, Services automobiles, Médecins sans spécialité) ; accueil à raccourcir (maquette d’abord) ; trois entrées du menu ; PR #31, #32, #35 ; promotion vers `main` après accord de Rad.

## 2026-11-15 — Rangement, suite (branche `agent/rangement-suite`)
- Contient : fourre-tout rangés (`categoryRules.ts`, migration `20261115_150000_fourre_tout_ranges`) ; quatre entrées au menu Vie pratique ; fusion des branches #31 (guides), #35 (photo d’illustration), #32 (photos libres et coordonnées, import corrigé, 13 images retirées).
- Base de test après migrations : 470 institutions créées, 204 fiches avec photo libre, 232 fiches complétées ; Dentistes 890.
- Parcours faits à la main en local, membre de test connecté : prise de rendez-vous confirmée (`/api/rdv` 201). Formulaire d’annonce, page prestataire et premier écran de l’espace pro affichés, mais envoi non vérifié.
- Constat : aucun test automatique ne couvre réservation, dépôt d’annonce, demande de service, inscription d’un pro. À écrire, avec un membre de test.
- Constat : en production, `/services/*` montre des prestataires « Exemple — … ». Décision de Rad attendue.
- Production inchangée : `main` = `0bb38c2`.

## 2026-11-15 — Production `8daf941`, puis accueil court (branche `agent/accueil-court`)
- Production : `main` = `8daf941` (13 h 27 UTC), vérifiée sur www.mydalil.com : rubriques rangées, Santé en liste unique, fourre-tout rangés, 471 institutions importées, photos libres, plus de prestataire d’exemple.
- Sur cette branche, pour `preview` seulement : accueil en six blocs (10 400 → 5 658 px à 1440 px) ; diaporama sans lieu de santé ; annonces d’exemple masquées en production ; remplacement annuaire pour déménagement et cours ; `e2e/membre.spec.ts` couvre rendez-vous, dépôt d’annonce, demande de service, fiche de prestataire (8 réussis en local).
- Blocs retirés de l’accueil : Santé, À domicile, Vie musulmane, destination en parallaxe, Papiers, Repères, Installation. Code mort laissé dans `HomeView.tsx` (variables `musulmane`, `dest`) : à nettoyer si Rad valide.
- Reste : promotion vers `main` après accord de Rad ; relecture une à une des photos libres ; ménage et aide à domicile sans professionnel à montrer.

## 2026-11-15 (soir) — Fiches et carte (branche `agent/fiches-et-carte`)
- Demandes de Rad : bloc Sahara remis sur l’accueil ; repère sur la carte d’une fiche ; fiches d’exemple de retour en production (prestataires, annonces) ; médecins de l’annuaire au format de fiche riche sur `/praticiens` ; états vides qui invitent à s’inscrire.
- Vérifié en local : check, build, 90 parcours (dont `membre`), repère présent sur une fiche (`.maplibregl-marker`). Fond de carte non vérifiable en local (tuiles bloquées) : à voir sur preview.
- Production inchangée : `main` = `8daf941` (les prestataires d’exemple y sont encore masqués jusqu’à la prochaine promotion).

## 2026-11-16 — Lot fiches et carte (branche `agent/fiches-et-carte`, PR #46)
- Contenu : repère et caméra de la carte (`DirectoryMap`), bloc Sahara remis, fiches d’exemple de retour en production (sans avis ni missions affichés), médecins de l’annuaire au format de fiche (« Sur appel »), logo officiel (`Places.logo` + taille média `logo`, migrations `20261116_085202_place_logo` et `20261116_090342_media_logo_size`, ajouts seulement), contrôle de coût recentré.
- Relu par Fable (advisor) ; ses 7 remarques traitées.
- Local : check, 201 tests, build, 88 parcours dont le repère de carte ; 375 px et 1440 px sans débordement. Le parcours « service » d’un membre échoue en local seulement (créneaux déjà pris par des essais précédents sur la même base) ; il passe sur base neuve en CI.
- Méthode de travail (Rad, 2026-11-16) : Opus exécute ; Fable donne son avis quand le lot le justifie, puis Opus applique.

## 2026-11-16 — Branche agent/fiches-et-carte
- Fait : fond de carte réparé (worker MapLibre copié au build), repère = itinéraire, pages guide au standard validé, étoiles ✦ remplacées par des pictogrammes.
- Vérifié en local : check, 229 tests unitaires, build, 224 parcours Playwright (36 ignorés).
- Prochaine action : vérifier sur preview que le fond de carte se dessine ; questions à Rad sur Services et Santé avant toute maquette.

## Mise en production — 19 nov. 2026 (soir)
- Avis Fable avant promotion : GO sous conditions. Levées dans `agent/beta-finitions` :
  - point de restauration `sauvegardes.places_noms_20261119` (migration 20261119_185900, avant la réécriture différée des noms) ; requête de restauration dans le fichier de migration ;
  - sigles gardés en majuscules dans `tidyCase` (ENSV, CNFPH, INPED, C.F.P.A…). Sur la base de preview, les sigles déjà abîmés restent à corriger ; la production est réécrite avec la règle corrigée.
- Cockpit et agents éteints en production (choix de Rad : « garder uniquement ce qui maintient le site »). Les rallumer : `DALIL_PLUGINS=cockpit,communication` (ou `agents,cockpit,communication`) dans Vercel Production.
- Contrôle /admin/controle : plus de fausse alerte sur preview ; bouton Telegram sans JSON brut.
- À surveiller : collection `translations` lisible par tous (traductions d'une fiche dépubliée), route /api/kit non relue, première tâche planifiée et sauvegarde en production, /api/sante.

## 2026-11-19 (soir) — Interrupteurs de rubriques (branche `agent/interrupteurs`, non commité)
- Demande de Rad : couper ou rallumer chaque rubrique et chaque catégorie en un clic dans /admin ; une partie coupée affiche « revient sous peu ».
- Code : `src/platform/controls/sections.ts` (clés, arbre, filtres, testé), `offSections.ts` (lecture en cache `controls`), champs `offSections`/`offMessage` du global `controls`, action `basculer_section`, route `/api/rubriques`, vue `/admin/rubriques` (`RubriquesView` + `RubriquesSwitches`), lien équipe et case « Rubriques coupées » ; pages publiques enveloppées par `withSectionGate` (`src/platform/ui/SectionGate.tsx`, bloc `ComingSoon`) ; fiches (`placeGate`) ; filtres recherche (`searchEverything`, `suggest`), actions annuaire, plan du site.
- Migration additive `20261119_200525_offsections_rubriques` (2 colonnes sur `controls`), générée par `payload migrate:create` à partir de l’instantané de la migration précédente (aucune base locale démarrée : `initdb` refusé en root) ; non appliquée en local, la CI la prouvera sur base neuve.
- Vérifié en local : `pnpm check` OK, `pnpm test` 100 fichiers / 668 tests OK, `pnpm lint` 0 erreur, `playwright test --list` OK (338 tests, dont `e2e/rubriques.spec.ts`). **Non vérifié** : build complet, e2e exécutés, rendu 375/1440 px.
- Limites : liste `/annuaire/<secteur>?category=…` (liens du menu) non coupée côté serveur pour une catégorie seule (page ISR qui ne lit pas la requête) ; la catégorie dédiée `/annuaire/<secteur>/<catégorie>` l’est. Total d’adresses de la recherche et réponses CDN de `/api/recherche` (5 min) peuvent garder un court décalage.
- Prochaine action : relecture, commit, PR vers `preview`, e2e en CI, essai sur preview.mydalil.com.

## 25/11/2026 — Connexion obligatoire pour toute action (branche agent/connexion-obligatoire)
- Règle de Rad : tout se consulte sans compte ; toute action exige un compte connecté (modèle leboncoin, Doctolib, Yoojo).
- `scripts/check-actions.mjs` (dans `check` et `vercel-build`) : une route /api qui écrit sans contrôle de session (401/403) bloque le déploiement, sauf les routes publiques déclarées avec leur raison.
- `LoginDialog` : toute action refusée (401) ouvre la fenêtre de connexion, sur tous les formulaires.
- Fermés : contributions, leads, accompagnement, candidatures, signalement d’annonce. Formulaires : `platform/ui/memberGate.ts`.
- Services : compteur réel (« N professionnels de l’annuaire · Bricolage · Électricité ») ; liste filtrée sur le métier choisi.
- Consigne de Rad : ne plus lancer la suite de tests en local ; les contrôles tournent dans la CI GitHub.

## 2026-12-04 — finitions-noyau (base de vérité, parité, fonctionnement à la demande)
- Branche `finitions-noyau` depuis preview (= main après #80).
- Neon = base de vérité : collections `pages` (68 pages) et `reference-data` (communes, contenus.routes, contenus.shell, annuaire.listings, referentiel.photos-sources) ; lecture Neon d’abord, repli sur les fichiers du code ; migrations `20261204_130000_neon_base_verite` (schéma) et `20261204_140000_import_base_verite` (données, différée, idempotente).
- Parité : actions génériques `lister_donnees`, `voir_donnee`, `modifier_donnee`, `appliquer_donnee`, `creer_donnee`, `publier_donnee`, `supprimer_donnee`, `voir_reglage`, `modifier_reglage` ; plus aucune entrée « à couvrir » dans `src/parity.ts`.
- À la demande : `surveillance.yml` supprimé ; une seule tâche planifiée (engagements datés chaque jour, sauvegarde et ménages le dimanche) ; `lancer_tache` pour traductions, photos libres, index, sauvegarde ; plus de cron du bilan.
- Vérifié en local : `pnpm check` OK, `pnpm test` 108 fichiers OK, base neuve `payload migrate` + `migrate:data` OK (68 pages, 5 référentiels), `pnpm build` OK (190 s).
- Non vérifié : e2e Playwright, build des extras, comportement sur preview.mydalil.com.

## 2026-12-16, fin de nuit — plan de correction (Claude)
- Preview : #162 (bloc A), #164 (bloc D 22–26), #165 (recherche, point 28) fusionnées, CI verte. SHA preview : 90ad0a3.
- Production : #163 (bloc A vers `main`) verte ; fusion refusée à l'agent. Action : Rad fusionne #163, puis #164/#165 le lendemain (une mise en ligne par jour).
- Point 27 (CSS par zone) non fait : changement de cascade, contrôle visuel 375/1440 px requis.
- Bloqués côté accès : pare-feu Vercel (403), lien About et suppression des branches (proxy), dépôt privé (Saïd), secret `VERCEL_AUTOMATION_BYPASS_SECRET` (Rad).
- Après mise en ligne : mesurer Neon 3 jours, puis bloc B (base et domaine vers Good Intention Labs, suppression de `soualjawab1-6994`).

## 2026-12-17 — pare-feu Vercel (plan points 2–4) (Claude, session de Rad dans le navigateur intégré)
- Point 3 : règles gérées « AI Bots » actives — AI Crawlers et AI Assistants en refus. À rouvrir au lancement (E1).
- Point 2 : règle « Aspirateur des fiches (défi, plan point 2) » en défi sur `^/(en/|ar/)?(adresses|annuaire|revendiquer)/`, sauf Googlebot, bingbot, Google-InspectionTool et en-tête `x-vercel-protection-bypass`. Placée après la règle de passage. Vérifié : un navigateur passe le contrôle en quelques secondes, fiche affichée.
- Point 4 : passage « Machines autorisées » limité à `/api/(telegram|whatsapp|resend/|paiement/(stripe|chargily)|mcp|oauth/|taches|bilan|subscribers/unsubscribe|agenda/)` + plans du site, robots, llms, .well-known, images de partage. Vérifié depuis un navigateur : /api/recherche, /api/vitrine, /api/communes, /api/preuve = 200 ; robots, sitemap, .well-known = 200.
- Règles « bot name / bot category » : réservées à l'offre Priority, non utilisées.
- PR #158 fermée (remplacée par #162). PR #167 (CSS des tableaux de bord par zone) fusionnée sur preview.
- Constat : réglage d'équipe Vercel « ajouter les auteurs de commits d'un dépôt privé comme Developers, 20 $/mois par siège » = activé. À décider avant de passer le dépôt en privé (point 16).
- Secret « Protection Bypass for Automation » : existe dans Vercel depuis le 19 nov. ; reste à le coller dans GitHub (`VERCEL_AUTOMATION_BYPASS_SECRET`), droit d'administrateur du dépôt requis.

## 2026-12-17 — point 21 (CI) et point 38 (crédit IA)
- Point 21 : la base de test de la CI n'est plus un « service » GitHub (échec immédiat si Docker Hub refuse) ; étape dédiée, même image `postgis/postgis:16-3.4`, 5 essais avec attente croissante, attente de la fin d'initialisation de PostGIS.
- Point 38 : ancienne équipe `soualjawab1-6994` — crédit IA restant 14,93 $ (expire 1 an après l'achat), prochaine facture 22,28 $ le 25 déc. 2026.

## 2026-12-17 — PR #161 reprise (parcours) sans la refonte de la coque
- Repris : connexion par code (erreurs de saisie), spécialité recherchée (sante), annonces réelles séparées des exemples, carte et itinéraire lisibles sans WebGL2, raccourci passeport, textes historiques corrigés, libellés traduits des catégories.
- Laissé de côté (règle 1, refonte visuelle sans validation de Rad) : `public.css`, `tokens.css`, en-tête, cercle d'inscription, assistant déplacé dans l'en-tête. Toujours sur la branche `fix/parcours-lancement-1212`.

## 2026-12-23 (soir) — fiche praticien à la maquette du 10 déc.
- Branche `bot/voix`. `praticiens/[slug]/page.tsx`, `sante/ui/SlotPicker.tsx`, `sante/ui/Tile.tsx`, `styles/praticien.css`, migration de données `20261223_190000_docteur_demo` (recrée la fiche d’exemple en production).
- Vérifié en local : `pnpm check`, 1 089 tests, build, 177 parcours + 18 rejoués (rendez-vous réel compris). Non vérifié en local : fond de carte (fournisseur de tuiles bloqué ici) et transcription d’une vraie voix.
- Suite, après validation de Rad sur preview : même modèle pour les fiches officielles, puis les autres catégories.

## 2026-12-23 (nuit) — un seul modèle de fiche sur tout le site
- Branche `bot/voix`. Voir `src/modules/annuaire/DECISIONS.md`. Parcours : `e2e/fiches.spec.ts`. Aucune migration.
- Suite : essai de Rad sur preview (carte qui ouvre Maps et « Appeler » sur un vrai téléphone), puis `main` avec son accord.

