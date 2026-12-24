import { serverTx, withLang } from '@/platform/i18n/site'
import { ResetPassword } from '@/modules/membres/ui'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const dynamic = 'force-dynamic'

async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const tx = serverTx()
  const { token = '' } = await searchParams
  return (
    <section className="auth-page auth-narrow container">
      <HeadPhoto photo={'alger-ville'} />
      <p className="eyebrow">{tx('Mot de passe')}</p>
      <h1>{tx('Choisissez un nouveau mot de passe.')}</h1>
      <ResetPassword token={token} />
    </section>
  )
}

export default withLang(Reset)
