import { serverTx, withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { notFound } from 'next/navigation'
import { listPacks } from '@/modules/accompagnement'
import { Transparency, Why } from '@/modules/accompagnement/ui'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'
import { Icon } from '@/platform/ui/Icon'

export const metadata: Metadata = {
  title: 'Accompagnement aux démarches',
  description: 'Un conseiller vous aide à préparer et vérifier votre dossier. Les démarches restent gratuites sur les sites officiels.',
  robots: { index: false },
}
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)

/** Liste des packs. Introuvable tant que l’offre est cachée (production avant le lancement). */
async function Accompagnement() {
  const tx = serverTx()
  const packs = await listPacks()
  if (!packs.length) notFound()
  // Résumé écrit sur un même modèle pour les packs nés d’un guide : le titre du guide est traduit à part.
  const summary = (text: string) => {
    const guide = /^Un conseiller vous aide pour « (.+) » et relit votre dossier\.$/.exec(text)?.[1]
    return guide ? tx('Un conseiller vous aide pour « {guide} » et relit votre dossier.', { guide: tx(guide) }) : tx(text)
  }
  return (
    <section className="sr ac-page" aria-label={tx('Accompagnement')}>
      <header className="sr-head">
        <HeadPhoto photo="grande-poste-jour" />
        <p className="sr-eyebrow">{tx('Accompagnement')}</p>
        <h1>{tx('Un conseiller pour votre démarche.')}</h1>
        <p className="sr-meta">{tx('Le guide reste gratuit. Le pack ajoute une aide humaine et la vérification de votre dossier.')}</p>
      </header>
      <Transparency />
      <section className="sr-group" aria-label={tx('Packs')}>
        <h2>{tx('Les packs')}</h2>
        <ul className="sr-list">
          {packs.map((p) => (
            <li key={p.slug}>
              <Link href={`/accompagnement/${p.slug}`} className="sr-row is-wrap">
                <span className="sr-icon" aria-hidden="true">
                  <Icon name="check" />
                </span>
                <span className="sr-text">
                  <b>{tx(p.demarche)}</b>
                  <small>{summary(p.summary)}</small>
                </span>
                <span className="sr-chev" aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <Why />
    </section>
  )
}

export default withLang(Accompagnement)
