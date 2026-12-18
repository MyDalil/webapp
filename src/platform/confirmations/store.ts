import type { Payload } from 'payload'

/** Durée d’une demande gardée : celle d’un bouton signé (7 jours) et un peu plus. */
const TTL_MS = 8 * 24 * 3600 * 1000

type Row = { id: number; action: string; entree: unknown; statut: string; titre?: string; resultat?: string; createdAt: string; updatedAt?: string }

/** Garde une demande ; renvoie son numéro. */
export async function holdConfirm(payload: Payload, d: { action: string; input: Record<string, unknown>; titre: string; userId?: number }): Promise<number> {
  const doc = await payload.create({ collection: 'confirmations' as never, overrideAccess: true, depth: 0, data: { action: d.action, entree: d.input, titre: d.titre.slice(0, 200), demandePar: d.userId, statut: 'attente' } as never })
  return (doc as unknown as { id: number }).id
}

/** Demande encore en attente et récente ; null sinon. */
export async function takeConfirm(payload: Payload, id: number): Promise<{ action: string; input: Record<string, unknown> } | null> {
  const doc = (await payload.findByID({ collection: 'confirmations' as never, id, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Row | null
  if (!doc || doc.statut !== 'attente' || Date.now() - Date.parse(doc.createdAt) > TTL_MS) return null
  const input = doc.entree && typeof doc.entree === 'object' && !Array.isArray(doc.entree) ? (doc.entree as Record<string, unknown>) : {}
  return { action: doc.action, input }
}

/** Clôt une demande (faite ou échec) : elle ne peut plus servir. */
export async function closeConfirm(payload: Payload, id: number, ok: boolean, resultat: string): Promise<void> {
  await payload.update({ collection: 'confirmations' as never, id, overrideAccess: true, depth: 0, data: { statut: ok ? 'faite' : 'echec', resultat: resultat.slice(0, 2000) } as never })
}

/**
 * Décision déjà prise (18 déc. 2026, décision à deux) : qui a tranché et quand, pour le dire à celui qui clique ensuite.
 * Null si la demande est encore en attente ou introuvable.
 */
export async function decidedConfirm(payload: Payload, id: number): Promise<string | null> {
  const doc = (await payload.findByID({ collection: 'confirmations' as never, id, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Row | null
  if (!doc || doc.statut === 'attente') return null
  const first = String(doc.resultat ?? '').split('\n')[0].slice(0, 160)
  return first || (doc.statut === 'faite' ? 'Déjà fait.' : 'Déjà tenté, en échec.')
}
