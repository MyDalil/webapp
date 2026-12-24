import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'
import { SECTORS } from '@/platform/referentiel/catalog'
import { introDuMetier, metierEcrit, nomDuCollege } from '@/modules/annuaire/metierEcrit'
import { HORS_ANNUAIRE, MEME_LIEU, METIER_TROUVE } from '@/modules/annuaire/data/metiersTrouves'
import { placeRow } from '@/modules/annuaire/search'
import { indexRows, removeRow } from '@/platform/search/store'

/**
 * Toutes les catégories rangées d’après le métier (24 déc. 2026, demande de Rad : « qu’en est-il de toutes les autres ? »).
 * 1. Métier écrit dans le nom, français ou arabe : `metierEcrit`. 2. Nom muet : métier trouvé en ligne, fiche par fiche (`METIER_TROUVE`).
 * 3. Ni lieu de soin ni catégorie : mis de côté en brouillon, motif dans les notes. 4. Même cabinet en double : une fiche gardée, l’autre redirige.
 * Rien n’est supprimé : valeurs d’avant dans `sauvegardes.places_metiers_20261224` (`down` les remet). Une fiche inscrite par son propriétaire
 * ou retouchée à la main dans /admin n’est pas déplacée. Recherche mise à jour pour ces fiches seulement.
 */
const NAME = '20261224_230000_metiers_toutes_categories'
const JOUR = '2026-12-24'
type Row = { id: number; slug: string; name: string; name_ar: string | null; intro: string | null; category: string; city: string }
type Patch = { id: number; name: string; intro: string | null; sector: string; category: string }

export const up = deferred(NAME, async ({ db, payload }: MigrateUpArgs): Promise<void> => {
  const rubrique = new Map(SECTORS.flatMap((s) => s.categories.map((c) => [c, s.slug] as const)))
  const trouve = new Map(Object.entries(METIER_TROUVE).flatMap(([c, slugs]) => slugs.map((s) => [s, c] as const)))
  const { rows } = await db.execute(sql`SELECT id, slug, name, name_ar, intro, category, city FROM places WHERE deleted_at IS NULL AND _status = 'published' AND owner_id IS NULL`)
  const list = rows as unknown as Row[]
  const patches = list.flatMap((r): Patch[] => {
    const vers = (r.category === 'Laboratoires' ? trouve.get(r.slug) : undefined) ?? metierEcrit(r.name, r.name_ar, r.category)
    const sector = vers ? rubrique.get(vers) : undefined
    return vers && sector && vers !== r.category ? [{ id: r.id, name: nomDuCollege(r.name, vers), intro: introDuMetier(r.intro, r.city, vers), sector, category: vers }] : []
  })
  const by = new Map(list.map((r) => [r.slug, r]))
  const cote = [
    ...Object.entries(HORS_ANNUAIRE).flatMap(([slug, motif]) => (by.get(slug)?.category === 'Laboratoires' ? [{ id: by.get(slug)!.id, note: `Mis de côté le ${JOUR} : ${motif}` }] : [])),
    ...MEME_LIEU.flatMap(([slug, garde]) => (by.has(slug) && by.has(garde) ? [{ id: by.get(slug)!.id, note: `Doublon mis de côté le ${JOUR} : garde /adresses/${garde}` }] : [])),
  ]
  const ids = [...patches, ...cote].map((x) => x.id)
  if (!ids.length) return
  const touched = sql`(SELECT value::int FROM json_array_elements_text(${JSON.stringify(ids)}::json))`
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS sauvegardes`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS sauvegardes.places_metiers_20261224 AS SELECT id, name, intro, sector, category, _status, source_notes FROM places WHERE id IN ${touched}`)

  for (let i = 0; i < patches.length; i += 500) {
    const src = sql`json_to_recordset(${JSON.stringify(patches.slice(i, i + 500))}::json) AS x(id int, name text, intro text, sector text, category text)`
    // Versions d’abord : elles se comparent à l’ancienne valeur de la fiche. Un brouillon retouché à la main n’est pas modifié.
    await db.execute(sql`UPDATE _places_v v SET
        version_name = CASE WHEN v.version_name IS NOT DISTINCT FROM p.name THEN x.name ELSE v.version_name END,
        version_intro = CASE WHEN v.version_intro IS NOT DISTINCT FROM p.intro THEN x.intro ELSE v.version_intro END,
        version_sector = x.sector::${sql.raw('"enum__places_v_version_sector"')}, version_category = x.category
      FROM ${src}, places p WHERE p.id = x.id AND v.parent_id = x.id AND v.latest = true AND v.version_category IS NOT DISTINCT FROM p.category`)
    await db.execute(sql`UPDATE places p SET name = x.name, intro = x.intro, sector = x.sector::${sql.raw('"enum_places_sector"')}, category = x.category, updated_at = now() FROM ${src} WHERE p.id = x.id`)
  }
  for (const c of cote) {
    await db.execute(sql`UPDATE _places_v SET version__status = 'draft' WHERE parent_id = ${c.id} AND latest = true`)
    await db.execute(sql`UPDATE places SET _status = 'draft', source_notes = ${c.note} || coalesce(' · ' || source_notes, ''), updated_at = now() WHERE id = ${c.id}`)
    await removeRow(payload, 'adresse', c.id)
  }
  for (let i = 0; i < patches.length; i += 100) {
    const { docs } = await payload.find({ collection: 'places', where: { and: [{ id: { in: patches.slice(i, i + 100).map((p) => p.id) } }, { _status: { equals: 'published' } }] }, limit: 100, depth: 0, overrideAccess: true })
    await indexRows(payload, docs.flatMap((d) => placeRow(d) ?? []))
  }
  payload.logger.info(`Métiers : ${patches.length} fiches rangées dans leur vraie catégorie, ${cote.length} mises de côté`)
})

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`UPDATE _places_v v SET version_name = b.name, version_intro = b.intro, version_sector = b.sector::text::${sql.raw('"enum__places_v_version_sector"')}, version_category = b.category, version__status = b._status::text::${sql.raw('"enum__places_v_version_status"')}
    FROM sauvegardes.places_metiers_20261224 b WHERE v.parent_id = b.id AND v.latest = true`)
  await db.execute(sql`UPDATE places p SET name = b.name, intro = b.intro, sector = b.sector, category = b.category, _status = b._status, source_notes = b.source_notes FROM sauvegardes.places_metiers_20261224 b WHERE p.id = b.id`)
}
