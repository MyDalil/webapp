import { serverTx } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import { getPlaces, getUpcomingEvents, weekendPool } from '@/modules/annuaire'
import { WeekendExplorer } from '@/modules/annuaire/ui'
import { withSectionGate } from '@/platform/ui/SectionGate'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const generateMetadata = pageMetadata('/que-faire-ce-week-end')
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)

async function Weekend() {
  const tx = serverTx()
  const [events, places] = await Promise.all([getUpcomingEvents(), getPlaces()])
  const visits = weekendPool(places.filter((p) => p.cover && !p.cover.startsWith('/mockup'))).map(({ slug, name, category, city, wilaya, photo, credit }) => ({ slug, name, category, city, wilaya, photo, credit }))
  return (
    <div className="praticiens">
      <section className="praticiens-hero">
        <HeadPhoto photo={'concert'} />
        <div className="container">
          <p className="eyebrow">{tx('Sorties & découvertes')}</p>
          <h1>{tx('Que faire ce week-end ?')}</h1>
          <p className="auth-lead">{tx('Événements et lieux à visiter, par wilaya. Les événements confirmés citent leur source ; les autres sont signalés « à confirmer ».')}</p>
        </div>
      </section>
      <section className="section container">
        <WeekendExplorer events={events} places={visits} />
      </section>
    </div>
  )
}

export default withSectionGate(Weekend, () => '/que-faire-ce-week-end')
