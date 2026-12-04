import 'server-only'
import type { Payload } from 'payload'
import { markReferencesLoaded, referencesLoadedAt, setReference } from './store'

const TTL_MS = 5 * 60_000
let pending: Promise<void> | null = null

/**
 * Charge les référentiels publiés dans le cache mémoire (une requête, colonnes minimales), au plus toutes les
 * 5 minutes par instance. Jamais bloquant pour la page : appelé sans attendre ; en cas d’échec, la copie du code reste.
 */
export function ensureReferences(p: Payload): void {
  if (pending || Date.now() - referencesLoadedAt() < TTL_MS) return
  markReferencesLoaded()
  pending = p
    .find({ collection: 'reference-data' as never, overrideAccess: true, depth: 0, limit: 100, pagination: false, select: { cle: true, donnees: true } as never, where: { _status: { equals: 'published' } } as never })
    .then(({ docs }) => {
      for (const d of docs as unknown as { cle?: string; donnees?: unknown }[]) if (d.cle) setReference(d.cle, d.donnees)
    })
    .catch(() => markReferencesLoaded(Date.now() - TTL_MS + 30_000)) // nouvel essai dans 30 s
    .finally(() => {
      pending = null
    })
}
