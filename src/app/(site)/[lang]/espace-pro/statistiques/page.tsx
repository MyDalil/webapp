import { withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { L } from '@/platform/shell/dashboard/textCore'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { ProEspace } from '@/modules/pros/ui'
import { inLang, loadPro, proLang, proMeta } from '../pro'

export const generateMetadata = ({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> => proMeta(params, L('Espace pro'))
export const dynamic = 'force-dynamic'

/** Espace pro (maquette ProEspace, page « stats »). */
async function Page({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ fiche?: string; section?: string }> }) {
  const q = await searchParams
  const lang = await proLang(params)
  const m = await currentMember()
  if (!m) redirect(inLang(lang, '/connexion/professionnel?next=/espace-pro/statistiques'))
  const data = m._verified ? await loadPro(m, q.fiche, lang) : null
  if (!data) redirect(inLang(lang, '/espace-pro'))
  return <ProEspace key={data.fiche.key} data={data} page="stats" sec={q.section} />
}

export default withLang(Page)
