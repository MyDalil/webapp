import { pageLang, serverTx } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { asLang, ficheMetadata } from '@/platform/seo/metadata'
import { notFound } from 'next/navigation'
import Link from '@/platform/ui/Link'
import { DEMARCHES, THEMES, listProcedures, themeByKey, topicsOf } from '@/modules/contenus'
import { ThemeBrowser, type BrowserItem } from '@/modules/contenus/ui'
import { XpHero } from '@/platform/ui/Xp'
import { Icon } from '@/platform/ui/Icon'
import { PHOTOS } from '@/platform/referentiel/photos'
import { withSectionGate } from '@/platform/ui/SectionGate'

type Props = { params: Promise<{ theme: string; lang: string }> }
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)
export const generateStaticParams = () => THEMES.map((t) => ({ theme: t.key }))

/** Fiches phares déjà rédigées, rattachées à leur thème. */
const FEATURED: Record<string, string[]> = { identite: ['passeport'], entreprise: ['auto-entrepreneur'], 'voyage-circulation': ['ccr'], 'consulaire-diaspora': ['ccr'] }
const HERO: Record<string, keyof typeof PHOTOS> = { identite: 'passeport', 'consulaire-diaspora': 'ambassade', entreprise: 'epices', 'education-diplomes': 'universite', sante: 'pharmacie' }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { theme, lang } = await params
  const t = themeByKey(theme)
  return t ? ficheMetadata({ lang: asLang(lang), path: `/demarches/theme/${t.key}`, title: `${t.label} — démarches en Algérie`, description: `${t.lead} Liens directs vers les sites officiels, pièces, coûts et sources datées.`, image: '/og.png' }) : {}
}

/** Toutes les démarches d’un thème : en ligne d’abord, chacune avec son lien direct vers le site officiel. */
async function ThemePage({ params }: Props) {
  const tx = serverTx()
  const t = themeByKey((await params).theme)
  if (!t) notFound()
  const items = (await listProcedures(t.key, pageLang())).sort((a, b) => Number(Boolean(b.online)) - Number(Boolean(a.online)) || a.title.localeCompare(b.title, 'fr'))
  const featured = DEMARCHES.filter((d) => FEATURED[t.key]?.includes(d.slug))
  const photo = PHOTOS[HERO[t.key] ?? 'grande-poste']
  const themeImg = photo
  return (
    <div className="xp">
      <XpHero compact photo={photo.src} credit={photo.credit} eyebrow={tx('Démarches')} title={t.label} lead={t.lead} back={{ href: '/demarches', label: 'Toutes les démarches' }} />
      <div className="container xp-body">
        {!!featured.length && (
          <section className="sr-group">
            <h2>{tx('Guides complets')}</h2>
            <p className="section-lead">{tx('Étape par étape, avec les pièces et les sources.')}</p>
            <ul className="sr-list">
              {featured.map((d) => (
                <li key={d.slug}>
                  <Link href={`/demarches/${d.slug}`} className="sr-row is-wrap">
                    <span className="sr-icon" aria-hidden="true"><Icon name="file" /></span>
                    <span className="sr-text">
                      <b>{tx(d.title)}</b>
                      <small>{tx(d.summary)}</small>
                    </span>
                    <span />
                    <span className="sr-chev" aria-hidden="true">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="sr-group">
          {items.length ? (
            <ThemeBrowser
              label={tx(t.label)}
              fallback={{ photo: themeImg.src, tone: t.tone }}
              topics={topicsOf(t.key).map((x) => ({ key: x.key, title: tx(x.title), sub: tx(x.sub), match: x.match.source, photo: (PHOTOS[x.photo as keyof typeof PHOTOS] ?? themeImg).src, tone: x.tone ?? t.tone }))}
              items={items.map((p): BrowserItem => ({ slug: p.slug, title: p.title, summary: p.summary, online: Boolean(p.online), onlineUrl: p.onlineUrl ?? null, platform: p.platform ?? null, where: p.where ?? null, audience: (p.audience ?? []) as string[] }))}
            />
          ) : (
            <p className="sr-note">{tx('Les démarches de ce thème arrivent. En attendant, consultez les sites officiels sur la page Démarches.')}</p>
          )}
        </section>
        {t.key === 'consulaire-diaspora' && (
          <p className="sr-note">
            {tx('Pour trouver votre consulat :')}{' '}<Link href="/demarches/consulats">{tx('ambassades et consulats d’Algérie dans le monde')}</Link>.
          </p>
        )}
        <p className="sr-note">{tx('Les démarches sont gratuites sur les sites de l’État. DALIL ne vous demande jamais vos identifiants ni vos codes.')}</p>
      </div>
    </div>
  )
}

export default withSectionGate(ThemePage, (p) => `/demarches/theme/${p.theme}`)
