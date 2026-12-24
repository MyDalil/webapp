import type { PhotoKey } from './photos'

/**
 * Photo d’en-tête de chaque page (24 déc. 2026, demande de Rad : une image derrière le titre partout, formulaire compris).
 * Photos du dépôt seulement, licence libre et auteur affichés. Une catégorie sans photo propre prend celle de sa rubrique.
 */
const SECTOR: Record<string, PhotoKey> = {
  'restaurants-gastronomie': 'couscous', 'education-formation': 'universite', 'sante-soins': 'sante-specialistes', 'bien-etre-sport': 'svc-sport',
  'logement-immobilier': 'alger-ville', 'hebergement-sejours': 'bejaia', 'culture-nature-loisirs': 'tipasa', 'mosquees-priere': 'djamaa',
  'commerces-achats': 'marche', 'transports-mobilite': 'tramway', 'maison-travaux': 'svc-artisans', 'droit-finance-conseil': 'banque-algerie',
  'administrations-services-publics': 'grande-poste-jour',
}
const CATEGORY: Record<string, PhotoKey> = {
  Médecins: 'sante-consultation', Hôpitaux: 'hopital-moderne', Cliniques: 'hopital-moderne', Pharmacies: 'pharmacie', Vétérinaires: 'svc-garde-animaux',
  Crèches: 'svc-garde-enfants', 'Formation professionnelle': 'svc-artisans', 'Écoles de langues': 'svc-cours', Bibliothèques: 'usthb', 'Sites archéologiques': 'arc-antique',
  'Monuments et sites historiques': 'constantine-pont', 'Parcs naturels et réserves': 'djurdjura', 'Cascades, gorges et grottes': 'cascade', 'Lacs et oasis': 'ghardaia',
  Parcs: 'jardin', Jardins: 'jardin', Plages: 'annaba', 'Activités familiales': 'jardin', 'Écoles coraniques': 'coran', 'Instituts d’arabe et de sciences islamiques': 'svc-coran',
  'Librairies islamiques': 'librairie-islamique', 'Associations caritatives et entraide': 'iftar', 'Pompes funèbres musulmanes et toilette mortuaire': 'cimetiere',
  'Agences Omra & Hajj': 'kaaba', Omra: 'kaaba', Hajj: 'kaaba', Mosquées: 'djamaa-el-kebir', Ambassades: 'ambassade', Consulats: 'ambassade',
  'Contacts utiles et urgences': 'protection-civile', 'Bureaux de poste': 'grande-poste', Transporteurs: 'port-alger', Déménagement: 'svc-demenagement', Alimentation: 'epices',
}
/** Photo propre à la catégorie, sinon rien (la tuile prend alors sa couleur). */
export const categoryHeadPhoto = (category: string): PhotoKey | null => CATEGORY[category] ?? null
export const headPhoto = (sector: string, category?: string | null): PhotoKey => (category && CATEGORY[category]) || SECTOR[sector] || 'alger-ville'

const ROUTE: Record<string, PhotoKey> = {
  '/professionnels/rejoindre': 'ghardaia-marche', '/feedback': 'alger-mer', '/securite': 'port-alger', '/charte-professionnels': 'svc-artisans',
  '/credits-photos': 'hoggar', '/conditions-utilisation': 'grande-poste-jour', '/mentions-legales': 'grande-poste-jour', '/confidentialite': 'casbah', '/cookies': 'casbah',
}
/** Pages de texte (mentions, sécurité, candidature…). */
export const routePhoto = (route: string): PhotoKey => ROUTE[route] ?? 'alger-mer'
