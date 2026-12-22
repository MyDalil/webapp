import { withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { L } from '@/platform/shell/dashboard/textCore'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { EspaceShell, ListView } from '@/modules/membres/ui'
import { loadEspace, dashMeta, inLang, pageLang } from '../espace'

type P = { params: Promise<{ lang: string }> }
export const generateMetadata = ({ params }: P): Promise<Metadata> => dashMeta(params, L('Mes annonces'))
export const dynamic = 'force-dynamic'

/** Mes annonces (maquette RendezVous, page « ann »). */
async function Page({ params }: P) {
  const lang = await pageLang(params)
  const m = await currentMember()
  if (!m) redirect(inLang(lang, '/connexion/particulier?next=/mon-compte/annonces'))
  const e = await loadEspace(m, lang)
  return (
    <EspaceShell base={e.base} active="ann">
      <Suspense>
        <ListView page="ann" items={e.ann} />
      </Suspense>
    </EspaceShell>
  )
}

export default withLang(Page)
