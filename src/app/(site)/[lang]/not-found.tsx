import { serverTx } from '@/platform/i18n/site'
import Link from '@/platform/ui/Link'

export default function NotFound() {
  const tx = serverTx()
  return (
    <section className="page-intro container compact">
      <p className="eyebrow">{tx('Page introuvable')}</p>
      <h1>{tx('Cette page n’existe pas ou a été déplacée.')}</h1>
      <p>{tx('Revenez à l’accueil ou demandez à DALIL ce que vous cherchez.')}</p>
      <div className="button-row">
        <Link className="button primary" href="/">
          {tx('Retour à l’accueil')}
        </Link>
        <Link className="button outline" href="/recherche">
          {tx('Rechercher')}
        </Link>
      </div>
    </section>
  )
}
