import { serverTx, withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const metadata: Metadata = { title: 'Se désinscrire', robots: { index: false } }

async function Unsubscribe({ searchParams }: { searchParams: Promise<{ token?: string; fait?: string }> }) {
  const tx = serverTx()
  const { token = '', fait } = await searchParams
  const done = fait === '1'
  const failed = fait === '0'
  return (
    <section className="page-intro container compact">
      <HeadPhoto photo={'alger-mer'} />
      <p className="eyebrow">{tx('Newsletter')}</p>
      <h1>{done ? tx('Vous êtes désinscrit.') : failed ? tx('Ce lien n’est pas valable.') : tx('Se désinscrire des nouvelles de DALIL ?')}</h1>
      <p>
        {done
          ? tx('Vous ne recevrez plus la newsletter. Les emails liés à vos demandes (contribution, candidature) restent envoyés.')
          : failed
            ? tx('Écrivez-nous à salam@mydalil.com et nous retirerons votre adresse.')
            : tx('Un clic suffit. Vous pourrez vous réinscrire à tout moment depuis le pied de page.')}
      </p>
      <div className="button-row">
        {!done && !failed ? (
          <form method="post" action={`/api/subscribers/unsubscribe?token=${encodeURIComponent(token)}`}>
            <button className="button primary" type="submit">
              {tx('Me désinscrire')}
            </button>
          </form>
        ) : (
          <Link className="button primary" href="/">
            {tx('Retour à l’accueil')}
          </Link>
        )}
      </div>
    </section>
  )
}

export default withLang(Unsubscribe)
