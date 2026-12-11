import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, Home } from '@/modules/membres/ui'
import { loadEspace, loadHome } from './espace'

export const metadata: Metadata = { title: 'Mon compte', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** Tableau de bord particulier, accueil (maquettes Main et Mobile validées par Rad le 11 déc. 2026). */
export default async function Account() {
  const m = await currentMember()
  if (!m) redirect('/connexion/particulier?next=/mon-compte')
  const e = await loadEspace(m)
  const home = await loadHome(e)
  return (
    <EspaceShell base={e.base} active="apercu">
      <Home base={e.base} home={home} history={e.base.espace.history} />
    </EspaceShell>
  )
}
