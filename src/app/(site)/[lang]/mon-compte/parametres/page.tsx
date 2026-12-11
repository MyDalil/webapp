import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, Settings } from '@/modules/membres/ui'
import { payload } from '@/platform/http'
import { loadEspace } from '../espace'

export const metadata: Metadata = { title: 'Paramètres', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** Paramètres du compte particulier (maquette Parametres). */
export default async function Page() {
  const m = await currentMember()
  if (!m) redirect('/connexion/particulier?next=/mon-compte/parametres')
  const e = await loadEspace(m)
  // Newsletter : l’abonnement existant (collection « subscribers »), confirmé et non désinscrit.
  const p = await payload()
  const sub = (await p.find({ collection: 'subscribers', where: { email: { equals: m.email.toLowerCase() } }, limit: 1, depth: 0, overrideAccess: true }).catch(() => ({ docs: [] }))).docs[0] as { confirmedAt?: string | null; unsubscribedAt?: string | null } | undefined
  return (
    <EspaceShell base={e.base} active="parametres">
      <Suspense>
        <Settings base={e.base} proches={e.base.espace.proches} newsletter={Boolean(sub?.confirmedAt && !sub.unsubscribedAt)} />
      </Suspense>
    </EspaceShell>
  )
}
