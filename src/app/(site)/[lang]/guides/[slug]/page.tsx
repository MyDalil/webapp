import { serverTx } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { asLang, ficheMetadata } from '@/platform/seo/metadata'
import Link from '@/platform/ui/Link'
import { notFound } from 'next/navigation'
import { GUIDE_VISUALS, guideView } from '@/modules/contenus'
import { FavoriteButton } from '@/modules/membres/ui'
import { getPlaceCounts, searchPlaces } from '@/modules/annuaire'
import { CategoryGrid, PlaceCards } from '@/modules/annuaire/ui'
import { GuideTabs } from './GuideTabs'
import { GUIDES, SECTORS } from '@/platform/referentiel/catalog'
import { PHOTOS } from '@/platform/referentiel/photos'
import { Icon, IconLabel } from '@/platform/ui/Icon'

/** Couleurs des numéros d’étape : même palette que les cases de catégories. */
const TONES = ['#16a34a', '#2563eb', '#ea580c', '#7c3aed', '#db2777', '#0891b2', '#ca8a04', '#dc2626']
import { Visual } from '@/platform/ui/Visual'
import { XpHero } from '@/platform/ui/Xp'
import { withSectionGate } from '@/platform/ui/SectionGate'

type Props = { params: Promise<{ slug: string; lang: string }> }
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)
export const dynamicParams = false
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang } = await params
  const g = await guideView(slug)
  return g ? ficheMetadata({ lang: asLang(lang), path: `/guides/${slug}`, type: 'article', title: `${g.title}`, description: g.lead, image: '/og.png' }) : {}
}

/** Pas de compteurs sur les listes Administrations (décision de Rad, oct. 2026). */
const NO_COUNT = new Set(['administrations-services-publics'])

/** Guide pratique au format « application » (même modèle que les fiches de démarche). Contenu : prototype validé. */
async function GuidePage({ params }: Props) {
  const tx = serverTx()
  const { slug } = await params
  const g = await guideView(slug)
  if (!g) notFound()
  const v = GUIDE_VISUALS[slug] ?? { icon: 'file', tone: 'vert' as const }
  const others = GUIDES.filter((x) => x.slug !== slug && x.category === GUIDES.find((y) => y.slug === slug)?.category).slice(0, 6)
  // Annuaire lié au guide (ex. « École et vie de famille » → Éducation & Formation) : catégories non vides, puis les adresses les mieux classées.
  const linked = SECTORS.filter((s) => s.guides.includes(slug))
  const counts = linked.length ? await getPlaceCounts() : null
  const categories = linked.flatMap((s) => s.categories.filter((c) => (counts?.category[c] ?? 0) > 0).map((c) => ({ sector: s, category: c, n: counts!.category[c] })))
  const main = linked.find((s) => (counts?.sector[s.slug] ?? 0) > 0)
  const top = main ? await searchPlaces({ sector: main.slug }, 6) : null
  const counted = categories.reduce((t, c) => t + (NO_COUNT.has(c.sector.slug) ? 0 : c.n), 0)
  const tabs = [
    { id: 'etapes', label: 'Étapes', n: g.steps.length },
    ...(categories.length ? [{ id: 'adresses', label: 'Adresses', n: categories.length }] : []),
  ]
  return (
    <article className="xp g-page">
      <XpHero compact photo={v.photo ? PHOTOS[v.photo].src : undefined} credit={v.photo ? PHOTOS[v.photo].credit : null} eyebrow={g.label} title={g.title} lead={g.lead} back={{ href: '/guides', label: 'Tous les guides' }}>
        <span className="dm-fav is-light">
          <FavoriteButton itemType="guide" itemKey={slug} label={tx(g.title)} />
        </span>
      </XpHero>
      <GuideTabs tabs={tabs} />
      <div className="container xp-narrow xp-body">
      <section className="sr-group" id="etapes" aria-label={tx('Étape par étape')}>
        <h2>{tx('En')}{' '}{g.steps.length}{' '}{tx('étapes')}</h2>
        <ol className="sr-steps g-steps swipe">
          {g.steps.map((s, i) => (
            <li key={s} style={{ ['--rc' as string]: TONES[i % TONES.length] }}>
              <b aria-hidden="true">{i + 1}</b>
              <small>{tx(s)}</small>
            </li>
          ))}
        </ol>
        {g.disclosure && (
          <p className="g-note">
            <Icon name="shield" />
            {tx(g.disclosure)}
          </p>
        )}
      </section>
      {categories.length > 0 && (
        <section className="sr-group" id="adresses" aria-label={tx('Adresses DALIL')}>
          <div className="g-head">
            <h2>{tx('Trouver une adresse')}</h2>
            {main && (
              <Link href={`/annuaire/${main.slug}`} className="g-more">
                {tx('Tout')}{' '}{tx(main.title)} ›
              </Link>
            )}
          </div>
          <CategoryGrid items={categories.map(({ sector, category, n }) => ({ sector: sector.slug, category, n: NO_COUNT.has(sector.slug) ? undefined : n }))} all={main ? { href: `/annuaire/${main.slug}`, n: counted || undefined } : undefined} />
          {top && top.places.length > 0 && (
            <>
              <h3 className="g-sub">{tx('À découvrir')}</h3>
              <PlaceCards places={top.places} />
            </>
          )}
        </section>
      )}
      <div className="g-cta">
        <div>
          <h2>{tx('Votre situation est particulière ?')}</h2>
          <p>{tx('Construisez votre parcours, ou signalez une information à compléter.')}</p>
        </div>
        <div className="dm-actions">
          <Link href="/onboarding" className="sr-pill is-primary">
            <IconLabel label={tx('Construire mon parcours')} icon="pin" />
          </Link>
          <Link href="/proposer" className="sr-pill">
            <IconLabel label={tx('Signaler une information à compléter')} icon="clipboard" />
          </Link>
        </div>
      </div>

      {others.length > 0 && (
        <section className="sr-group" aria-label={tx('Autres guides')}>
          <h2>{tx('Dans la même rubrique')}</h2>
          <ul className="dm-cards g-guides swipe">
            {others.map((o) => {
              const ov = GUIDE_VISUALS[o.slug] ?? { icon: 'file', tone: 'vert' as const }
              return (
                <li key={o.slug} className="dm-card">
                  <Link href={`/guides/${o.slug}`} className="dm-card-main">
                    <span className="dm-card-media">
                      <Visual photo={ov.photo} icon={ov.icon} tone={ov.tone} />
                      <span className="dm-card-overlay">
                        <b>{tx(o.title)}</b>
                      </span>
                    </span>
                    <span className="dm-card-text">
                      <small>{tx(o.summary)}</small>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      </div>
    </article>
  )
}

export default withSectionGate(GuidePage, (p) => `/guides/${p.slug}`)
