import { WILAYAS } from '@/platform/referentiel/catalog'
import { communesAll } from '@/platform/referentiel/communes'

/**
 * Commune écrite dans l’adresse, quand elle contredit la position GPS (constat du 23 déc. 2026) : « 215 Bois des Cars 2,
 * Dely Ibrahim » était placé à 100 m du centre d’Alger, car la source y met les adresses qu’elle ne sait pas situer.
 * L’adresse écrite l’emporte : ville affichée, distance et itinéraire partent d’elle. Null si rien ne se contredit.
 */
const flat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const KM = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => 111.32 * Math.hypot(a.lat - b.lat, Math.cos((a.lat * Math.PI) / 180) * (a.lng - b.lng))
/** « Rue de Constantine », « route de Larbaa », « face à… » : le nom d’une commune n’y dit pas où l’on est. */
const ROAD = /\b(rue|route|rte|avenue|av|ave|boulevard|bd|bld|bvd|blvd|chemin|ch|place|vers|face|ex|gare|pont|mosquee|stade|hopital|banque|lycee|ecole|cem|clinique|hotel|martyrs|freres|colonel|capitaine)( \w+){0,3} ?$/
/** Au-delà, la position ne peut pas être dans la commune écrite. */
const FAR_KM = 4

type Commune = { name: string; lat: number; lng: number; n: string }
let BY: Map<string, Commune[]> | null = null
const communesOf = (wilaya: string) => {
  if (!BY) {
    BY = new Map()
    for (const c of communesAll()) {
      if (c.lat == null || c.lng == null) continue
      const n = flat(c.name)
      if (n.length < 5) continue
      const w = String(c.wilaya)
      BY.set(w, [...(BY.get(w) ?? []), { name: c.name, lat: c.lat, lng: c.lng, n }])
    }
    // Le nom le plus long d’abord : « Bordj El Bahri » avant « Bordj ».
    for (const l of BY.values()) l.sort((a, b) => b.n.length - a.n.length)
  }
  return BY.get(wilaya) ?? []
}

export function lieuEcrit(p: { adresse?: string | null; ville?: string | null; wilaya?: string | null; lat?: number | null; lng?: number | null }): { ville: string; lat: number; lng: number } | null {
  if (!p.adresse || !p.wilaya || p.lat == null || p.lng == null) return null
  const address = ` ${flat(p.adresse)} `
  const own = flat(p.ville ?? '')
  // La ville de la fiche est aussi écrite : rien ne se contredit.
  if (own && address.replace(/ /g, '').includes(own.replace(/ /g, ''))) return null
  // « …, Constantine » désigne souvent la wilaya, pas la commune.
  const wilaya = flat(WILAYAS.find((w) => String(w.code) === String(p.wilaya))?.name ?? '')
  for (const c of communesOf(String(p.wilaya))) {
    if (c.n === own || c.n === wilaya) continue
    const at = address.lastIndexOf(` ${c.n} `)
    if (at < 0 || ROAD.test(address.slice(0, at + 1))) continue
    return KM(p as { lat: number; lng: number }, c) > FAR_KM ? { ville: c.name, lat: c.lat, lng: c.lng } : null
  }
  return null
}
