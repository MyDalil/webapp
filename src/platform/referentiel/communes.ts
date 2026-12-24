import data from './communes.json'
import { WILAYAS } from './catalog'
import { referenceSync } from '../data/store'

/**
 * Communes d’Algérie (Wikidata, CC0), importées par `scripts/import/fetch-communes.mjs`.
 * `id` stable = code wilaya + nom (ex. « 16-bab-el-oued »). Coordonnées = centre de la commune,
 * pour un calcul de distance interne, sans service de géocodage tiers.
 */
export type Commune = { id: string; name: string; ar: string | null; wilaya: number; lat: number | null; lng: number | null; qid: string }

/** Copie de secours du code ; la source de vérité est Neon (`reference-data`, clé « communes »). */
const FILE = data as Commune[]
let memo: { src: Commune[]; byId: Map<string, Commune>; ar: Map<string, string> } | null = null
function current() {
  const src = referenceSync<Commune[]>('communes', FILE)
  if (memo?.src !== src) memo = { src, byId: new Map(src.map((c) => [c.id, c])), ar: new Map(src.filter((c) => c.ar).map((c) => [String(c.ar).replace(/^بلدية\s+/, '').trim(), c.name])) }
  return memo
}
/** Toutes les communes (Neon d’abord, copie du code sinon). */
export const communesAll = (): Commune[] => current().src
/** @deprecated Copie figée du code : préférer `communesAll()`. */
export const COMMUNES = FILE

export const commune = (id: string | null | undefined) => (id ? current().byId.get(id) ?? null : null)
/** Nom de commune en lettres latines quand la source l’a écrit en arabe (« العاشور » → « El Achour »). */
export const latinCity = (s?: string | null) => (s && /[\u0600-\u06ff]/.test(s) && !/[a-z]/i.test(s) ? (current().ar.get(s.trim().replace(/^بلدية\s+/, '')) ?? s) : s ?? '')
export const communeName = (id: string | null | undefined) => commune(id)?.name ?? null
export const communesOf = (wilaya: number | string) => communesAll().filter((c) => c.wilaya === Number(wilaya))

/** Centre d’une commune, sinon chef-lieu de la wilaya (commune du même nom) : repère approximatif d’une carte. */
export function centreOf(id: string | null | undefined, wilaya: number | string | null | undefined): [number, number] | null {
  const own = commune(id)
  if (own?.lat != null && own.lng != null) return [own.lat, own.lng]
  const flat = (s: string) => s.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()
  const name = flat(WILAYAS.find((w) => String(w.code) === String(wilaya))?.name ?? '')
  const list = communesOf(wilaya ?? 0).filter((x) => x.lat != null && x.lng != null)
  // Wilaya récente : sa commune est encore rangée sous l’ancienne wilaya.
  const c = name ? (list.find((x) => flat(x.name) === name) ?? list.find((x) => flat(x.name).startsWith(name)) ?? communesAll().find((x) => x.lat != null && x.lng != null && flat(x.name) === name)) : undefined
  // Chef-lieu écrit autrement : le milieu de la wilaya, repère approximatif.
  if (c) return [c.lat!, c.lng!]
  // Chefs-lieux absents de la source : repère approximatif.
  const absent: Record<string, [number, number]> = { bordjbadjimokhtar: [21.33, 0.95], ainouessara: [35.45, 2.9] }
  if (absent[name]) return absent[name]
  return !list.length ? null : [list.reduce((n, x) => n + x.lat!, 0) / list.length, list.reduce((n, x) => n + x.lng!, 0) / list.length]
}

/** Distance à vol d’oiseau entre deux centres de communes (km), ou null si une coordonnée manque. */
export function distanceKm(a: string, b: string) {
  const x = commune(a)
  const y = commune(b)
  if (x?.lat == null || x.lng == null || y?.lat == null || y.lng == null) return null
  const rad = Math.PI / 180
  const dLat = (y.lat - x.lat) * rad
  const dLng = (y.lng - x.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(x.lat * rad) * Math.cos(y.lat * rad) * Math.sin(dLng / 2) ** 2
  return Math.round(12742 * Math.asin(Math.sqrt(h)))
}
