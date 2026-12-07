# Communication

Département responsable : **Growth & Brand**. Lire aussi `AGENTS.md` à la racine (règles communes).

## Rôle
Newsletter et campagnes : inscription, confirmation, bienvenue, envois, désinscription.

## Contenu du module
- Collection `subscribers` : double confirmation (CNIL), jetons de confirmation et de désinscription.
- Collection `campaigns` : envoi test à l’équipe, et à 5 adresses au choix (`adressesTest`, test d’arrivée hors spam ; hors équipe : clic signé d’un administrateur, code `y`, 20 par jour), puis envoi unique à la cible (abonnés confirmés ; filtres facultatifs : formulaire d’origine, inscrits depuis N jours), lots de 100, en-têtes List-Unsubscribe, chaque email suivi (`campagne-<id>-…` dans email-deliveries).
- `marketing.ts` (5 déc. 2026) : `programmer_campagne` (l’IA prépare, « À valider »), `valider_campagne` (clic signé ; due dans les 24 h : envoyée tout de suite, remise par Resend à l’heure choisie ; sinon tâche quotidienne `campagnes-programmees`), `annuler_campagne`, `calendrier_marketing` (newsletters et canal Telegram), `resultats_campagne` (délivrés, ouverts, cliqués, rebonds, plaintes, désinscriptions).
- Collection `rappels` (5 déc. 2026) : rappels de l’équipe, programmés par `programmer_rappel` (bot, IA, /admin), envoyés sur Telegram à l’équipe par la tâche quotidienne `rappels-equipe` (2 h UTC), sans réveil supplémentaire.
- Collection `telegram-posts` : publications du canal DALIL (7 900 abonnés). Brouillons par l’équipe et les agents ; programmer, publier, retirer : patrons (propriétaires) seulement (contrôle serveur).
- Routes `/api/subscribers`, `/confirm`, `/unsubscribe` (RFC 8058) ; pages /newsletter/confirmation et /newsletter/desinscription.
- `ui/NewsletterForm`.
- `remote/` — télécommande commune (Telegram, WhatsApp) : `parse.ts` (commandes, choix d’action, formats, testé), `core.ts` (identification équipe/visiteur, actions du registre injectées par la route, brouillon + boutons signés, vocal, photo, contribution, testé), `understand.ts` (repli : langage naturel → une action, Claude Haiku, usage IA « channel »), voix par `@/platform/ai/transcribe` (passerelle Vercel, Whisper, sans clé OpenAI), `visitor.ts` + `visitorText.ts` (bot public fermé sans IA : menu, parcours Chercher et Inscrire, FR/EN/AR, testé), `validate.ts` (wilaya, nom, activité, téléphone, testé), `sessions.ts` (état des parcours, collection `bot-sessions`), `finalize.ts` (`finalizeLink`, `verifyFinalizeToken` : lien signé /finaliser, testé). Aucune logique métier : tout passe par les actions du registre.
- `remote/agent.ts` — agent conversationnel de l’équipe (4 déc. 2026) : jusqu’à 6 étapes par message, protocole JSON texte indépendant du fournisseur, niveaux de risque (lire libre, modifier = brouillon, publier/envoyer = bouton ou lien signé, arrêt général hors de portée), mémoire = fil de travail du compte (`@/platform/threads`) + savoir-faire validés (`@/platform/savoir`, 5 déc. 2026 : chargés avant chaque réponse, proposés par « Souhaites-tu que je mette ça en place ? » avec [Oui] [Non] signés, `askSavoir`). `core.ts` : `askConfirm` (bouton + lien signé), `applySigned` (même exécution pour boutons et `/api/confirmer`), `reportFollowUp` (réponse au signaleur après publication). Commandes `/signalement`, `/reponse`, `/bilan`, `/travaux`, `/oubli`. Modèle par tour : Haiku, ou modèle fort si la demande est complexe (`/fort` pour le forcer), Haiku seul au plafond IA.
- Continuité (7 déc. 2026) — conversation Telegram du compte = fil visible partout : tours /admin et MCP, échanges WhatsApp de l’équipe et écritures MCP directes y sont recopiés (`mirrorToOwner`) ; une IA externe note son échange par `noter_au_fil`.
- `converse` (5 déc. 2026) — même tour d’orchestrateur pour les portes web : barre de /admin (`/api/equipe/conversation`, écrit et dictée) et action MCP `parler_a_dalil` ; brouillons forcés (`agent: true`) ; boutons signés rendus en liens `/api/confirmer` (clic sur place dans /admin).
- `telegram/` — `bot.ts` (adaptateur Telegram : privé, groupe lié au canal en lecture seule, boutons), `channel.ts` (publication sur le canal décidée par un patron, retrait, échéances).
- `whatsapp/` — `signature.ts` (signature Meta, vérification GET, testé), `webhook.ts` (adaptateur WhatsApp Cloud API : messages, médias, boutons « reply »).
- Routes `/api/telegram` (webhook signé `TELEGRAM_WEBHOOK_SECRET`), `/api/telegram/setup` (admin), `/api/whatsapp` (Meta, signé `WHATSAPP_APP_SECRET`). Mise en place : `docs/canaux.md`.

## Dépend de
`platform/mail`, `platform/http`.

## Événements
Inscription → email de confirmation ; confirmation → bienvenue ; campagne « Envoyer » → envoi groupé.

## Règles propres
- Jamais d’envoi à une adresse non confirmée ou désinscrite.
- Quota Resend gratuit : 3 000 emails/mois, 100/jour.
- Un envoi part une seule fois (garde `sentAt`).

## Accès
Resend. Telegram (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_GROUP_ID`, `TELEGRAM_BOT_USERNAME`). WhatsApp (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`). Boutons signés `REMOTE_SIGNING_SECRET` (sinon `PAYLOAD_SECRET`). Vocal : passerelle IA Vercel (OIDC), modèle `TRANSCRIBE_MODEL`. Ouvertures et clics : suivi activé dans Resend + `RESEND_WEBHOOK_SECRET`.

## Skills
- `skills/piloter-dalil-par-la-conversation` — Piloter DALIL par Telegram, WhatsApp ou une IA (MCP) : fils de travail, confirmation signée, bilan du matin.
- `skills/envoyer-une-newsletter` — Préparer, tester et envoyer une newsletter DALIL depuis /admin.

## Prochaines étapes
- Ciblage par langue ou par wilaya : champs à ajouter aux abonnés (décision de Rad).

Décisions et erreurs à ne pas refaire : `DECISIONS.md`.
