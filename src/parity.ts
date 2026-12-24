/**
 * Parité admin ↔ conversation (4 déc. 2026, règle de Rad) : toute fonction de /admin doit exister comme action du
 * registre, pour être pilotable par Telegram, WhatsApp et toute IA (MCP). Chaque collection et chaque réglage global
 * figure ici : soit les actions qui le couvrent, soit une exception motivée. `src/parity.test.ts` échoue si une
 * collection nouvelle n'a pas de décision, ou si une action citée n'existe pas.
 * Les exceptions « à couvrir » sont des écarts connus, à résorber : elles restent visibles ici.
 */
export type Parity = { actions: string[] } | { exception: string } | { aCouvrir: string }

const JOURNAL = 'Journal technique écrit par le serveur ; lecture résumée par etat_du_site et bilan_du_jour.'
const PRIVE = 'Données privées de membres : jamais pilotées à distance.'
const PAYLOAD = 'Table interne de Payload.'

export const PARITY: Record<string, Parity> = {
  places: { actions: ['chercher_lieu', 'chercher_ecole', 'voir_fiche', 'creer_brouillon_lieu', 'modifier_brouillon', 'publier_fiche', 'rejeter_fiche', 'importer_csv', 'changer_image', 'lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  signalements: { actions: ['traiter_signalement', 'modifier_signalement', 'envoyer_reponse_signalement'] },
  practitioners: { actions: ['chercher_praticien', 'voir_praticien', 'publier_fiche', 'rejeter_fiche', 'changer_image', 'lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  appointments: { actions: ['creneaux_praticien'] },
  providers: { actions: ['chercher_prestataire', 'voir_prestataire', 'publier_fiche', 'rejeter_fiche', 'changer_image', 'lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  classifieds: { actions: ['chercher_annonce', 'voir_annonce', 'publier_fiche', 'rejeter_fiche', 'changer_image', 'lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  procedures: { actions: ['chercher_demarche', 'voir_demarche', 'publier_fiche', 'lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  representations: { actions: ['chercher_consulat', 'publier_fiche', 'lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  translations: { actions: ['traduire'] },
  sponsorships: { actions: ['demandes_sponsoring', 'activer_sponsoring', 'refuser_sponsoring'] },
  payments: { actions: ['paiements_en_attente', 'valider_paiement'] },
  subscriptions: { actions: ['activer_abonnement', 'refuser_abonnement'] },
  claims: { actions: ['decider_revendication'] },
  'metrics-daily': { actions: ['rapport_visibilite'] },
  media: { actions: ['texte_alternatif', 'changer_image', 'lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  campaigns: { actions: ['preparer_newsletter', 'tester_newsletter', 'envoyer_newsletter', 'programmer_campagne', 'valider_campagne', 'annuler_campagne', 'calendrier_marketing', 'resultats_campagne'] },
  'telegram-posts': { actions: ['publier_canal'] },
  rappels: { actions: ['programmer_rappel', 'lister_rappels', 'annuler_rappel'] },
  depenses: { actions: ['noter_depense', 'valider_depense', 'arreter_depense', 'lister_depenses', 'rapport_financier', 'importer_couts'] },
  'demandes-dev': { actions: ['proposer_developpement', 'lancer_developpement', 'reserver_ticket_dev', 'demandes_developpement', 'prendre_demande_dev', 'signaler_blocage_dev', 'reprendre_demande_dev', 'livrer_demande_dev', 'suivre_livraisons_dev'] },
  'savoir-faire': { actions: ['proposer_savoir_faire', 'valider_savoir_faire', 'refuser_savoir_faire', 'retirer_savoir_faire', 'lister_savoir_faire'] },
  'work-threads': { actions: ['mes_travaux_en_cours', 'voir_travail', 'reprendre_travail', 'terminer_travail', 'lien_de_confirmation', 'noter_au_fil'] },
  'error-logs': { actions: ['etat_du_site', 'controle_securite'] },
  'task-runs': { exception: JOURNAL },
  'ai-usage': { exception: JOURNAL },
  'email-deliveries': { exception: JOURNAL },
  'audit-log': { exception: JOURNAL },
  'bot-sessions': { exception: 'État des parcours du bot visiteur, géré par le bot lui-même.' },
  'visitor-sessions': { exception: PRIVE },
  members: { exception: PRIVE },
  'mission-messages': { exception: PRIVE },
  'classified-messages': { exception: PRIVE },
  'fiche-messages': { exception: PRIVE },
  'claim-documents': { exception: 'Pièces justificatives : examen humain dans /admin, décision par decider_revendication.' },
  'provider-documents': { exception: 'Pièces justificatives : examen humain dans /admin.' },
  'contribution-photos': { exception: 'Photos à contrôler visuellement dans /admin.' },
  // 7 déc. 2026, décision de Rad : comptes créés, modifiés, retirés par la conversation, administrateurs seulement, après clic signé.
  users: { actions: ['lister_comptes_equipe', 'creer_compte_equipe', 'modifier_compte_equipe', 'retirer_compte_equipe'] },
  confirmations: { exception: 'Journal technique des demandes gardées : écrit par le bot, exécuté par le clic signé d’un administrateur.' },
  subscribers: { exception: 'Abonnés newsletter : double confirmation CNIL, aucune écriture à distance.' },
  events: { actions: ['lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  missions: { actions: ['lister_donnees', 'voir_donnee', 'appliquer_donnee', 'creer_donnee', 'supprimer_donnee'] },
  'provider-reviews': { actions: ['lister_donnees', 'voir_donnee', 'appliquer_donnee', 'creer_donnee', 'supprimer_donnee'] },
  packs: { actions: ['lister_donnees', 'voir_donnee', 'appliquer_donnee', 'creer_donnee', 'supprimer_donnee'] },
  'demandes-accompagnement': { actions: ['lister_donnees', 'voir_donnee', 'appliquer_donnee', 'creer_donnee', 'supprimer_donnee'] },
  platforms: { actions: ['lister_donnees', 'voir_donnee', 'appliquer_donnee', 'creer_donnee', 'supprimer_donnee'] },
  faqs: { actions: ['lister_donnees', 'voir_donnee', 'appliquer_donnee', 'creer_donnee', 'supprimer_donnee'] },
  moments: { actions: ['lister_donnees', 'voir_donnee', 'appliquer_donnee', 'creer_donnee', 'supprimer_donnee'] },
  leads: { actions: ['lister_donnees', 'voir_donnee', 'appliquer_donnee', 'creer_donnee', 'supprimer_donnee'] },
  submissions: { actions: ['lister_donnees', 'voir_donnee', 'appliquer_donnee', 'creer_donnee', 'supprimer_donnee'] },
  pages: { actions: ['lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  'reference-data': { actions: ['lister_donnees', 'voir_donnee', 'modifier_donnee', 'appliquer_donnee', 'creer_donnee', 'publier_donnee', 'supprimer_donnee'] },
  'payload-kv': { exception: PAYLOAD },
  'payload-locked-documents': { exception: PAYLOAD },
  'payload-preferences': { exception: PAYLOAD },
  'payload-migrations': { exception: PAYLOAD },
  // Réglages globaux.
  controls: { actions: ['etat_du_site', 'arreter_le_site', 'relancer_le_site', 'basculer_section', 'bilan_du_jour'] },
  'featured-destination': { actions: ['voir_reglage', 'modifier_reglage'] },
  accompagnement: { actions: ['voir_reglage', 'modifier_reglage'] },
  pricing: { actions: ['voir_reglage', 'modifier_reglage'] },
}
