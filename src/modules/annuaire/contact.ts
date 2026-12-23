/**
 * Action propre à chaque catégorie (demande de Rad, 23 déc. 2026 : « garde les spécificités de chaque catégorie »). La carte
 * d’action suit toujours l’identité ; son titre dit ce que l’on vient faire ici. Textes en français, traduits à l’affichage.
 */
const PAR_CATEGORIE: Record<string, string> = {
  Médecins: 'Prendre rendez-vous', Dentistes: 'Prendre rendez-vous', Cliniques: 'Prendre rendez-vous', Vétérinaires: 'Prendre rendez-vous', Hijama: 'Prendre rendez-vous',
  Pharmacies: 'Contacter la pharmacie', Laboratoires: 'Contacter le laboratoire', Hôpitaux: 'Contacter l’hôpital',
  Restaurants: 'Réserver une table', Hôtels: 'Réserver une chambre', 'Maisons d’hôtes': 'Réserver une chambre', 'Agences de voyages': 'Préparer votre voyage',
  Mosquées: 'Contacter la mosquée', 'Salles de prière': 'Contacter la salle de prière', Avocats: 'Contacter le cabinet', Notaires: 'Contacter l’étude', Comptables: 'Contacter le cabinet', Banques: 'Contacter l’agence',
  'Agences immobilières': 'Contacter l’agence', 'Location de véhicules': 'Réserver un véhicule', 'Contacts utiles et urgences': 'Appeler', Artisans: 'Demander un devis', Construction: 'Demander un devis', 'Déménagement': 'Demander un devis',
}
const PAR_SECTEUR: Record<string, string> = {
  'restaurants-gastronomie': 'Contacter l’établissement', 'education-formation': 'Contacter l’établissement', 'bien-etre-sport': 'Réserver ou se renseigner', 'culture-nature-loisirs': 'Préparer la visite',
  'mosquees-priere': 'Contacter l’établissement', 'commerces-achats': 'Contacter le magasin', 'transports-mobilite': 'Contacter l’entreprise', 'administrations-services-publics': 'Contacter le service',
}
export const contactTitre = (sector: string, category: string) => PAR_CATEGORIE[category] ?? PAR_SECTEUR[sector] ?? 'Contacter l’établissement'

/** Catégories où l’on vient sur rendez-vous : la fiche dit franchement que la réservation en ligne n’y est pas encore ouverte. */
export const surRendezVous = (category: string) => ['Médecins', 'Dentistes', 'Cliniques', 'Vétérinaires', 'Hijama'].includes(category)

/** Lieux toujours ouverts ou sans guichet : pas de ligne « Horaires : à vérifier ». */
const SANS_HORAIRES = new Set(['Plages', 'Lacs et oasis', 'Cascades, gorges et grottes', 'Parcs naturels et réserves', 'Sites archéologiques', 'Monuments et sites historiques', 'Construction', 'Architectes', 'Transporteurs', 'Déménagement'])
export const attendHoraires = (category: string) => !SANS_HORAIRES.has(category)
