# Décisions — Messages

Format : `- AAAA-MM-JJ — décision — raison`. Ne jamais réécrire une entrée : en ajouter une nouvelle qui la remplace.

- 2026-10-06 — module créé lors de la réorganisation par métiers — chaque métier évolue indépendamment avec sa mémoire.
- 2026-10-06 — email obligatoire sur les candidatures — sans lui, aucun suivi par statut n’est possible.
- 2026-10-06 — demande simple (date, horaire, nombre de personnes) transmise au pro par email puis WhatsApp, confirmée ou refusée depuis l’espace pro ; pas de réservation en temps réel au lancement — décision de Rad.
- 2026-10-17 — photos proposées avec une contribution : stockées privées dans la base (collection « Photos proposées »), auteur certifié + licence CC BY 4.0 acceptée, consultables par l’équipe seulement (/api/equipe/photos-proposees/[id]), supprimées après 90 jours ; jusqu’ici les fichiers joints étaient perdus (seuls leurs noms étaient gardés) — décision de Rad.
- 2026-11-14 — boîte unique (lot 8 du cockpit) : les emails reçus deviennent des demandes « email ». Aucune réponse automatique et domaine mydalil.com ignoré — sinon boucle avec la redirection salam@ → boîte. Texte seul conservé (pas de HTML reçu). Pièces jointes : noms seulement, contenu dans Resend.
- 2026-11-14 — à décider par Rad : réception sur un sous-domaine (recommandé par Resend : un MX sur le domaine racine envoie tout le courrier à Resend) ou redirection Gandi vers l’adresse de réception Resend. Rien n’est changé dans le DNS.
- 2026-12-09 — emails clients dans la boîte de /admin (décision de Rad) : salam@mydalil.com renvoie aussi (Gandi) vers l’adresse de réception Resend `boite@aagalealdo.resend.app` ; webhook Resend (tous les événements email) vers `/api/resend/evenements`. Sans secret à recopier : chaque événement est relu chez Resend avec notre clé (corps jamais cru, débit limité). admin@mydalil.com (codes de sécurité des comptes) reste hors du site, renvoyé vers les boîtes de Rad et de Saïd : un site en panne ne doit jamais bloquer l’accès à ses propres comptes.
- 2026-12-09 (Rad) — chaque demande du site et chaque email reçu : alerte Telegram avec lien /admin. Plus d’email à salam@ pour une demande : salam@ renvoie vers la boîte de réception, l’alerte y revenait (filtrée comme boucle, mais inutile).
