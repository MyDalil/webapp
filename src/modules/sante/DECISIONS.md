# Décisions — Santé

Format : `- AAAA-MM-JJ — décision — raison`.

- **24 déc. 2026 — Présentation (demande de Rad)** : Liste des praticiens en lignes (plus de grande carte ni de bloc gris), adresses groupées par grande ville, tarif retiré du site, des emails, de l’espace pro et des réponses aux IA (la valeur reste en base). Remplace la carte du 5 déc. Règles : `docs/regles-ui-ux.md`.
- 2026-10-16 — modèle Doctolib complet pour les praticiens (agenda, créneaux confirmés immédiatement, rappel, annulation/déplacement) — décision de Rad ; les établissements gardent la demande simple.
- 2026-10-16 — compte obligatoire pour réserver, vérifié par email — décision de Rad.
- 2026-10-16 — visio dès le lancement, sur téléphone sans application ; fournisseur pas encore retenu — décision de Rad.
- 2026-10-16 — DALIL hors de la boucle de paiement : le patient paie le praticien ; paiement en ligne intégré plus tard via un prestataire à reversement direct — décision de Rad.
- 2026-10-16 — publication d’un praticien seulement après vérification de l’identité et du droit d’exercer — santé = données et responsabilité sensibles.
- 2026-10-16 — pas de rétro-ingénierie de services tiers : WebRTC et logiciels open source suffisent, sans risque juridique.

## 23 déc. 2026 — Mise en règle (demande de Rad)
- Praticien publié seulement avec identité **et** diplôme ou inscription à l’ordre vérifiés (`guardRight`), quel que soit l’auteur (équipe, bot, IA). Démonstration exceptée.
- Rendez-vous pour un proche : accord du proche, ou du représentant légal s’il est mineur ; date gardée (`procheConsentAt`), contrôlée par le serveur.
- Rendez-vous effacés 12 mois après leur date (tâche du dimanche `rendez-vous-anciens`).
- Aucune place payante ni mention « Partenaire » pour la santé et le droit (`platform/referentiel/conformite.ts`). Un abonnement paie un outil (agenda, photos), jamais un rang.
- Visio : reste éteinte tant que les textes d’application de la télémédecine ne sont pas confirmés.

## 2026-10-26 — Jamais de faux praticien en production (décision de Rad)
- **Décision** : aucun praticien d’exemple. Sans praticien réservable, la recherche montre de vrais établissements de santé de l’annuaire (wilaya choisie d’abord, statut « à vérifier » affiché).
- **Raison** : une personne réelle ne doit jamais pouvoir réserver chez un médecin qui n’existe pas.

## 2026-11-02 — Audit interne A11, A12, A13
- **Chevauchement** : un créneau qui touche un rendez-vous confirmé (intervalle complet) n’est plus proposé ; plages superposées fusionnées ; contrainte d’exclusion Postgres `appointments_no_overlap` (btree_gist) contre deux réservations simultanées.
- **Visio** : réservable seulement si `VIDEO_PROVIDER` désigne un fournisseur implémenté dans `platform/video.ts` (aucun aujourd’hui). Sans salle créée, la réservation est annulée et le patient prévenu.
- **Rappels** : marqués envoyés seulement si Resend les accepte, retentés à l’exécution suivante (jusqu’à 2 h avant), clé d’idempotence par rendez-vous. Le motif n’entre jamais dans la mesure d’audience.

## 2026-11-15 — Page Santé : une seule liste
- Décision (Rad) : la page `/praticiens` montre toujours les praticiens réservables en ligne, puis les médecins et établissements de l’annuaire (médecins d’abord). Plus de titre négatif « Pas encore de praticien ».
- Décision (Rad) : chaque fiche « Médecins » de l’annuaire porte le lien « Vous êtes ce praticien ? Activez la prise de rendez-vous ».
- Rappel (remplacé le 2026-11-16, voir plus bas) : le praticien de démonstration n’existait pas en production.
- Raison : jamais de vitrine vide ni de faux praticien ; chaque fiche sert à recruter le praticien.

## 2026-11-16 — Praticien d’exemple en production, visio et agenda (décision de Rad)
- **Décision (Rad)** : les premiers médecins qui visitent DALIL doivent trouver le praticien d’exemple avec tout le parcours : agenda, réservation, email, ajout à l’agenda, visio. On n’attend pas une première inscription. Remplace la règle du 2026-10-26 « jamais de faux praticien en production ».
- **Garde-fous** : badge « Exemple » partout ; bandeau sur la fiche ; mention « Démonstration » dans les emails et l’agenda ; fiche exclue du plan du site et de Google (`noindex`) ; rendez-vous d’exemple effacés après l’heure prévue (tâche `rendez-vous-demo`). Migration `20261116_150000_demo_praticien_production`, ouvert 7 j/7 de 8 h à 20 h.
- **Visio (Rad)** : LiveKit, open source (Apache 2.0) — Daily écarté car son moteur de visio n’est pas open source. Hébergé sur LiveKit Cloud (offre gratuite plafonnée, sans facturation surprise), déplaçable sur un serveur DALIL sans changer le code. Entrée par la page `/visio/[id]` : patient ou praticien du rendez-vous, connectés ; salle au nom secret ; ouverte 15 min avant, fermée 30 min après ; sans enregistrement ; salle d’exemple ouverte dès la réservation. Activation : `VIDEO_PROVIDER=livekit`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`.
- **Agenda** : fichier `.ics` joint aux emails et téléchargeable (`/api/rdv/[id]/agenda`) ; abonnement du praticien par lien secret (`/api/agenda/[id]/[jeton].ics`, jeton HMAC sans stockage) pour Google, Apple, Outlook. Synchronisation dans les deux sens : plus tard (vérification Google requise).

## 5 déc. 2026 — Liste /praticiens restaurée (erreur à ne pas refaire)
- Erreur : le commit dff97b0 du 4 déc. (« Listes santé compactes ») a réduit les cartes praticiens et établissements (photo, pastilles, « Prochaine disponibilité », « Prendre rendez-vous ») sans demande de Rad. Contraire à la règle absolue n° 1.
- Décision (Rad) : retour exact à la carte d’avant le 4 déc. Seul le cache des listes (lecture de la base 1 fois/h pour les lieux, 5 min pour les créneaux) est gardé : invisible pour les visiteurs.
- Garde-fou : test de parcours « carte complète avec prochaine disponibilité et Prendre rendez-vous » (`e2e/parcours.spec.ts`). Toute modification visuelle de la santé passe par une question à Rad avant d’écrire.

## 2026-12-11 — Motifs, consignes, liste d’attente, demandes de patients (règles Doctolib, maquettes validées par Rad)
- Motifs (`motifs` : nom + durée) choisis avant le créneau ; la durée du motif fixe celle du rendez-vous (`durationMinutes` du moteur). Consignes (`consignes`, par motif) montrées dans le rendez-vous et ajoutées à l’email de confirmation.
- « Pour » : le titulaire ou un proche (`forName`). Horaires exceptionnels (`specialHours`) : un jour « Fermé » ne propose aucun créneau.
- Liste d’attente (`waitlist`) : proposée pour un rendez-vous à 3 jours ou plus ; à l’annulation d’un rendez-vous, email aux patients en liste d’attente de ce praticien dont le rendez-vous est plus tard (choix « Liste d’attente » respecté).
- Demandes de patients (`acceptsPatientRequests`, désactivé par défaut) : seulement après un rendez-vous honoré (passé et non annulé) ; ni discussion, ni consultation (collection `fiche-messages`).
- Le rappel de la veille respecte le choix « Rappels de rendez-vous ». Téléphone du cabinet masqué sur la fiche publique dès qu’un compte pro est rattaché.
- 2026-12-11 — « Non honoré » (décision de Rad, règle Doctolib) : le praticien titulaire de l’agenda marque un rendez-vous passé et non annulé « Non honoré » (`no_show`) depuis Activité › Passés, ou revient à « Honoré » (`completed`) ; `setAttendance` (`booking.ts`, contrôle du propriétaire), règles pures `attendance.ts` (testées), route `/api/rdv/[id]/presence`. Aucun email. Le patient voit le vrai statut dans Mes rendez-vous.


## 12 décembre 2026 — Parcours de lancement

Une adresse de l’annuaire ne vaut pas un créneau. Respecter spécialité, langue et wilaya. Séparer les alternatives et ne pas proposer l’annuaire en visio. Une mention textuelle reste un indice documentaire.
- 2026-12-23 — fiche praticien : maquette « Docteur Démo » du 10 déc. codée à l’identique (carte en haut, identité posée dessus, rendez-vous en étapes, « En bref » et « Infos pratiques » à pictogrammes pleins, « Autres médecins à … ») — demande de Rad des 19 et 23 déc. Styles : `src/styles/praticien.css`. Erreur à ne pas refaire : une maquette validée le 10 déc. est restée hors du code sans être notée ici ; toute maquette validée s’écrit dans ce journal le jour même, avec ce qui manque.
- 2026-12-23 — la fiche d’exemple avait été supprimée en production le 7 déc. ; la migration `20261223_190000_docteur_demo` la recrée (Tizi Ouzou, deux motifs). Son adresse reste « Adresse d’exemple » : celle de la maquette est l’adresse d’un vrai cabinet.
