import { byCity } from '@/platform/referentiel/villes'
import 'server-only'
import { cache } from 'react'
import { getPayload, type Where } from 'payload'
import { sql } from '@payloadcms/db-postgres'
import config from '@payload-config'
import { draftMode } from 'next/headers'
import type { Media, Place } from '@/payload-types'
import { SECTORS, WILAYAS } from '@/platform/referentiel/catalog'
import { RESULT_LABEL, STATUS_LABEL } from '@/modules/confiance'
import { keptSlug } from './duplicates'
import { appellation } from './appellation'
import { categoryPhoto } from './listings'
import { dialNumber } from '@/platform/phone'
import { directionsUrl } from '@/platform/maps'
import { lieuEcrit } from './lieuEcrit'
import { latinCity } from '@/platform/referentiel/communes'
import { coverCredit, coverOf, external, mediaUrl, sized } from './photos'
import { localize } from '@/platform/i18n/content'
import { partagee } from '@/platform/lecture'
import { ETIQUETTES, etiquettesListe } from './etiquettes'

/** Centre des principales villes : position approximative tant que la fiche n’a pas de coordonnées exactes. */
const CITY_CENTER: Record<string, [number, number]> = {
  alger: [36.7538, 3.0588],
  oran: [35.6971, -0.6308],
  constantine: [36.365, 6.6147],
  annaba: [36.9, 7.7667],
  tlemcen: [34.8828, -1.3167],
  'béjaïa': [36.7509, 5.0567],
  bejaia: [36.7509, 5.0567],
  blida: [36.4703, 2.8277],
  'sétif': [36.1898, 5.4108],
  'tizi ouzou': [36.7118, 4.0459],
  batna: [35.5559, 6.1741],
  biskra: [34.8504, 5.7281],
  'ghardaïa': [32.4909, 3.6735],
  tamanrasset: [22.785, 5.5228],
  boumerdès: [36.7664, 3.4772],
  tipaza: [36.5897, 2.4475],
  mostaganem: [35.9311, 0.0892],
  jijel: [36.8206, 5.7667],
  skikda: [36.8762, 6.9092],
}

export { RESULT_LABEL, STATUS_LABEL }
export { coverCredit, coverOf, galleryOf } from './photos'

export type PlaceCard = {
  slug: string
  name: string
  /** Nom affiché uniforme, s’il diffère du nom de l’enseigne. */
  titre?: string
  /** Métier au singulier (« Dentiste »), adresse courte et contact d’une ligne de liste. */
  metier?: string
  adresse?: string
  /** Numéro public. */
  tel?: string
  /** Numéro connu, montré aux comptes connectés seulement (`contactField`). */
  appel?: true
  /** Itinéraire par adresse écrite, si la position enregistrée la contredit ou manque. */
  itin?: string
  category: string
  city: string
  wilaya: string | null
  sector: string
  sectorTitle: string
  place: string
  status: NonNullable<Place['verification']>
  photo: string
  cover: string
  credit: string | null
  score: number
  languages: string[]
  pos: [number, number] | null
  exact: boolean
  updated: string
  /** Coup de cœur de l’équipe (sélection éditoriale, jamais liée à un paiement). */
  favorite: boolean
  /** Critères vérifiés « conforme » par DALIL. */
  verified: string[]
}

/**
 * Carte de liste : ce que lisent la liste, ses filtres et la carte, rien de plus. Une page d’annuaire envoie 400 cartes au
 * téléphone ; couverture, crédit et score n’y sont jamais affichés (22 déc. 2026).
 */
export type ListCard = Omit<PlaceCard, 'cover' | 'credit' | 'score'>
export const listCard = ({ cover: _cover, credit: _credit, score: _score, ...card }: PlaceCard): ListCard => card

export const sectorTitle = (slug: string) => SECTORS.find((s) => s.slug === slug)?.title ?? slug
export const wilayaName = (code?: string | null) => (code ? (WILAYAS.find((w) => String(w.code) === code)?.name ?? null) : null)

export function position(p: Pick<Place, 'lat' | 'lng' | 'city'> & { address?: string | null; wilaya?: string | null }): { pos: [number, number] | null; exact: boolean } {
  // Une ville écrite dans l’adresse l’emporte sur un point GPS qui la contredit (23 déc. 2026).
  const ecrit = lieuEcrit({ adresse: p.address, ville: p.city, wilaya: p.wilaya, lat: p.lat, lng: p.lng })
  if (ecrit) return { pos: [ecrit.lat, ecrit.lng], exact: false }
  if (typeof p.lat === 'number' && typeof p.lng === 'number') return { pos: [p.lat, p.lng], exact: true }
  const c = CITY_CENTER[p.city.trim().toLowerCase()]
  return { pos: c ?? null, exact: false }
}

export function toCard(p: Place): PlaceCard {
  const { pos, exact } = position(p)
  const ligne = p.slug ? toLine(p, false) : null
  const titre = ligne?.titre ?? p.name
  return {
    slug: p.slug ?? String(p.id),
    name: p.name,
    // Envoyé seulement s’il diffère du nom de l’enseigne.
    ...(titre !== p.name ? { titre } : {}),
    ...(ligne ? { metier: ligne.metier } : {}),
    ...(ligne?.adresse ? { adresse: ligne.adresse } : {}),
    ...(ligne?.tel ? { tel: ligne.tel } : {}),
    ...(ligne?.itineraire && !exact ? { itin: ligne.itineraire } : {}),
    category: p.category,
    city: p.city,
    wilaya: wilayaName(p.wilaya),
    sector: p.sector,
    sectorTitle: sectorTitle(p.sector),
    place: p.place ?? '',
    status: p.verification ?? 'spotted',
    // Vignette : la vraie photo du lieu, sinon la photo d’illustration de sa catégorie, sinon pictogramme — jamais la photo de la ville.
    photo: mediaUrl(p.photos?.[0], 'thumb') ?? (external(p)[0] ? sized(external(p)[0].url, 960, external(p)[0].width) : (categoryPhoto(p.category, p.name)?.src.replace('w=1600', 'w=480') ?? '')),
    cover: coverOf(p),
    credit: coverCredit(p)?.text ?? null,
    score: p.score ?? 0,
    languages: (p.languages ?? []) as string[],
    pos,
    exact,
    updated: p.updatedAt,
    favorite: Boolean((p as { favorite?: boolean }).favorite),
    verified: (p.criteria ?? []).filter((c) => c.result === 'ok').map((c) => c.criterion),
  }
}

/**
 * Champs lus par une carte (`toCard`) : rien d’autre n’est chargé pour les listes (16 déc. 2026, plan point 23 ;
 * audit du 14 déc. : 8 sous-tables — horaires, sources, faits, provenance… — chargées pour rien sur 600 à 1 500 fiches).
 */
const CARD_SELECT = {
  slug: true, name: true, category: true, city: true, wilaya: true, sector: true, place: true, verification: true,
  address: true, phone: true, showContacts: true,
  photos: true, externalPhotos: true, score: true, languages: true, lat: true, lng: true, updatedAt: true, favorite: true, criteria: true,
} as const

async function client() {
  return getPayload({ config })
}

/** Adresses publiées (le site public ne voit jamais les brouillons). */
/**
 * Vivier des fiches les mieux classées (accueil, vitrines, week-end). Plafonné : l’annuaire complet passe par searchPlaces.
 * Mis en cache pour la durée d’une requête (plusieurs blocs de la même page le lisent).
 */
const lireVivier = partagee(async (): Promise<PlaceCard[]> => {
  const payload = await client()
  const { docs } = await payload.find({ collection: 'places', where: { and: [{ _status: { equals: 'published' } }, { name: { not_like: 'nom à compléter' } }] }, depth: 1, select: CARD_SELECT, limit: 1500, sort: '-score', overrideAccess: false })
  return (docs as unknown as Place[]).map(toCard)
}, 'annuaire-vivier', () => [ETIQUETTES.tout])
export const getPlaces = cache(lireVivier)

export type PlaceSearch = { sector?: string; category?: string; wilaya?: string; q?: string; favorite?: boolean }

/** Recherche dans tout l’annuaire (côté serveur), classée par score : la page ne reçoit que ce qu’elle affiche. */
async function lireListe(f: PlaceSearch, limit: number): Promise<{ places: PlaceCard[]; total: number }> {
  const payload = await client()
  // Fiche au nom provisoire : sa page reste utile sur place, mais elle n’apparaît pas dans les listes.
  const and: Where[] = [{ _status: { equals: 'published' } }, { name: { not_like: 'nom à compléter' } }]
  if (f.sector) and.push({ sector: { equals: f.sector } })
  if (f.category) and.push({ category: { equals: f.category } })
  const w = f.wilaya ? WILAYAS.find((x) => x.name === f.wilaya || String(x.code) === f.wilaya) : undefined
  if (w) and.push({ wilaya: { equals: String(w.code) } })
  if (f.favorite) and.push({ favorite: { equals: true } })
  const q = f.q?.trim()
  if (q) and.push({ or: [{ name: { like: q } }, { city: { like: q } }, { category: { like: q } }, { place: { like: q } }] })
  const { docs, totalDocs } = await payload.find({ collection: 'places', where: { and }, depth: 1, select: CARD_SELECT, limit: Math.min(limit, 600), sort: '-score', overrideAccess: false })
  // Liste nationale d’un métier : adresses groupées par ville, grandes wilayas d’abord. Culture et nature gardent la notoriété.
  const rows = docs as unknown as Place[]
  const sorted = f.sector && !w && !q && f.sector !== 'culture-nature-loisirs' ? byCity(rows, (p) => p.wilaya) : rows
  return { places: await withContact(sorted.map(toCard)), total: totalDocs }
}
const listePartagee = partagee(lireListe, 'annuaire-liste', (f) => etiquettesListe(f))
/**
 * Un texte libre n’est pas gardé (infinité de recherches). Base injoignable : l’erreur remonte, la dernière bonne page reste
 * en ligne (24 déc. 2026 : « Aucune adresse » était gardé 7 jours alors que la base était seulement coupée).
 */
export async function searchPlaces(f: PlaceSearch, limit = 400): Promise<{ places: PlaceCard[]; total: number }> {
  const w = f.wilaya ? WILAYAS.find((x) => x.name === f.wilaya || String(x.code) === f.wilaya) : undefined
  const q = f.q?.trim() || undefined
  // Même recherche écrite de deux façons (« Alger », « 16 ») : une seule clé.
  const net: PlaceSearch = { ...(f.sector ? { sector: f.sector } : {}), ...(f.category ? { category: f.category } : {}), ...(w ? { wilaya: String(w.code) } : {}), ...(f.favorite ? { favorite: true } : {}), ...(q ? { q } : {}) }
  return q ? lireListe(net, limit) : listePartagee(net, limit)
}

/** Nombre de fiches publiées par secteur et par catégorie (une seule requête), pour les compteurs de l’accueil. */
/**
 * Compteurs réels (une seule requête groupée). `wilayaCategory` : nombre exact par wilaya et catégorie — la page d’une
 * wilaya affiche le même total que l’accueil (19 déc. 2026, audit Muse : « Alger 9 063 lieux » à l’accueil, « 600 » sur sa page).
 */
type Compteurs = { total: number; favorite: number; sector: Record<string, number>; category: Record<string, number>; wilaya: Record<string, number>; wilayaCategory: Record<string, Record<string, number>> }
const lireCompteurs = partagee(async (): Promise<Compteurs> => {
  const out = { total: 0, favorite: 0, sector: {} as Record<string, number>, category: {} as Record<string, number>, wilaya: {} as Record<string, number>, wilayaCategory: {} as Record<string, Record<string, number>> }
  const payload = await client()
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle
  const { rows } = await db.execute(sql`SELECT wilaya, sector, category, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE favorite)::int AS fav FROM places WHERE _status = 'published' AND deleted_at IS NULL GROUP BY wilaya, sector, category`)
  for (const r of rows) {
    const n = Number(r.n)
    out.total += n
    out.favorite += Number(r.fav)
    out.sector[String(r.sector)] = (out.sector[String(r.sector)] ?? 0) + n
    out.category[String(r.category)] = (out.category[String(r.category)] ?? 0) + n
    const name = wilayaName(r.wilaya as string)
    if (name) {
      out.wilaya[name] = (out.wilaya[name] ?? 0) + n
      const byCat = (out.wilayaCategory[name] ??= {})
      byCat[String(r.category)] = (byCat[String(r.category)] ?? 0) + n
    }
  }
  return out
}, 'annuaire-compteurs', () => [ETIQUETTES.compteurs])
export const getPlaceCounts = cache(lireCompteurs)

/** Une fiche ; en mode aperçu depuis /admin, la dernière version enregistrée (brouillon compris). `lang` : textes traduits superposés (noms, adresses, horaires jamais traduits). */
// `cache()` (16 déc. 2026, plan point 24) : la page et ses métadonnées lisent la fiche une seule fois par rendu.
export const getPlace = cache(async (slug: string, lang?: 'fr' | 'en' | 'ar'): Promise<Place | null> => {
  const preview = (await draftMode()).isEnabled
  if (!preview) return getPublishedPlace(slug, lang, 1)
  const payload = await client()
  const { docs } = await payload.find({
    collection: 'places',
    where: preview ? { slug: { equals: slug } } : { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    depth: 1,
    limit: 1,
    draft: preview,
    overrideAccess: preview,
  })
  return localize(docs[0] ?? null, 'places', lang, payload)
})

/** Fiche publiée seulement (jamais de brouillon, sans dépendre de la requête) : actions, MCP, Telegram. `lang` : textes traduits superposés. */
export async function getPublishedPlace(slug: string, lang?: 'fr' | 'en' | 'ar', depth: 0 | 1 = 1): Promise<Place | null> {
  const payload = await client()
  const { docs } = await payload.find({ collection: 'places', where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] }, depth, limit: 1, overrideAccess: false })
  return localize(docs[0] ?? null, 'places', lang, payload)
}

/**
 * Fiche gardée à la place d’un doublon mis de côté (22 déc. 2026) : son ancienne adresse redirige au lieu de répondre
 * « page introuvable ». Une fiche gardée peut avoir été mise de côté à son tour : on suit la chaîne (5 étapes au plus).
 */
export async function keptPlaceSlug(slug: string): Promise<string | null> {
  const payload = await client()
  const seen = new Set<string>()
  let current = slug
  while (seen.size < 5 && !seen.has(current)) {
    seen.add(current)
    const { docs } = await payload.find({ collection: 'places', where: { slug: { equals: current } }, select: { slug: true, name: true, source: { notes: true }, _status: true }, depth: 0, limit: 1, overrideAccess: true })
    const doc = docs[0]
    if (!doc) return null
    if (doc._status === 'published') return current === slug ? null : current
    // Mosquée « nom à compléter » : rien ne prouve que c’est le même lieu, donc pas de redirection.
    const next = /nom à compléter/.test(doc.name) ? null : keptSlug(doc.source?.notes)
    if (!next) return null
    current = next
  }
  return null
}

/** Adresse de page d’une wilaya : /villes/alger, /villes/bejaia… */
export const wilayaSlug = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const wilayaBySlug = (slug: string) => WILAYAS.find((w) => wilayaSlug(w.name) === slug) ?? null

/** Secteurs « à visiter » : seuls ceux-là servent de vitrine d’une wilaya. */
export const VISIT_SECTORS = ['culture-nature-loisirs', 'hebergement-sejours', 'restaurants-gastronomie', 'mosquees-priere', 'bien-etre-sport']

export type CityTile = { code: string; name: string; slug: string; cover: string; credit: string | null; count: number; highlight: string }

/** Vitrine : meilleures fiches illustrées et wilayas qui ont des lieux à montrer. */
export async function getShowcase(): Promise<{ top: PlaceCard[]; cities: CityTile[]; total: number }> {
  const all = await getPlaces()
  const illustrated = all.filter((p) => p.cover && !p.cover.startsWith('/mockup') && !p.cover.includes('/images/lieu'))
  const byWilaya = new Map<string, PlaceCard[]>()
  for (const p of illustrated) if (p.wilaya) byWilaya.set(p.wilaya, [...(byWilaya.get(p.wilaya) ?? []), p])
  const counts = await getPlaceCounts()
  // Vitrine d’une wilaya (19 déc. 2026, audit Muse : « Béchar → Sonelgaz », « Skikda → BMPJ ») : un lieu à visiter,
  // jamais une administration. Toutes les wilayas qui ont des lieux, pas seulement celles qui ont une photo (53 sur 69).
  const showcase = (list: PlaceCard[]) => list.find((p) => VISIT_SECTORS.includes(p.sector)) ?? null
  const cities = WILAYAS.filter((w) => counts.wilaya[w.name])
    .map((w) => {
      const best = showcase(byWilaya.get(w.name) ?? [])
      return { code: String(w.code), name: w.name, slug: wilayaSlug(w.name), cover: best?.cover ?? '', credit: best?.credit ?? null, count: counts.wilaya[w.name], highlight: best?.name ?? '' }
    })
    .sort((a, b) => Number(Boolean(b.cover)) - Number(Boolean(a.cover)) || b.count - a.count)
  return { top: illustrated.slice(0, 14), cities, total: counts.total || all.length }
}

/**
 * Contact d’une liste de fiches : numéro connu mais réservé aux comptes (`appel`), et aucun numéro si l’établissement échange
 * déjà dans DALIL. Seuls des oui/non sortent d’ici, jamais un numéro protégé.
 */
async function withContact<T extends PlaceCard>(cards: T[]): Promise<T[]> {
  const by = await reserves(cards.map((c) => c.slug))
  return cards.map((c) => {
    if (!by.has(c.slug)) return c
    const { tel: _tel, ...rest } = c
    return (by.get(c.slug) ? rest : { ...rest, appel: true }) as T
  })
}

/** Fiches sans numéro public : slug → vrai si l’établissement est inscrit, faux si son numéro est réservé aux comptes. */
async function reserves(slugs: string[]): Promise<Map<string, boolean>> {
  if (!slugs.length) return new Map()
  try {
    const payload = await client()
    const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle
    const { rows } = await db.execute(sql`SELECT slug, owner_id IS NOT NULL AS inscrit FROM places WHERE slug IN (${sql.join(slugs.map((c) => sql`${c}`), sql`, `)}) AND (owner_id IS NOT NULL OR (phone <> '' AND show_contacts IS NOT TRUE))`)
    return new Map(rows.map((r) => [String(r.slug), Boolean(r.inscrit)]))
  } catch {
    return new Map()
  }
}

export type FicheContact = { inscrit: boolean; tel: boolean; whatsapp: boolean }
/** Fiche seule : l’établissement est-il inscrit, et quels numéros existent sans être publics ? */
export async function ficheContact(id: number | string): Promise<FicheContact> {
  try {
    const payload = await client()
    const p = (await payload.findByID({ collection: 'places', id, depth: 0, overrideAccess: true, select: { owner: true, phone: true, whatsapp: true, showContacts: true } })) as unknown as Place
    const inscrit = Boolean(p.owner)
    const garde = !inscrit && !p.showContacts
    return { inscrit, tel: garde && Boolean(dialNumber(p.phone)), whatsapp: garde && Boolean(p.whatsapp) }
  } catch {
    return { inscrit: false, tel: false, whatsapp: false }
  }
}

/** « Autour de moi » sur l’annuaire : adresses publiées les plus proches d’un point, dans la rubrique ou la catégorie ouverte (40 km au plus). */
export async function placesAround(f: { sector?: string; category?: string }, at: { lat: number; lng: number }, limit = 80): Promise<PlaceCard[]> {
  try {
    const payload = await client()
    const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle
    const here = sql`ST_SetSRID(ST_MakePoint(${at.lng}::double precision, ${at.lat}::double precision), 4326)::geography`
    const { rows } = await db.execute(sql`
      SELECT slug FROM places
      WHERE _status = 'published' AND deleted_at IS NULL AND slug IS NOT NULL AND name NOT LIKE '%nom à compléter%' AND geom IS NOT NULL AND ST_DWithin(geom, ${here}, 40000)
        ${f.category ? sql`AND category = ${f.category}` : sql``} ${f.sector ? sql`AND sector::text = ${f.sector}` : sql``}
      ORDER BY geom <-> ${here} LIMIT ${limit}`)
    return await cardsBySlugs(rows.map((r) => String(r.slug)))
  } catch {
    return []
  }
}

/** Cartes d’adresses par slug, dans l’ordre demandé (résultats de recherche affichés avec la carte unique). */
export async function cardsBySlugs(slugs: string[]): Promise<PlaceCard[]> {
  if (!slugs.length) return []
  try {
    const payload = await client()
    const { docs } = await payload.find({ collection: 'places', where: { and: [{ _status: { equals: 'published' } }, { slug: { in: slugs } }] }, depth: 1, select: CARD_SELECT, limit: slugs.length, overrideAccess: false })
    const by = new Map((docs as unknown as Place[]).map((d) => [d.slug, toCard(d)]))
    return withContact(slugs.flatMap((s) => (by.has(s) ? [by.get(s)!] : [])))
  } catch {
    return []
  }
}

/** Ligne de résultat (23 déc. 2026, exemple A validé par Rad) : un nom clair, le métier et la ville, l’adresse, appeler, y aller. */
export type PlaceLine = {
  slug: string
  titre: string
  metier: string
  ville: string
  adresse: string | null
  /** Numéro à composer, si la fiche le montre à tous et que l’établissement n’échange pas déjà dans DALIL. */
  tel: string | null
  /** Numéro connu, montré aux comptes connectés seulement. */
  appel?: boolean
  itineraire: string | null
  secteur: string
  statut: string
}

/** Lignes de résultat par slug. Lecture publique : la règle des coordonnées (`contactField`) s’applique ici comme sur la fiche. */
export async function linesBySlugs(slugs: string[]): Promise<Map<string, PlaceLine>> {
  if (!slugs.length) return new Map()
  try {
    const payload = await client()
    // Établissement inscrit sur DALIL : ses échanges passent par sa fiche, son numéro n’est pas affiché (règle du 11 déc. 2026).
    const garde = reserves(slugs)
    const { docs } = await payload.find({
      collection: 'places',
      where: { and: [{ _status: { equals: 'published' } }, { slug: { in: slugs } }] },
      depth: 0,
      select: { slug: true, name: true, category: true, city: true, wilaya: true, sector: true, address: true, place: true, phone: true, showContacts: true, lat: true, lng: true, verification: true },
      limit: slugs.length,
      overrideAccess: false,
    })
    const by = await garde
    return new Map((docs as unknown as Place[]).map((p) => [p.slug!, { ...toLine(p, by.get(p.slug!) === true), appel: by.get(p.slug!) === false }]))
  } catch {
    return new Map()
  }
}

function toLine(p: Place, joined: boolean): PlaceLine {
  const ecrit = lieuEcrit({ adresse: p.address, ville: p.city, wilaya: p.wilaya, lat: p.lat, lng: p.lng })
  const ville = ecrit?.ville ?? latinCity(p.city)
  const wilaya = wilayaName(p.wilaya) ?? ''
  const { titre, metier } = appellation(p.name, p.category, [ville, wilaya])
  // Rue seule : la ville est déjà écrite au-dessus. Un « repère » qui ne dit que la ville n’apporte rien.
  const known = new Set([ville, wilaya, 'Algérie', 'Algeria', 'Algiers'].map((x) => x.toLowerCase()))
  // Un numéro de téléphone glissé dans l’adresse suit la règle des coordonnées : il n’est pas affiché ici.
  const parts = (p.address || p.place || '').replace(/(?:\+213|\b0)[\s.-]?\d(?:[\s.-]?\d){7,8}\b/g, ' ').split(',').map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x && !known.has(x.toLowerCase()) && x !== p.name && !/^\d{5}$/.test(x))
  return {
    slug: p.slug!,
    titre,
    metier,
    ville,
    // « 01 » ou « 3 » seul n’est pas une adresse.
    adresse: /\p{L}{3}/u.test(parts.join(' ')) ? parts.join(', ').slice(0, 90) : null,
    tel: p.showContacts && !joined ? dialNumber(p.phone) : null,
    itineraire: directionsUrl({ titre: p.name, adresse: p.address, ville, position: !ecrit && typeof p.lat === 'number' && typeof p.lng === 'number' ? { lat: p.lat, lng: p.lng } : null }),
    secteur: p.sector,
    statut: p.verification ?? 'spotted',
  }
}

/** Lieux d’une wilaya, déjà classés par score. */
export async function getWilayaPlaces(name: string): Promise<PlaceCard[]> {
  return (await searchPlaces({ wilaya: name }, 600)).places
}

/** Destination à l’honneur (réglage /admin), avec repli sur le Sahara. */
export async function getFeaturedDestination(): Promise<{ place: PlaceCard; eyebrow: string; title: string; text: string; cta: string } | null> {
  const p = await getPayload({ config })
  const g = (await p.findGlobal({ slug: 'featured-destination', depth: 1, overrideAccess: false }).catch(() => null)) as { place?: number | { slug?: string | null } | null; eyebrow?: string | null; title?: string | null; text?: string | null; cta?: string | null } | null
  const all = await getPlaces()
  const slug = g?.place && typeof g.place === 'object' ? g.place.slug : null
  const chosen = slug ? all.find((x) => x.slug === slug) : undefined
  const place = chosen ?? all.find((x) => /tassili|djanet/i.test(x.name + x.city) && x.cover && !x.cover.startsWith('/mockup')) ?? all[0]
  if (!place) return null
  return {
    place,
    eyebrow: g?.eyebrow || 'Le grand Sud',
    title: g?.title || 'Le Sahara, comme nulle part ailleurs.',
    text: g?.text || 'Canyons de grès, peintures rupestres millénaires et oasis : préparez votre voyage avec des repères fiables.',
    cta: g?.cta || `Découvrir ${place.name}`,
  }
}

export type EventCard = import('./weekend').WeekendEvent & {
  intro: string
  address: string
  priceNote: string
  bookingUrl: string | null
  sourceUrl: string | null
  organizer: string
  contributor: string
  photo: string | null
  credit: string | null
  placeSlug: string | null
}

/** Événements publiés, encore en cours ou à venir (les terminés sont écartés dès la requête). */
export async function getUpcomingEvents(): Promise<EventCard[]> {
  const payload = await getPayload({ config })
  const since = new Date(Date.now() - 60 * 864e5).toISOString()
  const { docs } = await payload.find({ collection: 'events', where: { and: [{ _status: { equals: 'published' } }, { startsAt: { greater_than_equal: since } }] }, depth: 1, limit: 500, sort: 'startsAt', overrideAccess: false })
  const now = Date.now()
  return docs
    .filter((e) => new Date(e.endsAt ?? e.startsAt).getTime() >= now)
    .map((e) => {
      const place = e.place && typeof e.place === 'object' ? (e.place as Place) : null
      const media = e.photo && typeof e.photo === 'object' ? (e.photo as Media) : null
      return {
        slug: e.slug ?? String(e.id),
        title: e.title,
        type: e.type,
        startsAt: e.startsAt,
        endsAt: e.endsAt ?? null,
        wilaya: Number(e.wilaya),
        city: e.city,
        free: Boolean(e.free),
        priceMin: e.free ? null : (e.priceMin ?? null),
        family: Boolean(e.family),
        accessible: (e.accessible ?? 'unknown') as 'yes' | 'no' | 'unknown',
        status: e.reliability === 'confirmed' ? 'confirmed' : 'incomplete',
        intro: e.intro ?? '',
        address: e.address ?? '',
        priceNote: e.priceNote ?? '',
        bookingUrl: e.bookingUrl || null,
        sourceUrl: e.sourceUrl || null,
        organizer: e.organizer ?? '',
        contributor: e.contributor ?? '',
        photo: media ? (media.sizes?.cover?.url ?? media.url ?? null) : place ? coverOf(place) : null,
        credit: media ? ((media as { credit?: string }).credit ?? null) : place ? (coverCredit(place)?.text ?? null) : null,
        placeSlug: place?.slug ?? null,
      }
    })
}

/** Plan du site : fiches publiées seulement (brouillons exclus), par tranches pour rester sous la limite de 50 000 adresses par fichier. */
export async function countPublishedPlaces(): Promise<number> {
  const payload = await client()
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle
  const { rows } = await db.execute(sql`SELECT COUNT(*)::int AS n FROM places WHERE _status = 'published' AND deleted_at IS NULL AND slug IS NOT NULL`)
  return Number(rows[0]?.n ?? 0)
}

export async function getPlaceSitemap(offset: number, limit: number): Promise<{ slug: string; updatedAt: string; sector: string | null; category: string | null }[]> {
  const payload = await client()
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle
  const { rows } = await db.execute(
    sql`SELECT slug, updated_at, sector, category FROM places WHERE _status = 'published' AND deleted_at IS NULL AND slug IS NOT NULL AND name NOT LIKE '%nom à compléter%' ORDER BY id LIMIT ${limit} OFFSET ${offset}`,
  )
  return rows.map((r) => ({ slug: String(r.slug), updatedAt: new Date(String(r.updated_at)).toISOString(), sector: r.sector == null ? null : String(r.sector), category: r.category == null ? null : String(r.category) }))
}

/** Fiches publiées autour d’un point (PostGIS, index spatial), de la plus proche à la plus lointaine. */
export async function placesNear(lat: number, lng: number, radiusKm = 5, limit = 20, category?: string): Promise<{ slug: string; name: string; distanceM: number }[]> {
  try {
    const payload = await client()
    const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle
    const here = sql`ST_SetSRID(ST_MakePoint(${lng}::double precision, ${lat}::double precision), 4326)::geography`
    const { rows } = await db.execute(sql`
      SELECT slug, name, ST_Distance(geom, ${here}) AS d FROM places
      WHERE _status = 'published' AND deleted_at IS NULL AND geom IS NOT NULL AND ST_DWithin(geom, ${here}, ${radiusKm * 1000}) ${category ? sql`AND category = ${category}` : sql``}
      ORDER BY geom <-> ${here} LIMIT ${limit}`)
    return rows.map((r) => ({ slug: String(r.slug), name: String(r.name), distanceM: Math.round(Number(r.d)) }))
  } catch {
    return []
  }
}

/** Nombre d’adresses publiées par secteur, catégorie et wilaya (pages « catégorie × wilaya » du plan du site). */
export async function getCategoryWilayaCounts(): Promise<{ sector: string; category: string; wilaya: string | null; n: number }[]> {
  const payload = await client()
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle
  const { rows } = await db.execute(
    sql`SELECT sector, category, wilaya, COUNT(*)::int AS n FROM places WHERE _status = 'published' AND deleted_at IS NULL AND slug IS NOT NULL AND category IS NOT NULL GROUP BY sector, category, wilaya`,
  )
  return rows.map((r) => ({ sector: String(r.sector), category: String(r.category), wilaya: r.wilaya ? String(r.wilaya) : null, n: Number(r.n) }))
}

/** Adresses publiées à proximité d’une fiche (PostGIS), au format carte, avec la distance. */
export async function nearbyCards(p: Pick<Place, 'id' | 'lat' | 'lng' | 'category' | 'name'>, limit = 5): Promise<(PlaceCard & { distanceM: number })[]> {
  if (typeof p.lat !== 'number' || typeof p.lng !== 'number') return []
  // Même catégorie (modèle du 10 déc. 2026 : « Autres médecins à … »). Moins de 25 m : même bâtiment ou doublon probable — écarté.
  const near = (await placesNear(p.lat, p.lng, 40, limit * 3, p.category)).filter((n) => n.distanceM >= 25 && n.name !== p.name && !/nom à compléter/.test(n.name))
  const cards = new Map((await cardsBySlugs(near.map((n) => n.slug))).map((c) => [c.slug, c]))
  return near.flatMap((n) => (cards.get(n.slug) ? [{ ...cards.get(n.slug)!, distanceM: n.distanceM }] : [])).slice(0, limit)
}

