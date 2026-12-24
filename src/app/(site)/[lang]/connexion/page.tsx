import { serverTx, withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthPanel } from '@/modules/membres/ui'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const metadata: Metadata = { title: 'Connexion', description: 'Connectez-vous ou créez votre compte DALIL avec un code reçu par email.', robots: { index: false } }

/** Une seule entrée (ordinateur et mobile) : email puis code. Particulier ou professionnel se choisit à l’inscription. */
function Connexion() {
  const tx = serverTx()
  return (
    <section className="auth-page auth-narrow auth-one container">
      <HeadPhoto photo={'alger-ville'} />
      <p className="eyebrow">{tx('Connexion')}</p>
      <h1>{tx('Bienvenue sur DALIL.')}</h1>
      <p className="auth-lead">{tx('Un seul compte, gratuit, pour réserver vos rendez-vous, garder vos favoris et gérer votre activité.')}</p>
      <Suspense>
        <AuthPanel />
      </Suspense>
    </section>
  )
}

export default withLang(Connexion)
