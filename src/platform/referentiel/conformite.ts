import { SECTORS } from './catalog'

/**
 * Règles de droit algérien appliquées par le site, une seule source pour tous les modules (23 déc. 2026, demande de Rad :
 * « être carré et respecter les lois » dans toutes les catégories). Fonctions pures, testées. Ce n’est pas un avis d’avocat.
 */

/**
 * Professions qui ne peuvent pas acheter de visibilité : santé (code de déontologie médicale, décret 92-276, art. 20 : aucune
 * publicité, même indirecte ; il s’applique aux médecins, dentistes et pharmaciens) ; avocats (publicité personnelle interdite) ;
 * notaires, par prudence. Leur fiche, leurs coordonnées et leur agenda restent permis : seul le classement payant est retiré.
 */
const HEALTH = new Set(SECTORS.find((s) => s.slug === 'sante-soins')?.categories ?? [])
const LAW = new Set(['Avocats', 'Notaires'])
export const adForbiddenCategory = (category: unknown) => typeof category === 'string' && (HEALTH.has(category) || LAW.has(category))
export const adForbidden = (collection: string, category?: unknown) => collection === 'practitioners' || (collection === 'places' && adForbiddenCategory(category))
export const AD_FORBIDDEN = 'Mise en avant impossible : la publicité est interdite à cette profession. La fiche, les coordonnées et l’agenda restent disponibles.'

/**
 * Objets qu’un particulier ne peut pas vendre en ligne : loi 18-05 sur le commerce électronique (tabac, alcool, jeux d’argent,
 * produits pharmaceutiques, documents authentiques, matériels sensibles), armes, drogues, espèces protégées. Mots francs seulement :
 * l’équipe relit chaque annonce ; un mot ambigu ne bloque pas.
 */
const PROHIBITED: [RegExp, string][] = [
  [/\b(cigarettes?|cartouches? de (cigarettes?|tabac)|tabac a (chiquer|rouler)|chemma|chicha avec tabac|puffs?|vapoteuses?|e-?liquides?)\b/, 'tabac'],
  [/\b(whisky|vodka|pastis|bouteilles? de (vin|biere|rhum|gin)|vin rouge|vin blanc|packs? de bieres?|spiritueux)\b/, 'alcool'],
  [/\b(medicaments?|antibiotiques?|psychotropes?|tramadol|pregabaline|lyrica|subutex|ozempic|viagra|cialis|insuline|anabolisants?|steroides?)\b/, 'médicaments'],
  [/\b(cannabis|cocaine|heroine|ecstasy|resine de cannabis|kif traite)\b/, 'drogues'],
  [/\b(pistolets? automatiques?|kalachnikov|fusils? de chasse|munitions?|cartouches? de chasse|grenades? lacrymogenes?|taser|fumigenes?)\b/, 'armes et munitions'],
  [/\b(paris sportifs?|casino en ligne|loterie|tickets? de tombola)\b/, 'jeux d’argent'],
  [/\b(faux (papiers|diplomes?|permis|passeports?|billets?)|vends? (diplome|permis de conduire|passeport|visa|acte de naissance|residence))\b/, 'papiers officiels'],
  [/\b(detecteurs? de metaux|drones?|gps traceur espion|brouilleurs?|micro espion|camera espion)\b/, 'matériel sensible soumis à autorisation'],
  [/\b(chardonneret|maknine|tortue grecque|fennec|gazelle vivante|ivoire|corail brut|pieces? romaines?|objets? archeologiques?)\b/, 'espèces protégées ou objets archéologiques'],
]
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ')
export function prohibitedItem(text: string): string | null {
  const t = plain(text)
  return PROHIBITED.find(([re]) => re.test(t))?.[1] ?? null
}

/** Âge révolu à une date (null : date absente ou illisible). */
export function ageOn(birthDate: string | null | undefined, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate ?? '')
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const before = now.getUTCMonth() + 1 < mo || (now.getUTCMonth() + 1 === mo && now.getUTCDate() < d)
  return now.getUTCFullYear() - y - (before ? 1 : 0)
}
/** Âge du consentement pour les données (loi 18-07, art. 8 : le représentant légal consent pour l’enfant) ; majorité civile, 19 ans. */
export const MAJORITY = 19
export const isMinor = (birthDate: string | null | undefined, now = new Date()) => {
  const a = ageOn(birthDate, now)
  return a !== null && a < MAJORITY
}

/**
 * Données hébergées hors d’Algérie : la personne donne son accord exprès (loi 18-07, art. 45, dérogation à l’art. 44). Un seul
 * interrupteur : `false` le jour où la base passe sur un serveur en Algérie ; les demandes d’accord disparaissent du site.
 */
export const HOSTED_ABROAD: boolean = true

/** Conservation des rendez-vous de santé passés : 12 mois, puis effacement (promesse de la page Confidentialité). */
export const APPOINTMENT_RETENTION_MONTHS = 12
export function retentionLimit(months: number, now = new Date()): Date {
  const d = new Date(now)
  d.setUTCMonth(d.getUTCMonth() - months)
  return d
}

/** Déclaration demandée à l’annonceur, selon l’annonce (null : aucune). */
export type AdDeclaration = 'emploi' | 'vacances' | 'agrement'
export function adDeclaration(a: { category: string; sub?: string | null; deal?: string | null; pro: boolean }): AdDeclaration | null {
  // Loi 04-19, art. 18 : l’employeur notifie chaque poste vacant à l’ANEM, à la commune ou à un organisme agréé.
  if (a.category === 'emploi') return a.sub === 'offre' || a.sub === 'stage' ? 'emploi' : null
  if (a.category !== 'immobilier') return null
  // Décret 09-18 (agences) et loi 11-04 (promoteurs) : un professionnel de l’immobilier exerce avec un agrément.
  if (a.pro) return 'agrement'
  // Circulaire interministérielle du 16 juin 2012 (« logement chez l’habitant ») : déclaration à la commune.
  return a.deal === 'location-vacances' ? 'vacances' : null
}
export const AD_DECLARATION_TEXT: Record<AdDeclaration, string> = {
  emploi: 'J’ai signalé ce poste à l’ANEM, à la commune ou à une agence de placement agréée.',
  vacances: 'J’ai déclaré cette location de vacances à la commune (APC).',
  agrement: 'Mon activité immobilière a un agrément en cours de validité.',
}
