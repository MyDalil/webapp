/**
 * Règles pures de l’espace pro (11 déc. 2026, maquette ProEspace) : liste « À ne pas oublier » calculée depuis les
 * vrais champs de la fiche, complétion, quota de photos, dimensions d’une image. Testé (`ficheRules.test.ts`).
 */
import { L } from '@/platform/shell/dashboard/textCore'

export type FicheCollection = 'practitioners' | 'providers' | 'places'
export type Kind = 'sante' | 'services' | 'lieu'
export const KIND_OF: Record<FicheCollection, Kind> = { practitioners: 'sante', providers: 'services', places: 'lieu' }
/** États qu’un établissement donne lui-même à une demande reçue (« Indésirable » reste à l’équipe, dans /admin). */
export const LEAD_STATES = ['nouveau', 'transmis', 'traite'] as const
export type LeadState = (typeof LEAD_STATES)[number]
export const isLeadState = (v: unknown): v is LeadState => (LEAD_STATES as readonly unknown[]).includes(v)

export const isFicheCollection = (v: unknown): v is FicheCollection => v === 'practitioners' || v === 'providers' || v === 'places'

type D = Record<string, unknown>
const has = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' ? v.trim().length > 0 : v !== null && v !== undefined && v !== false)
const n = (v: unknown) => (Array.isArray(v) ? v.length : 0)

/** [clé, libellé (champ), section de Ma fiche, fait ?] — libellés et sections de la maquette. */
export type Todo = { key: string; label: string; section: string; sec: string; done: boolean }
type Rule = [key: string, label: string, section: string, sec: string, done: (d: D, x: { agenda?: boolean }) => boolean]

const SP = L('Horaires d’ouverture exceptionnels')
const RULES: Record<Kind, Rule[]> = {
  sante: [
    ['photo', L('Photo'), L('Photos'), 'photos', (d) => has(d.photo) || has(d.photos)],
    ['pres', L('Présentation'), L('Votre fiche'), 'info', (d) => has(d.bio)],
    ['dipl', L('Diplômes'), L('Diplômes'), 'dipl', (d) => has(d.diplomas)],
    ['cab', L('Nom du cabinet ou de la clinique'), L('Cabinet'), 'cab', (d) => has(d.cabinetName)],
    ['addr', L('Adresse'), L('Cabinet'), 'cab', (d) => has(d.address)],
    ['tel', L('Téléphone du cabinet'), L('Cabinet'), 'cab', (d) => has(d.phone)],
    ['tarif', L('Tarif'), L('Consultations'), 'consult', (d) => has(d.fee)],
    ['pay', L('Paiement'), L('Consultations'), 'consult', (d) => has(d.payment)],
    ['motifs', L('Motifs de consultation'), L('Motifs de consultation'), 'motifs', (d) => has(d.motifs)],
    ['consignes', L('Consignes'), L('Consignes'), 'consignes', (d) => has(d.consignes)],
    ['delais', L('Délais de prise de rendez-vous'), L('Délais de prise de rendez-vous'), 'delais', (d) => d.minNoticeHours != null && d.horizonDays != null && d.cancelNoticeHours != null],
    ['horaires', L('Horaires de consultation'), L('Horaires de consultation'), 'horaires', (d) => has(d.weekly)],
    ['spec', SP, SP, 'spec', (d) => has(d.specialHours)],
    ['abs', L('Absences et congés'), L('Absences et congés'), 'abs', (d) => has(d.closures)],
    ['lang', L('Langues parlées'), L('Langues parlées'), 'lang', (d) => has(d.languages)],
    ['msg', L('Demandes de patients'), L('Demandes de patients'), 'msg', (d) => d.acceptsPatientRequests === true],
    ['agenda', L('Agenda'), L('Agenda'), 'agenda', (_d, x) => Boolean(x.agenda)],
  ],
  services: [
    ['photo', L('Photo'), L('Photos'), 'photos', (d) => has(d.photo) || has(d.photos)],
    ['pres', L('Présentation'), L('Votre fiche'), 'info', (d) => has(d.bio)],
    ['exp', L('Années d’expérience'), L('Votre fiche'), 'info', (d) => d.experienceYears != null],
    ['clientele', L('Clientèle acceptée'), L('Votre fiche'), 'info', (d) => has(d.clientele)],
    ['lang', L('Langues parlées'), L('Votre fiche'), 'info', (d) => has(d.languages)],
    ['presta', L('Activités'), L('Prestations'), 'presta', (d) => has(d.offers)],
    ['pay', L('Moyens de paiement acceptés'), L('Prestations'), 'presta', (d) => has(d.payment)],
    ['zone', L('Commune de base'), L('Zone'), 'zone', (d) => has(d.baseCommune)],
    ['communes', L('Communes desservies'), L('Zone'), 'zone', (d) => d.wholeWilaya === true || has(d.communes)],
    ['dispo', L('Disponibilités'), L('Disponibilités'), 'dispo', (d) => has(d.weekly)],
    ['spec', SP, SP, 'spec', (d) => has(d.specialHours)],
    ['closures', L('Absences et congés'), L('Absences et congés'), 'closures', (d) => has(d.closures)],
    ['delais', L('Délais'), L('Délais'), 'delais', (d) => d.minNoticeHours != null && d.horizonDays != null && d.cancelNoticeHours != null],
    ['verif', L('Vérifications'), L('Vérifications'), 'verif', (d) => d.identityVerified === true && d.legalVerified === true],
    ['msg', L('Messagerie'), L('Messagerie'), 'msg', (d) => d.messagingEnabled !== false],
  ],
  lieu: [
    ['logo', L('Logo'), L('Informations'), 'info', (d) => has(d.logo)],
    ['cover', L('Photo de couverture'), L('Photos'), 'photos', (d) => n(d.photos) >= 1],
    ['photos', L('Photos'), L('Photos'), 'photos', (d) => n(d.photos) >= 2],
    ['intro', L('Présentation'), L('Informations'), 'info', (d) => has(d.intro)],
    ['nameAr', L('Nom en arabe'), L('Informations'), 'info', (d) => has(d.nameAr)],
    ['nameEn', L('Nom en anglais'), L('Informations'), 'info', (d) => has(d.nameEn)],
    ['addr', L('Adresse complète'), L('Coordonnées'), 'coord', (d) => has(d.address)],
    ['tel', L('Téléphone'), L('Coordonnées'), 'coord', (d) => has(d.phone)],
    ['email', L('Email'), L('Coordonnées'), 'coord', (d) => has(d.email)],
    ['web', L('Site web'), L('Coordonnées'), 'coord', (d) => has(d.website)],
    ['insta', L('Instagram'), L('Coordonnées'), 'coord', (d) => has(d.instagram)],
    ['fb', L('Facebook'), L('Coordonnées'), 'coord', (d) => has(d.facebook)],
    ['horaires', L('Horaires'), L('Horaires'), 'horaires', (d) => has(d.hours)],
    ['spec', SP, SP, 'spec', (d) => has(d.specialHours)],
    ['lang', L('Langues parlées sur place'), L('Langues parlées sur place'), 'lang', (d) => has(d.languages)],
    ['msg', L('Messagerie'), L('Messagerie'), 'msg', (d) => d.messagingEnabled === true],
  ],
}

/** Points « À ne pas oublier » : ce qui reste d’abord. */
export function todosOf(kind: Kind, doc: D, extra: { agenda?: boolean } = {}): Todo[] {
  const all = RULES[kind].map(([key, label, section, sec, done]) => ({ key, label, section, sec, done: done(doc, extra) }))
  return [...all.filter((t) => !t.done), ...all.filter((t) => t.done)]
}

/** Complétion de la fiche = points faits / points au total (arrondi). */
export const completion = (todos: Todo[]) => (todos.length ? Math.round((todos.filter((t) => t.done).length / todos.length) * 100) : 0)

/** Une section est « Complet » quand tous ses points sont faits (ou qu’elle n’en a aucun). */
export const sectionDone = (todos: Todo[], sec: string) => todos.filter((t) => t.sec === sec).every((t) => t.done)

/** Quota de photos : Gratuit = réglage (1 par défaut) ; Pro et Premium vides = sans limite de formule (20 au plus). */
export function photoQuotaFor(plan: 'gratuit' | 'pro' | 'premium', quota?: Record<string, number | null | undefined> | null): number {
  const v = quota?.[plan]
  const fallback = plan === 'gratuit' ? 1 : null
  const max = typeof v === 'number' && v >= 0 ? v : fallback
  return max == null ? 20 : Math.min(20, max)
}

/** Largeur et hauteur d’une image JPEG ou PNG (en-tête), sinon null. */
export function imageSize(b: Buffer | Uint8Array): { width: number; height: number; type: 'image/png' | 'image/jpeg' } | null {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
    return { width: v.getUint32(16), height: v.getUint32(20), type: 'image/png' }
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null
      const marker = b[i + 1]
      const len = (b[i + 2] << 8) | b[i + 3]
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8], type: 'image/jpeg' }
      i += 2 + len
    }
  }
  return null
}
