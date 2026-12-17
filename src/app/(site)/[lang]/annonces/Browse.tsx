import { langPath, type Lang } from '@/platform/i18n'
import { Icon, IconLabel } from '@/platform/ui/Icon'
import Link from '@/platform/ui/Link'
import { lazyBg } from '@/platform/ui/lazyBg'
import { CATEGORIES, DEALS, category, classifiedCounts, searchClassifieds, type ClassifiedCard, type SearchQuery } from '@/modules/annonces'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { FaqBlock } from '@/modules/contenus/ui'
import { SponsoredList } from '@/modules/pros/ui'

const WILAYA_LIST = [...WILAYAS].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
const day = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Africa/Algiers' }).format(new Date(iso))

const CLASSIFIED_ICON: Record<string, string> = { immobilier: 'home', emploi: 'briefcase', vehicules: 'car', objets: 'grid' }

export function ClassifiedTile({ c }: { c: ClassifiedCard }) {
  return (
    <li>
      <Link href={c.href} className="classified-card">
        <div className={`classified-card-img${c.photo ? '' : ' is-empty'}`} {...lazyBg(c.photo)}>
          {!c.photo && (
            <span className="classified-card-icon" aria-hidden="true">
              <Icon name={CLASSIFIED_ICON[c.category] ?? 'grid'} />
            </span>
          )}
          {c.photos > 1 && <small>{c.photos} photos</small>}
        </div>
        <div className="classified-card-body">
          <span className={`chip ${c.example ? 'chip-example' : 'chip-plain'}`}>{c.example ? `Exemple · ${c.subLabel}` : c.subLabel}</span>
          <h3>{c.title}</h3>
          <b>{c.price}</b>
          <p>
            {c.place}
            {c.publishedAt ? ` · ${day(c.publishedAt)}` : ''}
            {c.authorKind === 'pro' ? ' · Pro' : ''}
          </p>
        </div>
      </Link>
    </li>
  )
}

/** Liste des annonces : catégories, filtres (type, wilaya, transaction, prix, mots), résultats. */
export async function Browse({ q, fixedCategory, lang }: { q: SearchQuery; fixedCategory?: string; lang?: Lang }) {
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
          <p className="eyebrow">Annonces</p>
          <h1>{current ? `${current.label}.` : 'Achetez, vendez, louez, recrutez.'}</h1>
          <p className="auth-lead">{current ? current.lead : 'Immobilier, emploi, véhicules et objets, partout en Algérie. Chaque annonce est contrôlée par l’équipe DALIL avant publication. Les échanges passent par la messagerie DALIL.'}</p>
          <form className="praticiens-search" action={langPath(lang ?? 'fr', action)}>
            <label>
              <span>Recherche</span>
              <input name="q" defaultValue={q.q ?? ''} placeholder="Mots-clés" maxLength={80} />
            </label>
            {current && (
              <label>
                <span>Type</span>
                <select name="type" defaultValue={q.type ?? ''}>
                  <option value="">Tous</option>
                  {current.subs.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {current?.value === 'immobilier' && (
              <label>
                <span>Transaction</span>
                <select name="transaction" defaultValue={q.transaction ?? ''}>
                  <option value="">Toutes</option>
                  {DEALS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <span>Wilaya</span>
              <select name="wilaya" defaultValue={q.wilaya ?? ''}>
                <option value="">Toute l’Algérie</option>
                {WILAYA_LIST.map((w) => (
                  <option key={w.code} value={String(w.code)}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Prix max (DA)</span>
              <input name="max" type="number" inputMode="numeric" min={0} defaultValue={q.max ?? ''} />
            </label>
            <label>
              <span>Tri</span>
              <select name="tri" defaultValue={q.tri ?? ''}>
                <option value="">Plus récentes</option>
                <option value="prix">Prix croissant</option>
                <option value="prix-desc">Prix décroissant</option>
              </select>
            </label>
            <button className="button primary">Rechercher</button>
          </form>
        </div>
      </section>

      {!current && (
        <section className="section container">
          <ul className="service-tiles">
            {CATEGORIES.map((c) => (
              <li key={c.value}>
                <Link href={`/annonces/${c.value}`} className="service-tile">
                  <b>{c.label}</b>
                  <span>{c.subs.slice(0, 3).map(([, l]) => l).join(' · ')}</span>
                  <small>{counts.byCategory[c.value] ? `${counts.byCategory[c.value]} annonce${counts.byCategory[c.value] > 1 ? 's' : ''}` : 'Soyez le premier à publier'}</small>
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
                <IconLabel label={l} />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section container">
        <div className="classified-bar">
          <p className="praticiens-count">
            {results.length ? `${results.length} annonce${results.length > 1 ? 's' : ''}` : 'Aucune annonce disponible'}
            {current ? ` · ${current.label}` : ''}
            {q.wilaya ? ` · ${WILAYAS.find((w) => String(w.code) === q.wilaya)?.name}` : ''}
          </p>
          <Link className="button primary" href={`/annonces/deposer${current ? `?categorie=${current.value}` : ''}`}>
            Déposer une annonce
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
            <h2>Aucun résultat pour cette sélection.</h2>
            <Link href="/annonces">Voir toutes les annonces</Link>
            <p>Le dépôt est gratuit. DALIL contrôle chaque annonce avant sa mise en ligne.</p>
            <Link className="button primary" href={`/annonces/deposer${current ? `?categorie=${current.value}` : ''}`}>
              Déposer une annonce
            </Link>
          </div>
        )}
        {!!examples.length && (
          <section className="classified-examples">
            <h2>Exemples d’annonces</h2>
            <p>Ces exemples illustrent le dépôt. Ils ne sont pas disponibles et ne peuvent pas être contactés.</p>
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
