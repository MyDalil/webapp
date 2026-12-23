import { SECTORS } from '@/platform/referentiel/catalog'
import { looseWordMatch } from '@/platform/referentiel/placeNames'

/**
 * Métiers et types de lieux que l’on peut demander (23 déc. 2026). Un métier = les catégories de l’annuaire qui le portent,
 * et les fiches d’autres catégories dont le nom le dit (`also`, expressions sur le titre sans accent).
 */
export type Metier = {
  key: string
  /** « Dentistes », titre de la page de résultats. */
  label: string
  /** Métier au singulier, écrit sous le nom quand la fiche est rangée ailleurs (« IMA Plomberie » dans Alimentation). */
  un?: string
  cats: string[]
  also?: { cats: string[]; re: string; not?: string }
}
type Def = Metier & { forms: string[] }

const f = (s: string) => s.split('|')
const HOME = ['Artisans', 'Construction', 'Rénovation', 'Entretien', 'Équipement de la maison', 'Administrations', 'Alimentation', 'Services automobiles']
const DOCTORS = ['Médecins', 'Cliniques', 'Hôpitaux']
const spec = (key: string, label: string, forms: string, re: string): Def => ({ key, label, forms: f(forms), cats: [], also: { cats: DOCTORS, re } })
const home = (key: string, label: string, un: string, forms: string, re: string, not?: string): Def => ({ key, label, un, forms: f(forms), cats: [], also: { cats: HOME, re, not } })

const DEFS: Def[] = [
  { key: 'dentiste', label: 'Dentistes', forms: f('dentiste|dentistes|dentist|dentists|chirurgien dentiste|cabinet dentaire|clinique dentaire|centre dentaire|soin dentaire|soins dentaires|dentaire|dentisterie|orthodontiste|orthodontie|implant dentaire'), cats: ['Dentistes'], also: { cats: ['Cliniques', 'Médecins', 'Hôpitaux'], re: '(dentis|dentair|\\mdental|orthodont|لاسنان|الأسنان)' } },
  { key: 'medecin', label: 'Médecins', forms: f('medecin|medecins|docteur|doctor|doctors|generaliste|medecin generaliste|medecin general|cabinet medical'), cats: ['Médecins'] },
  spec('ophtalmologue', 'Ophtalmologues', 'ophtalmo|ophtalmologue|ophtalmologues|ophtalmologie|oculiste|eye doctor|medecin des yeux', '(ophtalm|oculist|عيون)'),
  spec('pediatre', 'Pédiatres', 'pediatre|pediatres|pediatrie|pediatrician|medecin pour enfant|medecin enfant', '(pediatr|أطفال|اطفال)'),
  spec('cardiologue', 'Cardiologues', 'cardiologue|cardiologues|cardiologie|cardiologist|medecin du coeur', '(cardiolog|القلب)'),
  spec('gynecologue', 'Gynécologues', 'gynecologue|gynecologues|gynecologie|gyneco|gynecologist|obstetricien', '(gyneco|obstetr|نساء|التوليد)'),
  spec('dermatologue', 'Dermatologues', 'dermatologue|dermatologues|dermatologie|dermato|dermatologist', '(dermato|جلد)'),
  spec('orl', 'ORL', 'orl|oto rhino|otorhino|ent doctor', '(\\morl\\M|oto.?rhino|أنف|انف)'),
  spec('psychiatre', 'Psychiatres', 'psychiatre|psychiatres|psychiatrie|psychiatrist', '(psychiatr)'),
  spec('psychologue', 'Psychologues', 'psychologue|psychologues|psychologist|psy', '(psycholog|نفساني)'),
  spec('kine', 'Kinésithérapeutes', 'kine|kinesitherapeute|kinesitherapeutes|kinesitherapie|reeducation|physiotherapist', '(kine|reeducation|physioth)'),
  spec('gastro', 'Gastro-entérologues', 'gastro|gastroenterologue|gastro enterologue', '(gastro)'),
  spec('neurologue', 'Neurologues', 'neurologue|neurologues|neurologie|neurologist', '(neurolog)'),
  spec('urologue', 'Urologues', 'urologue|urologues|urologie|urologist', '(urolog)'),
  spec('orthopediste', 'Orthopédistes', 'orthopediste|orthopedistes|orthopedie|traumatologue', '(orthoped|traumato)'),
  spec('radiologue', 'Radiologues', 'radiologue|radiologie|radiologist|imagerie|imagerie medicale|scanner|irm', '(radiolog|imagerie|\\mirm\\M|scanner|أشعة|اشعة)'),
  home('electricien', 'Électriciens', 'Électricien', 'electricien|electriciens|electricite|electrician', '(electricien|electricite|\\melectric\\M|كهرب)', '(auto|electromenager|sonelgaz|gaz|climauto|formation)'),
  home('plombier', 'Plombiers', 'Plombier', 'plombier|plombiers|plomberie|plumber|chauffagiste', '(plombi|plombe|plombrie|chauffag|sanitaire|سباك|ترصيص)', '(auto)'),
  home('menuisier', 'Menuisiers', 'Menuisier', 'menuisier|menuisiers|menuiserie|carpenter', '(menuis|ebenist|نجار)'),
  home('peintre', 'Peintres en bâtiment', 'Peintre en bâtiment', 'peintre|peintres|peinture|painter', '(peintre|peinture|دهان)', '(auto|carross|tolier)'),
  home('climatisation', 'Climatisation et froid', 'Climatisation et froid', 'climatisation|climatiseur|clim|frigoriste|froid et climatisation', '(climat|\\mclim\\M|frigor|\\mfroid|تكييف|تبريد)', '(auto|tolier)'),
  home('serrurier', 'Serruriers', 'Serrurier', 'serrurier|serrurerie|locksmith', '(serrur|أقفال)'),
  { key: 'mecanicien', label: 'Garages et mécaniciens', un: 'Garage', forms: f('mecanicien|mecaniciens|mecanique|garage|garagiste|mechanic|tolier|tolerie'), cats: ['Services automobiles'] },
  { key: 'electricien-auto', label: 'Électriciens auto', un: 'Électricien auto', forms: f('electricien auto|electricite auto|electricien automobile'), cats: [], also: { cats: ['Services automobiles', 'Pièces et accessoires auto', 'Stations-service'], re: '(electr)' } },
  { key: 'pharmacie', label: 'Pharmacies', forms: f('pharmacie|pharmacies|pharmacy|pharmacien|parapharmacie'), cats: ['Pharmacies'] },
  { key: 'hopital', label: 'Hôpitaux', forms: f('hopital|hopitaux|hospital|chu|ehs|eph|polyclinique'), cats: ['Hôpitaux'], also: { cats: ['Cliniques'], re: '(polyclin|\\mchu\\M|\\meph\\M|\\mehs\\M|\\mepsp\\M)' } },
  { key: 'laboratoire', label: 'Laboratoires d’analyses', forms: f('laboratoire|laboratoires|labo|laboratoire d analyse|laboratoire d analyses|analyse medicale|analyses medicales|prise de sang|analyse de sang'), cats: ['Laboratoires'] },
  { key: 'veterinaire', label: 'Vétérinaires', forms: f('veterinaire|veterinaires|veto|vet|veterinarian'), cats: ['Vétérinaires'] },
  { key: 'mosquee', label: 'Mosquées', forms: f('mosquee|mosquees|masjid|mosque|mosques'), cats: ['Mosquées'] },
  { key: 'restaurant', label: 'Restaurants', forms: f('restaurant|restaurants|resto|restau|ou manger|manger'), cats: ['Restaurants'] },
  { key: 'pizzeria', label: 'Pizzerias', un: 'Pizzeria', forms: f('pizzeria|pizzerias|pizza'), cats: [], also: { cats: ['Restaurants', 'Cafés', 'Pâtisseries'], re: '(pizz)' } },
  { key: 'cafe', label: 'Cafés', forms: f('cafe|cafes|cafeteria|coffee shop|coffee'), cats: ['Cafés'] },
  { key: 'patisserie', label: 'Pâtisseries et boulangeries', forms: f('patisserie|patisseries|boulangerie|boulangeries|boulanger|bakery'), cats: ['Pâtisseries'], also: { cats: ['Alimentation'], re: '(patiss|boulang|مخبز)' } },
  { key: 'hotel', label: 'Hôtels', forms: f('hotel|hotels|ou dormir|auberge'), cats: ['Hôtels'] },
  { key: 'coiffeur', label: 'Coiffeurs', un: 'Coiffeur', forms: f('coiffeur|coiffeurs|coiffeuse|coiffure|salon de coiffure|barbier|hairdresser|barber'), cats: [], also: { cats: ['Soins esthétiques', 'Spas'], re: '(coiff|barb|hair|حلاق)' } },
  { key: 'sport', label: 'Salles de sport', forms: f('salle de sport|salles de sport|gym|fitness|musculation|salle de musculation'), cats: ['Salles de sport'], also: { cats: ['Clubs sportifs', 'Installations sportives'], re: '(\\mgym\\M|fitness|salle de sport|muscul)' } },
  { key: 'creche', label: 'Crèches', forms: f('creche|creches|garderie|jardin d enfant|jardin d enfants|nursery'), cats: ['Crèches'], also: { cats: ['Artisans', 'Écoles'], re: '(creche|jardin d.enfants|روضة)' } },
  { key: 'auto-ecole', label: 'Auto-écoles', forms: f('auto ecole|auto ecoles|autoecole|driving school|code de la route'), cats: ['Auto-écoles'], also: { cats: ['Services automobiles'], re: '(auto.?ecole)' } },
  { key: 'librairie', label: 'Librairies', forms: f('librairie|librairies|papeterie|bookshop'), cats: ['Librairies'], also: { cats: ['Bibliothèques', 'Alimentation', 'Équipement de la maison'], re: '(librairie|papeterie|papetrie|مكتبة.*(librairie|papeterie))' } },
  { key: 'banque', label: 'Banques', forms: f('banque|banques|bank|distributeur|distributeur de billet'), cats: ['Banques'] },
  { key: 'poste', label: 'Bureaux de poste', forms: f('poste|la poste|bureau de poste|bureaux de poste|algerie poste|post office'), cats: ['Bureaux de poste'] },
  { key: 'mairie', label: 'Mairies', un: 'Mairie', forms: f('mairie|mairies|apc|town hall'), cats: ['Services municipaux'] },
  { key: 'location-voiture', label: 'Location de voitures', un: 'Location de voitures', forms: f('location de voiture|location voiture|location de vehicule|louer une voiture|car rental'), cats: ['Location de véhicules'] },
  { key: 'agence-immobiliere', label: 'Agences immobilières', forms: f('agence immobiliere|agences immobilieres|immobilier|real estate'), cats: ['Agences immobilières'] },
  { key: 'agence-voyage', label: 'Agences de voyages', forms: f('agence de voyage|agences de voyages|agence de voyages|travel agency'), cats: ['Agences de voyages'] },
  { key: 'station-service', label: 'Stations-service', forms: f('station service|stations service|station essence|essence|naftal|gas station'), cats: ['Stations-service'] },
  { key: 'comptable', label: 'Comptables', forms: f('comptable|comptables|expert comptable|accountant'), cats: ['Comptables'] },
  { key: 'urgence', label: 'Commissariats et urgences', forms: f('commissariat|gendarmerie|police|pompiers|protection civile'), cats: ['Contacts utiles et urgences'] },
]

/** Mot au singulier (« hôpitaux » → « hopital »). */
const one = (w: string) => w.replace(/aux$/, 'al').replace(/[sx]$/, '')
const key = (words: string[]) => words.map(one).join(' ')
export const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)

const FORMS = new Map<string, Metier>()
// Catégories de l’annuaire d’abord ; les métiers décrits ci-dessus les précisent.
for (const c of SECTORS.flatMap((s) => s.categories)) FORMS.set(key(plain(c)), { key: key(plain(c)), label: c, cats: [c] })
// Le titre de la page (« Peintres en bâtiment ») se cherche aussi : « Changer de ville » le reprend.
for (const { forms, ...m } of DEFS) for (const x of [...forms, m.label]) FORMS.set(key(plain(x)), m)
/** Titres possibles d’une page de résultats (tous traduits : `metiers.test.ts`). */
export const LABELS = DEFS.flatMap((d) => (d.un && d.un !== d.label ? [d.label, d.un] : [d.label]))
const LONG = [...FORMS.keys()].filter((k) => !k.includes(' ') && k.length >= 7)

/** Métier nommé n’importe où dans la phrase ; le nom le plus long gagne. Rend aussi les mots restants. */
export function metierDans(words: string[]): { metier: Metier; reste: string[] } | null {
  for (let n = Math.min(4, words.length); n >= 1; n--)
    for (let i = 0; i + n <= words.length; i++) {
      const m = FORMS.get(key(words.slice(i, i + n)))
      if (m) return { metier: m, reste: [...words.slice(0, i), ...words.slice(i + n)] }
    }
  // Une faute de frappe sur un mot long (« dentise », « pharmacei »).
  for (let i = 0; i < words.length; i++) {
    const w = one(words[i])
    if (w.length < 6) continue
    const hits = new Set(LONG.filter((k) => looseWordMatch(w, k)).map((k) => FORMS.get(k)!))
    if (hits.size === 1) return { metier: [...hits][0], reste: words.filter((_, j) => j !== i) }
  }
  return null
}
