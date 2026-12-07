# Pilotage

Département responsable : **CEO Office & Strategy**. Lire aussi `AGENTS.md` à la racine (règles communes).

## Rôle
La vue de direction : chiffres clés, travail en attente, dépenses, IA, et conseils proposés par le bot.

## Contenu du module
- `tableau.ts` — `gatherChiffres` (contenu, audience 7 j, membres, abonnés, travail en attente, dépenses du mois, IA du mois, dernière campagne, recherches sans résultat ; chaque chiffre protégé, « à vérifier » en cas d’échec), action `tableau_de_bord` (Telegram, IA par MCP, barre de /admin).
- `semaine.ts` + `semaineText.ts` (testé) — rapport de la semaine : « Qu’est-ce qui s’est passé sur notre site ? » (action `rapport_de_la_semaine`, commande `/semaine`) ; 7 jours comparés aux 7 précédents (vues et contacts des fiches, fiches les plus vues, recherches sans résultat, inscriptions, messages, signalements, rendez-vous, annonces, erreurs, IA), puis « À faire ». Envoyé la nuit du dimanche (tâche `rapport-semaine`, Telegram + email) **seulement si la semaine a eu de l’activité**.
- `conseils.ts` (testé) — règles simples, sans IA : 6 conseils au plus, classés par priorité ; chacun porte la demande à faire au bot.
- `admin/TableauDeBord.tsx` — chiffres clés et conseils en tête du tableau de bord /admin (sous « À faire aujourd’hui ») ; `admin/Demander.tsx` remplit la barre de conversation.
- `admin/Brand.tsx` (logo DALIL) et `admin/admin.scss` (jetons clair/sombre de /admin, maquette validée le 14 nov. 2026).

## Dépend de
`@/modules/recherche` (recherches sans résultat), `@/platform/finance`, `@/platform/ai`. Lit les autres collections par comptage, n’en modifie aucune.

## Règles propres
- Le pilotage observe et conseille ; il n’écrit pas dans les données métier. Un conseil devient une demande au bot ; l’IA prépare, l’équipe confirme.
- Pas de nouveau style : cases `ae-*` de l’accueil de l’équipe (`platform/shell/admin/styles.ts`).

## Accès
Neon en lecture.

Décisions et erreurs à ne pas refaire : `DECISIONS.md`.
