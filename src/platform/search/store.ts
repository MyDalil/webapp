import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { isPublicSearchHref } from './publicHref'

/**
 * Index de recherche commun (table `search_index`, Neon) : une ligne par contenu public, tous métiers confondus.
 * Sans accent (`dalil_unaccent`), plein texte français (`tsv`), fautes tolérées (trigrammes).
 * Chaque métier construit ses lignes (il connaît ses libellés) ; le socle les écrit et les interroge.
 */
export type SearchType = 'rubrique' | 'categorie' | 'adresse' | 'praticien' | 'prestataire' | 'annonce' | 'guide' | 'demarche' | 'consulat'
export type SearchRow = {
  type: SearchType
  id: string
  url: string
  title: string
  subtitle?: string | null
  /** Code de wilaya (« 16 »), ou rien si le contenu vaut pour tout le pays. */
  wilaya?: string | null
  /** Texte cherché : libellés, catégories, lieux, synonymes. */
  text: string
  /** Bonus de classement (exemples : négatif). */
  boost?: number
  badge?: string | null
  /** Position (adresses) : classement par proximité quand la recherche nomme une commune ou un quartier. */
  lat?: number | null
  lng?: number | null
}
export type SearchHit = SearchRow & { score: number; distanceKm?: number | null }

type Db = { execute: (q: ReturnType<typeof sql>) => Promise<{ rows: Record<string, unknown>[] }> }
const dbOf = (payload: Payload) => (payload.db as unknown as { drizzle: Db }).drizzle

const clip = (s: string | null | undefined, n: number) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

/** Mots d’une recherche, sans accent ni ponctuation : la même règle qu’en base. */
export const searchWords = (q: string) =>
  q
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length > 1)
    .slice(0, 8)

function values(rows: SearchRow[]) {
  return sql.join(
    rows.map(
      (r) =>
        sql`(${r.type}, ${r.id}, ${clip(r.url, 300)}, ${clip(r.title, 200)}, ${clip(r.subtitle, 200) || null}, ${r.wilaya ?? null}, ${r.boost ?? 0}, ${clip(r.badge, 40) || null}, ${clip(r.text, 4000)}, ${r.lat ?? null}::double precision, ${r.lng ?? null}::double precision)`,
    ),
    sql`, `,
  )
}

const UPSERT_TAIL = sql`
  ON CONFLICT (type, id) DO UPDATE SET url = EXCLUDED.url, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, wilaya = EXCLUDED.wilaya,
    boost = EXCLUDED.boost, badge = EXCLUDED.badge, body = EXCLUDED.body, lat = EXCLUDED.lat, lng = EXCLUDED.lng, updated_at = now()`

/** Ajoute ou met à jour des lignes (par lots de 500). */
export async function indexRows(payload: Payload, rows: SearchRow[]) {
  const db = dbOf(payload)
  const publicRows = rows.filter((r) => isPublicSearchHref(r.url))
  for (let i = 0; i < publicRows.length; i += 500) {
    const part = publicRows.slice(i, i + 500)
    if (part.length) await db.execute(sql`INSERT INTO search_index (type, id, url, title, subtitle, wilaya, boost, badge, body, lat, lng) VALUES ${values(part)} ${UPSERT_TAIL}`)
  }
}

export async function removeRow(payload: Payload, type: SearchType, id: string | number) {
  await dbOf(payload).execute(sql`DELETE FROM search_index WHERE type = ${type} AND id = ${String(id)}`)
}

/** Reconstruit tout un type : les lignes absentes de `rows` sont retirées. */
export async function replaceType(payload: Payload, type: SearchType, rows: SearchRow[]) {
  const stamp = new Date().toISOString()
  await indexRows(payload, rows)
  await dbOf(payload).execute(sql`DELETE FROM search_index WHERE type = ${type} AND updated_at < ${stamp}::timestamptz`)
}

/**
 * Recherche : plein texte français par préfixes (« hopit » trouve « Hôpitaux »), sinon trigrammes (« plombier » trouve « Plomberie »).
 * `wilaya` : contenus de cette wilaya et contenus nationaux.
 */
/**
 * Correspondance exacte : les mots, ou un nom presque pareil (« Khadija » et « Khadidja »). Recherche floue : seulement si rien
 * n’est exact. Avant le 23 déc. 2026, elle complétait toute liste de moins de 40 résultats : « passeport » ramenait des
 * « passengers », « Deramchi » un bureau de poste « Derabla ». Elle est aussi chère (≈ 300 ms sur 48 000 textes).
 * Mêmes règles pour la liste et pour le total (audit A10).
 */
// Un mot : 0,6 (« khadija » trouve « Khadidja »). Plusieurs mots : 0,72 (« mosquée el nour » ne ramène pas toute « Mosquée El … »).
const EXACT = sql`(tsv @@ q.tq OR (q.p <% title_norm AND word_similarity(q.p, title_norm) > CASE WHEN q.p LIKE '% %' THEN 0.72 ELSE 0.6 END))`
const FUZZY = sql`(tsv @@ q.tq OR title_norm % q.p OR q.p <% norm)`
async function matchOf(payload: Payload, tsq: string, phrase: string, filters: ReturnType<typeof sql>) {
  const r = await dbOf(payload).execute(sql`
    WITH q AS (SELECT to_tsquery('french', ${tsq}) AS tq, ${phrase}::text AS p)
    SELECT 1 FROM search_index, q WHERE ${EXACT} ${filters} LIMIT 1`)
  return r.rows.length ? EXACT : FUZZY
}

/**
 * `anyWords: false` : tous les mots doivent correspondre, jamais de repli « un des mots » (19 déc. 2026, audit Muse :
 * « renouveler mon passeport » ramenait les « Énergies renouvelables » par le seul mot « renouvel »).
 */
export async function querySearch(payload: Payload, q: string, opts: { wilaya?: string | null; types?: SearchType[]; limit?: number; offset?: number; near?: { lat: number; lng: number } | null; city?: string | null; anyWords?: boolean } = {}): Promise<SearchHit[]> {
  const words = searchWords(q)
  if (!words.length) return []
  const phrase = words.join(' ')
  const all = words.map((w) => `${w}:*`).join(' & ')
  const some = words.map((w) => `${w}:*`).join(' | ')
  const limit = Math.min(opts.limit ?? 40, 200)
  const wilaya = opts.wilaya ?? null
  // Commune ou quartier nommé : les adresses proches passent devant (bonus décroissant, ~2 km de demi-portée).
  const lat0 = opts.near?.lat ?? null
  const lng0 = opts.near?.lng ?? null
  const km = sql`(111.32 * sqrt(power(lat - ${lat0}::double precision, 2) + power(cos(radians(${lat0}::double precision)) * (lng - ${lng0}::double precision), 2)))`
  const near = lat0 == null ? sql`0` : sql`CASE WHEN lat IS NULL THEN 0 ELSE 3 * exp(-${km} / 2.5) END`
  // Commune nommée (« médecin aït chafâa ») : une adresse de cette commune (sous-titre « Catégorie · Commune ») passe devant
  // les adresses voisines dont le nom ressemble davantage à la demande (Rad, 2026-11-24).
  const city = opts.city ? opts.city.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() : null
  const inCity = city == null ? sql`0` : sql`CASE WHEN lower(dalil_unaccent(coalesce(subtitle, ''))) LIKE ${'%· ' + city} THEN 4 ELSE 0 END`
  const types = opts.types?.length ? sql`AND type IN (${sql.join(opts.types.map((t) => sql`${t}`), sql`, `)})` : sql``
  const filters = sql`AND (${wilaya}::text IS NULL OR wilaya IS NULL OR wilaya = ${wilaya}::text) ${types}`
  const offset = Math.max(0, opts.offset ?? 0)
  const select = async (tsq: string, match: ReturnType<typeof sql>) =>
    (
      await dbOf(payload).execute(sql`
        WITH q AS (SELECT to_tsquery('french', ${tsq}) AS tq, ${phrase}::text AS p)
        SELECT type, id, url, title, subtitle, wilaya, boost, badge, lat, lng,
          (ts_rank(tsv, q.tq) * 4 + similarity(title_norm, q.p) * 2 + word_similarity(q.p, norm) + boost
            + CASE WHEN ${wilaya}::text IS NOT NULL AND wilaya = ${wilaya}::text THEN 0.5 ELSE 0 END + ${near} + ${inCity}) AS score
        FROM search_index, q
        WHERE ${match} ${filters}
        ORDER BY score DESC
        LIMIT ${limit} OFFSET ${offset}`)
    ).rows
  const run = async (tsq: string) => {
    // Première page : la liste exacte dit elle-même si elle est vide (une requête au lieu de deux).
    if (offset === 0) {
      const exact = await select(tsq, EXACT)
      return exact.length ? exact : select(tsq, FUZZY)
    }
    return select(tsq, await matchOf(payload, tsq, phrase, filters))
  }
  let rows = await run(all)
  if (!rows.length && words.length > 1 && opts.anyWords !== false) rows = await run(some)
  return rows.filter((r) => isPublicSearchHref(r.url)).map((r) => ({
    type: r.type as SearchType,
    id: String(r.id),
    url: String(r.url),
    title: String(r.title),
    subtitle: (r.subtitle as string) ?? null,
    wilaya: (r.wilaya as string) ?? null,
    text: '',
    boost: Number(r.boost),
    badge: (r.badge as string) ?? null,
    lat: r.lat == null ? null : Number(r.lat),
    lng: r.lng == null ? null : Number(r.lng),
    score: Number(r.score),
  }))
}

/**
 * Nombre exact de correspondances (mêmes règles que `querySearch`, sans limite) : un total réel, jamais la taille
 * d’une liste tronquée (audit A10).
 */
export async function countSearch(payload: Payload, q: string, opts: { wilaya?: string | null; types?: SearchType[]; anyWords?: boolean } = {}): Promise<number> {
  const words = searchWords(q)
  if (!words.length) return 0
  const phrase = words.join(' ')
  const wilaya = opts.wilaya ?? null
  const types = opts.types?.length ? sql`AND type IN (${sql.join(opts.types.map((t) => sql`${t}`), sql`, `)})` : sql``
  const filters = sql`AND (${wilaya}::text IS NULL OR wilaya IS NULL OR wilaya = ${wilaya}::text) ${types}`
  const run = async (tsq: string) => {
    const match = await matchOf(payload, tsq, phrase, filters)
    return Number(
      (
        await dbOf(payload).execute(sql`
          WITH q AS (SELECT to_tsquery('french', ${tsq}) AS tq, ${phrase}::text AS p)
          SELECT count(*)::int AS n FROM search_index, q
          WHERE ${match} ${filters}`)
      ).rows[0]?.n ?? 0,
    )
  }
  const n = await run(words.map((w) => `${w}:*`).join(' & '))
  return n || words.length < 2 || opts.anyWords === false ? n : run(words.map((w) => `${w}:*`).join(' | '))
}

/**
 * Adresses d’un métier (23 déc. 2026) : toutes celles des catégories `cats`, et celles d’autres catégories dont le nom dit le
 * métier (`also`). Avec un point de départ, de la plus proche à la plus lointaine ; sinon les mieux classées. Total exact.
 */
export async function byTrade(
  payload: Payload,
  o: { cats: string[]; also?: { cats: string[]; re: string; not?: string }; wilaya?: string | null; near?: { lat: number; lng: number } | null; radiusKm?: number | null; limit: number; offset?: number },
): Promise<{ hits: (SearchHit & { address: string | null; city: string | null })[]; total: number }> {
  const list = (l: string[]) => sql.join(l.map((x) => sql`${x}`), sql`, `)
  const cat = sql`split_part(s.subtitle, ' · ', 1)`
  const own = o.cats.length ? sql`${cat} IN (${list(o.cats)})` : sql`false`
  const also = o.also ? sql`(${cat} IN (${list(o.also.cats)}) AND s.title_norm ~ ${o.also.re} ${o.also.not ? sql`AND s.title_norm !~ ${o.also.not}` : sql``})` : sql`false`
  const lat0 = o.near?.lat ?? null
  const lng0 = o.near?.lng ?? null
  const km = lat0 == null ? sql`NULL::double precision` : sql`(111.32 * sqrt(power(s.lat - ${lat0}::double precision, 2) + power(cos(radians(${lat0}::double precision)) * (s.lng - ${lng0}::double precision), 2)))`
  const { rows } = await dbOf(payload).execute(sql`
    SELECT s.type, s.id, s.url, s.title, s.subtitle, s.wilaya, s.boost, s.badge, s.lat, s.lng, p.address, p.city, ${km} AS d, count(*) OVER ()::int AS total
    FROM search_index s LEFT JOIN places p ON p.id = CASE WHEN s.type = 'adresse' THEN s.id::int END
    WHERE s.type = 'adresse' AND (${own} OR ${also}) AND s.title NOT LIKE '%nom à compléter%'
      ${o.wilaya ? sql`AND s.wilaya = ${o.wilaya}` : sql``}
      ${lat0 != null && o.radiusKm ? sql`AND s.lat IS NOT NULL AND ${km} <= ${o.radiusKm}` : sql``}
    ORDER BY ${lat0 == null ? sql`` : sql`d NULLS LAST,`} (coalesce(p.phone, '') <> '') DESC, s.boost DESC, p.score DESC NULLS LAST, s.id
    LIMIT ${Math.min(o.limit, 1000)} OFFSET ${Math.max(0, o.offset ?? 0)}`)
  const hits = rows.filter((r) => isPublicSearchHref(r.url)).map((r) => ({
    type: 'adresse' as const,
    id: String(r.id),
    url: String(r.url),
    title: String(r.title),
    subtitle: (r.subtitle as string) ?? null,
    wilaya: (r.wilaya as string) ?? null,
    text: '',
    boost: Number(r.boost),
    badge: (r.badge as string) ?? null,
    lat: r.lat == null ? null : Number(r.lat),
    lng: r.lng == null ? null : Number(r.lng),
    score: 0,
    address: (r.address as string) ?? null,
    city: (r.city as string) ?? null,
    distanceKm: r.d == null ? null : Number(r.d),
  }))
  return { hits, total: Number(rows[0]?.total ?? 0) }
}

/**
 * Adresses d’une catégorie autour d’un point (commune, quartier ou position de l’utilisateur), de la plus proche à la plus
 * lointaine : toutes celles du rayon, plus celles de la commune nommée sans coordonnées. Libellé de catégorie = début du sous-titre.
 */
export async function nearestByCategory(payload: Payload, opts: { category: string; lat: number; lng: number; radiusKm?: number; city?: string | null; limit?: number }): Promise<SearchHit[]> {
  const radius = opts.radiusKm ?? 5
  const km = sql`(111.32 * sqrt(power(lat - ${opts.lat}::double precision, 2) + power(cos(radians(${opts.lat}::double precision)) * (lng - ${opts.lng}::double precision), 2)))`
  const city = opts.city ? sql`OR lower(dalil_unaccent(subtitle)) LIKE ${'% · ' + (searchWords(opts.city).join(' '))}` : sql``
  const { rows } = await dbOf(payload).execute(sql`
    SELECT type, id, url, title, subtitle, wilaya, boost, badge, lat, lng, CASE WHEN lat IS NULL THEN NULL ELSE ${km} END AS d
    FROM search_index
    WHERE type = 'adresse' AND split_part(subtitle, ' · ', 1) = ${opts.category} AND ((lat IS NOT NULL AND ${km} <= ${radius}) ${city})
    ORDER BY d NULLS LAST, boost DESC
    LIMIT ${Math.min(opts.limit ?? 30, 100)}`)
  return rows.filter((r) => isPublicSearchHref(r.url)).map((r) => ({
    type: 'adresse' as const,
    id: String(r.id),
    url: String(r.url),
    title: String(r.title),
    subtitle: (r.subtitle as string) ?? null,
    wilaya: (r.wilaya as string) ?? null,
    text: '',
    boost: Number(r.boost),
    badge: (r.badge as string) ?? null,
    lat: r.lat == null ? null : Number(r.lat),
    lng: r.lng == null ? null : Number(r.lng),
    score: 0,
    distanceKm: r.d == null ? null : Number(r.d),
  }))
}
