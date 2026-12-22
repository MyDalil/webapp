import 'server-only'
import { payload } from '@/platform/http'

/**
 * Secret unique du site, celui de Payload : `PAYLOAD_SECRET`, sinon dérivé de l’URL de la base (payload.config.ts).
 * Seule source autorisée pour signer : lire `process.env.PAYLOAD_SECRET` ailleurs donne une valeur vide quand la
 * variable manque. Sans secret, erreur : rien n’est jamais signé ni accepté avec une valeur vide.
 */
export async function siteSecret(): Promise<string> {
  const s = (await payload()).secret
  if (!s) throw new Error('Secret du site absent : signature refusée.')
  return s
}
