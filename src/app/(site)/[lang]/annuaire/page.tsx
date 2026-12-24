import { pageLang, serverTx, withLang } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import { SECTORS } from '@/platform/referentiel/catalog'
import { listCard, searchPlaces } from '@/modules/annuaire'
import { Directory, SectorTiles } from '@/modules/annuaire/ui'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const generateMetadata = pageMetadata('/annuaire')

/** Rafraîchi à chaque enregistrement dans /admin ; filet de sécurité toutes les 5 minutes. */
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)

async function AnnuairePage() {
  const tx = serverTx()
  const { places, total } = await searchPlaces({})
  return (
    <Directory
      places={places.map(listCard)}
      total={total}
      photo={<HeadPhoto photo={'alger-ville'} />}
      intro={
        <>
          <p className="eyebrow">{tx('Annuaire & Adresses')}</p>
          <h1>{tx('Trouvez une adresse qui vous correspond.')}</h1>
          <p className="auth-lead">{tx('Des lieux utiles et des professionnels présentés avec des critères lisibles. Choisissez un secteur ou recherchez directement.')}</p>
        </>
      }
      nav={<SectorTiles lang={pageLang()} sectors={SECTORS.map(({ slug, title }) => ({ slug, title }))} />}
    />
  )
}

export default withLang(AnnuairePage)
