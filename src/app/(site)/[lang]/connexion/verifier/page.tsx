import { serverTx, withLang } from '@/platform/i18n/site'
import Link from '@/platform/ui/Link'
import { payload } from '@/platform/http'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const dynamic = 'force-dynamic'

async function Verify({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const tx = serverTx()
  const { token } = await searchParams
  let ok = false
  if (token && /^[a-f0-9]{20,}$/i.test(token)) {
    const p = await payload()
    ok = await p.verifyEmail({ collection: 'members', token }).catch(() => false)
  }
  return (
    <section className="auth-page auth-narrow container">
      <HeadPhoto photo={'alger-ville'} />
      <p className="eyebrow">{tx('Confirmation')}</p>
      <h1>{ok ? tx('Adresse confirmée.') : tx('Lien invalide ou déjà utilisé.')}</h1>
      <p className="auth-lead">{ok ? tx('Votre compte est actif : connectez-vous pour réserver vos rendez-vous.') : tx('Si votre adresse est déjà confirmée, connectez-vous simplement.')}</p>
      <Link className="button primary" href="/connexion">
        {tx('Se connecter')}
      </Link>
    </section>
  )
}

export default withLang(Verify)
