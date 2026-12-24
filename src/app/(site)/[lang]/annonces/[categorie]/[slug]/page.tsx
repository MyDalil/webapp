import { BackArrow } from '@/platform/ui/text'
import { LOCALE } from '@/platform/shell/dashboard/textCore'
import { pageLang, serverTx } from '@/platform/i18n/site'
import { HistoryBeacon } from '@/modules/membres/ui'
import { isLang } from '@/platform/i18n'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { notFound } from 'next/navigation'
import { categoryLabel, currentMember, getClassified } from '@/modules/annonces'
import { ClassifiedChat, Gallery, ReportForm } from '@/modules/annonces/ui'
import { PlaceActions, PlaceMap } from '@/modules/annuaire/ui'
import { JsonLd } from '@/platform/seo/StructuredData'
import { breadcrumbJsonLd, classifiedJsonLd } from '@/platform/seo/jsonLd'
import { absoluteAsset, absoluteUrl, asLang, factualDescription, ficheMetadata } from '@/platform/seo/metadata'
import { Pic } from '@/platform/ui/Tile'
import { FicheFacts } from '@/platform/ui/Fiche'
import { withSectionGate } from '@/platform/ui/SectionGate'

/**
 * Reste dynamique : la lecture de l’annonce dépend du visiteur (l’auteur voit la sienne en attente ou refusée,
 * avec son bandeau et son bloc « C’est votre annonce »). Passer en ISR demande une lecture publique sans session
 * et un îlot client pour l’auteur — voir le rapport du lot A2. Les pages sont déjà rafraîchies à la publication (refresh.ts).
 */
export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ categorie: string; slug: string; lang: string }> }

const day = (iso: string) => new Intl.DateTimeFormat(LOCALE[pageLang()], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Algiers' }).format(new Date(iso))
const since = (iso: string) => new Intl.DateTimeFormat(LOCALE[pageLang()], { month: 'long', year: 'numeric', timeZone: 'Africa/Algiers' }).format(new Date(iso))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang } = await params
  const a = await getClassified(slug, isLang(lang) ? lang : undefined)
  return a
    ? {
        ...ficheMetadata({ lang: asLang(lang), path: `/annonces/${a.category}/${a.slug}`, title: `${a.title} — ${a.price} · ${a.place}`, description: factualDescription([a.description]) }),
        robots: a.status === 'published' && !a.example ? undefined : { index: false },
      }
    : {}
}

async function AnnoncePage({ params }: Props) {
  const tx = serverTx()
  const { categorie, slug, lang } = await params
  const a = await getClassified(slug, isLang(lang) ? lang : undefined)
  if (!a || a.category !== categorie) notFound()
  const me = await currentMember()
  const back = `/annonces/${a.category}`
  const L = asLang(lang)
  const url = absoluteUrl(L, `/annonces/${a.category}/${a.slug}`)
  // Données structurées pour une annonce publique seulement (jamais une annonce d’exemple ou en attente).
  const jsonLd =
    a.status === 'published' && !a.example
      ? [
          classifiedJsonLd({
            title: a.title,
            url,
            lang: L,
            category: a.category,
            subLabel: a.subLabel,
            description: a.description,
            images: a.gallery.map((g) => absoluteAsset(g.cover || g.thumb)),
            place: a.place,
            publishedAt: a.publishedAt,
          }),
          breadcrumbJsonLd([
            { name: 'Annonces', url: absoluteUrl(L, '/annonces') },
            { name: categoryLabel(a.category), url: absoluteUrl(L, back) },
            { name: a.title, url },
          ]),
        ]
      : null
  return (
    <div className={`pl dd classified-page${a.gallery.length || a.centre ? ' has-map' : ''}`}>
      {jsonLd && <JsonLd data={jsonLd} />}
      <HistoryBeacon k="view" text={a.title} />
      <Link className="back-link" href={back}>
        <BackArrow /> {tx(categoryLabel(a.category))}
      </Link>
      {a.mine && a.status !== 'published' && (
        <p className="praticien-notice">
          {tx('Votre annonce n’est pas visible :')}{' '}{a.statusLabel.toLowerCase()}. <Link href="/mon-compte#annonces">{tx('Mes annonces')}</Link>
        </p>
      )}
      {/* Une annonce montre l’objet : ses photos en haut. Sans photo, la carte de la ville, comme les autres fiches. */}
      {a.gallery.length ? (
        <div className="dd-hero">
          <Gallery photos={a.gallery} title={a.title} />
        </div>
      ) : a.centre ? (
        <div className="dd-map">
          <PlaceMap places={[{ slug: a.slug, name: a.title, category: a.subLabel, city: a.place, pos: a.centre, exact: false }]} />
        </div>
      ) : null}
      <div className="dd-grid">
        <section className="dd-card dd-id">
          <div>
            <span className="dd-tag">
              {tx(a.subLabel)} · <bdi>{a.place}</bdi>
            </span>
            <h1 className="dd-title">
              {tx(a.title)}
              {a.example && <span className="dd-demo">{tx('Exemple')}</span>}
            </h1>
            <p className="dd-price">{a.price}</p>
          </div>
          {a.status === 'published' && !a.example && (
            <div className="pl-actions dd-acts">
              {!a.mine && (
                <a className="button primary is-route" href="#contact">
                  <Pic name="chat" />
                  {tx('Écrire')}
                </a>
              )}
              <PlaceActions name={a.title} shareIcon={<Pic name="share" color="#7c3aed" />} />
            </div>
          )}
          {/* Pas de téléphone public : les échanges passent par la messagerie DALIL (règle du module annonces). */}
          <p className="dd-status">
            {a.author.name} · {a.author.kind === 'pro' ? tx('Professionnel') : tx('Particulier')}{' '}{tx('· membre depuis')}{' '}{since(a.author.since)}
            {a.publishedAt ? tx(' · publiée le {publishedAt}', { publishedAt: day(a.publishedAt) }) : ''}
          </p>
        </section>
        <div className="dd-rdv">
          {a.example ? (
            <section className="dd-card">
              <h2>{tx('Annonce d’exemple')}</h2>
              <p className="dd-note">{tx('Elle montre à quoi ressemble une annonce DALIL. Elle ne peut pas être contactée et disparaît dès qu’une vraie annonce est publiée dans ce type.')}</p>
              <Link className="button primary" href={`/annonces/deposer?categorie=${a.category}`}>
                {tx('Déposer une vraie annonce')}
              </Link>
            </section>
          ) : a.mine ? (
            <section className="dd-card">
              <h2>{tx('C’est votre annonce')}</h2>
              <p className="dd-note">{tx('Les messages reçus sont dans votre espace.')}</p>
              <Link className="button primary" href="/mon-compte#annonces">
                {tx('Mes annonces et messages')}
              </Link>
            </section>
          ) : (
            <ClassifiedChat id={a.id} other={a.author.name} signedIn={!!me} loginHref={`/connexion/particulier?next=${encodeURIComponent(`/annonces/${a.category}/${a.slug}#contact`)}`} closed={a.status !== 'published'} />
          )}
        </div>
        <div className="dd-rest">
          <FicheFacts title={tx('Caractéristiques')} facts={a.facts.map(([label, value]) => ({ label, value }))} />
          <section className="dd-card">
            <h2>{tx('Description')}</h2>
            <p className="pl-text">{tx(a.description)}</p>
          </section>
          <section className="dd-card classified-safety">
            <h2>{tx('Sécurité')}</h2>
            <ul>
              <li>{tx('Ne payez jamais à l’avance sans avoir vu le bien ou rencontré la personne.')}</li>
              <li>{tx('Rencontrez-vous dans un lieu public. Vérifiez les papiers d’un véhicule ou d’un logement.')}</li>
              {a.category === 'emploi' && <li>{tx('Un employeur sérieux ne demande jamais d’argent à un candidat.')}</li>}
            </ul>
            {!a.mine && !a.example && a.status === 'published' && <ReportForm id={a.id} />}
          </section>
        </div>
      </div>
    </div>
  )
}

export default withSectionGate(AnnoncePage, (p) => `/annonces/${p.categorie}/${p.slug}`)
