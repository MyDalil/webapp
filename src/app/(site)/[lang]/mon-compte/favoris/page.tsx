import { withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { L } from '@/platform/shell/dashboard/textCore'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, FavView } from '@/modules/membres/ui'
import { loadEspace, loadFavs, dashMeta, inLang, pageLang } from '../espace'

type P = { params: Promise<{ lang: string }> }
export const generateMetadata = ({ params }: P): Promise<Metadata> => dashMeta(params, L('Mes favoris'))
export const dynamic = 'force-dynamic'

/** Mes favoris (maquette RendezVous, page « fav »). */
async function Page({ params }: P) {
  const lang = await pageLang(params)
  const m = await currentMember()
  if (!m) redirect(inLang(lang, '/connexion/particulier?next=/mon-compte/favoris'))
  const e = await loadEspace(m, lang)
  const { favs, lists } = await loadFavs(e.session, e.x.t)
  return (
    <EspaceShell base={e.base} active="fav">
      <FavView favs={favs} lists={lists} />
    </EspaceShell>
  )
}

export default withLang(Page)
