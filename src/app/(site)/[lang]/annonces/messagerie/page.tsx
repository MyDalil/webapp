import { BackArrow } from '@/platform/ui/text'
import { serverTx, withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { redirect } from 'next/navigation'
import { currentMember } from '@/modules/annonces'
import { ClassifiedChat } from '@/modules/annonces/ui'
import { payload } from '@/platform/http'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Messagerie des annonces', robots: { index: false } }

type Props = { searchParams: Promise<{ annonce?: string; contact?: string }> }

/** Conversation côté annonceur : une annonce + la personne qui a écrit. */
async function Messagerie({ searchParams }: Props) {
  const tx = serverTx()
  const q = await searchParams
  const next = `/annonces/messagerie?annonce=${q.annonce ?? ''}&contact=${q.contact ?? ''}`
  const me = await currentMember()
  if (!me) redirect(`/connexion/particulier?next=${encodeURIComponent(next)}`)
  const p = await payload()
  const c = await p.findByID({ collection: 'classifieds', id: Number(q.annonce), depth: 0, overrideAccess: true }).catch(() => null)
  const buyer = await p.findByID({ collection: 'members', id: Number(q.contact), depth: 0, overrideAccess: true }).catch(() => null)
  const author = c && (typeof c.author === 'object' ? c.author?.id : c.author)
  if (!c || !buyer || author !== me.id) redirect('/mon-compte#annonces')
  return (
    <section className="auth-page container account-page">
      <HeadPhoto photo={'marche'} />
      <Link className="back-link" href="/mon-compte#annonces">
        <BackArrow /> {tx('Mes annonces')}
      </Link>
      <p className="eyebrow">{tx('Annonce')}</p>
      <h1>{tx(c.title)}</h1>
      <ClassifiedChat id={c.id} contact={buyer.id} other={`${buyer.firstName} ${(buyer.lastName ?? '').charAt(0).toUpperCase()}.`} signedIn loginHref="/connexion/particulier" closed={c.status !== 'published'} />
    </section>
  )
}

export default withLang(Messagerie)
