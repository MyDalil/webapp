import { listCard, placesAround, searchPlaces } from '@/modules/annuaire'
import { positionOf } from '@/platform/position'

/** Recherche de l’annuaire côté serveur (secteur, spécialité, wilaya, texte, coups de cœur) : 400 fiches max, classées. `pos` : les plus proches d’abord. */
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams
  const pick = (k: string) => (u.get(k) ?? '').slice(0, 80) || undefined
  const at = positionOf(u.get('pos'))
  if (at) {
    const near = await placesAround({ sector: pick('sector'), category: pick('category') }, at)
    return Response.json({ places: near.map(listCard), total: near.length }, { headers: { 'cache-control': 'private, no-store' } })
  }
  const { places, total } = await searchPlaces({ sector: pick('sector'), category: pick('category'), wilaya: pick('wilaya'), q: pick('q'), favorite: u.get('coeur') === '1' })
  return Response.json({ places: places.map(listCard), total }, { headers: { 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } })
}
