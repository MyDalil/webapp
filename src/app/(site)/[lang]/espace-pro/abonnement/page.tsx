import { withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { L } from '@/platform/shell/dashboard/textCore'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/sante'
import { freeMonths, PlanPicker, ProEspace } from '@/modules/pros/ui'
import { myTargets, readPricing } from '@/modules/pros'
import { inLang, loadPro, proLang, proMeta } from '../pro'

export const generateMetadata = ({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> => proMeta(params, L('Abonnement'))
export const dynamic = 'force-dynamic'

/**
 * Abonnement (maquette ProEspace, page « abo ») : formules, mise en avant, historique. « Demander l’abonnement »
 * ouvre le choix existant (paiement en ligne Chargily ou reçu ; l’équipe valide).
 */
async function Abonnement({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ fiche?: string }> }) {
  const { fiche } = await searchParams
  const lang = await proLang(params)
  const m = await currentMember()
  if (!m) redirect(inLang(lang, `/connexion/professionnel?next=${encodeURIComponent(`/espace-pro/abonnement${fiche ? `?fiche=${fiche}` : ''}`)}`))
  const data = m._verified ? await loadPro(m, fiche, lang) : null
  if (!data) redirect(inLang(lang, '/espace-pro'))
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

export default withLang(Abonnement)
