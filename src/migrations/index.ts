import * as migration_20261005_160816_initial from './20261005_160816_initial';
import * as migration_20261006_092317_places from './20261006_092317_places';
import * as migration_20261006_092318_seed_places from './20261006_092318_seed_places';
import * as migration_20261006_102828_newsletter_confirm from './20261006_102828_newsletter_confirm';
import * as migration_20261006_104343_emails from './20261006_104343_emails';
import * as migration_20261008_070412_places_open_data from './20261008_070412_places_open_data';
import * as migration_20261008_100000_import_open_places from './20261008_100000_import_open_places';
import * as migration_20261015_230401_sante_rendez_vous from './20261015_230401_sante_rendez_vous';
import * as migration_20261015_233450_langues_demo from './20261015_233450_langues_demo';
import * as migration_20261016_120000_demo_praticien from './20261016_120000_demo_praticien';
import * as migration_20261016_173803_services_prestataires from './20261016_173803_services_prestataires';
import * as migration_20261016_180000_demo_prestataire from './20261016_180000_demo_prestataire';
import * as migration_20261016_183051_services_photos_pieces from './20261016_183051_services_photos_pieces';
import * as migration_20261016_200000_rate_limits from './20261016_200000_rate_limits';
import * as migration_20261016_221333_ia_consommation from './20261016_221333_ia_consommation';
import * as migration_20261016_234359_membres_espace from './20261016_234359_membres_espace';
import * as migration_20261017_082119_accueil_coups_de_coeur_destination from './20261017_082119_accueil_coups_de_coeur_destination';
import * as migration_20261017_082546_evenements from './20261017_082546_evenements';
import * as migration_20261017_083727_contributions_photos from './20261017_083727_contributions_photos';
import * as migration_20261017_090000_ai_budget_alerts from './20261017_090000_ai_budget_alerts';
import * as migration_20261017_141435_tableau_de_bord_socle from './20261017_141435_tableau_de_bord_socle';
import * as migration_20261017_141500_criteres_socle_commun from './20261017_141500_criteres_socle_commun';
import * as migration_20261017_220000_import_fiches_documentees from './20261017_220000_import_fiches_documentees';
import * as migration_20261017_230000_import_osm from './20261017_230000_import_osm';
import * as migration_20261021_082159_annonces from './20261021_082159_annonces';
import * as migration_20261023_071938_erreurs_du_site from './20261023_071938_erreurs_du_site';
import * as migration_20261024_180000_postgis_places from './20261024_180000_postgis_places';
import * as migration_20261026_174159_exemples from './20261026_174159_exemples';
import * as migration_20261026_175000_exemples_annonces from './20261026_175000_exemples_annonces';
import * as migration_20261026_175100_exemples_prestataires from './20261026_175100_exemples_prestataires';
import * as migration_20261026_190000_index_recherche from './20261026_190000_index_recherche';
import * as migration_20261026_203255_faits_lieux from './20261026_203255_faits_lieux';
import * as migration_20261026_213000_faits_lieux_donnees from './20261026_213000_faits_lieux_donnees';
import * as migration_20261026_230000_retraits from './20261026_230000_retraits';
import * as migration_20261026_235900_suppression_retraits from './20261026_235900_suppression_retraits';
import * as migration_20261027_090000_index_position from './20261027_090000_index_position';
import * as migration_20261027_120000_source_overture from './20261027_120000_source_overture';
import * as migration_20261027_121000_import_overture from './20261027_121000_import_overture';
import * as migration_20261027_122000_import_mosquees from './20261027_122000_import_mosquees';
import * as migration_20261027_130000_accompagnement from './20261027_130000_accompagnement';
import * as migration_20261027_131000_packs_initiaux from './20261027_131000_packs_initiaux';
import * as migration_20261027_140000_packs_par_personne from './20261027_140000_packs_par_personne';
import * as migration_20261027_141000_packs_demarches from './20261027_141000_packs_demarches';
import * as migration_20261030_160000_adresses_sans_slug from './20261030_160000_adresses_sans_slug';
import * as migration_20261030_170000_lieux_de_culte_non_musulmans from './20261030_170000_lieux_de_culte_non_musulmans';
import * as migration_20261101_081524_demarches_officielles from './20261101_081524_demarches_officielles';
import * as migration_20261101_090000_demarches_donnees from './20261101_090000_demarches_donnees';
import * as migration_20261102_174147_audit_lot1_securite from './20261102_174147_audit_lot1_securite';
import * as migration_20261102_190000_audit_donnees from './20261102_190000_audit_donnees';
import * as migration_20261102_210116_wilayas_69_partout from './20261102_210116_wilayas_69_partout';
import * as migration_20261114_133045_cockpit_tracabilite_notifications from './20261114_133045_cockpit_tracabilite_notifications';
import * as migration_20261114_140050_agents_moteur_icm from './20261114_140050_agents_moteur_icm';
import * as migration_20261114_140100_agents_equipe_icm from './20261114_140100_agents_equipe_icm';
import * as migration_20261114_150104_cockpit_mediatheque from './20261114_150104_cockpit_mediatheque';
import * as migration_20261114_152745_cockpit_corbeille from './20261114_152745_cockpit_corbeille';
import * as migration_20261114_154423_boite_unique from './20261114_154423_boite_unique';
import * as migration_20261114_170000_recherches_sans_resultat from './20261114_170000_recherches_sans_resultat';
import * as migration_20261114_230000_photos_lieux_publics from './20261114_230000_photos_lieux_publics';
import * as migration_20261115_100000_villes_en_francais from './20261115_100000_villes_en_francais';
import * as migration_20261115_120000_ecoles_par_niveau from './20261115_120000_ecoles_par_niveau';
import * as migration_20261115_150000_fourre_tout_ranges from './20261115_150000_fourre_tout_ranges';
import * as migration_20261116_085202_place_logo from './20261116_085202_place_logo';
import * as migration_20261116_090342_media_logo_size from './20261116_090342_media_logo_size';
import * as migration_20261116_150000_demo_praticien_production from './20261116_150000_demo_praticien_production';
import * as migration_20261119_095728_allegement_traductions_mises_en_avant from './20261119_095728_allegement_traductions_mises_en_avant';
import * as migration_20261119_110529_paiements_pays_sponsorisation from './20261119_110529_paiements_pays_sponsorisation';
import * as migration_20261119_112942_abonnements_revendications_demandes from './20261119_112942_abonnements_revendications_demandes';
import * as migration_20261119_113904_paiements_justificatif from './20261119_113904_paiements_justificatif';
import * as migration_20261119_185900_sauvegarde_noms_adresses from './20261119_185900_sauvegarde_noms_adresses';
import * as migration_20261119_190000_noms_accents from './20261119_190000_noms_accents';
import * as migration_20261119_200525_offsections_rubriques from './20261119_200525_offsections_rubriques';
import * as migration_20261124_202518_photos_libres_thumbhash from './20261124_202518_photos_libres_thumbhash';
import * as migration_20261124_204729_media_taille_large from './20261124_204729_media_taille_large';
import * as migration_20261124_230000_photos_libres_echecs from './20261124_230000_photos_libres_echecs';
import * as migration_20261125_090000_premier_patron from './20261125_090000_premier_patron';
import * as migration_20261126_090000_media_object_key from './20261126_090000_media_object_key';
import * as migration_20261204_100000_correctif_mairie_batna from './20261204_100000_correctif_mairie_batna';
import * as migration_20261204_110000_pilotage_conversationnel from './20261204_110000_pilotage_conversationnel';
import * as migration_20261204_120000_signalement_mairie_batna from './20261204_120000_signalement_mairie_batna';
import * as migration_20261204_130000_neon_base_verite from './20261204_130000_neon_base_verite';
import * as migration_20261204_140000_import_base_verite from './20261204_140000_import_base_verite';
import * as migration_20261205_114942_rappels_equipe from './20261205_114942_rappels_equipe';
import * as migration_20261205_122025_savoir_faire_agent from './20261205_122025_savoir_faire_agent';
import * as migration_20261205_225619_colonne_vertebrale from './20261205_225619_colonne_vertebrale';
import * as migration_20261205_230133_commandes_orchestrateur from './20261205_230133_commandes_orchestrateur';
import * as migration_20261207_185638_test_newsletter_adresses from './20261207_185638_test_newsletter_adresses';
import * as migration_20261207_190442_confirmations_gardees from './20261207_190442_confirmations_gardees';
import * as migration_20261211_081156_dashboards_compte_pro from './20261211_081156_dashboards_compte_pro';
import * as migration_20261216_230000_index_annuaire from './20261216_230000_index_annuaire';
import * as migration_20261219_100000_noms_adresses_propres from './20261219_100000_noms_adresses_propres';
import * as migration_20261219_101000_doublons_proches from './20261219_101000_doublons_proches';
import * as migration_20261222_190000_peigne_fin_fiches from './20261222_190000_peigne_fin_fiches';
import * as migration_20261222_200000_demarches_etapes from './20261222_200000_demarches_etapes';
import * as migration_20261223_160000_confidentialite_voix from './20261223_160000_confidentialite_voix';
import * as migration_20261223_190000_docteur_demo from './20261223_190000_docteur_demo';
import * as migration_20261223_230000_conformite from './20261223_230000_conformite';
import * as migration_20261224_200000_laboratoires_mal_ranges from './20261224_200000_laboratoires_mal_ranges';
import * as migration_20261224_230000_metiers_toutes_categories from './20261224_230000_metiers_toutes_categories';
import * as migration_20261224_230000_oauth_connections from './20261224_230000_oauth_connections';
import * as migration_20261224_231000_dev_idempotence from './20261224_231000_dev_idempotence';

export const migrations = [
  {
    up: migration_20261005_160816_initial.up,
    down: migration_20261005_160816_initial.down,
    name: '20261005_160816_initial',
  },
  {
    up: migration_20261006_092317_places.up,
    down: migration_20261006_092317_places.down,
    name: '20261006_092317_places',
  },
  {
    up: migration_20261006_092318_seed_places.up,
    down: migration_20261006_092318_seed_places.down,
    name: '20261006_092318_seed_places',
  },
  {
    up: migration_20261006_102828_newsletter_confirm.up,
    down: migration_20261006_102828_newsletter_confirm.down,
    name: '20261006_102828_newsletter_confirm',
  },
  {
    up: migration_20261006_104343_emails.up,
    down: migration_20261006_104343_emails.down,
    name: '20261006_104343_emails',
  },
  {
    up: migration_20261008_070412_places_open_data.up,
    down: migration_20261008_070412_places_open_data.down,
    name: '20261008_070412_places_open_data',
  },
  {
    up: migration_20261008_100000_import_open_places.up,
    down: migration_20261008_100000_import_open_places.down,
    name: '20261008_100000_import_open_places',
  },
  {
    up: migration_20261015_230401_sante_rendez_vous.up,
    down: migration_20261015_230401_sante_rendez_vous.down,
    name: '20261015_230401_sante_rendez_vous',
  },
  {
    up: migration_20261015_233450_langues_demo.up,
    down: migration_20261015_233450_langues_demo.down,
    name: '20261015_233450_langues_demo',
  },
  {
    up: migration_20261016_120000_demo_praticien.up,
    down: migration_20261016_120000_demo_praticien.down,
    name: '20261016_120000_demo_praticien',
  },
  {
    up: migration_20261016_173803_services_prestataires.up,
    down: migration_20261016_173803_services_prestataires.down,
    name: '20261016_173803_services_prestataires',
  },
  {
    up: migration_20261016_180000_demo_prestataire.up,
    down: migration_20261016_180000_demo_prestataire.down,
    name: '20261016_180000_demo_prestataire',
  },
  {
    up: migration_20261016_183051_services_photos_pieces.up,
    down: migration_20261016_183051_services_photos_pieces.down,
    name: '20261016_183051_services_photos_pieces',
  },
  {
    up: migration_20261016_200000_rate_limits.up,
    down: migration_20261016_200000_rate_limits.down,
    name: '20261016_200000_rate_limits',
  },
  {
    up: migration_20261016_221333_ia_consommation.up,
    down: migration_20261016_221333_ia_consommation.down,
    name: '20261016_221333_ia_consommation',
  },
  {
    up: migration_20261016_234359_membres_espace.up,
    down: migration_20261016_234359_membres_espace.down,
    name: '20261016_234359_membres_espace',
  },
  {
    up: migration_20261017_082119_accueil_coups_de_coeur_destination.up,
    down: migration_20261017_082119_accueil_coups_de_coeur_destination.down,
    name: '20261017_082119_accueil_coups_de_coeur_destination',
  },
  {
    up: migration_20261017_082546_evenements.up,
    down: migration_20261017_082546_evenements.down,
    name: '20261017_082546_evenements',
  },
  {
    up: migration_20261017_083727_contributions_photos.up,
    down: migration_20261017_083727_contributions_photos.down,
    name: '20261017_083727_contributions_photos',
  },
  {
    up: migration_20261017_090000_ai_budget_alerts.up,
    down: migration_20261017_090000_ai_budget_alerts.down,
    name: '20261017_090000_ai_budget_alerts',
  },
  {
    up: migration_20261017_141435_tableau_de_bord_socle.up,
    down: migration_20261017_141435_tableau_de_bord_socle.down,
    name: '20261017_141435_tableau_de_bord_socle',
  },
  {
    up: migration_20261017_141500_criteres_socle_commun.up,
    down: migration_20261017_141500_criteres_socle_commun.down,
    name: '20261017_141500_criteres_socle_commun',
  },
  {
    up: migration_20261017_220000_import_fiches_documentees.up,
    down: migration_20261017_220000_import_fiches_documentees.down,
    name: '20261017_220000_import_fiches_documentees',
  },
  {
    up: migration_20261017_230000_import_osm.up,
    down: migration_20261017_230000_import_osm.down,
    name: '20261017_230000_import_osm',
  },
  {
    up: migration_20261021_082159_annonces.up,
    down: migration_20261021_082159_annonces.down,
    name: '20261021_082159_annonces',
  },
  {
    up: migration_20261023_071938_erreurs_du_site.up,
    down: migration_20261023_071938_erreurs_du_site.down,
    name: '20261023_071938_erreurs_du_site',
  },
  {
    up: migration_20261024_180000_postgis_places.up,
    down: migration_20261024_180000_postgis_places.down,
    name: '20261024_180000_postgis_places',
  },
  {
    up: migration_20261026_174159_exemples.up,
    down: migration_20261026_174159_exemples.down,
    name: '20261026_174159_exemples',
  },
  {
    up: migration_20261026_175000_exemples_annonces.up,
    down: migration_20261026_175000_exemples_annonces.down,
    name: '20261026_175000_exemples_annonces',
  },
  {
    up: migration_20261026_175100_exemples_prestataires.up,
    down: migration_20261026_175100_exemples_prestataires.down,
    name: '20261026_175100_exemples_prestataires',
  },
  {
    up: migration_20261026_190000_index_recherche.up,
    down: migration_20261026_190000_index_recherche.down,
    name: '20261026_190000_index_recherche',
  },
  {
    up: migration_20261026_203255_faits_lieux.up,
    down: migration_20261026_203255_faits_lieux.down,
    name: '20261026_203255_faits_lieux',
  },
  {
    up: migration_20261026_213000_faits_lieux_donnees.up,
    down: migration_20261026_213000_faits_lieux_donnees.down,
    name: '20261026_213000_faits_lieux_donnees',
  },
  {
    up: migration_20261026_230000_retraits.up,
    down: migration_20261026_230000_retraits.down,
    name: '20261026_230000_retraits',
  },
  {
    up: migration_20261026_235900_suppression_retraits.up,
    down: migration_20261026_235900_suppression_retraits.down,
    name: '20261026_235900_suppression_retraits',
  },
  {
    up: migration_20261027_090000_index_position.up,
    down: migration_20261027_090000_index_position.down,
    name: '20261027_090000_index_position',
  },
  {
    up: migration_20261027_120000_source_overture.up,
    down: migration_20261027_120000_source_overture.down,
    name: '20261027_120000_source_overture',
  },
  {
    up: migration_20261027_121000_import_overture.up,
    down: migration_20261027_121000_import_overture.down,
    name: '20261027_121000_import_overture',
  },
  {
    up: migration_20261027_122000_import_mosquees.up,
    down: migration_20261027_122000_import_mosquees.down,
    name: '20261027_122000_import_mosquees',
  },
  {
    up: migration_20261027_130000_accompagnement.up,
    down: migration_20261027_130000_accompagnement.down,
    name: '20261027_130000_accompagnement',
  },
  {
    up: migration_20261027_131000_packs_initiaux.up,
    down: migration_20261027_131000_packs_initiaux.down,
    name: '20261027_131000_packs_initiaux',
  },
  {
    up: migration_20261027_140000_packs_par_personne.up,
    down: migration_20261027_140000_packs_par_personne.down,
    name: '20261027_140000_packs_par_personne',
  },
  {
    up: migration_20261027_141000_packs_demarches.up,
    down: migration_20261027_141000_packs_demarches.down,
    name: '20261027_141000_packs_demarches',
  },
  {
    up: migration_20261030_160000_adresses_sans_slug.up,
    down: migration_20261030_160000_adresses_sans_slug.down,
    name: '20261030_160000_adresses_sans_slug',
  },
  {
    up: migration_20261030_170000_lieux_de_culte_non_musulmans.up,
    down: migration_20261030_170000_lieux_de_culte_non_musulmans.down,
    name: '20261030_170000_lieux_de_culte_non_musulmans',
  },
  {
    up: migration_20261101_081524_demarches_officielles.up,
    down: migration_20261101_081524_demarches_officielles.down,
    name: '20261101_081524_demarches_officielles',
  },
  {
    up: migration_20261101_090000_demarches_donnees.up,
    down: migration_20261101_090000_demarches_donnees.down,
    name: '20261101_090000_demarches_donnees',
  },
  {
    up: migration_20261102_174147_audit_lot1_securite.up,
    down: migration_20261102_174147_audit_lot1_securite.down,
    name: '20261102_174147_audit_lot1_securite',
  },
  {
    up: migration_20261102_190000_audit_donnees.up,
    down: migration_20261102_190000_audit_donnees.down,
    name: '20261102_190000_audit_donnees',
  },
  {
    up: migration_20261102_210116_wilayas_69_partout.up,
    down: migration_20261102_210116_wilayas_69_partout.down,
    name: '20261102_210116_wilayas_69_partout',
  },
  {
    up: migration_20261114_133045_cockpit_tracabilite_notifications.up,
    down: migration_20261114_133045_cockpit_tracabilite_notifications.down,
    name: '20261114_133045_cockpit_tracabilite_notifications',
  },
  {
    up: migration_20261114_140050_agents_moteur_icm.up,
    down: migration_20261114_140050_agents_moteur_icm.down,
    name: '20261114_140050_agents_moteur_icm',
  },
  {
    up: migration_20261114_140100_agents_equipe_icm.up,
    down: migration_20261114_140100_agents_equipe_icm.down,
    name: '20261114_140100_agents_equipe_icm',
  },
  {
    up: migration_20261114_150104_cockpit_mediatheque.up,
    down: migration_20261114_150104_cockpit_mediatheque.down,
    name: '20261114_150104_cockpit_mediatheque',
  },
  {
    up: migration_20261114_152745_cockpit_corbeille.up,
    down: migration_20261114_152745_cockpit_corbeille.down,
    name: '20261114_152745_cockpit_corbeille',
  },
  {
    up: migration_20261114_154423_boite_unique.up,
    down: migration_20261114_154423_boite_unique.down,
    name: '20261114_154423_boite_unique',
  },
  {
    up: migration_20261114_170000_recherches_sans_resultat.up,
    down: migration_20261114_170000_recherches_sans_resultat.down,
    name: '20261114_170000_recherches_sans_resultat',
  },
  {
    up: migration_20261114_230000_photos_lieux_publics.up,
    down: migration_20261114_230000_photos_lieux_publics.down,
    name: '20261114_230000_photos_lieux_publics',
  },
  {
    up: migration_20261115_100000_villes_en_francais.up,
    down: migration_20261115_100000_villes_en_francais.down,
    name: '20261115_100000_villes_en_francais',
  },
  {
    up: migration_20261115_120000_ecoles_par_niveau.up,
    down: migration_20261115_120000_ecoles_par_niveau.down,
    name: '20261115_120000_ecoles_par_niveau',
  },
  {
    up: migration_20261115_150000_fourre_tout_ranges.up,
    down: migration_20261115_150000_fourre_tout_ranges.down,
    name: '20261115_150000_fourre_tout_ranges',
  },
  {
    up: migration_20261116_085202_place_logo.up,
    down: migration_20261116_085202_place_logo.down,
    name: '20261116_085202_place_logo',
  },
  {
    up: migration_20261116_090342_media_logo_size.up,
    down: migration_20261116_090342_media_logo_size.down,
    name: '20261116_090342_media_logo_size',
  },
  {
    up: migration_20261116_150000_demo_praticien_production.up,
    down: migration_20261116_150000_demo_praticien_production.down,
    name: '20261116_150000_demo_praticien_production',
  },
  {
    up: migration_20261119_095728_allegement_traductions_mises_en_avant.up,
    down: migration_20261119_095728_allegement_traductions_mises_en_avant.down,
    name: '20261119_095728_allegement_traductions_mises_en_avant',
  },
  {
    up: migration_20261119_110529_paiements_pays_sponsorisation.up,
    down: migration_20261119_110529_paiements_pays_sponsorisation.down,
    name: '20261119_110529_paiements_pays_sponsorisation',
  },
  {
    up: migration_20261119_112942_abonnements_revendications_demandes.up,
    down: migration_20261119_112942_abonnements_revendications_demandes.down,
    name: '20261119_112942_abonnements_revendications_demandes',
  },
  {
    up: migration_20261119_113904_paiements_justificatif.up,
    down: migration_20261119_113904_paiements_justificatif.down,
    name: '20261119_113904_paiements_justificatif',
  },
  {
    up: migration_20261119_185900_sauvegarde_noms_adresses.up,
    down: migration_20261119_185900_sauvegarde_noms_adresses.down,
    name: '20261119_185900_sauvegarde_noms_adresses',
  },
  {
    up: migration_20261119_190000_noms_accents.up,
    down: migration_20261119_190000_noms_accents.down,
    name: '20261119_190000_noms_accents',
  },
  {
    up: migration_20261119_200525_offsections_rubriques.up,
    down: migration_20261119_200525_offsections_rubriques.down,
    name: '20261119_200525_offsections_rubriques',
  },
  {
    up: migration_20261124_202518_photos_libres_thumbhash.up,
    down: migration_20261124_202518_photos_libres_thumbhash.down,
    name: '20261124_202518_photos_libres_thumbhash',
  },
  {
    up: migration_20261124_204729_media_taille_large.up,
    down: migration_20261124_204729_media_taille_large.down,
    name: '20261124_204729_media_taille_large',
  },
  {
    up: migration_20261124_230000_photos_libres_echecs.up,
    down: migration_20261124_230000_photos_libres_echecs.down,
    name: '20261124_230000_photos_libres_echecs',
  },
  {
    up: migration_20261125_090000_premier_patron.up,
    down: migration_20261125_090000_premier_patron.down,
    name: '20261125_090000_premier_patron',
  },
  {
    up: migration_20261126_090000_media_object_key.up,
    down: migration_20261126_090000_media_object_key.down,
    name: '20261126_090000_media_object_key',
  },
  {
    up: migration_20261204_100000_correctif_mairie_batna.up,
    down: migration_20261204_100000_correctif_mairie_batna.down,
    name: '20261204_100000_correctif_mairie_batna',
  },
  {
    up: migration_20261204_110000_pilotage_conversationnel.up,
    down: migration_20261204_110000_pilotage_conversationnel.down,
    name: '20261204_110000_pilotage_conversationnel',
  },
  {
    up: migration_20261204_120000_signalement_mairie_batna.up,
    down: migration_20261204_120000_signalement_mairie_batna.down,
    name: '20261204_120000_signalement_mairie_batna',
  },
  {
    up: migration_20261204_130000_neon_base_verite.up,
    down: migration_20261204_130000_neon_base_verite.down,
    name: '20261204_130000_neon_base_verite',
  },
  {
    up: migration_20261204_140000_import_base_verite.up,
    down: migration_20261204_140000_import_base_verite.down,
    name: '20261204_140000_import_base_verite',
  },
  {
    up: migration_20261205_114942_rappels_equipe.up,
    down: migration_20261205_114942_rappels_equipe.down,
    name: '20261205_114942_rappels_equipe',
  },
  {
    up: migration_20261205_122025_savoir_faire_agent.up,
    down: migration_20261205_122025_savoir_faire_agent.down,
    name: '20261205_122025_savoir_faire_agent',
  },
  {
    up: migration_20261205_225619_colonne_vertebrale.up,
    down: migration_20261205_225619_colonne_vertebrale.down,
    name: '20261205_225619_colonne_vertebrale',
  },
  {
    up: migration_20261205_230133_commandes_orchestrateur.up,
    down: migration_20261205_230133_commandes_orchestrateur.down,
    name: '20261205_230133_commandes_orchestrateur',
  },
  {
    up: migration_20261207_185638_test_newsletter_adresses.up,
    down: migration_20261207_185638_test_newsletter_adresses.down,
    name: '20261207_185638_test_newsletter_adresses',
  },
  {
    up: migration_20261207_190442_confirmations_gardees.up,
    down: migration_20261207_190442_confirmations_gardees.down,
    name: '20261207_190442_confirmations_gardees',
  },
  {
    up: migration_20261211_081156_dashboards_compte_pro.up,
    down: migration_20261211_081156_dashboards_compte_pro.down,
    name: '20261211_081156_dashboards_compte_pro'
  },
  {
    up: migration_20261216_230000_index_annuaire.up,
    down: migration_20261216_230000_index_annuaire.down,
    name: '20261216_230000_index_annuaire',
  },
  {
    up: migration_20261219_100000_noms_adresses_propres.up,
    down: migration_20261219_100000_noms_adresses_propres.down,
    name: '20261219_100000_noms_adresses_propres',
  },
  {
    up: migration_20261219_101000_doublons_proches.up,
    down: migration_20261219_101000_doublons_proches.down,
    name: '20261219_101000_doublons_proches',
  },
  {
    up: migration_20261222_190000_peigne_fin_fiches.up,
    down: migration_20261222_190000_peigne_fin_fiches.down,
    name: '20261222_190000_peigne_fin_fiches',
  },
  {
    up: migration_20261222_200000_demarches_etapes.up,
    down: migration_20261222_200000_demarches_etapes.down,
    name: '20261222_200000_demarches_etapes',
  },
  {
    up: migration_20261223_160000_confidentialite_voix.up,
    down: migration_20261223_160000_confidentialite_voix.down,
    name: '20261223_160000_confidentialite_voix'
  },
  {
    up: migration_20261223_190000_docteur_demo.up,
    down: migration_20261223_190000_docteur_demo.down,
    name: '20261223_190000_docteur_demo'
  },
  {
    up: migration_20261223_230000_conformite.up,
    down: migration_20261223_230000_conformite.down,
    name: '20261223_230000_conformite'
  },
  {
    up: migration_20261224_200000_laboratoires_mal_ranges.up,
    down: migration_20261224_200000_laboratoires_mal_ranges.down,
    name: '20261224_200000_laboratoires_mal_ranges'
  },
  {
    up: migration_20261224_230000_metiers_toutes_categories.up,
    down: migration_20261224_230000_metiers_toutes_categories.down,
    name: '20261224_230000_metiers_toutes_categories'
  },
  {
    up: migration_20261224_230000_oauth_connections.up,
    down: migration_20261224_230000_oauth_connections.down,
    name: '20261224_230000_oauth_connections'
  },
  {
    up: migration_20261224_231000_dev_idempotence.up,
    down: migration_20261224_231000_dev_idempotence.down,
    name: '20261224_231000_dev_idempotence'
  },
];
