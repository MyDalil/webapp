import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { freeMonths, PlanPicker, ProEspace } from '@/modules/pros/ui'
import { myTargets, readPricing } from '@/modules/pros'
import { loadPro } from '../pro'

export const metadata: Metadata = { title: 'Abonnement', robots: { index: false } }
export const dynamic = 'force-dynamic'

/**
 * Abonnement (maquette ProEspace, page « abo ») : formules, mise en avant, historique. « Demander l’abonnement »
 * ouvre le choix existant (paiement en ligne Chargily ou reçu ; l’équipe valide).
 */
export default async function Abonnement({ searchParams }: { searchParams: Promise<{ fiche?: string }> }) {
  const { fiche } = await searchParams
  const m = await currentMember()
  if (!m) redirect(`/connexion/professionnel?next=${encodeURIComponent(`/espace-pro/abonnement${fiche ? `?fiche=${fiche}` : ''}`)}`)
  const data = m._verified ? await loadPro(m, fiche) : null
  if (!data) redirect('/espace-pro')
  const [targets, pricing] = await Promise.all([myTargets(m), readPricing()])
  return (
    <ProEspace
      key={data.fiche.key}
      data={data}
      page="abo"
      picker={<PlanPicker targets={targets.map(({ collection, id, name }) => ({ collection, id, name }))} pricing={pricing} free={freeMonths(pricing)} initialTarget={data.fiche.key} />}
    />
  )
}
