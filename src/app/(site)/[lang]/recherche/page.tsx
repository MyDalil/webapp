import { pageLang, serverTx, withLang } from '@/platform/i18n/site'
import { procedureText } from '@/modules/contenus'
import { HistoryBeacon } from '@/modules/membres/ui'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { getPage } from '@/modules/contenus'
import { Tree } from '@/modules/contenus/ui'
import { searchEverything } from '@/modules/recherche'
import { linesBySlugs } from '@/modules/annuaire'
import { ResultLine } from '@/modules/annuaire/ui'
import { CityPicker, NearMe } from '@/modules/recherche/ui'
import { nomVille } from '@/platform/referentiel/voix'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { Icon } from '@/platform/ui/Icon'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'
import { headPhoto } from '@/platform/referentiel/headPhotos'

const ICON: Record<string, string> = { adresse: 'pin', praticien: 'health', prestataire: 'briefcase', annonce: 'grid', guide: 'file', demarche: 'file', consulat: 'building', categorie: 'list', rubrique: 'grid' }
const distance = (d: number) => (d < 1 ? `${Math.max(50, Math.round(d * 20) * 50)} m` : `${d.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`)

const CITIES = [...WILAYAS].map((w) => w.name).sort((a, b) => a.localeCompare(b, 'fr'))

export const metadata: Metadata = { title: 'Que cherchez-vous en Algérie ?', robots: { index: false } }
export const dynamic = 'force-dynamic'

/**
 * Recherche complète : vrais résultats de l’index commun (rubriques, catégories et sous-catégories, adresses,
 * praticiens, prestataires, annonces, guides), puis la recherche guidée du prototype.
 */
/** `pos=lat,lng` (« Autour de moi ») : accepté seulement en Algérie, arrondi, jamais enregistré. */
function positionOf(v?: string) {
  const m = /^(-?\d{1,2}(?:\.\d{1,5})?),(-?\d{1,2}(?:\.\d{1,5})?)$/.exec(v ?? '')
  if (!m) return null
  const lat = Number(m[1])
  const lng = Number(m[2])
  return lat >= 18 && lat <= 38 && lng >= -9 && lng <= 12.5 ? { lat, lng } : null
}

async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; pos?: string; w?: string; p?: string }> }) {
  const tx = serverTx()
  /** « Annuaire · Santé & Soins · Alger » : chaque partie est traduite, un nom de lieu reste tel quel. */
  const parts = (text: string) => text.split(' · ').map((x) => tx(x)).join(' · ')
  const { q = '', pos, w, p: pageParam } = await searchParams
  const query = q.trim().slice(0, 200)
  const position = positionOf(pos)
  const [page, r] = await Promise.all([getPage('/recherche'), query ? searchEverything(query, { position, prefer: /^\d{1,2}$/.test(w ?? '') ? w : null, page: Number(pageParam) || 1 }) : null])
  const pistes = r?.groups.find((g) => g.key === 'pistes')
  // Adresses (mises en avant comprises) : une seule présentation, nom clair, métier, ville, adresse, appeler, y aller.
  const slugOf = (url: string) => url.replace(/^\/adresses\//, '')
  const lines = await linesBySlugs((r?.groups ?? []).flatMap((g) => g.hits).filter((h) => h.type === 'adresse').map((h) => slugOf(h.url)))
  // Total exact des adresses correspondantes (jamais la taille de la liste affichée).
  const found = r?.addresses.total ?? 0
  const pageHref = (n: number) => `/recherche?${new URLSearchParams({ q: query, ...(pos ? { pos } : {}), ...(w ? { w } : {}), ...(n > 1 ? { p: String(n) } : {}) }).toString()}`
  // Recherche guidée (accompagnement) : seulement sans résultat, ou pour un projet professionnel (« je suis dentiste et je veux exercer »).
  const guided = !r || !r.total || r.professional
  const m = r?.metier ?? null
  // En arabe, « الجزائر » dit aussi le pays : la capitale s’écrit « العاصمة ».
  const ville = (n: string) => (pageLang() === 'ar' && n === 'Alger' ? 'العاصمة' : nomVille(n, pageLang()))
  const label = m ? tx(m.label) : ''
  const count = tx(found > 1 ? '{n} adresses' : '{n} adresse', { n: found.toLocaleString('fr-FR') })
  // « à 300 m du centre » : la distance dit toujours d’où elle part.
  const away = (km: number) => tx(position ? 'à {distance} de vous' : 'à {distance} du centre', { distance: distance(km) })
  const again = m ? m.label : query
  return (
    <>
      <HistoryBeacon k="search" text={q.trim()} />
      {r && (
        <section className="sr" aria-label={tx('Résultats')}>
          <header className="sr-head">
            <HeadPhoto photo={headPhoto('', m?.label)} />
            {m ? (
              <>
                <h1>{position ? tx('{metier} autour de vous', { metier: label }) : m.lieu ? tx('{metier} à {place}', { metier: label, place: ville(m.lieu) }) : tx('{metier} en Algérie', { metier: label })}</h1>
                <p className="sr-meta">
                  {m.elargi
                    ? tx('Aucune adresse à {place} pour le moment. Voici les plus proches.', { place: ville(m.lieu ?? '') })
                    : found < 2
                      ? count
                      : m.depuis === 'vous'
                      ? tx('{count}, les plus proches de vous d’abord', { count })
                      : m.depuis
                        ? tx('{count}, les plus proches du centre d’abord', { count })
                        : count}
                </p>
              </>
            ) : (
              <>
                <p className="sr-eyebrow">{r.unavailable ? tx('Recherche momentanément indisponible') : r.total ? tx('Résultats') : tx('Aucun résultat précis')}</p>
                <h1 dir="auto">{query.slice(0, 80)}</h1>
                {(r.place || found > 0) && <p className="sr-meta">{[position ? tx('Autour de vous') : r.place ? tx('À {place}', { place: r.place }) : null, found ? count : null].filter(Boolean).join(' · ')}</p>}
              </>
            )}
            {r.unavailable && <p className="sr-hint" role="alert">{tx('Une partie de la recherche n’a pas répondu. Ces résultats peuvent être incomplets : réessayez dans un instant.')}</p>}
            {!r.total && !r.unavailable && <p className="sr-hint">{tx('Aucune correspondance exacte. Vérifiez l’orthographe, essayez un mot plus court, ou parcourez les rubriques ci-dessous.')}</p>}
            <div className="sr-actions">
              {m?.lieu && !position && <span className="sr-pill is-on">{tx('Centre')}</span>}
              <NearMe text={again} label={tx('Autour de moi')} className={`sr-pill${position ? ' is-on' : ''}`} />
              {m && <CityPicker text={again} label={m.lieu ? tx('Changer de ville') : tx('Choisir une ville')} wilayas={CITIES} />}
            </div>
          </header>

          {r.spread && (
            <div className="sr-block">
              <p className="sr-note">{tx('Plusieurs lieux portent ce nom. Précisez la wilaya :')}</p>
              <nav className="sr-scroll" aria-label={tx('Préciser la wilaya')}>
                {r.spread.map((s) => (
                  <Link key={s.wilaya} className="sr-chip" href={`/recherche?q=${encodeURIComponent(`${query} ${s.name}`)}`}>
                    {s.name} <small>{s.count}</small>
                  </Link>
                ))}
              </nav>
            </div>
          )}

          {pistes && (
            <nav className="sr-block sr-scroll" aria-label={tx(pistes.title)}>
              {pistes.hits.map((h) => (
                <Link key={`${h.type}:${h.id}`} href={h.url} className="sr-chip is-piste">
                  <b>{tx(procedureText(h.title, pageLang()))}</b>
                  {h.subtitle && <small>{h.subtitle ? parts(h.subtitle) : null}</small>}
                </Link>
              ))}
            </nav>
          )}

          {r.groups
            .filter((g) => g.key !== 'pistes')
            .map((g) => {
              const first = g.hits.slice(0, 12)
              const more = g.hits.slice(12)
              const rows = (list: typeof g.hits) =>
                list.map((h) =>
                  lines.has(slugOf(h.url)) ? (
                    <li key={`${h.type}:${h.id}`}>
                      <ResultLine p={{ ...lines.get(slugOf(h.url))!, ...(m?.un ? { metier: m.un } : {}) }} distance={h.distanceKm != null ? away(h.distanceKm) : null} />
                    </li>
                  ) : (
                  <li key={`${h.type}:${h.id}`}>
                    <Link href={h.url} className="sr-row">
                      <span className={`sr-icon is-${h.type}`} aria-hidden="true">
                        <Icon name={ICON[h.type] ?? 'pin'} />
                      </span>
                      <span className="sr-text">
                        <b>{tx(procedureText(h.title, pageLang()))}</b>
                        <small>
                          {h.subtitle ? parts(h.subtitle) : null}
                          {h.badge && !/^(À vérifier|En vérification)$/.test(h.badge) && <em className={h.badge === 'Exemple' || h.badge === 'Démo' ? 'is-example' : ''}> · {tx(h.badge)}</em>}
                          {h.partenaire && h.partnerLabel && (
                            <em>
                              {' · '}
                              {(['fr', 'en', 'ar'] as const).map((l) => (
                                <span key={l} lang={l} data-lang-only={l}>{h.partnerLabel![l]}</span>
                              ))}
                            </em>
                          )}
                        </small>
                      </span>
                      {h.distanceKm != null && <span className="sr-dist">{distance(h.distanceKm)}</span>}
                      <span className="sr-chev" aria-hidden="true">›</span>
                    </Link>
                  </li>
                  ),
                )
              return (
                <section key={g.key} className="sr-group">
                  {/* Une seule liste d’adresses : le titre de la page suffit. */}
                  <h2 className={m && g.key === 'adresse' && r.groups.length === 1 ? 'sr-only' : undefined}>{tx(g.title)}</h2>
                  <ul className="sr-list">{rows(first)}</ul>
                  {more.length > 0 && (
                    <details className="sr-more">
                      <summary>{tx('Afficher')}{' '}{more.length}{' '}{tx('de plus')}</summary>
                      <ul className="sr-list">{rows(more)}</ul>
                    </details>
                  )}
                  {g.key === 'adresse' && r.addresses.pages > 1 && (
                    <nav className="sr-actions" aria-label={tx('Pages des adresses')}>
                      {r.addresses.page > 1 && <Link className="sr-pill" href={pageHref(r.addresses.page - 1)}>{tx('‹ Adresses précédentes')}</Link>}
                      {r.addresses.page < r.addresses.pages && <Link className="sr-pill is-primary" href={pageHref(r.addresses.page + 1)}>{tx('Adresses suivantes ›')}</Link>}
                    </nav>
                  )}
                </section>
              )
            })}
        </section>
      )}
      {guided && (
        <div className="legacy">
          {/* Avec une recherche, le titre principal est celui des résultats : l’en-tête de la page guidée est retiré (un seul h1). */}
          <Tree nodes={(r ? page?.content.slice(1) : page?.content) ?? []} overrides={{ GuidedSearch: { initialQuery: q.slice(0, 4000) } }} />
        </div>
      )}
    </>
  )
}

export default withLang(SearchPage)
