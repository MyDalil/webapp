import { withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { L } from '@/platform/shell/dashboard/textCore'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, Home } from '@/modules/membres/ui'
import { loadEspace, loadHome, dashMeta, inLang, pageLang } from './espace'

type P = { params: Promise<{ lang: string }> }
export const generateMetadata = ({ params }: P): Promise<Metadata> => dashMeta(params, L('Mon compte'))
export const dynamic = 'force-dynamic'

/** Tableau de bord particulier, accueil (maquettes Main et Mobile validées par Rad le 11 déc. 2026). */
async function Account({ params }: P) {
  const lang = await pageLang(params)
  const m = await currentMember()
  if (!m) redirect(inLang(lang, '/connexion/particulier?next=/mon-compte'))
  const e = await loadEspace(m, lang)
  const home = await loadHome(e)
  return (
    <EspaceShell base={e.base} active="apercu">
      <Home base={e.base} home={home} history={e.base.espace.history} />
    </EspaceShell>
  )
}

export default withLang(Account)
