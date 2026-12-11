/**
 * Règles pures de l’espace pro (11 déc. 2026, maquette ProEspace) : liste « À ne pas oublier » calculée depuis les
 * vrais champs de la fiche, complétion, quota de photos, dimensions d’une image. Testé (`ficheRules.test.ts`).
 */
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

const SP = 'Horaires d’ouverture exceptionnels'
const RULES: Record<Kind, Rule[]> = {
  sante: [
    ['photo', 'Photo', 'Photos', 'photos', (d) => has(d.photo) || has(d.photos)],
    ['pres', 'Présentation', 'Votre fiche', 'info', (d) => has(d.bio)],
    ['dipl', 'Diplômes', 'Diplômes', 'dipl', (d) => has(d.diplomas)],
    ['cab', 'Nom du cabinet ou de la clinique', 'Cabinet', 'cab', (d) => has(d.cabinetName)],
    ['addr', 'Adresse', 'Cabinet', 'cab', (d) => has(d.address)],
    ['tel', 'Téléphone du cabinet', 'Cabinet', 'cab', (d) => has(d.phone)],
    ['tarif', 'Tarif', 'Consultations', 'consult', (d) => has(d.fee)],
    ['pay', 'Paiement', 'Consultations', 'consult', (d) => has(d.payment)],
    ['motifs', 'Motifs de consultation', 'Motifs de consultation', 'motifs', (d) => has(d.motifs)],
    ['consignes', 'Consignes', 'Consignes', 'consignes', (d) => has(d.consignes)],
    ['delais', 'Délais de prise de rendez-vous', 'Délais de prise de rendez-vous', 'delais', (d) => d.minNoticeHours != null && d.horizonDays != null && d.cancelNoticeHours != null],
    ['horaires', 'Horaires de consultation', 'Horaires de consultation', 'horaires', (d) => has(d.weekly)],
    ['spec', SP, SP, 'spec', (d) => has(d.specialHours)],
    ['abs', 'Absences et congés', 'Absences et congés', 'abs', (d) => has(d.closures)],
    ['lang', 'Langues parlées', 'Langues parlées', 'lang', (d) => has(d.languages)],
    ['msg', 'Demandes de patients', 'Demandes de patients', 'msg', (d) => d.acceptsPatientRequests === true],
    ['agenda', 'Agenda', 'Agenda', 'agenda', (_d, x) => Boolean(x.agenda)],
  ],
  services: [
    ['photo', 'Photo', 'Photos', 'photos', (d) => has(d.photo) || has(d.photos)],
    ['pres', 'Présentation', 'Votre fiche', 'info', (d) => has(d.bio)],
    ['exp', 'Années d’expérience', 'Votre fiche', 'info', (d) => d.experienceYears != null],
    ['clientele', 'Clientèle acceptée', 'Votre fiche', 'info', (d) => has(d.clientele)],
    ['lang', 'Langues parlées', 'Votre fiche', 'info', (d) => has(d.languages)],
    ['presta', 'Activités', 'Prestations', 'presta', (d) => has(d.offers)],
    ['pay', 'Moyens de paiement acceptés', 'Prestations', 'presta', (d) => has(d.payment)],
    ['zone', 'Commune de base', 'Zone', 'zone', (d) => has(d.baseCommune)],
    ['communes', 'Communes desservies', 'Zone', 'zone', (d) => d.wholeWilaya === true || has(d.communes)],
    ['dispo', 'Disponibilités', 'Disponibilités', 'dispo', (d) => has(d.weekly)],
    ['spec', SP, SP, 'spec', (d) => has(d.specialHours)],
    ['closures', 'Absences et congés', 'Absences et congés', 'closures', (d) => has(d.closures)],
    ['delais', 'Délais', 'Délais', 'delais', (d) => d.minNoticeHours != null && d.horizonDays != null && d.cancelNoticeHours != null],
    ['verif', 'Vérifications', 'Vérifications', 'verif', (d) => d.identityVerified === true && d.legalVerified === true],
    ['msg', 'Messagerie', 'Messagerie', 'msg', (d) => d.messagingEnabled !== false],
  ],
  lieu: [
    ['logo', 'Logo', 'Informations', 'info', (d) => has(d.logo)],
    ['cover', 'Photo de couverture', 'Photos', 'photos', (d) => n(d.photos) >= 1],
    ['photos', 'Photos', 'Photos', 'photos', (d) => n(d.photos) >= 2],
    ['intro', 'Présentation', 'Informations', 'info', (d) => has(d.intro)],
    ['nameAr', 'Nom en arabe', 'Informations', 'info', (d) => has(d.nameAr)],
    ['nameEn', 'Nom en anglais', 'Informations', 'info', (d) => has(d.nameEn)],
    ['addr', 'Adresse complète', 'Coordonnées', 'coord', (d) => has(d.address)],
    ['tel', 'Téléphone', 'Coordonnées', 'coord', (d) => has(d.phone)],
    ['email', 'Email', 'Coordonnées', 'coord', (d) => has(d.email)],
    ['web', 'Site web', 'Coordonnées', 'coord', (d) => has(d.website)],
    ['insta', 'Instagram', 'Coordonnées', 'coord', (d) => has(d.instagram)],
    ['fb', 'Facebook', 'Coordonnées', 'coord', (d) => has(d.facebook)],
    ['horaires', 'Horaires', 'Horaires', 'horaires', (d) => has(d.hours)],
    ['spec', SP, SP, 'spec', (d) => has(d.specialHours)],
    ['lang', 'Langues parlées sur place', 'Langues parlées sur place', 'lang', (d) => has(d.languages)],
    ['msg', 'Messagerie', 'Messagerie', 'msg', (d) => d.messagingEnabled === true],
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
