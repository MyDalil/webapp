import { withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { L } from '@/platform/shell/dashboard/textCore'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, ListView } from '@/modules/membres/ui'
import { loadEspace, dashMeta, inLang, pageLang } from '../espace'

type P = { params: Promise<{ lang: string }> }
export const generateMetadata = ({ params }: P): Promise<Metadata> => dashMeta(params, L('Mes rendez-vous'))
export const dynamic = 'force-dynamic'

/** Mes rendez-vous (maquette RendezVous, page « rdv »). */
async function Page({ params }: P) {
  const lang = await pageLang(params)
  const m = await currentMember()
  if (!m) redirect(inLang(lang, '/connexion/particulier?next=/mon-compte/rendez-vous'))
  const e = await loadEspace(m, lang)
  return (
    <EspaceShell base={e.base} active="rdv">
      <Suspense>
        <ListView page="rdv" items={e.rdv} />
      </Suspense>
    </EspaceShell>
  )
}

export default withLang(Page)
