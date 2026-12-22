import { BackArrow } from '@/platform/ui/text'
import { serverTx, withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { notFound, redirect } from 'next/navigation'
import { currentMember, getMission } from '@/modules/services'
import { MissionThread } from '@/modules/services/ui'

export const metadata: Metadata = { title: 'Mission', robots: { index: false } }
export const dynamic = 'force-dynamic'

async function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const tx = serverTx()
  const { id } = await params
  const m = await currentMember()
  if (!m) redirect(`/connexion/particulier?next=/missions/${id}`)
  const mission = await getMission(m, Number(id))
  if ('error' in mission) notFound()
  return (
    <section className="auth-page container account-page mission-page">
      <Link className="back-link" href={mission.role === 'client' ? '/mon-compte' : '/espace-pro?espace=services'}>
        <BackArrow /> {mission.role === 'client' ? tx('Mon compte') : tx('Mon espace pro')}
      </Link>
      <MissionThread initial={mission} />
    </section>
  )
}

export default withLang(MissionPage)
