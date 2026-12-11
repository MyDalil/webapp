import { currentMember } from '@/modules/membres'
import { cardsBySlugs, placesNear } from '@/modules/annuaire'
import { rubricOf } from '@/platform/shell/nav'
import { fail, json } from '@/platform/http'

/** « Près de vous » avec la géolocalisation choisie par le membre : 4 adresses autour de lui (rien n’est gardé). */
export async function GET(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const u = new URL(req.url)
  const lat = Number(u.searchParams.get('lat'))
  const lng = Number(u.searchParams.get('lng'))
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 18 || lat > 38 || lng < -9 || lng > 12) return json({ places: [] })
  const near = await placesNear(lat, lng, 10, 8).catch(() => [])
  const cards = await cardsBySlugs(near.map((n) => n.slug)).catch(() => [])
  const places = near
    .map((n) => cards.find((c) => c.slug === n.slug))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .slice(0, 4)
    .map((c) => ({ name: c.name, meta: [c.category, c.city].filter(Boolean).join(', '), rubric: rubricOf(`/annuaire/${c.sector}`) ?? 'vivre', href: `/adresses/${c.slug}` }))
  return json({ places })
}
