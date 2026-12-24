import { latinize } from '@/platform/referentiel/slug'
import { buildBlockMap, isBlocked, type BlockMap } from './signalementRules'
import type { Payload, PayloadRequest } from 'payload'
import { sql } from '@payloadcms/db-postgres'
import { scorePlace } from './ranking'
import { exclusionReason } from './exclusions'
import { WILAYA_ALIASES, WILAYAS } from '@/platform/referentiel/catalog'
import { SECTORS } from '@/platform/referentiel/catalog'
import { introDuMetier, metierEcrit, nomDuCollege } from './metierEcrit'
import { expectedHealthCategory } from './healthCategory'

/** Fiche prête à importer (recherche documentaire ou OpenStreetMap). Faits seulement, textes rédigés par DALIL. */
export type ImportRecord = {
  id: string
  provider: 'dalil' | 'osm' | 'overture' | 'wikidata'
  name: string
  nameAr?: string | null
  sector: string
  category: string
  wilaya: string | null
  city?: string | null
  address?: string | null
  lat?: number | null
  lng?: number | null
  phone?: string | null
  email?: string | null
  website?: string | null
  facebook?: string | null
  instagram?: string | null
  hours?: { days: string; time: string }[]
  intro?: string | null
  inception?: string | null
  sourceUrl: string
  note?: string | null
  /** Organisme public : coordonnées visibles par tous. */
  publicBody?: boolean
}

const key = (s?: string | null) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const slugify = (s: string) => key(latinize(s)).replace(/ /g, '-')
/** Code officiel d’une wilaya à partir de son nom (variantes d’écriture comprises) ou de son code. */
const code = (name: string | null) => {
  if (name && /^\d{1,2}$/.test(name.trim())) return WILAYAS.some((w) => w.code === Number(name)) ? String(Number(name)) : undefined
  const w = WILAYAS.find((x) => key(x.name) === key(name) || (WILAYA_ALIASES[x.name] ?? []).some((a) => key(a) === key(name)))
  return w ? String(w.code) : undefined
}
const SOURCE_LABEL: Record<ImportRecord['provider'], string> = {
  osm: 'OpenStreetMap — © les contributeurs OpenStreetMap (ODbL)',
  overture: 'Overture Maps — © Overture Maps Foundation (CDLA Permissive 2.0)',
  dalil: 'Source officielle consultée',
  wikidata: 'Wikidata (CC0)',
}
const distanceKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = Math.PI / 180
  const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r)
  return Math.hypot(x, (b.lat - a.lat) * r) * 6371
}
const site = (u?: string | null) => (u ? (/^https?:\/\//.test(u) ? u : `https://${u}`) : undefined)
const email = (e?: string | null) => (e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()) ? e.trim() : undefined)

/**
 * Crée ou complète des fiches. Idempotent (identifiant de source).
 * Une fiche existante au même nom, dans la même wilaya et le même secteur, est COMPLÉTÉE : seuls les champs vides sont remplis,
 * jamais écrasés (le travail de l’équipe et les vérifications restent intacts).
 * Toute fiche créée arrive « Repérée — à vérifier », avec sa source.
 */
type Db = { execute: (q: ReturnType<typeof sql>) => Promise<{ rows: Record<string, unknown>[] }> }

/** Insertion groupée (une requête par lot de 500) : indispensable pour des milliers de fiches au build (base distante). */
async function bulkCreate(db: Db, rows: Record<string, unknown>[]) {
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500)
    const res = await db.execute(sql`
      INSERT INTO places (name, name_ar, sector, category, intro, inception, wilaya, city, place, address, lat, lng, phone, email, website, facebook, instagram,
        show_contacts, verification, slug, _status, score, source_provider, source_external_id, source_url, source_notes)
      SELECT x.name, x.name_ar, x.sector::enum_places_sector, x.category, x.intro, x.inception, x.wilaya::enum_places_wilaya, x.city, x.city, x.address,
        x.lat, x.lng, x.phone, x.email, x.website, x.facebook, x.instagram, x.show_contacts, 'spotted', x.slug, 'published', x.score,
        x.provider::enum_places_source_provider, x.external_id, x.url, x.notes
      FROM jsonb_to_recordset(${JSON.stringify(chunk)}::jsonb) AS x(name text, name_ar text, sector text, category text, intro text, inception text,
        wilaya text, city text, address text, lat numeric, lng numeric, phone text, email text, website text, facebook text, instagram text, show_contacts boolean, slug text,
        score numeric, provider text, external_id text, url text, notes text)
      RETURNING id, source_external_id`)
    const ids = new Map(res.rows.map((r) => [String(r.source_external_id), Number(r.id)]))
    const hours: Record<string, unknown>[] = []
    const sources: Record<string, unknown>[] = []
    for (const r of chunk) {
      const id = ids.get(String(r.external_id))
      if (!id) continue
      ;(r.hours as { days: string; time: string }[]).forEach((h, n) => hours.push({ parent: id, order: n + 1, days: h.days, time: h.time }))
      sources.push({ parent: id, order: 1, label: r.source_label, url: r.url })
    }
    for (const [table, list] of [['places_hours', hours], ['places_sources', sources]] as const) {
      if (!list.length) continue
      const cols = table === 'places_hours' ? sql`days, time` : sql`label, url`
      const pick = table === 'places_hours' ? sql`x.days, x.time` : sql`x.label, x.url`
      await db.execute(sql`
        INSERT INTO ${sql.raw(table)} (_order, _parent_id, id, ${cols})
        SELECT x.order, x.parent, substr(md5(random()::text || clock_timestamp()::text), 1, 24), ${pick}
        FROM jsonb_to_recordset(${JSON.stringify(list)}::jsonb) AS x("order" int, parent int, days text, time text, label text, url text)`)
    }
  }
}

/** Valeurs bloquées par les signalements publiés ou répondus. Table absente (base en retard) : rien de bloqué. */
async function loadBlocked(payload: Payload, req: PayloadRequest | undefined): Promise<BlockMap> {
  try {
    const r = await payload.find({ collection: 'signalements' as never, req, overrideAccess: true, depth: 0, limit: 10000, pagination: false, where: { statut: { in: ['publie', 'repondu'] } } as never, select: { place: true, champs: true } as never })
    const rows = (r.docs as unknown as { place: number | { id: number }; champs?: { champ?: string | null; ancienneValeur?: string | null }[] | null }[]).flatMap((d) =>
      (d.champs ?? []).map((c) => ({ place: typeof d.place === 'object' ? d.place.id : d.place, champ: String(c.champ ?? ''), ancienneValeur: c.ancienneValeur ?? null })),
    )
    return buildBlockMap(rows)
  } catch {
    return new Map()
  }
}

export async function importPlaces(payload: Payload, req: PayloadRequest | undefined, records: ImportRecord[], db?: Db) {
  const ctx = { skipRevalidate: true, skipAudit: true }
  const existing = await payload.find({ collection: 'places', req, overrideAccess: true, limit: 100000, depth: 0, pagination: false, select: { name: true, wilaya: true, sector: true, slug: true, source: true, lat: true, lng: true } as never })
  const byExternal = new Map<string, number>()
  const byName = new Map<string, number>()
  // Position des fiches par nom : deux lieux homonymes éloignés de plus de 300 m sont distincts (mosquées sans nom, chaînes…).
  const where = new Map<number, { lat: number; lng: number }>()
  const slugs = new Set<string>()
  let pendingId = -1
  for (const d of existing.docs as unknown as { id: number; name: string; wilaya?: string | null; sector?: string | null; slug?: string; lat?: number | null; lng?: number | null; source?: { externalId?: string | null } }[]) {
    if (d.source?.externalId) byExternal.set(d.source.externalId, d.id)
    byName.set(`${key(d.name)}|${d.wilaya ?? ''}|${d.sector ?? ''}`, d.id)
    if (d.lat != null && d.lng != null) where.set(d.id, { lat: Number(d.lat), lng: Number(d.lng) })
    if (d.slug) slugs.add(d.slug)
  }
  // Valeurs retirées par un signalement publié (petite table, une seule lecture) : jamais remises par un import.
  const blocked = await loadBlocked(payload, req)
  let created = 0
  let completed = 0
  let skipped = 0
  const pending: Record<string, unknown>[] = []
  for (const record of records) {
    // Santé : la catégorie suit le nom quand il la contredit (vétérinaire, pharmacie, laboratoire, cabinet médical).
    const fixed = record.sector === 'sante-soins' ? expectedHealthCategory(record.name ?? '', record.category) : null
    // Toutes rubriques : le métier écrit dans le nom l’emporte sur la catégorie de la source (24 déc. 2026).
    const ecrit = metierEcrit(record.name ?? '', record.nameAr, fixed ?? record.category)
    const rubrique = ecrit ? SECTORS.find((s) => s.categories.includes(ecrit))?.slug : undefined
    const r = ecrit && rubrique ? { ...record, sector: rubrique, category: ecrit, name: nomDuCollege(record.name, ecrit), intro: introDuMetier(record.intro ?? null, record.city || record.wilaya || '', ecrit) } : fixed ? { ...record, category: fixed } : record
    const wilaya = code(r.wilaya)
    // Lieux exclus de DALIL (musique, zaouïas, chiisme, alcool) : jamais importés.
    if (!wilaya || !r.name || !r.city && !r.wilaya || exclusionReason(r)) {
      skipped++
      continue
    }
    const city = r.city || r.wilaya || ''
    const facts = {
      nameAr: r.nameAr || undefined,
      address: r.address || undefined,
      lat: r.lat ?? undefined,
      lng: r.lng ?? undefined,
      phone: r.phone || undefined,
      email: email(r.email),
      website: site(r.website),
      facebook: r.facebook || undefined,
      instagram: r.instagram || undefined,
      hours: r.hours?.length ? r.hours : undefined,
      intro: r.intro || undefined,
      inception: r.inception || undefined,
      // Source publique affichée sur la fiche (attribution ODbL pour OpenStreetMap).
      sources: [{ label: SOURCE_LABEL[r.provider], url: r.sourceUrl }],
    }
    // Même nom, même wilaya ET même secteur : un bureau de poste « Timgad » ne complète jamais le site archéologique (audit D05).
    const homonym = byName.get(`${key(r.name)}|${wilaya}|${r.sector}`)
    const at = homonym != null ? where.get(homonym) : undefined
    const far = at && r.lat != null && r.lng != null && distanceKm(at, { lat: r.lat, lng: r.lng }) > 0.3
    const id = byExternal.get(r.id) ?? (far ? undefined : homonym)
    if (byExternal.has(r.id)) {
      skipped++ // déjà importée depuis cette source : rien à refaire
      continue
    }
    if (id != null && id < 0) {
      skipped++ // doublon dans le même lot
      continue
    }
    try {
      if (id) {
        const cur = (await payload.findByID({ collection: 'places', id, req, overrideAccess: true, depth: 0 })) as unknown as Record<string, unknown>
        const fill = Object.fromEntries(Object.entries(facts).filter(([k, v]) => v !== undefined && !isBlocked(blocked, id, k, v) && (cur[k] === null || cur[k] === undefined || cur[k] === '' || (Array.isArray(cur[k]) && !(cur[k] as unknown[]).length))))
        if (Object.keys(fill).length) {
          await payload.update({ collection: 'places', id, req, overrideAccess: true, context: ctx, data: { ...fill, ...(r.publicBody ? { showContacts: true } : {}) } as never })
          completed++
        } else skipped++
        continue
      }
      let slug = slugify(key(r.name).includes(key(city)) ? r.name : `${r.name} ${city}`).slice(0, 90)
      if (slugs.has(slug)) slug = `${slug}-${slugify(r.id.split(/[:/]/).pop() ?? String(created))}`.slice(0, 110)
      slugs.add(slug)
      if (db) {
        pending.push({
          name: r.name, name_ar: facts.nameAr ?? null, sector: r.sector, category: r.category, intro: facts.intro ?? null, inception: facts.inception ?? null,
          wilaya, city, address: facts.address ?? null, lat: facts.lat ?? null, lng: facts.lng ?? null, phone: facts.phone ?? null, email: facts.email ?? null,
          website: facts.website ?? null, facebook: facts.facebook ?? null, instagram: facts.instagram ?? null, show_contacts: Boolean(r.publicBody), slug, provider: r.provider, external_id: r.id, url: r.sourceUrl, notes: r.note ?? null,
          hours: facts.hours ?? [], source_label: facts.sources[0].label,
          score: scorePlace({ verification: 'spotted', intro: facts.intro, lat: facts.lat, lng: facts.lng, hours: facts.hours, phone: facts.phone, website: facts.website }),
        })
        const pid = pendingId--
        byExternal.set(r.id, pid)
        byName.set(`${key(r.name)}|${wilaya}|${r.sector}`, pid)
        if (r.lat != null && r.lng != null) where.set(pid, { lat: r.lat, lng: r.lng })
        created++
        continue
      }
      const doc = await payload.create({
        collection: 'places',
        req,
        overrideAccess: true,
        context: ctx,
        data: {
          _status: 'published',
          slug,
          name: r.name,
          sector: r.sector,
          category: r.category,
          wilaya,
          city,
          place: city,
          ...facts,
          showContacts: Boolean(r.publicBody),
          verification: 'spotted',
          source: { provider: r.provider, externalId: r.id, url: r.sourceUrl, notes: r.note ?? undefined },
        } as never,
      })
      byExternal.set(r.id, doc.id as number)
      byName.set(`${key(r.name)}|${wilaya}|${r.sector}`, doc.id as number)
      created++
    } catch (e) {
      skipped++
      payload.logger.warn(`Import « ${r.name} » ignoré : ${(e as Error).message.slice(0, 160)}`)
    }
  }
  if (pending.length && db) await bulkCreate(db, pending)
  payload.logger.info(`Import des fiches : ${created} créées, ${completed} complétées, ${skipped} ignorées`)
  return { created, completed, skipped }
}
