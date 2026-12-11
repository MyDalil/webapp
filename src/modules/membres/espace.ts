/**
 * Réglages du tableau de bord particulier (maquette validée par Rad le 11 déc. 2026), gardés dans `members.space.espace` :
 * préférences, notifications par email, historique (recherches, fiches vues), proches. Fonctions pures, testées.
 */
export type Look = 'L' | 'D' | 'A'
export type Block = 'cal' | 'msg' | 'hist' | 'near'
export type NotifKey = 'rdv' | 'wait' | 'dem' | 'msg' | 'sante' | 'news'
export type HistoryItem = { id: string; k: 'search' | 'view'; text: string; href: string; at: string }
export type Proche = { id: string; firstName: string; lastName: string; birthDate: string; phone: string; email: string; sex: 'Femme' | 'Homme' }
export type Prefs = { look: Look; hidden: Block[]; geo: boolean; lang: 'fr' | 'ar' | 'en'; history: boolean }
export type Espace = { prefs: Prefs; notifs: Record<NotifKey, boolean>; history: HistoryItem[]; proches: Proche[]; displayName: string }

export const HISTORY_MAX = 100
export const PROCHES_MAX = 20
export const BLOCKS: Block[] = ['cal', 'msg', 'hist', 'near']
export const NOTIF_KEYS: NotifKey[] = ['rdv', 'wait', 'dem', 'msg', 'sante', 'news']
/** Emails envoyés aujourd’hui : activés par défaut ; « Rappels Santé » et la newsletter : sur demande. */
export const DEFAULT_NOTIFS: Record<NotifKey, boolean> = { rdv: true, wait: true, dem: true, msg: true, sante: false, news: false }
export const DEFAULT_PREFS: Prefs = { look: 'A', hidden: [], geo: false, lang: 'fr', history: true }

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)

export function readEspace(raw: unknown): Espace {
  const e = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const p = (e.prefs ?? {}) as Record<string, unknown>
  const n = (e.notifs ?? {}) as Record<string, unknown>
  return {
    prefs: {
      look: p.look === 'L' || p.look === 'D' || p.look === 'A' ? p.look : DEFAULT_PREFS.look,
      hidden: Array.isArray(p.hidden) ? (p.hidden.filter((b) => (BLOCKS as unknown[]).includes(b)) as Block[]) : [],
      geo: bool(p.geo, DEFAULT_PREFS.geo),
      lang: p.lang === 'ar' || p.lang === 'en' ? p.lang : 'fr',
      history: bool(p.history, DEFAULT_PREFS.history),
    },
    notifs: Object.fromEntries(NOTIF_KEYS.map((k) => [k, bool(n[k], DEFAULT_NOTIFS[k])])) as Record<NotifKey, boolean>,
    history: Array.isArray(e.history) ? (e.history as HistoryItem[]).filter((h) => h && h.text && (h.k === 'search' || h.k === 'view')).slice(0, HISTORY_MAX) : [],
    proches: Array.isArray(e.proches) ? (e.proches as Proche[]).filter((x) => x && x.firstName).slice(0, PROCHES_MAX) : [],
    displayName: str(e.displayName, 60),
  }
}

/** Ajout en tête ; une même entrée (type + lien) remonte au lieu d’être répétée ; 100 au plus. */
export function pushHistory(list: HistoryItem[], item: Omit<HistoryItem, 'id' | 'at'>, now = new Date()): HistoryItem[] {
  const text = str(item.text, 120)
  const href = str(item.href, 300)
  if (!text || !href.startsWith('/')) return list
  const rest = list.filter((h) => !(h.k === item.k && h.href === href))
  return [{ id: `${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`, k: item.k, text, href, at: now.toISOString() }, ...rest].slice(0, HISTORY_MAX)
}

/** Proche validé (prénom obligatoire), ou un message d’erreur. */
export function cleanProche(b: Record<string, unknown>, id: string): Proche | { error: string } {
  const firstName = str(b.firstName, 60)
  if (!firstName) return { error: 'Prénom obligatoire.' }
  const birthDate = /^\d{4}-\d{2}-\d{2}$/.test(String(b.birthDate ?? '')) ? String(b.birthDate) : ''
  const email = str(b.email, 120)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Email invalide.' }
  return { id, firstName, lastName: str(b.lastName, 60), birthDate, phone: str(b.phone, 30), email, sex: b.sex === 'Homme' ? 'Homme' : 'Femme' }
}

/** Mise à jour partielle des préférences et notifications (valeurs inconnues ignorées). */
export function patchEspace(e: Espace, b: Record<string, unknown>): Espace {
  const next: Espace = { ...e, prefs: { ...e.prefs }, notifs: { ...e.notifs } }
  const p = (b.prefs ?? {}) as Record<string, unknown>
  if (p.look === 'L' || p.look === 'D' || p.look === 'A') next.prefs.look = p.look
  if (Array.isArray(p.hidden)) next.prefs.hidden = p.hidden.filter((x) => (BLOCKS as unknown[]).includes(x)) as Block[]
  if (typeof p.geo === 'boolean') next.prefs.geo = p.geo
  if (p.lang === 'fr' || p.lang === 'ar' || p.lang === 'en') next.prefs.lang = p.lang
  if (typeof p.history === 'boolean') next.prefs.history = p.history
  const n = (b.notifs ?? {}) as Record<string, unknown>
  for (const k of NOTIF_KEYS) if (typeof n[k] === 'boolean') next.notifs[k] = n[k] as boolean
  if (typeof b.displayName === 'string') next.displayName = str(b.displayName, 60)
  return next
}
