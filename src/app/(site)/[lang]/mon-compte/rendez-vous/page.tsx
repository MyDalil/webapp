import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, ListView } from '@/modules/membres/ui'
import { loadEspace } from '../espace'

export const metadata: Metadata = { title: 'Mes rendez-vous', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** Mes rendez-vous (maquette RendezVous, page « rdv »). */
export default async function Page() {
  const m = await currentMember()
  if (!m) redirect('/connexion/particulier?next=/mon-compte/rendez-vous')
  const e = await loadEspace(m)
  return (
    <EspaceShell base={e.base} active="rdv">
      <Suspense>
        <ListView page="rdv" items={e.rdv} />
      </Suspense>
    </EspaceShell>
  )
}
