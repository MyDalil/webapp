import { BackArrow } from '@/platform/ui/text'
import { serverTx } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { asLang, ficheMetadata } from '@/platform/seo/metadata'
import Link from '@/platform/ui/Link'
import { notFound } from 'next/navigation'
import { VISIT_SECTORS, getPlaceCounts, getShowcase, getWilayaPlaces, wilayaBySlug, type PlaceCard } from '@/modules/annuaire'
import { PlacePanel } from '@/modules/annuaire/ui'
import { categoryPath } from '@/platform/referentiel/slug'
import { SECTORS } from '@/platform/referentiel/catalog'
import { withSectionGate } from '@/platform/ui/SectionGate'

export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)

type Props = { params: Promise<{ slug: string; lang: string }> }

export async function generateStaticParams() {
  const { cities } = await getShowcase()
  return cities.map((c) => ({ slug: c.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang } = await params
  const w = wilayaBySlug(slug)
  if (!w) return {}
  const L = asLang(lang)
  const de = /^[AEIOUYÀÂÉÈÊÎÔÛ]/i.test(w.name) ? 'd’' : 'de '
  const text = {
    fr: { title: `${w.name} — que voir, que faire`, description: `Les lieux à découvrir dans la wilaya ${de}${w.name}, avec leurs sources et leur statut de vérification.` },
    en: { title: `${w.name} — what to see and do`, description: `Places to discover in the wilaya of ${w.name}, with their sources and verification status.` },
    ar: { title: `${w.name} — ماذا ترى وماذا تفعل`, description: `أماكن للاكتشاف في ولاية ${w.name}، مع مصادرها وحالة التحقق منها.` },
  }[L]
  return ficheMetadata({ lang: L, path: `/villes/${slug}`, ...text, image: '/og.png' })
}

async function City({ params }: Props) {
  const tx = serverTx()
  const w = wilayaBySlug((await params).slug)
  if (!w) notFound()
  const [places, counts] = await Promise.all([getWilayaPlaces(w.name), getPlaceCounts()])
  if (!places.length) notFound()
  // Totaux réels de la wilaya (même chiffre que l’accueil), pas la taille de la liste chargée (600 au plus).
  const total = counts.wilaya[w.name] ?? places.length
  const inCategory = (c: string, shown: number) => counts.wilayaCategory[w.name]?.[c] ?? shown
  const hero = places.find((p) => VISIT_SECTORS.includes(p.sector) && p.cover && !p.cover.includes('/images/lieu')) ?? places[0]
  const groups = new Map<string, PlaceCard[]>()
  for (const p of places) groups.set(p.category, [...(groups.get(p.category) ?? []), p])
  // Les lieux à visiter d’abord (8 par catégorie), puis les services utiles (4) : la suite est derrière « voir tout ».
  const visit = (list: PlaceCard[]) => VISIT_SECTORS.includes(list[0].sector)
  const ordered = [...groups.entries()].sort((a, b) => Number(visit(b[1])) - Number(visit(a[1])))
  return (
    <div className="xp">
      <section className="xp-hero xp-hero-page xp-hero-city">
        <div className="xp-hero-img" data-parallax="0.12" style={{ backgroundImage: `url(${hero.cover})` }} />
        <div className="xp-hero-shade" />
        <div className="xp-hero-content container">
          <Link className="back-link inverse" href="/annuaire">
            <BackArrow /> {tx('Annuaire')}
          </Link>
          <p className="eyebrow inverse">{tx('Wilaya')}{' '}{String(w.code).padStart(2, '0')}</p>
          <h1>{w.name}</h1>
          <p className="xp-lead">
            {tx(total > 1 ? '{n} lieux à découvrir, classés selon la règle DALIL.' : '{n} lieu à découvrir, classé selon la règle DALIL.', { n: total.toLocaleString('fr-FR') })}
          </p>
        </div>
        {hero.credit && <small className="xp-credit">{hero.credit}</small>}
      </section>
      {ordered.map(([category, list]) => (
        <section key={category} className="section">
          <div className="container">
            <div className="section-head" data-reveal>
              <div>
                <h2>{tx(category)}</h2>
                <p>
                  {tx(inCategory(category, list.length) > 1 ? '{n} lieux' : '{n} lieu', { n: inCategory(category, list.length).toLocaleString('fr-FR') })}
                </p>
              </div>
            </div>
          </div>
          <PlacePanel places={list.slice(0, visit(list) ? 8 : 4)} more={SECTORS.find((x) => x.slug === list[0]?.sector)?.categories.includes(category) ? { href: categoryPath(list[0].sector, category, w.code), label: inCategory(category, list.length) > 8 ? tx('Les {n} adresses « {category} »', { n: inCategory(category, list.length).toLocaleString('fr-FR'), category: tx(category) }) : tx('{category} : voir sur la carte', { category: tx(category) }) } : undefined} />
        </section>
      ))}
    </div>
  )
}

export default withSectionGate(City, (p) => `/villes/${p.slug}`)
