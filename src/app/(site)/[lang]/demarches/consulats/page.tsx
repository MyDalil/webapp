import { serverTx } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import { listRepresentations } from '@/modules/contenus'
import { ConsulatFinder, type Rep } from '@/modules/contenus/ui'
import { XpHero } from '@/platform/ui/Xp'
import { PHOTOS } from '@/platform/referentiel/photos'
import { withSectionGate } from '@/platform/ui/SectionGate'

export const generateMetadata = pageMetadata('/demarches/consulats')
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)

/** Tous les postes diplomatiques et consulaires d’Algérie, groupés par pays, avec recherche. */
async function Consulats() {
  const tx = serverTx()
  const reps = (await listRepresentations()).map(
    (r): Rep => ({ slug: r.slug, name: r.name, country: r.country, city: r.city, kind: r.kind, continent: r.continent, address: r.address, phone: r.phone, email: r.email, website: r.website, jurisdiction: r.jurisdiction, onlineServices: r.onlineServices?.map((s) => ({ title: s.title, url: s.url })) ?? [] }),
  )
  const photo = PHOTOS.ambassade
  return (
    <div className="xp">
      <XpHero compact photo={photo.src} credit={photo.credit} eyebrow={tx('Algériens à l’étranger')} title={tx('Ambassades et consulats')} lead={tx('Trouvez le poste qui couvre votre ville : adresse, contacts, site officiel et services en ligne.')} back={{ href: '/demarches', label: 'Toutes les démarches' }} />
      <div className="container xp-body">
        {reps.length ? <ConsulatFinder reps={reps} /> : <p className="sr-note">{tx('La liste des postes arrive.')}</p>}
        <p className="sr-note">{tx('Coordonnées relevées sur les sites officiels, avec leur date. Une information a changé ? Écrivez-nous depuis la page Contribuer.')}</p>
      </div>
    </div>
  )
}

export default withSectionGate(Consulats, () => '/demarches/consulats')
