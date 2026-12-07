import type { Payload } from 'payload'
import { confirmRef, confirmUrl, signCallback, type CallbackOp } from '@/platform/telegram/callback'
import { needsOperation, prepareOperation } from './store'

export type Confirmation = { op: CallbackOp; ref: string; data: string | null; link: string | null; operation?: { id: number; titre: string } }

/**
 * Référence signée d’une action d’administration à confirmer, quelle que soit son entrée.
 * Publier une fiche : bouton « p » (garde « fiche modifiée depuis »). Entrée qu’une référence porte seule : code court.
 * Sinon (champs, motif, liste de fiches, action sans code) : opération stockée, référence « y-<numéro> ».
 */
export async function confirmationFor(payload: Payload, a: { name: string; title: string; input: Record<string, unknown>; required?: readonly string[]; userId?: number; channel?: string }): Promise<Confirmation> {
  const { input } = a
  const publish = a.name === 'publier_fiche' && typeof input.collection === 'string' && Number.isInteger(input.id)
  if (publish && !needsOperation(input, true, a.required)) {
    const ref = `${input.collection}-${input.id}`
    return { op: 'p', ref, data: signCallback('p', ref), link: confirmUrl('p', ref) }
  }
  const short = confirmRef(a.name, input)
  if (short && !needsOperation(input, true, a.required)) return { op: 'x', ref: short, data: signCallback('x', short), link: confirmUrl('x', short) }
  const operation = await prepareOperation(payload, { action: a.name, title: a.title, input, userId: a.userId, channel: a.channel })
  const ref = `y-${operation.id}`
  return { op: 'x', ref, data: signCallback('x', ref), link: confirmUrl('x', ref), operation }
}
