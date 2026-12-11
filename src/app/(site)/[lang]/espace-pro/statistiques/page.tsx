import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { ProEspace } from '@/modules/pros/ui'
import { loadPro } from '../pro'

export const metadata: Metadata = { title: 'Espace pro', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** Espace pro (maquette ProEspace, page « stats »). */
export default async function Page({ searchParams }: { searchParams: Promise<{ fiche?: string; section?: string }> }) {
  const q = await searchParams
  const m = await currentMember()
  if (!m) redirect('/connexion/professionnel?next=/espace-pro/statistiques')
  const data = m._verified ? await loadPro(m, q.fiche) : null
  if (!data) redirect('/espace-pro')
  return <ProEspace key={data.fiche.key} data={data} page="stats" sec={q.section} />
}
