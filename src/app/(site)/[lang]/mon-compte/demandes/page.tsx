import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, ListView } from '@/modules/membres/ui'
import { loadEspace } from '../espace'

export const metadata: Metadata = { title: 'Mes demandes', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** Mes demandes (maquette RendezVous, page « dem »). */
export default async function Page() {
  const m = await currentMember()
  if (!m) redirect('/connexion/particulier?next=/mon-compte/demandes')
  const e = await loadEspace(m)
  return (
    <EspaceShell base={e.base} active="dem">
      <Suspense>
        <ListView page="dem" items={e.dem} />
      </Suspense>
    </EspaceShell>
  )
}
