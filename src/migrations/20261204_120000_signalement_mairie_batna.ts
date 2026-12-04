import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'

/**
 * Historique du signalement du 2026-12-04 (direction de Princesse Sabrina Batna) sur la fiche « Mairie de Batna ».
 * La correction elle-même est faite par `20261204_100000_correctif_mairie_batna`. Ici : le signalement « réponse
 * envoyée » qui BLOQUE à l’import le téléphone et le site du commerce pour cette fiche (`importPlaces`).
 * Idempotente : rien si la fiche est absente ou si le signalement existe déjà.
 */
const SLUG = 'mairie-de-batna'
const RESUME = 'Mairie de Batna — téléphone, site web (coordonnées de Princesse Sabrina Batna)'

export const up = deferred(
  '20261204_120000_signalement_mairie_batna',
  async ({ payload, req }: MigrateUpArgs): Promise<void> => {
    const { docs } = await payload.find({ collection: 'places', req, overrideAccess: true, depth: 0, limit: 1, where: { slug: { equals: SLUG } }, select: { name: true } as never })
    const place = docs[0] as unknown as { id: number } | undefined
    if (!place) return
    const existing = await payload.count({ collection: 'signalements' as never, req, overrideAccess: true, where: { and: [{ place: { equals: place.id } }, { resume: { equals: RESUME } }] } as never })
    if (existing.totalDocs > 0) return
    await payload.create({
      collection: 'signalements' as never,
      req,
      overrideAccess: true,
      depth: 0,
      context: { skipAudit: true },
      data: {
        place: place.id,
        statut: 'repondu',
        resume: RESUME,
        champs: [
          { champ: 'phone', ancienneValeur: '+213 56 140 9555', nouvelleValeur: null },
          { champ: 'website', ancienneValeur: 'https://princessesabrina.dzbuild.app/', nouvelleValeur: null },
        ],
        texte: 'Signalement reçu par courriel le 4 décembre 2026 : le 0561 40 95 55 appartient au commerce Princesse Sabrina Batna, pas à la mairie de Batna. Demande de suppression du numéro et de toute coordonnée du commerce associée à cette administration.',
        canal: 'email',
        reponse: 'Réponse envoyée à la main le 4 décembre 2026 (correction confirmée).',
        reponseEnvoyeeAt: '2026-12-04T09:00:00.000Z',
      } as never,
    })
    payload.logger.info(`Signalement historique créé pour ${SLUG} (valeurs bloquées à l’import).`)
  },
  { reindex: false },
)

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  payload.logger.warn('Signalement Mairie de Batna : conservé (historique et blocage à l’import).')
}
