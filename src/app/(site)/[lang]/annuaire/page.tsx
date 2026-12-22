import { serverTx, withLang } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import Link from '@/platform/ui/Link'
import { SECTORS } from '@/platform/referentiel/catalog'
import { listCard, searchPlaces } from '@/modules/annuaire'
import { Directory } from '@/modules/annuaire/ui'

export const generateMetadata = pageMetadata('/annuaire')

/** Rafraîchi à chaque enregistrement dans /admin ; filet de sécurité toutes les 5 minutes. */
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)

async function AnnuairePage() {
  const tx = serverTx()
  const { places, total } = await searchPlaces({})
  return (
    <>
      <section className="page-intro container compact">
        <p className="eyebrow">{tx('Annuaire & Adresses')}</p>
        <h1>{tx('Trouvez une adresse qui vous correspond.')}</h1>
        <p>{tx('Des lieux utiles et des professionnels présentés avec des critères lisibles. Choisissez un secteur ou recherchez directement.')}</p>
      </section>
      <Directory places={places.map(listCard)} total={total} sectors={SECTORS.map(({ slug, title, categories }) => ({ slug, title, categories }))} />
      {/* Cartes secteurs du prototype (même balisage), générées depuis le catalogue pour rester synchronisées. */}
      <div className="legacy">
        <section className="shell discovery-grid">
          {SECTORS.map((s, i) => (
            <article key={s.slug}>
              <span className="section-label">{String(i + 1).padStart(2, '0')}</span>
              <h2>
                <Link href={`/annuaire/${s.slug}`}>{tx(s.title)}</Link>
              </h2>
              <p>{tx(s.description)}</p>
              <ul>
                {s.categories.map((c) => (
                  <li key={c}>
                    <Link href={`/annuaire/${s.slug}?category=${encodeURIComponent(c)}`}>
                      {tx(c)}
                      <span aria-hidden="true">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      </div>
    </>
  )
}

export default withLang(AnnuairePage)
