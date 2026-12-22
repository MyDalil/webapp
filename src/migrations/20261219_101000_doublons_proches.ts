import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'

/**
 * Doublons d’import (19 déc. 2026, audit Muse) : même nom, même ville, à moins de 150 m — 62 fiches sur la base preview.
 * Le même nom dans une ville (« Pharmacie », « Dentiste ») n’est PAS un doublon s’il est loin : ces fiches restent.
 * La fiche la plus complète reste publiée et reçoit les coordonnées qui lui manquent (téléphone, email, site, adresse) ;
 * l’autre passe en brouillon, jamais supprimée, motif dans ses notes, restaurable (`down`).
 */
const NOTE = 'Doublon mis de côté le 2026-12-19 : '

export const up = deferred('20261219_101000_doublons_proches', async ({ db, payload }: MigrateUpArgs): Promise<void> => {
  const { rows } = await db.execute(sql`
    WITH p AS (
      SELECT id, slug, lower(dalil_unaccent(name)) AS n, city, lat, lng,
        (CASE WHEN coalesce(phone, '') <> '' THEN 4 ELSE 0 END + CASE WHEN coalesce(address, '') <> '' THEN 2 ELSE 0 END
          + CASE WHEN coalesce(website, '') <> '' THEN 1 ELSE 0 END + coalesce(score, 0) / 1000.0) AS rich
      FROM places WHERE _status = 'published' AND deleted_at IS NULL AND lat IS NOT NULL AND lng IS NOT NULL)
    SELECT a.id AS a, b.id AS b, a.rich AS ra, b.rich AS rb, a.slug AS sa, b.slug AS sb
    FROM p a JOIN p b ON a.n = b.n AND a.city = b.city AND a.id < b.id
    WHERE 111.32 * sqrt(power(a.lat - b.lat, 2) + power(cos(radians(a.lat)) * (a.lng - b.lng), 2)) < 0.15`)
  const done = new Set<number>()
  let n = 0
  for (const r of rows as Array<{ a: number; b: number; ra: number; rb: number; sa: string; sb: string }>) {
    if (done.has(r.a) || done.has(r.b)) continue
    const [keep, drop, keepSlug] = Number(r.ra) >= Number(r.rb) ? [r.a, r.b, r.sa] : [r.b, r.a, r.sb]
    await db.execute(sql`UPDATE places k SET
        phone = coalesce(nullif(k.phone, ''), d.phone), email = coalesce(nullif(k.email, ''), d.email),
        website = coalesce(nullif(k.website, ''), d.website), address = coalesce(nullif(k.address, ''), d.address)
      FROM places d WHERE k.id = ${keep} AND d.id = ${drop}`)
    await db.execute(sql`UPDATE places SET _status = 'draft', source_notes = ${NOTE + 'garde /adresses/' + keepSlug} || coalesce(' · ' || source_notes, '') WHERE id = ${drop}`)
    await db.execute(sql`DELETE FROM search_index WHERE type = 'adresse' AND id = ${String(drop)}`)
    done.add(drop)
    n++
  }
  payload.logger.info(`Doublons proches mis de côté : ${n}`)
})

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`UPDATE places SET _status = 'published', source_notes = nullif(regexp_replace(source_notes, ${'^' + NOTE + '[^·]*( · )?'}, ''), '')
    WHERE source_notes LIKE ${NOTE + '%'}`)
}
