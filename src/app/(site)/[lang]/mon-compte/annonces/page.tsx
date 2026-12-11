import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, ListView } from '@/modules/membres/ui'
import { loadEspace } from '../espace'

export const metadata: Metadata = { title: 'Mes annonces', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** Mes annonces (maquette RendezVous, page « ann »). */
export default async function Page() {
  const m = await currentMember()
  if (!m) redirect('/connexion/particulier?next=/mon-compte/annonces')
  const e = await loadEspace(m)
  return (
    <EspaceShell base={e.base} active="ann">
      <Suspense>
        <ListView page="ann" items={e.ann} />
      </Suspense>
    </EspaceShell>
  )
}
