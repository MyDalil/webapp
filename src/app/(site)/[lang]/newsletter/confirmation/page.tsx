import { serverTx, withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const metadata: Metadata = { title: 'Inscription à la newsletter', robots: { index: false } }

async function NewsletterConfirmation({ searchParams }: { searchParams: Promise<{ lien?: string }> }) {
  const tx = serverTx()
  const invalid = (await searchParams).lien === 'invalide'
  return (
    <section className="page-intro container compact">
      <HeadPhoto photo={'alger-mer'} />
      <p className="eyebrow">{tx('Newsletter')}</p>
      <h1>{invalid ? tx('Ce lien n’est plus valable.') : tx('Inscription confirmée.')}</h1>
      <p>
        {invalid
          ? tx('Il a peut-être déjà été utilisé. Vous pouvez vous réinscrire depuis le pied de page.')
          : tx('Merci. Vous recevrez les nouvelles de DALIL : ouvertures, nouveaux guides et adresses vérifiées.')}
      </p>
      <div className="button-row">
        <Link className="button primary" href="/">
          {tx('Retour à l’accueil')}
        </Link>
        <Link className="button outline" href="/annuaire">
          {tx('Explorer l’annuaire')}
        </Link>
      </div>
    </section>
  )
}

export default withLang(NewsletterConfirmation)
