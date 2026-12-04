---
name: annuaire-traiter-un-signalement
description: Traiter un signalement d’erreur sur une fiche de l’annuaire DALIL (numéro, site, email, adresse ou nom qui n’appartient pas au lieu) — correction ciblée, publication, réponse au signaleur.
---

# Traiter un signalement d’erreur sur une fiche

Valable pour toute IA (Claude, ChatGPT, Gemini, modèle local) et pour un humain. Mêmes actions partout : Telegram, WhatsApp, MCP équipe, /admin.

1. **Recevoir** : le message est transféré tel quel au bot (ou `/signalement <texte>`), ou collé dans une IA branchée au MCP équipe.
2. **Corriger** : appeler `traiter_signalement` avec `texte` (le message entier). Ajouter si connus : `valeurErronee`, `nomFiche`, `wilaya`, `champs`, `nouvelleValeur`, `emailSignaleur`.
   - La fiche est trouvée par la valeur fautive, jamais en parcourant l’annuaire.
   - Seuls les champs fautifs changent (par défaut : suppression), en **brouillon**.
   - Plusieurs fiches portent la valeur : rappeler l’action avec `fiche: "places-N"`.
3. **Vérifier** le résumé avant → après. Rien d’autre ne doit changer.
4. **Publier** : bouton [Publier] ou lien signé `/api/confirmer` (compte patron ou admin). Jamais une IA seule.
5. **Répondre** : la réponse proposée s’affiche après publication. La copier et l’envoyer soi-même, ou cliquer « Envoyer la réponse » (envoi unique depuis salam@mydalil.com). Adresse manquante : `modifier_signalement` ou `/reponse <n°> nom@exemple.com`.
6. **Contrôler** : la valeur retirée est bloquée pour cette fiche ; aucun import ne la remet.

À ne pas faire : relire toute la base, corriger un champ non signalé, envoyer la réponse avant la publication, inventer une nouvelle valeur.
