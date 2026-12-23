import { linesBySlugs } from '@/modules/annuaire'
import { suggest } from '@/modules/recherche'
import { guard } from '@/platform/security/rateLimit'
import { WILAYAS } from '@/platform/referentiel/catalog'

/** Propositions pendant la frappe (barre de l’accueil) : catégories, puis contenus. */
export async function GET(req: Request) {
  const limited = await guard('suggestions', 240, 600)
  if (limited) return limited
  const params = new URL(req.url).searchParams
  const q = params.get('q') ?? ''
  // Wilaya de l’en-tête : code connu seulement (69 variantes au plus dans le cache du CDN).
  const w = params.get('w')
  const prefer = w && WILAYAS.some((x) => String(x.code) === w) ? w : null
  const found = await suggest(q, prefer)
  // Barre « Demandez à DALIL » (`cartes=1`) : les adresses portent aussi leur rue, le numéro public et l’itinéraire, comme sur /recherche.
  const slug = (url: string) => url.replace(/^\/adresses\//, '')
  const lines = params.get('cartes') === '1' ? await linesBySlugs(found.items.filter((h) => h.type === 'adresse').map((h) => slug(h.url))) : null
  const items = found.items.map(({ type, url, title, subtitle, badge, slot }: { type: string; url: string; title: string; subtitle?: string | null; badge?: string | null; slot?: string }) => {
    const l = lines?.get(slug(url))
    return { type, url, title, subtitle, badge, slot, ...(l ? { adresse: l.adresse, tel: l.tel, itineraire: l.itineraire } : {}) }
  })
  // Mêmes propositions pour tous : servies par le CDN 5 min (une frappe déjà vue ne coûte ni fonction ni base).
  return Response.json({ items, place: found.place, metier: found.metier && { label: found.metier.label, lieu: found.metier.lieu } }, { headers: { 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } })
}
