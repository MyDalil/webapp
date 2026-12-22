import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'
import { communesAll } from '@/platform/referentiel/communes'
import { cityName, knownCities, plainAddress, plainIntro, plainName, plainPhone, plainWebsite, reclassify } from '@/modules/annuaire/cleaning'
import { duplicatesToHide, type DupRow } from '@/modules/annuaire/duplicatesGroups'

/**
 * Nettoyage des fiches après l’audit « peigne fin » (22 déc. 2026, demande de Rad). Rien n’est supprimé :
 * chaque valeur changée est d’abord copiée dans `sauvegardes.places_peigne_fin_20261222` (`down` la remet).
 * 1. Lot du 19 déc. corrigé : une gare, un hôtel et une station-service de même nom ne sont pas des doublons (catégories
 *    différentes) ; ces fiches sont remises en ligne.
 * 2. Numéros d’urgence (« +213 17 » ne joint personne → « 17 »), une seule écriture par ville, adresses, sites, noms,
 *    phrases d’introduction, catégories dont le métier est écrit dans le nom.
 * 3. Doublons : même nom, même catégorie, même wilaya, même téléphone, à moins de 2 km → une fiche gardée, l’autre mise de
 *    côté ; son ancienne adresse redirige (`keptPlaceSlug`).
 */
const NAME = '20261222_190000_peigne_fin_fiches'
const NOTE = 'Doublon mis de côté le 2026-12-22 : '
const OLD_NOTE = 'Doublon mis de côté le 2026-12-19 : '
/** Siège de Naftal : la source l’a mis sur ses stations-service, rangées en « Services automobiles ». */
const NAFTAL = '+21321383370'

type Row = { id: number; slug: string; name: string; intro: string | null; sector: string; category: string; city: string; wilaya: string; address: string | null; phone: string | null; email: string | null; website: string | null; lat: number | null; lng: number | null; source_provider: string | null }
const FIELDS = ['name', 'intro', 'sector', 'category', 'city', 'address', 'phone', 'email', 'website'] as const
type Patch = { id: number } & Record<(typeof FIELDS)[number], string | null>

export const up = deferred(NAME, async ({ db, payload }: MigrateUpArgs): Promise<void> => {
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS sauvegardes`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS sauvegardes.places_peigne_fin_20261222 AS
    SELECT id, name, intro, sector, category, city, address, phone, email, website, _status, source_notes FROM places`)

  // 1. Fausses paires du 19 déc. : catégories différentes. Le Palais d’El Mouradia est bien le même lieu, rangé deux fois.
  const back = await db.execute(sql`UPDATE places d SET _status = 'published', source_notes = nullif(regexp_replace(d.source_notes, ${'^' + OLD_NOTE + '[^·]*( · )?'}, ''), '')
    FROM places k WHERE d.source_notes LIKE ${OLD_NOTE + '%'} AND k.slug = substring(d.source_notes from 'garde /adresses/([a-z0-9-]+)')
      AND k.category <> d.category AND d.slug <> 'palais-d-el-mouradia' RETURNING d.id`)

  // 2. Valeurs des fiches.
  const { rows } = await db.execute(sql`SELECT id, slug, name, intro, sector::text, category, city, wilaya::text, address, phone, email, website, lat::float8, lng::float8, source_provider::text FROM places WHERE deleted_at IS NULL`)
  const list = rows as unknown as Row[]
  const communes = communesAll()
  const known = knownCities(list)
  const patches: Patch[] = []
  const foreign: { id: number; note: string }[] = []
  for (const r of list) {
    const city = r.city ? cityName(r.city, Number(r.wilaya), r, communes as never, known) : r.city
    const cls = reclassify(r.name, r.category) ?? (r.phone === NAFTAL && r.category === 'Services automobiles' ? { sector: r.sector, category: 'Stations-service', intro: 'Station-service' } : null)
    let intro = r.intro ? plainIntro(r.intro, r.city, city) : r.intro
    if (cls && intro?.includes(` à ${city}`)) intro = cls.intro + intro.slice(intro.indexOf(` à ${city}`))
    let phone = plainPhone(r.phone)
    // Numéro d’un autre pays posé par la source sur un lieu d’Algérie : retiré de la fiche, gardé dans les notes internes.
    if (phone && r.source_provider === 'overture' && /^\+(?!213|33)/.test(phone) && !['Ambassades', 'Consulats'].includes(r.category)) {
      foreign.push({ id: r.id, note: `Numéro étranger retiré le 2026-12-22 : ${phone}` })
      phone = null
    }
    const next: Patch = { id: r.id, name: plainName(r.name), intro, sector: cls?.sector ?? r.sector, category: cls?.category ?? r.category, city, address: plainAddress(r.address, city), phone, email: r.email?.replace(/\\n|\s/g, '') || null, website: plainWebsite(r.website) }
    // Vide et absent se valent : une ligne n’est écrite que si une valeur visible change.
    if (FIELDS.some((f) => (next[f] || null) !== (r[f] || null))) patches.push(next)
  }
  for (let i = 0; i < patches.length; i += 1000) {
    const chunk = JSON.stringify(patches.slice(i, i + 1000))
    const src = sql`json_to_recordset(${chunk}::json) AS x(id int, name text, intro text, sector text, category text, city text, address text, phone text, email text, website text)`
    // Versions d’abord : elles se comparent à l’ancienne valeur de la fiche. Un brouillon retouché à la main n’est pas modifié.
    await db.execute(sql`UPDATE _places_v v SET
        version_name = CASE WHEN v.version_name IS NOT DISTINCT FROM p.name THEN x.name ELSE v.version_name END,
        version_intro = CASE WHEN v.version_intro IS NOT DISTINCT FROM p.intro THEN x.intro ELSE v.version_intro END,
        version_sector = CASE WHEN v.version_category IS NOT DISTINCT FROM p.category THEN x.sector::text::${sql.raw('"enum__places_v_version_sector"')} ELSE v.version_sector END,
        version_category = CASE WHEN v.version_category IS NOT DISTINCT FROM p.category THEN x.category ELSE v.version_category END,
        version_city = CASE WHEN v.version_city IS NOT DISTINCT FROM p.city THEN x.city ELSE v.version_city END,
        version_address = CASE WHEN v.version_address IS NOT DISTINCT FROM p.address THEN x.address ELSE v.version_address END,
        version_phone = CASE WHEN v.version_phone IS NOT DISTINCT FROM p.phone THEN x.phone ELSE v.version_phone END,
        version_website = CASE WHEN v.version_website IS NOT DISTINCT FROM p.website THEN x.website ELSE v.version_website END
      FROM ${src}, places p WHERE p.id = x.id AND v.parent_id = x.id`)
    await db.execute(sql`UPDATE places p SET name = x.name, intro = x.intro, sector = x.sector::${sql.raw('"enum_places_sector"')}, category = x.category, city = x.city,
        address = x.address, phone = x.phone, email = x.email, website = x.website, updated_at = now()
      FROM ${src} WHERE p.id = x.id`)
  }
  for (const f of foreign) await db.execute(sql`UPDATE places SET source_notes = ${f.note} || coalesce(' · ' || source_notes, '') WHERE id = ${f.id}`)

  // 3. Doublons, après le nettoyage des villes et des catégories.
  const dup = await db.execute(sql`SELECT id, slug, concat_ws('|', lower(dalil_unaccent(name)), category, wilaya, right(regexp_replace(phone, '[^0-9]', '', 'g'), 9)) AS key, lat::float8 AS lat, lng::float8 AS lng,
      ((CASE WHEN coalesce(address, '') <> '' THEN 2 ELSE 0 END) + (CASE WHEN coalesce(website, '') <> '' THEN 1 ELSE 0 END) + (CASE WHEN coalesce(email, '') <> '' THEN 1 ELSE 0 END) + coalesce(score, 0) / 1000.0)::float8 AS rich
    FROM places WHERE _status = 'published' AND deleted_at IS NULL AND lat IS NOT NULL AND lng IS NOT NULL AND name NOT LIKE '%nom à compléter%'
      AND length(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g')) >= 9`)
  const pairs = duplicatesToHide(dup.rows as unknown as DupRow[], 2)
  for (const { keep, drop } of pairs) {
    await db.execute(sql`UPDATE places k SET email = coalesce(nullif(k.email, ''), d.email), website = coalesce(nullif(k.website, ''), d.website), address = coalesce(nullif(k.address, ''), d.address)
      FROM places d WHERE k.id = ${keep.id} AND d.id = ${drop.id}`)
    await db.execute(sql`UPDATE places SET _status = 'draft', source_notes = ${NOTE + 'garde /adresses/' + keep.slug} || coalesce(' · ' || source_notes, '') WHERE id = ${drop.id}`)
  }
  payload.logger.info(`Peigne fin : ${back.rows.length} fiches remises en ligne, ${patches.length} corrigées (dont ${foreign.length} numéros étrangers), ${pairs.length} doublons mis de côté`)
})

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`UPDATE places p SET name = b.name, intro = b.intro, sector = b.sector, category = b.category, city = b.city, address = b.address, phone = b.phone, email = b.email,
      website = b.website, _status = b._status, source_notes = b.source_notes
    FROM sauvegardes.places_peigne_fin_20261222 b WHERE p.id = b.id`)
}
