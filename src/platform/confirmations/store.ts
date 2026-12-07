import type { Payload } from 'payload'

/** Opérations à confirmer : préparation, prise (usage unique), clôture. Testé (`store.test.ts`). */
export const SLUG = 'operations'
export const TTL_DAYS = 7

export type Operation = { id: number; titre: string; action: string; entree: Record<string, unknown>; statut: string; expireLe: string; demandePar?: number | { id: number } | null }

/** Clés qu’une référence signée sait porter seule (« x-practitioners-12 », « d-ok-9 », « h-stop »). */
const REF_KEYS = new Set(['id', 'collection', 'mode', 'decision', 'confirmer'])

/**
 * Vrai quand une référence signée courte ne suffit pas : pas de code court, ou un champ obligatoire de l’action
 * qu’elle ne porte pas (motif, champs, liste…). Sans liste des champs obligatoires : toute clé en plus compte.
 */
export const needsOperation = (input: Record<string, unknown>, refFits: boolean, required?: readonly string[]) =>
  !refFits || (required ? required.some((k) => !REF_KEYS.has(k)) : Object.keys(input).some((k) => !REF_KEYS.has(k) && input[k] !== undefined))

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

/** Libellé lisible : titre de l’action + aperçu de l’entrée. */
export function operationTitle(title: string, input: Record<string, unknown>): string {
  const parts = Object.entries(input)
    .filter(([k, v]) => k !== 'confirmer' && v !== undefined && v !== null && v !== '')
    .map(([k, v]) => {
      const s = Array.isArray(v) ? (v.length > 6 ? `${v.slice(0, 6).join(', ')}… (${v.length})` : v.join(', ')) : typeof v === 'object' ? JSON.stringify(v) : String(v)
      return `${k} : ${clip(s, 120)}`
    })
  return clip(parts.length ? `${title} — ${parts.join(' · ')}` : title, 300)
}

export async function prepareOperation(payload: Payload, o: { action: string; title: string; input: Record<string, unknown>; userId?: number; channel?: string }, now = new Date()): Promise<{ id: number; titre: string }> {
  const { confirmer: _c, ...entree } = o.input
  const titre = operationTitle(o.title, entree)
  const doc = (await payload.create({
    collection: SLUG as never,
    data: { titre, action: o.action, entree, statut: 'a_confirmer', canal: o.channel ?? null, expireLe: new Date(now.getTime() + TTL_DAYS * 86_400_000).toISOString(), demandePar: o.userId ?? null } as never,
    overrideAccess: true,
    depth: 0,
  })) as unknown as { id: number }
  return { id: doc.id, titre }
}

export async function readOperation(payload: Payload, id: number): Promise<Operation | null> {
  return (await payload.findByID({ collection: SLUG as never, id, depth: 0, overrideAccess: true }).catch(() => null)) as Operation | null
}

/** Prend l’opération pour l’exécuter : une seule fois, avant expiration. */
export async function claimOperation(payload: Payload, id: number, now = new Date()): Promise<{ ok: true; op: Operation } | { ok: false; reason: string }> {
  const op = await readOperation(payload, id)
  if (!op) return { ok: false, reason: `Opération n° ${id} introuvable.` }
  if (op.statut !== 'a_confirmer') return { ok: false, reason: `Opération n° ${id} déjà traitée (${op.statut}).` }
  if (new Date(op.expireLe).getTime() < now.getTime()) return { ok: false, reason: `Opération n° ${id} expirée : demandez-la de nouveau.` }
  const r = await payload.update({ collection: SLUG as never, where: { and: [{ id: { equals: id } }, { statut: { equals: 'a_confirmer' } }] }, data: { statut: 'en_cours' } as never, overrideAccess: true, depth: 0 })
  if (!r.docs.length) return { ok: false, reason: `Opération n° ${id} déjà traitée.` }
  return { ok: true, op }
}

export async function closeOperation(payload: Payload, id: number, ok: boolean, resultat: string, userId?: number) {
  await payload.update({ collection: SLUG as never, id, data: { statut: ok ? 'faite' : 'echouee', resultat: clip(resultat, 4000), confirmePar: userId ?? null } as never, overrideAccess: true, depth: 0 })
}
