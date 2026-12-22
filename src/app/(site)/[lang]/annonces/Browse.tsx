import { LOCALE, priceText } from '@/platform/shell/dashboard/textCore'
import { pageLang, serverTx } from '@/platform/i18n/site'
import { langPath, type Lang } from '@/platform/i18n'
import { Icon, IconLabel, iconFor } from '@/platform/ui/Icon'
import Link from '@/platform/ui/Link'
import { lazyBg } from '@/platform/ui/lazyBg'
import { CATEGORIES, DEALS, category, classifiedCounts, searchClassifieds, type ClassifiedCard, type SearchQuery } from '@/modules/annonces'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { FaqBlock } from '@/modules/contenus/ui'
import { SponsoredList } from '@/modules/pros/ui'

const WILAYA_LIST = [...WILAYAS].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
const day = (iso: string) => new Intl.DateTimeFormat(LOCALE[pageLang()], { day: 'numeric', month: 'short', timeZone: 'Africa/Algiers' }).format(new Date(iso))

const CLASSIFIED_ICON: Record<string, string> = { immobilier: 'home', emploi: 'briefcase', vehicules: 'car', objets: 'grid' }

export function ClassifiedTile({ c }: { c: ClassifiedCard }) {
  const tx = serverTx()
  return (
    <li>
      <Link href={c.href} className="classified-card">
        <div className={`classified-card-img${c.photo ? '' : ' is-empty'}`} {...lazyBg(c.photo)}>
          {!c.photo && (
            <span className="classified-card-icon" aria-hidden="true">
              <Icon name={CLASSIFIED_ICON[c.category] ?? 'grid'} />
            </span>
          )}
          {c.photos > 1 && <small>{tx('{n} photos', { n: c.photos })}</small>}
        </div>
        <div className="classified-card-body">
          <span className={`chip ${c.example ? 'chip-example' : 'chip-plain'}`}>{c.example ? tx('Exemple · {subLabel}', { subLabel: tx(c.subLabel) }) : tx(c.subLabel)}</span>
          <h3>{tx(c.title)}</h3>
          <b>{priceText(c.price, tx)}</b>
          <p>
            {c.place}
            {c.publishedAt ? ` · ${day(c.publishedAt)}` : ''}
            {c.authorKind === 'pro' ? tx(' · Pro') : ''}
          </p>
        </div>
      </Link>
    </li>
  )
}

/** Liste des annonces : catégories, filtres (type, wilaya, transaction, prix, mots), résultats. */
export async function Browse({ q, fixedCategory, lang }: { q: SearchQuery; fixedCategory?: string; lang?: Lang }) {
  const tx = serverTx()
  const cat = fixedCategory ?? q.categorie
  const current = category(cat)
  const [cards, counts] = await Promise.all([searchClassifieds({ ...q, categorie: cat }), classifiedCounts()])
  const results = cards.filter((card) => !card.example)
  const examples = cards.filter((card) => card.example)
  const action = current ? `/annonces/${current.value}` : '/annonces'
  return (
    <div className="praticiens annonces">
      <section className="praticiens-hero">
        <div className="container">
          <p className="eyebrow">{tx('Annonces')}</p>
          <h1>{current ? `${tx(current.label)}.` : tx('Achetez, vendez, louez, recrutez.')}</h1>
          <p className="auth-lead">{current ? tx(current.lead) : tx('Immobilier, emploi, véhicules et objets, partout en Algérie. Chaque annonce est contrôlée par l’équipe DALIL avant publication. Les échanges passent par la messagerie DALIL.')}</p>
          <form className="praticiens-search" action={langPath(lang ?? 'fr', action)}>
            <label>
              <span>{tx('Recherche')}</span>
              <input name="q" defaultValue={q.q ?? ''} placeholder={tx('Mots-clés')} maxLength={80} />
            </label>
            {current && (
              <label>
                <span>{tx('Type')}</span>
                <select name="type" defaultValue={q.type ?? ''}>
                  <option value="">{tx('Tous')}</option>
                  {current.subs.map(([v, l]) => (
                    <option key={v} value={v}>
                      {tx(l)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {current?.value === 'immobilier' && (
              <label>
                <span>{tx('Transaction')}</span>
                <select name="transaction" defaultValue={q.transaction ?? ''}>
                  <option value="">{tx('Toutes')}</option>
                  {DEALS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {tx(d.label)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <span>{tx('Wilaya')}</span>
              <select name="wilaya" defaultValue={q.wilaya ?? ''}>
                <option value="">{tx('Toute l’Algérie')}</option>
                {WILAYA_LIST.map((w) => (
                  <option key={w.code} value={String(w.code)}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{tx('Prix max (DA)')}</span>
              <input name="max" type="number" inputMode="numeric" min={0} defaultValue={q.max ?? ''} />
            </label>
            <label>
              <span>{tx('Tri')}</span>
              <select name="tri" defaultValue={q.tri ?? ''}>
                <option value="">{tx('Plus récentes')}</option>
                <option value="prix">{tx('Prix croissant')}</option>
                <option value="prix-desc">{tx('Prix décroissant')}</option>
              </select>
            </label>
            <button className="button primary">{tx('Rechercher')}</button>
          </form>
        </div>
      </section>

      {!current && (
        <section className="section container">
          <ul className="service-tiles">
            {CATEGORIES.map((c) => (
              <li key={c.value}>
                <Link href={`/annonces/${c.value}`} className="service-tile">
                  <b>{tx(c.label)}</b>
                  <span>{c.subs.slice(0, 3).map(([, l]) => tx(l)).join(' · ')}</span>
                  <small>{counts.byCategory[c.value] ? tx(counts.byCategory[c.value] > 1 ? '{n} annonces' : '{n} annonce', { n: counts.byCategory[c.value] }) : tx('Soyez le premier à publier')}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {current && (
        <section className="container">
          <div className="activity-chips">
            {current.subs.map(([v, l]) => (
              <Link key={v} className={`chip ${q.type === v ? '' : 'chip-plain'}`} href={`/annonces/${current.value}?type=${v}${q.wilaya ? `&wilaya=${q.wilaya}` : ''}`}>
                <IconLabel label={tx(l)} icon={iconFor(l)} />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section container">
        <div className="classified-bar">
          <p className="praticiens-count">
            {results.length ? tx(results.length > 1 ? '{n} annonces' : '{n} annonce', { n: results.length }) : tx('Aucune annonce disponible')}
            {current ? ` · ${tx(current.label)}` : ''}
            {q.wilaya ? ` · ${WILAYAS.find((w) => String(w.code) === q.wilaya)?.name}` : ''}
          </p>
          <Link className="button primary" href={`/annonces/deposer${current ? `?categorie=${current.value}` : ''}`}>
            {tx('Déposer une annonce')}
          </Link>
        </div>
        <SponsoredList lang={lang} collection="classifieds" wilaya={q.wilaya} where={current ? { category: { equals: current.value } } : undefined} />
        {results.length ? (
          <ul className="classified-grid">
            {results.map((c) => (
              <ClassifiedTile key={c.id} c={c} />
            ))}
          </ul>
        ) : (
          <div className="praticiens-empty">
            <h2>{tx('Aucun résultat pour cette sélection.')}</h2>
            <Link href="/annonces">{tx('Voir toutes les annonces')}</Link>
            <p>{tx('Le dépôt est gratuit. DALIL contrôle chaque annonce avant sa mise en ligne.')}</p>
            <Link className="button primary" href={`/annonces/deposer${current ? `?categorie=${current.value}` : ''}`}>
              {tx('Déposer une annonce')}
            </Link>
          </div>
        )}
        {!!examples.length && (
          <section className="classified-examples">
            <h2>{tx('Exemples d’annonces')}</h2>
            <p>{tx('Ces exemples illustrent le dépôt. Ils ne sont pas disponibles et ne peuvent pas être contactés.')}</p>
            <ul className="classified-grid">
              {examples.map((c) => <ClassifiedTile key={c.id} c={c} />)}
            </ul>
          </section>
        )}
      </section>
      <FaqBlock lang={lang} path={action} />
    </div>
  )
}
