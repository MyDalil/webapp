import type { Payload } from 'payload'

/**
 * Savoir-faire de l’agent : lecture ciblée et sélection pour un message.
 * Les savoir-faire validés sont gardés en cache mémoire 5 min (vidé à chaque modification de la collection).
 * Sélection sans IA ni index : mots du message ↔ titre, déclencheur et mots-clés. Toute erreur est avalée par
 * l’appelant : la mémoire ne bloque jamais une réponse.
 */
export type Statut = 'propose' | 'valide' | 'refuse' | 'retire'
export type Savoir = {
  id: number
  titre: string
  quand: string
  consigne: string
  motsCles?: string | null
  portee: 'si_pertinent' | 'toujours'
  statut: Statut
  remplace?: number | { id: number } | null
  proposePar?: string | null
  origine?: string | null
  validePar?: number | { id: number } | null
  decideLe?: string | null
  usages?: number | null
  dernierUsage?: string | null
  updatedAt?: string
}

export const SLUG = 'savoir-faire'
/** Savoir-faire envoyés au modèle par message, au plus. */
export const MAX_PAR_MESSAGE = 8
/** Taille du bloc « savoir-faire » dans la consigne du modèle, au plus. */
export const MAX_CARACTERES = 4000
export const CACHE_MS = 5 * 60_000

let cache: { at: number; list: Savoir[] } | null = null
export function resetSavoirCache() {
  cache = null
}

const STOP = new Set(['avec', 'dans', 'pour', 'sans', 'sous', 'vers', 'chez', 'plus', 'moins', 'tout', 'tous', 'toute', 'toutes', 'cette', 'celle', 'celui', 'ceux', 'leur', 'leurs', 'notre', 'votre', 'nous', 'vous', 'elle', 'elles', 'mais', 'donc', 'alors', 'aussi', 'comme', 'quand', 'faire', 'fais', 'fait', 'peux', 'peut', 'merci', 'bonjour', 'salam', 'est-ce', 'quoi', 'quel', 'quelle', 'quels', 'quelles', 'entre', 'avant', 'apres', 'depuis', 'encore', 'deja', 'tres', 'bien', 'etre', 'avoir', 'sont', 'sera', 'cela', 'ceci', 'dalil'])

/** Minuscules sans accents. */
export const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Mots porteurs de sens (4 lettres au moins, hors mots outils), racine grossière (pluriel retiré). */
export function mots(s: string): Set<string> {
  const out = new Set<string>()
  for (const w of norm(s).split(/[^\p{L}\p{N}]+/u)) {
    if (w.length < 4 || STOP.has(w)) continue
    out.add(w.length > 4 && /[sx]$/.test(w) ? w.slice(0, -1) : w)
  }
  return out
}

/** Score d’un savoir-faire pour un message : mots communs (mots-clés et titre comptent double). */
export function score(s: Pick<Savoir, 'titre' | 'quand' | 'motsCles'>, message: Set<string>): number {
  if (!message.size) return 0
  const fort = mots(`${s.titre} ${s.motsCles ?? ''}`)
  const faible = mots(s.quand)
  let n = 0
  for (const w of message) n += fort.has(w) ? 2 : faible.has(w) ? 1 : 0
  return n
}

/** Savoir-faire à donner au modèle pour ce message : règles « toujours » puis les plus proches, dans la limite de taille. */
export function pertinents(list: Savoir[], message: string, max = MAX_PAR_MESSAGE): Savoir[] {
  const m = mots(message)
  const actifs = list.filter((s) => s.statut === 'valide')
  const toujours = actifs.filter((s) => s.portee === 'toujours')
  const proches = actifs
    .filter((s) => s.portee !== 'toujours')
    .map((s) => ({ s, n: score(s, m) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || (b.s.usages ?? 0) - (a.s.usages ?? 0))
    .map((x) => x.s)
  const out: Savoir[] = []
  let size = 0
  for (const s of [...toujours, ...proches]) {
    if (out.length >= max) break
    const len = bloc(s).length
    if (size + len > MAX_CARACTERES) continue
    out.push(s)
    size += len
  }
  return out
}

/** Texte d’un savoir-faire pour le modèle. */
export const bloc = (s: Pick<Savoir, 'id' | 'titre' | 'quand' | 'consigne'>) => `[${s.id}] ${s.titre}\nQuand : ${s.quand}\nConsigne : ${s.consigne}`

/** Même titre, à l’accent et à la casse près. */
export const memeTitre = (a: string, b: string) => norm(a).replace(/\W+/g, ' ').trim() === norm(b).replace(/\W+/g, ' ').trim()

/** Savoir-faire validés (cache 5 min). */
export async function valides(payload: Payload, now = Date.now()): Promise<Savoir[]> {
  if (cache && now - cache.at < CACHE_MS) return cache.list
  const r = await payload.find({ collection: SLUG as never, where: { statut: { equals: 'valide' } } as never, sort: '-usages', limit: 200, depth: 0, overrideAccess: true, pagination: false })
  cache = { at: now, list: r.docs as unknown as Savoir[] }
  return cache.list
}

export async function getSavoir(payload: Payload, id: number): Promise<Savoir | null> {
  return ((await payload.findByID({ collection: SLUG as never, id, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Savoir | null) ?? null
}

/** Compte les savoir-faire appliqués par l’agent (ceux qu’il cite dans sa réponse finale). */
export async function noterUsages(payload: Payload, ids: number[], connus: Savoir[]): Promise<void> {
  const at = new Date().toISOString()
  for (const id of new Set(ids)) {
    const s = connus.find((x) => x.id === id)
    if (!s) continue
    await payload.update({ collection: SLUG as never, id, data: { usages: (s.usages ?? 0) + 1, dernierUsage: at } as never, depth: 0, overrideAccess: true, context: { skipAudit: true } })
  }
}
