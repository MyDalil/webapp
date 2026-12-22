import { LOCALE } from '@/platform/shell/dashboard/textCore'
import { pageLang, serverTx } from '@/platform/i18n/site'
import { isLang } from '@/platform/i18n'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { notFound } from 'next/navigation'
import { DEMARCHES, demarcheBySlug, procedureBySlug, type Demarche, type GuideFact } from '@/modules/contenus'
import { OfficialProcedure } from '@/modules/contenus/ui'
import { offerState, packForGuide } from '@/modules/accompagnement'
import { SoonButton, Why } from '@/modules/accompagnement/ui'
import { Icon } from '@/platform/ui/Icon'
import { XpHero } from '@/platform/ui/Xp'
import { JsonLd } from '@/platform/seo/StructuredData'
import { breadcrumbJsonLd, procedureJsonLd } from '@/platform/seo/jsonLd'
import { absoluteAsset, absoluteUrl, asLang, factualDescription, ficheMetadata } from '@/platform/seo/metadata'
import type { Lang } from '@/platform/i18n'
import { withSectionGate } from '@/platform/ui/SectionGate'

type Props = { params: Promise<{ slug: string; lang: string }> }
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)
export const generateStaticParams = () => DEMARCHES.map((d) => ({ slug: d.slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang } = await params
  const L = asLang(lang)
  const d = demarcheBySlug(slug)
  if (d) return ficheMetadata({ lang: L, path: `/demarches/${d.slug}`, type: 'article', title: `${d.title}`, description: factualDescription([d.lead, 'Étapes, pièces, liens officiels et sources datées.']) })
  const p = await procedureBySlug(slug, isLang(lang) ? lang : undefined)
  return p ? ficheMetadata({ lang: L, path: `/demarches/${p.slug}`, type: 'article', title: `${p.title}`, description: factualDescription([p.summary, 'Lien direct vers le site officiel, pièces et sources datées.']) }) : {}
}

/** Données structurées d’une démarche : service public, étapes (HowTo) et fil d’Ariane. */
function demarcheLd(L: Lang, slug: string, o: { title: string; description: string; steps: string[]; officialUrl?: string | null; image?: string | null; checked?: string | null }) {
  const url = absoluteUrl(L, `/demarches/${slug}`)
  return [
    ...procedureJsonLd({ title: o.title, url, lang: L, description: o.description, steps: o.steps, officialUrl: o.officialUrl, image: absoluteAsset(o.image), dateModified: o.checked }),
    breadcrumbJsonLd([
      { name: 'Démarches', url: absoluteUrl(L, '/demarches') },
      { name: o.title, url },
    ]),
  ]
}

/** Couleurs des pictogrammes des points clés (même palette que les catégories). */
const KEY_TONES = ['ciel', 'sable', 'violet', 'vert']
const dateFr = (d: string) => new Date(d).toLocaleDateString(LOCALE[pageLang()], { day: 'numeric', month: 'long', year: 'numeric' })

/** Renvois numérotés vers la liste des sources, en bas de page. */
function Refs({ d, ids }: { d: Demarche; ids: string[] }) {
  return (
    <sup className="ac-refs">
      {ids.map((id) => {
        const n = d.sources.findIndex((s) => s.id === id) + 1
        const s = d.sources[n - 1]
        return n ? (
          <a key={id} href={`#source-${n}`} title={`${s.publisher}${s.date ? ` · ${dateFr(s.date)}` : ''}`}>
            [{n}]
          </a>
        ) : null
      })}
    </sup>
  )
}

function Facts({ d, items, ordered = false }: { d: Demarche; items: GuideFact[]; ordered?: boolean }) {
  const tx = serverTx()
  const List = ordered ? 'ol' : 'ul'
  return (
    <List className={ordered ? 'ac-steps' : 'ac-facts'}>
      {items.map((f) => (
        <li key={f.text}>
          {tx(f.text)} <Refs d={d} ids={f.src} />
        </li>
      ))}
    </List>
  )
}

/** Fiche d’une démarche (maquette validée par Rad) : visuel, points clés, deux options, guide gratuit sourcé. */
async function DemarchePage({ params }: Props) {
  const tx = serverTx()
  const { slug, lang } = await params
  const L = asLang(lang)
  const d = demarcheBySlug(slug)
  if (!d) {
    // Démarche officielle de la base (Neon) : fiche au même format, lien direct vers le site de l’État.
    const p = await procedureBySlug(slug, isLang(lang) ? lang : undefined)
    if (!p) notFound()
    return (
      <>
        <JsonLd data={demarcheLd(L, p.slug, { title: p.title, description: p.summary, steps: (p.steps ?? []).map((s) => s.text), officialUrl: p.onlineUrl })} />
        <OfficialProcedure p={p} />
      </>
    )
  }
  const pack = await packForGuide(`/demarches/${d.slug}`)
  const open = (await offerState()).mode === 'ouvert'
  return (
    <article className="xp">
      <JsonLd
        data={demarcheLd(L, d.slug, {
          title: d.title,
          description: d.lead,
          steps: d.steps.map((s) => s.text),
          officialUrl: d.sources.find((s) => s.official)?.url,
          image: d.image,
          checked: d.checked,
        })}
      />
      <XpHero compact photo={d.image} credit={d.credit} eyebrow={tx('Démarche · {where}', { where: d.where })} title={d.title} lead={d.lead} back={{ href: '/demarches', label: 'Toutes les démarches' }}>
        <p className="ac-badge is-light">{tx('Dernière vérification :')}{' '}{dateFr(d.checked)}</p>
      </XpHero>
      <div className="container xp-narrow xp-body">
      <section className="sr-group" aria-label={tx('Points clés')}>
        <h2>{tx('Points clés')}</h2>
        <ul className="dm-keys swipe">
          {d.keyPoints.map((k, i) => (
            <li key={k.label}>
              <span className={`dm-key-icon is-${KEY_TONES[i % KEY_TONES.length]}`}>
                <Icon name={k.icon} />
              </span>
              <small>{tx(k.label)}</small>
              <b>
                {k.value} <Refs d={d} ids={k.src} />
              </b>
            </li>
          ))}
        </ul>
      </section>

      {pack && (
        <div className="dm-pricebar">
          <p className={pack.priceEur || pack.priceDa ? undefined : 'is-tbd'}>
            <b>{pack.price.main}</b>
            <small>{pack.perPerson ? tx('par personne') : tx('par dossier')}{' '}{tx('· accompagnement')}</small>
          </p>
          {open ? (
            <Link href={`/accompagnement/${pack.slug}`} className="sr-pill is-primary" aria-label={tx('Pack Accompagnement Premium : réserver')}>
              {tx('Réserver')}
            </Link>
          ) : (
            <SoonButton label={tx('Réserver')} />
          )}
        </div>
      )}

      <div id="guide" className="dm-guide">
        {d.sections.map((s) => (
          <section key={s.title} className="sr-group" aria-label={s.title}>
            <h2>{tx(s.title)}</h2>
            <Facts d={d} items={s.facts} />
          </section>
        ))}
        <section className="sr-group" aria-label={tx('Étape par étape')}>
          <h2>{tx('Étape par étape')}</h2>
          <Facts d={d} items={d.steps} ordered />
        </section>
      </div>

      <section className="sr-group" aria-label={tx('Liens officiels')}>
        <h2>{tx('Liens officiels')}</h2>
        <ul className="sr-list">
          {d.official.map((o) => {
            const s = d.sources.find((x) => x.id === o.src)!
            return (
              <li key={o.src}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="sr-row is-wrap">
                  <span className="sr-icon" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                  <span className="sr-text">
                    <b>{tx(o.label)}</b>
                    <small className="sr-site">{new URL(s.url).hostname} ↗</small>
                  </span>
                  <span />
                  <span className="sr-chev" aria-hidden="true">›</span>
                </a>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="sr-group" aria-label={tx('Questions fréquentes')}>
        <h2>{tx('Questions fréquentes')}</h2>
        <div className="ac-faq">
          {d.faq.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>
                {f.a} <Refs d={d} ids={f.src} />
              </p>
            </details>
          ))}
        </div>
      </section>

      {pack && <Why />}

      </div>
    </article>
  )
}

export default withSectionGate(DemarchePage, (p) => `/demarches/${p.slug}`)
