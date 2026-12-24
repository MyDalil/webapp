import { MoreFilters } from '@/platform/ui/MoreFilters'
import { Line } from '@/platform/ui/Line'
import { serverTx } from '@/platform/i18n/site'
import { langPath, type Lang } from '@/platform/i18n'
import { PHOTOS, type PhotoKey } from '@/platform/referentiel/photos'
import Link from '@/platform/ui/Link'
import { CATEGORIES, categoryCounts, categoryLabel, searchProviders, type ProviderCard } from '@/modules/services'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { searchPlaces, type PlaceCard } from '@/modules/annuaire'
import { FaqBlock } from '@/modules/contenus/ui'
import { SponsoredList } from '@/modules/pros/ui'
import { PlacePanel } from '@/modules/annuaire/ui'
import { communeName, communesOf } from '@/platform/referentiel/communes'
import { LANGUAGES } from '@/platform/referentiel/languages'
import { IconLabel, iconFor } from '@/platform/ui/Icon'
import { lazyBg } from '@/platform/ui/lazyBg'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'
import { PhotoTiles } from '@/platform/ui/PhotoTiles'

const SERVICE_ICON: Record<string, string> = {
  menage: 'spray', bricolage: 'wrench', demenagement: 'truck', jardinage: 'leaf', 'garde-enfants': 'baby', 'garde-animaux': 'paw', informatique: 'laptop',
  'aide-domicile': 'heart', 'cours-particuliers': 'school', 'cours-coraniques': 'book', 'coach-sportif': 'dumbbell',
}

/** Photo de chaque métier (Wikimedia Commons, crédits sur /credits-photos). */
const SERVICE_PHOTO: Record<string, PhotoKey | undefined> = {
  menage: 'svc-menage',
  bricolage: 'svc-bricolage',
  demenagement: 'svc-demenagement',
  jardinage: 'svc-jardinage',
  'garde-enfants': 'svc-garde-enfants',
  'garde-animaux': 'svc-garde-animaux',
  informatique: 'svc-informatique',
  'aide-domicile': 'svc-aide-domicile',
  'cours-particuliers': 'svc-cours',
  'cours-coraniques': 'svc-coran',
  'coach-sportif': 'svc-sport',
}

export type BrowseQuery = { categorie?: string; activite?: string; wilaya?: string; commune?: string; genre?: string; langue?: string }
const WILAYA_LIST = [...WILAYAS].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
const stars = (r: number) => `★ ${r.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`

/** Prestataire : même ligne que les autres listes. Aucun prix affiché (24 déc. 2026, décision de Rad). */
function Card({ p, activity }: { p: ProviderCard; activity?: string }) {
  const tx = serverTx()
  const offers = [...p.offers].sort((a, b) => Number(b.activity === activity) - Number(a.activity === activity)).slice(0, 3)
  const href = `/prestataires/${p.slug}${activity ? `?activite=${activity}` : ''}`
  const checked = p.checks.identity && p.checks.legal
  return (
    <li>
      <Line
        href={href}
        icon={iconFor(offers[0]?.label ?? '', iconFor(categoryLabel(p.categories[0] ?? ''), 'briefcase'))}
        photo={p.photo}
        title={p.name}
        tag={p.demo && !p.name.startsWith('Exemple') ? tx('Exemple') : null}
        type={
          <>
            {tx(categoryLabel(p.categories[0] ?? ''))} · <bdi>{p.baseCommune ?? WILAYAS.find((w) => String(w.code) === p.wilaya)?.name}</bdi>
            {p.rating && !p.demo ? ` · ${stars(p.rating)} (${p.reviews})` : ''}
            {checked && (
              <>
                {' · '}
                <b>{tx('Identité et statut vérifiés')}</b>
              </>
            )}
          </>
        }
        detail={[offers.map((o) => tx(o.label)).join(', '), p.checks.background && tx('Casier vérifié'), p.clientele === 'women' && tx('Réservé aux clientes'), p.clientele === 'men' && tx('Réservé aux clients')].filter(Boolean).join(' · ')}
      >
        <Link className="is-primary" href={href}>
          {tx('Demander')}
        </Link>
      </Line>
    </li>
  )
}

/** Recherche de prestataires : catégories, filtres (activité, wilaya, commune, genre, langue), résultats. */
export async function Browse({ q, fixedCategory, lang }: { q: BrowseQuery; fixedCategory?: string; lang?: Lang }) {
  const tx = serverTx()
  const cat = fixedCategory ?? q.categorie
  const [found, counts] = await Promise.all([searchProviders({ category: cat, activity: q.activite, wilaya: q.wilaya, commune: q.commune, gender: q.genre, language: q.langue }), categoryCounts()])
  const current = CATEGORIES.find((c) => c.value === cat)
  // Vrais prestataires d’abord ; une fiche d’exemple ne se montre que dans sa catégorie, sous son propre titre, et ne se compte jamais.
  const results = found.filter((r) => !r.demo)
  const examples = cat && !results.length ? found.filter((r) => r.demo) : []
  // Sans prestataire inscrit : les professionnels de l’annuaire du même métier, quand il y en a (jamais de page vide ni de faux prestataire).
  const fallback: Record<string, { sector: string; category?: string }> = {
    bricolage: { sector: 'maison-travaux' },
    demenagement: { sector: 'transports-mobilite', category: 'Transporteurs' },
    'cours-particuliers': { sector: 'education-formation', category: 'Écoles de langues' },
  }
  // Activité choisie (ex. Électricité) : seulement les professionnels dont le nom correspond au métier — jamais une liste hors sujet.
  const stems: Record<string, string[]> = {
    electricite: ['électri', 'electri'],
    plomberie: ['plomb', 'sanitaire'],
    peinture: ['peint'],
    serrurerie: ['serrur'],
    climatisation: ['clim', 'froid'],
    carrelage: ['carrel'],
    'montage-meubles': ['menuis', 'meuble'],
  }
  const nearby: PlaceCard[] = []
  if (!results.length && cat && fallback[cat]) {
    if (!q.activite) nearby.push(...(await searchPlaces({ ...fallback[cat], wilaya: q.wilaya }, 12)).places)
    else if (stems[q.activite]) {
      const parMetier = await Promise.all(stems[q.activite].map((stem) => searchPlaces({ ...fallback[cat], wilaya: q.wilaya, q: stem }, 12)))
      for (const pl of parMetier.flatMap((f) => f.places)) if (!nearby.some((x) => x.slug === pl.slug)) nearby.push(pl)
    }
    nearby.splice(12)
  }
  const activityName = cat && q.activite ? current?.activities.find(([v]) => v === q.activite)?.[1] : undefined
  const communes = q.wilaya ? communesOf(q.wilaya) : []
  const action = fixedCategory ? `/services/${fixedCategory}` : '/services'
  return (
    <div className="praticiens services">
      <section className="praticiens-hero">
        <HeadPhoto photo={(cat && SERVICE_PHOTO[cat]) || 'svc-artisans'} />
        <div className="container">
          <p className="eyebrow">{current ? tx('Services') : tx('Services à domicile')}</p>
          <h1>{current ? `${tx(current.label)}.` : tx('Trouvez le bon prestataire, près de chez vous.')}</h1>
          <p className="auth-lead">{tx('Consultez les fiches près de chez vous. Les prestataires qui acceptent les demandes en ligne ont 24 h pour répondre.')}</p>
          <form className="praticiens-search" action={langPath(lang ?? 'fr', action)}>
            {!fixedCategory && (
              <label>
                <span>{tx('Service')}</span>
                <select name="categorie" defaultValue={q.categorie ?? ''}>
                  <option value="">{tx('Tous')}</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {tx(c.label)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {q.activite && <input type="hidden" name="activite" value={q.activite} />}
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
            <MoreFilters active={[q.commune, q.genre, q.langue].filter(Boolean).length}>
            {!!communes.length && (
              <label>
                <span>{tx('Commune')}</span>
                <select name="commune" defaultValue={q.commune ?? ''}>
                  <option value="">{tx('Toutes')}</option>
                  {communes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <span>{tx('Prestataire')}</span>
              <select name="genre" defaultValue={q.genre ?? ''}>
                <option value="">{tx('Indifférent')}</option>
                <option value="femme">{tx('Une femme')}</option>
                <option value="homme">{tx('Un homme')}</option>
              </select>
            </label>
            <label>
              <span>{tx('Langue')}</span>
              <select name="langue" defaultValue={q.langue ?? ''}>
                <option value="">{tx('Toutes')}</option>
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {tx(l.label)}
                  </option>
                ))}
              </select>
            </label>
            </MoreFilters>
            <button className="button primary">{tx('Rechercher')}</button>
          </form>
        </div>
      </section>

      {!fixedCategory && !q.categorie && (
        <section className="section container">
          <PhotoTiles
            label={tx('Services')}
            items={CATEGORIES.map((c) => ({
              href: `/services/${c.value}`,
              title: tx(c.label),
              sub: counts[c.value] ? tx(counts[c.value] > 1 ? '{n} prestataires' : '{n} prestataire', { n: counts[c.value] }) : c.activities.slice(0, 2).map(([, l]) => tx(l)).join(' · '),
              photo: SERVICE_PHOTO[c.value] ? PHOTOS[SERVICE_PHOTO[c.value]!].src : null,
              icon: SERVICE_ICON[c.value] ?? 'wrench',
            }))}
          />
        </section>
      )}

      {current && (
        <section className="container">
          <div className="activity-chips">
            {current.activities.map(([v, l]) => (
              <Link key={v} className={`chip ${q.activite === v ? '' : 'chip-plain'}`} aria-current={q.activite === v || undefined} href={`/services/${current.value}?activite=${v}${q.wilaya ? `&wilaya=${q.wilaya}` : ''}`}>
                <IconLabel label={tx(l)} icon={iconFor(l)} />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section container">
        {(results.length > 0 || nearby.length > 0) && (
        <p className="praticiens-count">
          {!results.length && nearby.length ? tx(nearby.length > 1 ? '{n} professionnels de l’annuaire' : '{n} professionnel de l’annuaire', { n: nearby.length }) : tx(results.length > 1 ? '{n} prestataires' : '{n} prestataire', { n: results.length })}
          {cat ? ` · ${categoryLabel(cat)}` : ''}
          {activityName ? ` · ${activityName}` : ''}
          {q.commune ? ` · ${communeName(q.commune)}` : q.wilaya ? ` · ${WILAYAS.find((w) => String(w.code) === q.wilaya)?.name}` : ''}
        </p>
        )}
        <SponsoredList lang={lang} collection="providers" wilaya={q.wilaya} where={cat ? { categories: { in: [cat] } } : undefined} />
        {results.length ? (
          <ul className="sr-list">
            {results.map((p) => (
              <Card key={p.slug} p={p} activity={q.activite} />
            ))}
          </ul>
        ) : null}
        {examples.length > 0 && (
          <div className="list-block">
            <h2 className="list-title">{tx('Exemples de fiches')}</h2>
            <ul className="sr-list">
              {examples.map((p) => (
                <Card key={p.slug} p={p} activity={q.activite} />
              ))}
            </ul>
          </div>
        )}
        {(!results.length || nearby.length > 0) && (
          <div className="list-block">
            <h2 className="list-title">{nearby.length ? tx('Professionnels de l’annuaire') : cat ? tx('Soyez le premier prestataire de cette catégorie.') : tx('Proposez vos services.')}</h2>
            <p className="list-note">{nearby.length ? tx('Consultez les coordonnées disponibles sur chaque fiche. Ces adresses ne prennent pas de demandes en ligne.') : tx('Votre fiche, vos prestations et vos disponibilités, visibles dans toute votre wilaya. L’inscription est gratuite.')}</p>
            {!!nearby.length && <PlacePanel places={nearby} />}
            <Link className="list-link" href="/espace-pro?espace=services">
              {tx('Créer ma fiche de prestataire')} ›
            </Link>
          </div>
        )}
      </section>
      <FaqBlock lang={lang} path={action} />
    </div>
  )
}
