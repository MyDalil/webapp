import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'

/**
 * Signalement du 2026-12-04 (direction de Princesse Sabrina Batna) : la fiche « Mairie de Batna » affichait le
 * téléphone et le site de ce commerce, collés par l'import OpenStreetMap / Overture. Correction ciblée : seuls ces deux
 * champs sont vidés, et seulement s'ils contiennent encore ces valeurs. Rien d'autre n'est modifié. Idempotente.
 * Valeurs retirées (pour restauration éventuelle) : téléphone +213 56 140 9555, site https://princessesabrina.dzbuild.app/
 */
const SLUG = 'mairie-de-batna'
const BAD_PHONE = '561409555' // 9 derniers chiffres
const BAD_HOST = 'princessesabrina.dzbuild.app'
const digits = (v: unknown) => String(v ?? '').replace(/\D/g, '')

export const up = deferred(
  '20261204_100000_correctif_mairie_batna',
  async ({ payload, req }: MigrateUpArgs): Promise<void> => {
    const { docs } = await payload.find({ collection: 'places', req, overrideAccess: true, depth: 0, limit: 1, where: { slug: { equals: SLUG } }, select: { phone: true, website: true } as never })
    const doc = docs[0] as unknown as { id: number; phone?: string | null; website?: string | null } | undefined
    if (!doc) return
    const data: Record<string, string> = {}
    if (digits(doc.phone).endsWith(BAD_PHONE)) data.phone = ''
    if (String(doc.website ?? '').toLowerCase().includes(BAD_HOST)) data.website = ''
    if (!Object.keys(data).length) return
    await payload.update({ collection: 'places', id: doc.id, req, overrideAccess: true, draft: false, data: data as never })
    payload.logger.info(`Mairie de Batna (n° ${doc.id}) : champs vidés — ${Object.keys(data).join(', ')}`)
  },
  { reindex: false },
)

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  payload.logger.warn('Correctif Mairie de Batna : valeurs non restaurées (coordonnées d’un commerce tiers).')
}
