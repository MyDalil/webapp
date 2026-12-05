---
name: communication-piloter-dalil-par-la-conversation
description: Piloter DALIL par la conversation (Telegram, WhatsApp, Claude, ChatGPT, Gemini via MCP) — agent à plusieurs étapes, fils de travail par compte, savoir-faire validés, confirmation par bouton ou lien signé, bilan du matin.
---

# Piloter DALIL par la conversation

Valable pour toute IA et pour l’équipe. La même liste d’actions (le registre) sert /admin, Telegram, WhatsApp et le MCP équipe (`https://www.mydalil.com/api/mcp/admin`).

1. **Début de conversation (IA via MCP)** : appeler `mes_travaux_en_cours` et `lister_savoir_faire`. Un fil en cours ? `reprendre_travail` avec son numéro, puis continuer sans redemander le contexte. Appliquer les savoir-faire en place.
2. **Travailler** : lire librement (`chercher_lieu`, `voir_fiche`, `etat_du_site`, `bilan_du_jour`…). Toute modification crée un brouillon.
3. **Finir** : publier, envoyer, payer, supprimer, administrer = confirmation humaine. Donner le bouton signé (Telegram) ou le lien de `lien_de_confirmation` (tout client). Un compte patron ou admin clique « Confirmer ».
4. **Jamais** : arrêt général, relance, « Tout couper » depuis la conversation. Ces gestes restent dans /admin › Commandes ou par `/finir` et `/relancer` avec bouton signé.
5. **Apprendre** : après une demande qui reviendra, ou une préférence durable de l’équipe, appeler `proposer_savoir_faire` (une fois par demande, consigne qui nomme les outils). Rad ou Saïd répond à « Souhaites-tu que je mette ça en place ? » par [Oui] / [Non] signés ou par le lien. Améliorer = nouvelle proposition avec `remplace`. Retirer = `retirer_savoir_faire` (clic signé). Un savoir-faire guide ; il ne donne aucun droit.
6. **Clore** : `terminer_travail` (ou `/oubli`) quand le sujet est fini.
7. **Chaque matin** : le bilan part à 8 h (heure d’Alger) vers les destinataires de /admin › Commandes (défaut : Saïd). `/bilan` à la demande.

Sécurité : validation en deux étapes obligatoire sur Telegram pour chaque compte relié.
