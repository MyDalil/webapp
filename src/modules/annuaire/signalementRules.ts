/**
 * Signalements d’erreur (4 déc. 2026, décision de Rad) — règles pures, testées, sans base.
 * Principe : aller directement à la fiche fautive par la valeur signalée, changer UNIQUEMENT ce qui est demandé,
 * et bloquer la valeur retirée pour qu’aucun import ne la remette.
 */

/** Champs qu’un signalement peut corriger : nom français (entrée des IA) → champ de la fiche. */
export const FIELD_MAP = {
  telephone: 'phone',
  whatsapp: 'whatsapp',
  site: 'website',
  email: 'email',
  adresse: 'address',
  nom: 'name',
  instagram: 'instagram',
  facebook: 'facebook',
} as const
export type ChampFr = keyof typeof FIELD_MAP
export type PlaceField = (typeof FIELD_MAP)[ChampFr]
export const CHAMPS_FR = Object.keys(FIELD_MAP) as ChampFr[]

export const LABEL: Record<PlaceField, string> = { phone: 'Téléphone', whatsapp: 'WhatsApp', website: 'Site web', email: 'Email', address: 'Adresse', name: 'Nom', instagram: 'Instagram', facebook: 'Facebook' }

/** Champs dont une valeur retirée est bloquée à l’import (coordonnées). */
export const BLOCKABLE: readonly PlaceField[] = ['phone', 'whatsapp', 'website', 'email', 'instagram', 'facebook']

/** 9 derniers chiffres : 0561 40 95 55, +213 56 140 9555 et 213561409555 se valent. Null sous 9 chiffres. */
export function digits9(v: unknown): string | null {
  const d = String(v ?? '').replace(/\D/g, '')
  return d.length >= 9 ? d.slice(-9) : null
}

/** Hôte sans « www. » : https://www.exemple.dz/page → exemple.dz. */
export function hostOf(v: unknown): string | null {
  const s = String(v ?? '').trim()
  if (!s) return null
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
    const h = u.hostname.toLowerCase().replace(/^www\./, '')
    return h.includes('.') ? h : null
  } catch {
    return null
  }
}

/** Valeur comparable d’un champ (même règle pour la recherche, l’inférence et le blocage à l’import). */
export function normalizeFor(field: string, v: unknown): string | null {
  if (v == null || v === '') return null
  if (field === 'phone' || field === 'whatsapp') return digits9(v)
  if (field === 'website' || field === 'instagram' || field === 'facebook') {
    const h = hostOf(v)
    if (!h) return null
    if (field === 'website') return h
    const path = String(v).replace(/^https?:\/\/[^/]+/i, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase()
    return `${h}${path}`
  }
  if (field === 'email') return String(v).trim().toLowerCase() || null
  return String(v).trim().toLowerCase().replace(/\s+/g, ' ') || null
}

const OWN_HOSTS = /(^|\.)mydalil\.com$/i

/** Valeurs repérées dans un texte transféré tel quel : numéros, sites, emails. Les adresses de MyDalil sont ignorées. */
export function extractValues(text: string): { phones: string[]; hosts: string[]; emails: string[] } {
  const t = String(text ?? '')
  const emails = [...new Set((t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []).map((e) => e.toLowerCase()))].filter((e) => !OWN_HOSTS.test(e.split('@')[1]))
  const withoutEmails = t.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ')
  const phones = [...new Set((withoutEmails.match(/(?:\+|00)?\d[\d\s.\-()]{7,}\d/g) ?? []).map(digits9).filter((x): x is string => Boolean(x)))]
  const rawHosts = withoutEmails.match(/\bhttps?:\/\/[^\s)>,;«»"]+|\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|dz|app|net|org|fr|info|biz|io|co|me|site|online|store|shop)\b(?:\/[^\s)>,;«»"]*)?/gi) ?? []
  const hosts = [...new Set(rawHosts.map(hostOf).filter((h): h is string => Boolean(h)))].filter((h) => !OWN_HOSTS.test(h))
  return { phones, hosts, emails }
}

/** Champs de la fiche dont la valeur actuelle correspond à une valeur signalée. */
export function inferFields(place: Record<string, unknown>, v: { phones: string[]; hosts: string[]; emails: string[] }): PlaceField[] {
  const out: PlaceField[] = []
  for (const f of ['phone', 'whatsapp'] as const) if (v.phones.includes(normalizeFor(f, place[f]) ?? '\0')) out.push(f)
  for (const f of ['website', 'instagram', 'facebook'] as const) {
    const h = hostOf(place[f])
    if (h && v.hosts.includes(h)) out.push(f)
  }
  if (v.emails.includes(normalizeFor('email', place.email) ?? '\0')) out.push('email')
  return out
}

export type Change = { champ: PlaceField; ancienneValeur: string | null; nouvelleValeur: string | null }

export const describeChange = (c: Change) => `${LABEL[c.champ]} : ${c.ancienneValeur ?? '—'} → ${c.nouvelleValeur ?? 'supprimé'}`

/** Réponse proposée au signaleur : gabarit fixe (sans IA), phrases courtes, tirets cadratins. */
export function proposeReply(placeName: string, changes: Change[]): string {
  const removed = changes.every((c) => c.nouvelleValeur == null)
  const plural = changes.length > 1
  const lines = changes.map((c) => `— ${LABEL[c.champ]} : ${c.ancienneValeur ?? '—'}${c.nouvelleValeur == null ? '' : ` (remplacé par ${c.nouvelleValeur})`}`)
  return [
    'Madame, Monsieur,',
    '',
    'Merci pour votre signalement.',
    '',
    `Vous avez raison. ${plural ? 'Les informations suivantes figuraient' : 'L’information suivante figurait'} par erreur sur la fiche « ${placeName} » de MyDalil :`,
    ...lines,
    '',
    removed ? `Nous ${plural ? 'les avons supprimées' : 'l’avons supprimée'}. La fiche est à jour.` : 'Nous avons corrigé la fiche. Elle est à jour.',
    `Nous ${plural ? 'les avons' : 'l’avons'} aussi ${plural ? 'bloquées' : 'bloquée'} : ${plural ? 'elles ne réapparaîtront' : 'elle ne réapparaîtra'} pas lors d’une prochaine mise à jour.`,
    '',
    'Nous vous prions de nous excuser pour la gêne occasionnée.',
    '',
    'Cordialement,',
    '',
    'L’Équipe MyDalil',
    'salam@mydalil.com',
  ].join('\n')
}

/** Valeurs bloquées par fiche : id → champ → valeurs normalisées. */
export type BlockMap = Map<number, Map<string, Set<string>>>

export function buildBlockMap(rows: { place: number; champ: string; ancienneValeur: string | null }[]): BlockMap {
  const m: BlockMap = new Map()
  for (const r of rows) {
    const n = normalizeFor(r.champ, r.ancienneValeur)
    if (!n || !(BLOCKABLE as readonly string[]).includes(r.champ)) continue
    const byField = m.get(r.place) ?? new Map<string, Set<string>>()
    const set = byField.get(r.champ) ?? new Set<string>()
    set.add(n)
    byField.set(r.champ, set)
    m.set(r.place, byField)
  }
  return m
}

export function isBlocked(m: BlockMap, place: number, field: string, value: unknown): boolean {
  const n = normalizeFor(field, value)
  return Boolean(n && m.get(place)?.get(field)?.has(n))
}
