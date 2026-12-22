import { withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { L } from '@/platform/shell/dashboard/textCore'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, ListView } from '@/modules/membres/ui'
import { loadEspace, dashMeta, inLang, pageLang } from '../espace'

type P = { params: Promise<{ lang: string }> }
export const generateMetadata = ({ params }: P): Promise<Metadata> => dashMeta(params, L('Mes demandes'))
export const dynamic = 'force-dynamic'

/** Mes demandes (maquette RendezVous, page « dem »). */
async function Page({ params }: P) {
  const lang = await pageLang(params)
  const m = await currentMember()
  if (!m) redirect(inLang(lang, '/connexion/particulier?next=/mon-compte/demandes'))
  const e = await loadEspace(m, lang)
  return (
    <EspaceShell base={e.base} active="dem">
      <Suspense>
        <ListView page="dem" items={e.dem} />
      </Suspense>
    </EspaceShell>
  )
}

export default withLang(Page)
