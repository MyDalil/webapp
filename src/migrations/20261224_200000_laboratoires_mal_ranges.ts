import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'
import { reclassify } from '@/modules/annuaire/cleaning'
import { placeRow } from '@/modules/annuaire/search'
import { indexRows } from '@/platform/search/store'

/**
 * Médecins, dentistes et cliniques rangés dans « Laboratoires » par la source (24 déc. 2026, demande de Rad) : déplacés seulement
 * si la spécialité, le cabinet ou la clinique sont écrits dans le nom (`reclassify`). Aucune fiche supprimée ; valeurs d’avant dans
 * `sauvegardes.places_laboratoires_20261224` (`down` les remet). Moteur de recherche mis à jour pour ces fiches seulement.
 */
const NAME = '20261224_200000_laboratoires_mal_ranges'
type Row = { id: number; name: string; intro: string | null; category: string; city: string }

export const up = deferred(NAME, async ({ db, payload }: MigrateUpArgs): Promise<void> => {
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS sauvegardes`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS sauvegardes.places_laboratoires_20261224 AS SELECT id, category, intro FROM places WHERE category = 'Laboratoires'`)
  const { rows } = await db.execute(sql`SELECT id, name, intro, category, city FROM places WHERE category = 'Laboratoires' AND deleted_at IS NULL`)
  const moved: number[] = []
  for (const r of rows as unknown as Row[]) {
    const to = reclassify(r.name, r.category)
    if (!to || to.category === r.category) continue
    const at = r.intro?.indexOf(` à ${r.city}`) ?? -1
    const intro = at >= 0 ? to.intro + r.intro!.slice(at) : r.intro
    // Un brouillon retouché à la main (autre catégorie) n’est pas modifié.
    await db.execute(sql`UPDATE _places_v SET version_category = ${to.category}, version_intro = CASE WHEN version_intro IS NOT DISTINCT FROM ${r.intro}::text THEN ${intro} ELSE version_intro END
      WHERE parent_id = ${r.id} AND latest = true AND version_category = 'Laboratoires'`)
    await db.execute(sql`UPDATE places SET category = ${to.category}, intro = ${intro}, updated_at = now() WHERE id = ${r.id}`)
    moved.push(r.id)
  }
  for (let i = 0; i < moved.length; i += 100) {
    const { docs } = await payload.find({ collection: 'places', where: { and: [{ id: { in: moved.slice(i, i + 100) } }, { _status: { equals: 'published' } }] }, limit: 100, depth: 0, overrideAccess: true })
    await indexRows(payload, docs.flatMap((d) => placeRow(d) ?? []))
  }
  payload.logger.info(`Laboratoires : ${moved.length} fiches rangées dans leur vraie catégorie`)
})

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`UPDATE _places_v v SET version_category = b.category, version_intro = b.intro FROM sauvegardes.places_laboratoires_20261224 b WHERE v.parent_id = b.id AND v.latest = true`)
  await db.execute(sql`UPDATE places p SET category = b.category, intro = b.intro FROM sauvegardes.places_laboratoires_20261224 b WHERE p.id = b.id`)
}
