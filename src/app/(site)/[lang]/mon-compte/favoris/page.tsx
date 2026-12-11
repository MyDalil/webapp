import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, FavView } from '@/modules/membres/ui'
import { loadEspace, loadFavs } from '../espace'

export const metadata: Metadata = { title: 'Mes favoris', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** Mes favoris (maquette RendezVous, page « fav »). */
export default async function Page() {
  const m = await currentMember()
  if (!m) redirect('/connexion/particulier?next=/mon-compte/favoris')
  const e = await loadEspace(m)
  const { favs, lists } = await loadFavs(e.session)
  return (
    <EspaceShell base={e.base} active="fav">
      <FavView favs={favs} lists={lists} />
    </EspaceShell>
  )
}
