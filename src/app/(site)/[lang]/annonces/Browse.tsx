import { LOCALE, priceText } from '@/platform/shell/dashboard/textCore'
import { pageLang, serverTx } from '@/platform/i18n/site'
import { langPath, type Lang } from '@/platform/i18n'
import { Icon, IconLabel, iconFor, iconTone } from '@/platform/ui/Icon'
import Link from '@/platform/ui/Link'
import { MoreFilters } from '@/platform/ui/MoreFilters'
import { Line } from '@/platform/ui/Line'
import { CATEGORIES, DEALS, category, classifiedCounts, searchClassifieds, type ClassifiedCard, type SearchQuery } from '@/modules/annonces'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { FaqBlock } from '@/modules/contenus/ui'
import { SponsoredList } from '@/modules/pros/ui'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'
import { PhotoTiles } from '@/platform/ui/PhotoTiles'
import { PHOTOS, type PhotoKey } from '@/platform/referentiel/photos'

/** Photo de chaque rubrique d’annonces : tuile et en-tête. */
const HEAD_PHOTO: Record<string, PhotoKey | undefined> = { immobilier: 'alger-ville', emploi: 'svc-artisans', vehicules: 'annonces-vehicules', objets: 'marche' }

const WILAYA_LIST = [...WILAYAS].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
const day = (iso: string) => new Intl.DateTimeFormat(LOCALE[pageLang()], { day: 'numeric', month: 'short', timeZone: 'Africa/Algiers' }).format(new Date(iso))

const CLASSIFIED_ICON: Record<string, string> = { immobilier: 'home', emploi: 'briefcase', vehicules: 'car', objets: 'grid' }

/** Annonce : même ligne que les autres listes ; le prix reste, il fait partie de l’objet vendu. */
export function ClassifiedTile({ c }: { c: ClassifiedCard }) {
  const tx = serverTx()
  return (
    <li>
      <Line
        href={c.href}
        icon={iconFor(c.subLabel, CLASSIFIED_ICON[c.category] ?? 'grid')}
        photo={c.photo}
        title={tx(c.title)}
        tag={c.example ? tx('Exemple') : null}
        type={
          <>
            {tx(c.subLabel)} · <bdi>{c.place}</bdi>
            {c.authorKind === 'pro' ? tx(' · Pro') : ''}
            {c.publishedAt && !c.example ? ` · ${day(c.publishedAt)}` : ''}
          </>
        }
      >
        <b className="rl-price">{priceText(c.price, tx)}</b>
      </Line>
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
        <HeadPhoto photo={(current && HEAD_PHOTO[current.value]) || 'ghardaia-marche'} />
        <div className="container">
          <p className="eyebrow">{tx('Annonces')}</p>
          <h1>{current ? `${tx(current.label)}.` : tx('Achetez, vendez, louez, recrutez.')}</h1>
          <p className="auth-lead">{current ? tx(current.lead) : tx('Immobilier, emploi, véhicules et objets, partout en Algérie. Chaque annonce est contrôlée par l’équipe DALIL avant publication. Les échanges passent par la messagerie DALIL.')}</p>
          <form className="praticiens-search" action={langPath(lang ?? 'fr', action)}>
            <label>
              <span>{tx('Recherche')}</span>
              <input name="q" defaultValue={q.q ?? ''} placeholder={tx('Mots-clés')} maxLength={80} />
            </label>
            {q.type && <input type="hidden" name="type" value={q.type} />}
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
            <MoreFilters active={[q.transaction, q.max, q.tri].filter(Boolean).length}>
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
            </MoreFilters>
            <button className="button primary">{tx('Rechercher')}</button>
          </form>
        </div>
      </section>

      {!current && (
        <section className="section container">
          <PhotoTiles
            label={tx('Annonces')}
            items={CATEGORIES.map((c) => ({
              href: `/annonces/${c.value}`,
              title: tx(c.label),
              sub: counts.byCategory[c.value] ? tx(counts.byCategory[c.value] > 1 ? '{n} annonces' : '{n} annonce', { n: counts.byCategory[c.value] }) : c.subs.slice(0, 2).map(([, l]) => tx(l)).join(' · '),
              photo: PHOTOS[HEAD_PHOTO[c.value] ?? 'marche'].src,
              icon: CLASSIFIED_ICON[c.value] ?? 'grid',
            }))}
          />
        </section>
      )}

      {current && (
        <section className="container">
          <div className="activity-chips">
            {current.subs.map(([v, l]) => (
              <Link key={v} className={`chip ${q.type === v ? '' : 'chip-plain'}`} aria-current={q.type === v || undefined} href={`/annonces/${current.value}?type=${v}${q.wilaya ? `&wilaya=${q.wilaya}` : ''}`}>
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
          <ul className="sr-list">
            {results.map((c) => (
              <ClassifiedTile key={c.id} c={c} />
            ))}
          </ul>
        ) : (
          <p className="list-note">
            {tx('Le dépôt est gratuit. DALIL contrôle chaque annonce avant sa mise en ligne.')}{' '}
            {(current || q.q || q.wilaya) && <Link href="/annonces">{tx('Voir toutes les annonces')}</Link>}
          </p>
        )}
        {!!examples.length && (
          <section className="list-block">
            <h2 className="list-title">{tx('Exemples d’annonces')}</h2>
            <p className="list-note">{tx('Ces exemples illustrent le dépôt. Ils ne sont pas disponibles et ne peuvent pas être contactés.')}</p>
            <ul className="sr-list">
              {(current ? examples : examples.slice(0, 4)).map((c) => <ClassifiedTile key={c.id} c={c} />)}
            </ul>
          </section>
        )}
      </section>
      <FaqBlock lang={lang} path={action} />
    </div>
  )
}
