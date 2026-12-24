import { serverTx, withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { AuthPanel } from '@/modules/membres/ui'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

type Props = { params: Promise<{ kind: string }> }
const KINDS = { particulier: 'particulier', professionnel: 'pro' } as const

export const metadata: Metadata = { title: 'Connexion' }
export const generateStaticParams = () => Object.keys(KINDS).map((kind) => ({ kind }))

async function Auth({ params }: Props) {
  const tx = serverTx()
  const { kind } = await params
  const k = KINDS[kind as keyof typeof KINDS]
  if (!k) notFound()
  return (
    <section className="auth-page auth-narrow auth-one container">
      <HeadPhoto photo={k === 'pro' ? 'ghardaia-marche' : 'alger-ville'} />
      <p className="eyebrow">{k === 'pro' ? tx('Espace professionnel') : tx('Espace particulier')}</p>
      <h1>{k === 'pro' ? tx('Votre activité sur DALIL.') : tx('Votre espace DALIL.')}</h1>
      <Suspense>
        <AuthPanel kind={k} />
      </Suspense>
    </section>
  )
}

export default withLang(Auth)
