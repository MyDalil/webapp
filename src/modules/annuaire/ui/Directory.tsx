'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLang } from '@/platform/ui/lang'
import { useTx } from '@/platform/ui/text'
import { categoryLabel, sectorTitle } from '@/platform/i18n'
import dynamic from 'next/dynamic'
import Link from '@/platform/ui/Link'
import { Icon } from '@/platform/ui/Icon'
import { PlaceRow } from './PlaceRow'
import type { ListCard } from '../queries'
import { LANGUAGES } from '@/platform/referentiel/languages'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { useWilaya } from '@/platform/shell/wilaya'
import { filterPlaces, verifiedCriteria } from '../filters'
import { MicButton } from '@/platform/ui/MicButton'

const DirectoryMap = dynamic(() => import('./DirectoryMap').then((m) => m.DirectoryMap), { ssr: false })

type Sector = { slug: string; title: string; categories: string[] }

/** Valeurs DALIL en tête (espace de prière, sans alcool, non-mixité), puis l’ordre alphabétique. */
const FIRST_CRITERIA = ['Espace de prière', 'Sans alcool', 'Espace femmes', 'Horaires hommes / femmes', 'Piscine non mixte']
/** Lignes montrées d’abord, puis à chaque « Voir plus » : la page reste légère sur un téléphone ; la carte montre tout. */
const STEP = 60

/** Annuaire au format de la maquette : filtres, résultats, carte. Données : collection « Adresses » (Neon). */
export function Directory({ places: initial, total: initialTotal, sectors, initialSector = '', lockSector = false, initialCategory = '', initialWilaya = '' }: { places: ListCard[]; total?: number; sectors: Sector[]; initialSector?: string; lockSector?: boolean; initialCategory?: string; initialWilaya?: string }) {
  // Fiches reçues du serveur pour le périmètre courant (secteur, spécialité, wilaya, texte) ; les autres filtres s’appliquent ici.
  const lang = useLang()
  const tx = useTx()
  const t = (fr: string, en: string, ar: string) => ({ fr, en, ar })[lang]
  const [failed, setFailed] = useState(false)
  const [places, setPlaces] = useState(initial)
  const [total, setTotal] = useState(initialTotal ?? initial.length)
  const [loading, setLoading] = useState(false)
  const [q, setQ] = useState('')
  const [sector, setSector] = useState(initialSector)
  const [category, setCategory] = useState(initialCategory)
  const [city, setCity] = useState('')
  const [status, setStatus] = useState('')
  const [language, setLanguage] = useState('')
  const [order, setOrder] = useState<'relevance' | 'recent'>('relevance')
  const [wilaya, setWilayaFilter] = useState(initialWilaya)
  const [theme, setTheme] = useState<'nature' | ''>('')
  const [favorite, setFavorite] = useState(false)
  const [criteria, setCriteria] = useState<string[]>([])
  const [shown, setShown] = useState(STEP)
  const chosen = useWilaya()
  // Carte : toujours visible sur grand écran ; sur mobile et tablette, plein écran à la demande (zoom aux doigts).
  const [wide, setWide] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1121px)')
    const on = () => setWide(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('map-sheet-open', mapOpen)
    return () => document.documentElement.classList.remove('map-sheet-open')
  }, [mapOpen])
  // Wilaya imposée par le lien ou choisie ici : la wilaya de l’en-tête ne l’écrase plus (ref lue dans le même rendu).
  const pinned = useRef(Boolean(initialWilaya))

  // Liens des menus et des cartes : ?category=…, ?theme=nature, ?wilaya=<code ou nom>, ?q=…, ?ville=…
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const c = params.get('category')
    if (c) setCategory(c)
    if (params.get('theme') === 'nature') setTheme('nature')
    if (params.get('coeur') === '1') setFavorite(true)
    const w = params.get('wilaya')
    const named = w ? (WILAYAS.find((x) => String(x.code) === w || x.name === w)?.name ?? '') : ''
    if (named) {
      pinned.current = true
      setWilayaFilter(named)
    }
    const text = params.get('q') ?? params.get('ville')
    if (text) setQ(text)
  }, [])
  // Wilaya de l’en-tête : appliquée par défaut, modifiable ici (sauf si le lien en impose une).
  useEffect(() => {
    if (!pinned.current) setWilayaFilter(chosen?.name ?? '')
  }, [chosen])

  // Périmètre serveur : relu à chaque changement de secteur, spécialité, wilaya, coups de cœur ou recherche (après 350 ms de pause).
  const scope = JSON.stringify({ sector, category, wilaya, q: q.trim(), favorite })
  const firstScope = useRef(scope)
  useEffect(() => {
    if (scope === firstScope.current) return
    firstScope.current = ''
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setFailed(false)
      const p = new URLSearchParams()
      if (sector) p.set('sector', sector)
      if (category) p.set('category', category)
      if (wilaya) p.set('wilaya', wilaya)
      if (q.trim()) p.set('q', q.trim())
      if (favorite) p.set('coeur', '1')
      try {
        const res = await fetch(`/api/annuaire?${p}`, { signal: ctrl.signal })
        if (!res.ok) setFailed(true)
        else {
          const data = (await res.json()) as { places: ListCard[]; total: number }
          if (ctrl.signal.aborted) return
          setPlaces(data.places)
          setTotal(data.total)
        }
      } catch {
        if (!ctrl.signal.aborted) setFailed(true)
      } finally {
        if (!ctrl.signal.aborted) setLoading(false)
      }
    }, 350)
    return () => {
      ctrl.abort()
      window.clearTimeout(timer)
    }
  }, [scope]) // eslint-disable-line react-hooks/exhaustive-deps

  const [showFilters, setShowFilters] = useState(false)
  const scoped = useMemo(() => filterPlaces(places, { sector, wilaya }), [places, sector, wilaya])
  const wilayas = useMemo(() => WILAYAS.map((w) => w.name).sort((a, b) => a.localeCompare(b, 'fr')), [])
  const cities = useMemo(() => [...new Set(scoped.map((p) => p.city))].sort((a, b) => a.localeCompare(b, 'fr')), [scoped])
  const categories = useMemo(() => {
    const fromSector = sectors.find((s) => s.slug === sector)?.categories ?? []
    return [...new Set([...fromSector, ...scoped.map((p) => p.category)])]
  }, [sectors, sector, scoped])

  const results = useMemo(() => {
    const list = filterPlaces(scoped, { q, category, theme, city, status, language, favorite, criteria })
    return order === 'recent' ? [...list].sort((a, b) => b.updated.localeCompare(a.updated)) : list
  }, [scoped, q, category, theme, city, status, order, language, favorite, criteria])

  // Un autre filtre : on repart du début de la liste.
  const [listed, setListed] = useState(results)
  if (listed !== results) {
    setListed(results)
    setShown(STEP)
  }

  const checkable = useMemo(() => verifiedCriteria(scoped).sort((a, b) => (FIRST_CRITERIA.includes(b) ? 1 : 0) - (FIRST_CRITERIA.includes(a) ? 1 : 0)), [scoped])

  return (
    <section className="directory-shell container">
      <div className="filter-panel">
        <label>
          {t('Recherche', 'Search', 'بحث')}
          <div className="field-icon">
            <Icon name="search" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Nom, lieu, métier…', 'Name, place, profession…', 'اسم، مكان، مهنة…')} />
            <MicButton />
          </div>
        </label>
        {/* Mobile : carte et filtres côte à côte, juste sous la recherche ; « Proposer une adresse » ferme la liste. */}
        <button type="button" className="map-open" onClick={() => setMapOpen(true)}>
          <Icon name="pin" /> {t('Carte', 'Map', 'الخريطة')}
        </button>
        {/* Mobile : les filtres se replient derrière un bouton pour montrer les résultats tout de suite. */}
        <button type="button" className="filter-toggle" aria-expanded={showFilters} aria-controls="directory-filters" onClick={() => setShowFilters((v) => !v)}>
          <Icon name="list" /> {showFilters ? t('Masquer les filtres', 'Hide filters', 'إخفاء الفلاتر') : t('Filtres', 'Filters', 'الفلاتر')}
        </button>
        <div id="directory-filters" className={`filter-fields${showFilters ? ' is-open' : ''}`}>
        {!lockSector && (
          <label>
            {t('Secteur', 'Sector', 'القطاع')}
            <select
              value={sector}
              onChange={(e) => {
                setSector(e.target.value)
                setCategory('')
                setCity('')
              }}
            >
              <option value="">{t('Tous les secteurs', 'All sectors', 'كل القطاعات')}</option>
              {sectors.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {sectorTitle(s.title, lang)}
                </option>
              ))}
            </select>
          </label>
        )}
        {sector && categories.length > 0 && (
          <label>
            {t('Spécialité', 'Specialty', 'التخصص')}
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">{t('Toutes les spécialités', 'All specialties', 'كل التخصصات')}</option>
              {categories.map((c) => (
                <option key={c} value={c}>{categoryLabel(c, lang)}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t('Wilaya', 'Province', 'الولاية')}
          <select
            value={wilaya}
            onChange={(e) => {
              pinned.current = true
              setWilayaFilter(e.target.value)
              setCity('')
            }}
          >
            <option value="">{t('Toutes les wilayas', 'All provinces', 'كل الولايات')}</option>
            {(wilaya && !wilayas.includes(wilaya) ? [wilaya, ...wilayas] : wilayas).map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
        </label>
        <label>
          {t('Ville', 'City', 'المدينة')}
          <select value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">{t('Toutes les villes', 'All cities', 'كل المدن')}</option>
            {cities.map((c) => (
              <option key={c} value={c}>{categoryLabel(c, lang)}</option>
            ))}
          </select>
        </label>
        {checkable.length > 0 && (
          <fieldset className="criteria-filter">
            <legend>{t('Critères vérifiés par DALIL', 'Checked by DALIL', 'معايير تحقّق منها دليل')}</legend>
            {checkable.map((c) => (
              <button key={c} type="button" className="chip-toggle" aria-pressed={criteria.includes(c)} onClick={() => setCriteria(criteria.includes(c) ? criteria.filter((x) => x !== c) : [...criteria, c])}>
                {tx(c)}
              </button>
            ))}
          </fieldset>
        )}
        <label>
          {t('Langue parlée', 'Language spoken', 'اللغة المتداولة')}
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">{t('Toutes les langues', 'All languages', 'كل اللغات')}</option>
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {tx(l.label)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Vérification', 'Verification', 'التحقق')}
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('Toutes les adresses', 'All listings', 'كل العناوين')}</option>
            <option value="verified">{t('Vérifiée par DALIL', 'Verified by DALIL', 'تحقّق منه دليل')}</option>
          </select>
        </label>
        <label>
          {t('Priorité', 'Sort by', 'ترتيب حسب')}
          <select value={order} onChange={(e) => setOrder(e.target.value as 'relevance' | 'recent')}>
            <option value="relevance">{t('Les plus pertinents', 'Most relevant', 'الأكثر صلة')}</option>
            <option value="recent">{t('Mises à jour récentes', 'Recently updated', 'آخر التحديثات')}</option>
          </select>
        </label>
        </div>
      </div>
      <div className="directory-results">
        {failed && <p role="alert">{t('Recherche interrompue. Les résultats peuvent être incomplets.', 'Search interrupted. Results may be incomplete.', 'توقف البحث. قد تكون النتائج غير مكتملة.')}</p>}
        <div className="results-toolbar">
          <div>
            {/* Pas de compteur public : un titre et une phrase d’aide. */}
            <strong aria-live="polite">{loading ? t('Recherche…', 'Searching…', 'جارٍ البحث…') : results.length ? t('Adresses', 'Listings', 'العناوين') : t('Aucune adresse', 'No listings', 'لا توجد عناوين')}</strong>
            <small>{results.length ? (total > places.length ? t('Les plus pertinentes d’abord. Précisez la wilaya ou la spécialité pour affiner.', 'Narrow by province or specialty.', 'حدّد الولاية أو التخصص.') : t('Les plus pertinentes d’abord.', 'Most relevant first.', 'الأكثر صلة أولًا.')) : t('Essayez une autre wilaya ou un autre mot.', 'Try another province or keyword.', 'جرّب ولاية أو كلمة أخرى.')}</small>
          </div>
          {(theme || wilaya || favorite) && (
            <div className="active-filters" aria-label={t('Filtres actifs', 'Active filters', 'التصفية النشطة')}>
              {favorite && (
                <button type="button" className="chip chip-remove" onClick={() => setFavorite(false)} aria-label={t('Retirer le filtre Coups de cœur', 'Remove the favourites filter', 'إزالة تصفية المختارات')}>
                  {t('Coups de cœur', 'Our favourites', 'مختاراتنا')} ×
                </button>
              )}
              {theme === 'nature' && (
                <button type="button" className="chip chip-remove" onClick={() => setTheme('')} aria-label={t('Retirer le filtre Nature & Espaces', 'Remove the nature filter', 'إزالة تصفية الطبيعة')}>
                  {t('Nature & Espaces', 'Nature', 'الطبيعة')} ×
                </button>
              )}
              {wilaya && (
                <button
                  type="button"
                  className="chip chip-remove"
                  onClick={() => {
                    pinned.current = true
                    setWilayaFilter('')
                  }}
                  aria-label={t(`Retirer le filtre ${wilaya}`, `Remove the ${wilaya} filter`, `إزالة تصفية ${wilaya}`)}
                >
                  {wilaya} ×
                </button>
              )}
            </div>
          )}
        </div>
        <div className="place-list">
          <h2 className="sr-only">{t('Adresses', 'Addresses', 'العناوين')}</h2>
          {results.length ? (
            results.slice(0, shown).map((p) => (
              <PlaceRow key={p.slug} p={p} />
            ))
          ) : (
            <div className="empty-state">
              <h3>{category ? t(`Pas encore de fiche « ${category} » ici.`, `No “${categoryLabel(category, lang)}” listing here yet.`, `لا توجد بعد صفحة «${categoryLabel(category, lang)}» هنا.`) : places.length ? t('Aucun résultat précis.', 'No precise result.', 'لا نتيجة دقيقة.') : t('La sélection se prépare.', 'The selection is being prepared.', 'الاختيار قيد التحضير.')}</h3>
              <p>
                {t('Élargissez vos filtres,', 'Widen your filters,', 'وسّع التصفية،')} <Link href="/recherche">{t('demandez à DALIL', 'ask DALIL', 'اسأل دليل')}</Link> {t('ou', 'or', 'أو')} <Link href="/proposer">{t('proposez une adresse', 'suggest a place', 'اقترح عنوانًا')}</Link>.
              </p>
              {/* Jamais une liste vide (décision de Rad, 2026-10-26) : d’autres adresses réelles de la même rubrique. */}
              {!!places.length && (
                <div className="empty-fallback">
                  <p>
                    <b>{t('Dans la même rubrique :', 'In the same section:', 'في القسم نفسه:')}</b>
                  </p>
                  <ul>
                    {(scoped.length ? scoped : places)
                      .filter((p) => p.category !== category)
                      .slice(0, 6)
                      .map((p) => (
                        <li key={p.slug}>
                          <Link href={`/adresses/${p.slug}`}>{p.name}</Link>
                          <small>
                            {categoryLabel(p.category, lang)} · {p.city}
                          </small>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          {results.length > shown && (
            <button type="button" className="button outline wide place-more" onClick={() => setShown((n) => n + STEP)}>
              {t('Voir plus d’adresses', 'Show more places', 'عرض المزيد من العناوين')}
            </button>
          )}
          <Link className="dd-all place-suggest" href="/proposer" prefetch={false}>
            {t('Une adresse manque ? Proposez-la', 'Missing a place? Suggest it', 'عنوان ناقص؟ اقترحه')} <span aria-hidden="true">›</span>
          </Link>
        </div>
      </div>
      <div className={`map-panel${mapOpen ? ' is-open' : ''}`} aria-label={t('Carte des adresses', 'Map of places', 'خريطة العناوين')}>
        {mapOpen && (
          <button type="button" className="map-close" onClick={() => setMapOpen(false)}>
            <Icon name="list" /> {t('Voir la liste', 'View list', 'عرض القائمة')}
          </button>
        )}
        {(wide || mapOpen) && <DirectoryMap places={results} />}
        <div className="map-card">
          <strong>{t('Carte', 'Map', 'الخريطة')}</strong>
          <small>
            {results.some((p) => p.pos && !p.exact)
              ? t('Les repères clairs indiquent une position approximative (centre de la ville), en attendant la vérification sur place.', 'Light pins show approximate locations.', 'العلامات الفاتحة تبيّن مواقع تقريبية.')
              : t('Cliquez sur un repère pour ouvrir la fiche.', 'Choose a pin to view the listing.', 'اختر علامة لعرض التفاصيل.')}
          </small>
        </div>
      </div>
    </section>
  )
}
