import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'
import data from '@/modules/contenus/officiel/data/etapes-20261222.json'

/**
 * Démarches sans étapes ni pièces (22 déc. 2026, audit « peigne fin ») : 16 fiches complétées depuis les pages actuelles du
 * ministère de l’Intérieur. Un champ déjà rempli n’est jamais remplacé ; les autres fiches renvoient à la page officielle.
 * Légalisation : trois fiches décrivaient la même démarche (mêmes pages du MAE). La plus complète reste
 * (`legalisation-documents-tasdik`) ; les deux autres sont mises en brouillon et leurs adresses redirigent (`siteRoutes.ts`).
 */
const NAME = '20261222_200000_demarches_etapes'
const SAME = ['legalisation-documents-mae', 'legalisation-par-la-poste-tasdik']
const CHECKED = '2026-12-22'
type Entry = { source: { url: string; title: string }; steps?: string[]; documents?: string[]; where?: string; delay?: string }
type Doc = { id: number; steps?: unknown[] | null; documents?: unknown[] | null; where?: string | null; delay?: string | null; sources?: { url: string; title: string; checked: string }[] | null }

export const up = deferred(NAME, async ({ payload }: MigrateUpArgs): Promise<void> => {
  const find = async (slug: string) => (await payload.find({ collection: 'procedures', where: { slug: { equals: slug } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as unknown as Doc | undefined
  let filled = 0
  for (const [slug, e] of Object.entries(data as unknown as Record<string, Entry>)) {
    const doc = await find(slug)
    if (!doc) continue
    const patch: Record<string, unknown> = {}
    if (e.steps && !doc.steps?.length) patch.steps = e.steps.map((text) => ({ text }))
    if (e.documents && !doc.documents?.length) patch.documents = e.documents.map((text) => ({ text }))
    if (e.where && !doc.where) patch.where = e.where
    if (e.delay && !doc.delay) patch.delay = e.delay
    if (!Object.keys(patch).length) continue
    const others = (doc.sources ?? []).filter((s) => s.url !== e.source.url).map(({ url, title, checked }) => ({ url, title, checked }))
    await payload.update({ collection: 'procedures', id: doc.id, overrideAccess: true, data: { ...patch, sources: [{ ...e.source, checked: CHECKED }, ...others] } as never })
    filled++
  }
  for (const slug of SAME) {
    const doc = await find(slug)
    if (doc) await payload.update({ collection: 'procedures', id: doc.id, overrideAccess: true, data: { status: 'draft' } as never })
  }
  payload.logger.info(`Démarches : ${filled} fiches complétées, ${SAME.length} doublons mis en brouillon`)
})

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  // Les textes ajoutés restent (sourcés) ; les deux fiches en double reviennent en ligne.
  for (const slug of SAME) await payload.update({ collection: 'procedures', where: { slug: { equals: slug } }, overrideAccess: true, data: { status: 'published' } as never })
}
