import type { Tone } from '@/platform/shell/dashboard/icons'
import type { Look } from '@/platform/shell/dashboard/Shell'
import type { Kind, Todo } from '../../ficheRules'
import type { DashText } from '@/platform/shell/dashboard/textCore'

/** Données sérialisées de l’espace pro (préparées côté serveur, pages /espace-pro/*). */
export type ProFiche = { key: string; collection: 'practitioners' | 'providers' | 'places'; id: number; name: string; kindLabel: string; initial: string; kind: Kind }
export type ProThread = { get: string; post: string; compose: string }
/** État réglable depuis la ligne (présence d’un rendez-vous passé, état d’une demande reçue) : boutons de la ligne, l’état actuel enfoncé. */
export type ActChoose = { url: string; id?: number; value: string; opts: [string, string][] }
export type ActItem = { id: string; tab: string; top: string; big: string; title: string; sub: string; status: string; tone: Tone; tag?: string; isNew?: boolean; decide?: string; href?: string; thread?: ProThread; choose?: ActChoose }
export type Kpi = { label: string; value: string; delta: string; color: string; dFg: string }
export type ProPhoto = { id: number; url: string; views: number }
export type PlanCard = { code: 'gratuit' | 'pro' | 'premium'; name: string; month: string; year: string; feats: string[] }
export type ProData = {
  /** Libellés traduits de la page (vide en français). */
  text: DashText
  me: { initial: string; photo: string | null; look: Look; unread: number }
  fiches: ProFiche[]
  fiche: ProFiche & { slug: string; path: string; meta: string; plan: 'gratuit' | 'pro' | 'premium'; verified: boolean; tag?: string; draft: boolean; noAds: boolean }
  doc: Record<string, unknown>
  todos: Todo[]
  pct: number
  activity: { title: string; tabs: [string, string][]; items: ActItem[]; side: { label: string; hint: string; sec?: string; tab?: string }[]; pending: number }
  kpis: Kpi[]
  bars: number[]
  axis: [string, string, string]
  split: { label: string; pct: number }[]
  photos: ProPhoto[]
  quota: { max: number; plan: 'gratuit' | 'pro' | 'premium' }
  sub: { plan: string; status: string; dates: string; cta: string }
  history: { plan: string; dates: string; status: string; tone: Tone }[]
  plans: PlanCard[]
  free: number
  agenda: { google: string; apple: string; outlook: string } | null
  wilayas: { code: number; name: string }[]
  activities: { value: string; label: string }[]
  /** Catalogue des activités par catégorie (ajout d’une prestation) et activités soumises au casier judiciaire. */
  activityGroups: { label: string; items: [string, string][] }[]
  sensitive: string[]
  messagesHref: string
}
