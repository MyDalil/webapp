import { serverTx, withLang } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import { Legacy } from '@/modules/contenus/ui'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const generateMetadata = pageMetadata('/proposer')

function ProposerPage() {
  const tx = serverTx()
  return (
    <>
      <section className="page-intro container compact">
        <HeadPhoto photo={'alger-mer'} />
        <p className="eyebrow">{tx('Contribuer')}</p>
        <h1>{tx('Aidez-nous à mieux documenter l’Algérie.')}</h1>
        <p>{tx('Proposez un lieu, corrigez une information ou partagez un média. Chaque contribution est vérifiée avant publication.')}</p>
      </section>
      <section className="contribution-layout container">
        <Legacy route="/proposer" skip={['subpage-hero']} />
        <aside className="moderation-note">
          <p className="eyebrow">{tx('Après l’envoi')}</p>
          <ol>
            <li>
              <b>1</b>
              <span>{tx('Votre contribution est enregistrée.')}</span>
            </li>
            <li>
              <b>2</b>
              <span>{tx('L’équipe contrôle les éléments.')}</span>
            </li>
            <li>
              <b>3</b>
              <span>{tx('Vous recevez le résultat de la vérification.')}</span>
            </li>
          </ol>
        </aside>
      </section>
    </>
  )
}

export default withLang(ProposerPage)
